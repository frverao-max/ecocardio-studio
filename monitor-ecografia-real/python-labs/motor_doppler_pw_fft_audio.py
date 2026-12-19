"""
SCRIPT B: MOTOR DSP DE DOPPLER ESPECTRAL (PW / CW / TDI), AUTO TRACE Y AUDIO ESTEREO WAV
Sintetiza senal compleja I(t)+jQ(t), aplica Wall Filter, STFT, Auto Trace y Hilbert Stereo
Requiere: pip install numpy scipy matplotlib
"""

from typing import Dict, Tuple
import numpy as np
from scipy.signal import butter, lfilter, hilbert, resample_poly
from scipy.io import wavfile
import matplotlib.pyplot as plt


def velocity_profile_cms(profile_type: str, t: np.ndarray, hr_bpm: float = 75.0) -> Tuple[np.ndarray, float]:
    """Devuelve velocidad pico instantanea (cm/s) y factor de perfil (plug vs ancho)."""
    phi = (t * (hr_bpm / 60.0)) % 1.0
    if profile_type == "LVOT_PW":
        # Eyeccion sistolica negativa limpia (-110 cm/s) hacia valvula aortica en A5C
        syst = (phi >= 0.07) & (phi <= 0.38)
        s_norm = np.where(syst, (phi - 0.07) / 0.31, 0.0)
        v = -112.0 * np.where(syst, (np.sin(np.pi * (s_norm ** 0.78))) ** 1.3, 0.0)
        return v, 0.12  # Plug flow estrecho -> ventana sistolica limpia
    elif profile_type == "CAROTID_PW":
        # Flujo anterogrado continuo de baja resistencia cerebral (PSV 92, EDV 28 cm/s)
        upstroke = 68.0 * np.exp(-((phi - 0.14) / 0.065) ** 2) + 22.0 * np.exp(-((phi - 0.28) / 0.09) ** 2)
        diast = 26.0 * np.exp(-0.45 * phi)
        return diast + upstroke, 0.22
    elif profile_type == "AORTIC_STENOSIS":
        # Jet severo (-430 cm/s): sufre aliasing brutal en PW y se resuelve en CW relleno
        syst = (phi >= 0.07) & (phi <= 0.41)
        s_norm = np.where(syst, (phi - 0.07) / 0.34, 0.0)
        v = -430.0 * np.where(syst, np.sin(np.pi * s_norm) ** 1.15, 0.0)
        return v, 0.92  # Espectro relleno (CW / turbulencia)
    else:  # MITRAL_TDI (ondas s', e', a' de baja velocidad miocardica)
        s_prime = 9.5 * np.exp(-((phi - 0.19) / 0.075) ** 2)
        e_prime = -11.8 * np.exp(-((phi - 0.53) / 0.055) ** 2)
        a_prime = -8.2 * np.exp(-((phi - 0.90) / 0.045) ** 2)
        return s_prime + e_prime + a_prime, 0.08


def synthesize_doppler_iq_and_stft(
    profile_type: str = "LVOT_PW",
    duration_sec: float = 3.2,
    f0_mhz: float = 2.5,
    prf_hz: float = 4500.0,
    true_angle_deg: float = 15.0,
    user_angle_deg: float = 15.0,
    sv_gate_mm: float = 2.5,
    wall_filter_hz: float = 140.0,
    baseline_shift_norm: float = 0.0,  # -0.45 a +0.45
    mode_cw: bool = False,
) -> Dict[str, np.ndarray]:
    if mode_cw:
        prf_hz = 32000.0  # Sin limite de Nyquist practico

    n_samples = int(duration_sec * prf_hz)
    t = np.arange(n_samples) / prf_hz
    v_peak_cms, base_broadening = velocity_profile_cms(profile_type, t)

    # Ensanchamiento espectral fisico al abrir el Gate (SV de 1.5 mm -> estrecho; 12 mm -> relleno)
    gate_broadening = np.clip(base_broadening + (sv_gate_mm - 2.0) * 0.065, 0.06, 0.98)
    if mode_cw:
        gate_broadening = 0.98

    n_scatterers = 26
    rng = np.random.default_rng(101)
    iq = np.zeros(n_samples, dtype=np.complex128)
    f0_hz = f0_mhz * 1e6
    cos_true = np.cos(np.deg2rad(true_angle_deg))

    # Suma coherente de paquetes de eritrocitos con modulacion lenta de speckle temporal
    lamina_ratios = np.linspace(1.0 - gate_broadening, 1.0, n_scatterers)
    for r_lam in lamina_ratios:
        v_lam_ms = (v_peak_cms * r_lam) / 100.0
        fd_inst = (2.0 * f0_hz * v_lam_ms * cos_true) / 1540.0
        phase = np.cumsum(2.0 * np.pi * fd_inst / prf_hz) + rng.uniform(0, 2 * np.pi)
        # Envolvente estocastica de transito por el haz (da el grano real del espectro y el chuf-chuf)
        env = gaussian_filter1d_simple(rng.standard_normal(n_samples), sigma=int(0.008 * prf_hz))
        iq += env * np.exp(1j * phase)

    # Ruido termico de fondo + clic valvular breve
    iq += 0.045 * (rng.standard_normal(n_samples) + 1j * rng.standard_normal(n_samples))

    # Filtro de Pared pasa-altos digital (omitido en TDI)
    if profile_type != "MITRAL_TDI" and wall_filter_hz > 15.0:
        nyq = 0.5 * prf_hz
        wn = min(wall_filter_hz / nyq, 0.45)
        b_wf, a_wf = butter(3, wn, btype="highpass")
        iq_filt = lfilter(b_wf, a_wf, iq)
    else:
        iq_filt = iq

    # STFT con ventana de Hann y desplazamiento circular de Baseline
    n_fft = 256 if not mode_cw else 512
    hop = max(8, int(0.010 * prf_hz))
    win = np.hanning(n_fft)
    n_frames = (n_samples - n_fft) // hop
    spec_db = np.zeros((n_fft, n_frames), dtype=np.float32)

    bin_shift = int(round(baseline_shift_norm * n_fft))
    for m in range(n_frames):
        seg = iq_filt[m * hop:m * hop + n_fft] * win
        fft_col = np.fft.fftshift(np.fft.fft(seg))
        fft_shifted = np.roll(fft_col, bin_shift)
        psd = 10.0 * np.log10(np.abs(fft_shifted) ** 2 + 1e-7)
        spec_db[:, m] = psd

    # Escala vertical de velocidades corregida por el cursor de angulo del usuario
    freqs_base = np.linspace(-0.5 * prf_hz, 0.5 * prf_hz, n_fft) - baseline_shift_norm * prf_hz
    cos_user = max(np.cos(np.deg2rad(user_angle_deg)), 0.15)
    vel_axis_cms = (freqs_base * 154000.0) / (2.0 * f0_hz * cos_user)

    # Normalizacion visual a 8 bits (Rango dinamico espectral 50 dB)
    peak_db = np.percentile(spec_db, 99.5)
    spec_img = np.clip(((spec_db - (peak_db - 48.0)) / 48.0) * 255.0, 0, 255)

    # Auto Trace automatico (envolvente maxima instantanea)
    t_frames = (np.arange(n_frames) * hop + n_fft / 2) / prf_hz
    auto_trace_cms = np.zeros(n_frames)
    thresh = 82.0
    for m in range(n_frames):
        col = spec_img[:, m]
        active_bins = np.where(col > thresh)[0]
        if len(active_bins) > 2:
            v_candidates = vel_axis_cms[active_bins]
            idx_ext = np.argmax(np.abs(v_candidates))
            auto_trace_cms[m] = v_candidates[idx_ext]

    # Sintesis de Audio Doppler Estereo por Separacion Direccional de Hilbert (44.1 kHz)
    i_sig = np.real(iq_filt)
    q_sig = np.imag(iq_filt)
    q_hilb = np.imag(hilbert(q_sig))
    forward_ch = 0.5 * (i_sig - q_hilb)
    reverse_ch = 0.5 * (i_sig + q_hilb)

    target_fs = 44100
    up = target_fs // 100
    down = max(1, int(round(prf_hz / 100)))
    fwd_44k = resample_poly(forward_ch, up, down)
    rev_44k = resample_poly(reverse_ch, up, down)
    stereo = np.column_stack([rev_44k, fwd_44k])
    stereo /= max(np.max(np.abs(stereo)), 1e-6)
    stereo_int16 = (stereo * 28000).astype(np.int16)

    return {
        "spec_img": np.flipud(spec_img),  # Velocidades positivas arriba en pantalla
        "t_frames": t_frames,
        "vel_min_cms": vel_axis_cms[0],
        "vel_max_cms": vel_axis_cms[-1],
        "auto_trace_cms": auto_trace_cms,
        "stereo_wav_44k": stereo_int16,
    }


def gaussian_filter1d_simple(x: np.ndarray, sigma: int) -> np.ndarray:
    sigma = max(sigma, 2)
    k_size = 6 * sigma + 1
    grid = np.arange(k_size) - (k_size // 2)
    kernel = np.exp(-0.5 * (grid / sigma) ** 2)
    kernel /= np.sum(kernel)
    return np.convolve(x, kernel, mode="same")


if __name__ == "__main__":
    out = synthesize_doppler_iq_and_stft("CAROTID_PW", prf_hz=4500.0, true_angle_deg=60.0, user_angle_deg=60.0)
    wavfile.write("doppler_carotida_mindray_te7.wav", 44100, out["stereo_wav_44k"])

    plt.figure(figsize=(9, 4.5), facecolor="#0E1116")
    plt.imshow(
        out["spec_img"],
        cmap="gray",
        aspect="auto",
        extent=[out["t_frames"][0], out["t_frames"][-1], out["vel_min_cms"], out["vel_max_cms"]],
    )
    plt.plot(out["t_frames"], out["auto_trace_cms"], color="#00E5FF", linewidth=1.6, label="Auto Trace (VPS/VFD)")
    plt.axhline(0.0, color="#FFD600", linewidth=1.0)
    plt.title("Mindray TE7 PW Spectral Doppler + Auto Trace (Audio WAV Exportado)", color="#F5F8FA")
    plt.xlabel("Tiempo (s)", color="#C8D6E5")
    plt.ylabel("Velocidad (cm/s)", color="#C8D6E5")
    plt.tick_params(colors="#C8D6E5")
    plt.legend(loc="upper right")
    plt.tight_layout()
    plt.show()
