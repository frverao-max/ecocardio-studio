"""
SCRIPT A: SIMULADOR BIOMECANICO DE ACCESO VASCULAR, COMPRESION (TVP) E iNeedle+
Simula paquete Yugular Interna + Carotida Comun + Musculo ECM con sonda L12-4s (10 MHz)
Requiere: pip install numpy scipy matplotlib
"""

import numpy as np
from scipy.ndimage import gaussian_filter
import matplotlib.pyplot as plt


def simulate_vascular_frame(
    probe_pressure_mmhg: float = 0.0,
    dvt_thrombus_fraction: float = 0.0,
    needle_inserted: bool = True,
    needle_angle_deg: float = 42.0,
    ineedle_plus_on: bool = False,
    nx: int = 320,
    nz: int = 260,
    width_cm: float = 4.0,
    depth_cm: float = 3.2,
) -> np.ndarray:
    x = np.linspace(0.0, width_cm, nx)[None, :]
    z = np.linspace(0.0, depth_cm, nz)[:, None]
    rng = np.random.default_rng(7)

    # 1. Campo de deformacion vertical por compresion extrinseca de la sonda
    comp_norm = np.clip(probe_pressure_mmhg / 85.0, 0.0, 1.0)
    z_tissue = z / (1.0 - 0.26 * comp_norm * np.exp(-z / 2.2))

    # Speckle Rayleigh base de alta frecuencia (10 MHz)
    sp_i = gaussian_filter(rng.standard_normal((nz, nx)), sigma=(0.9, 1.3))
    sp_q = gaussian_filter(rng.standard_normal((nz, nx)), sigma=(0.9, 1.3))
    speckle = np.sqrt(sp_i ** 2 + sp_q ** 2)
    speckle /= np.mean(speckle)

    # 2. Tejido subcutaneo y Musculo Esternocleidomastoideo (ECM)
    img = 0.26 * speckle * (0.7 + 0.3 * np.sin(z_tissue * 24.0) ** 2)
    # Fascias cervicales superficial y profunda del ECM
    z_fascia_sup = 0.42 * (1.0 - 0.30 * comp_norm)
    z_fascia_deep = 1.18 * (1.0 - 0.25 * comp_norm)
    img += 1.15 * np.exp(-((z - z_fascia_sup) / 0.035) ** 2)
    img += 1.05 * np.exp(-((z - z_fascia_deep) / 0.040) ** 2)

    # 3. Arteria Carotida Comun (posteromedial, P_int = 95 mmHg -> resiste compresion)
    xc_art, zc_art = 2.55, 1.85 * (1.0 - 0.16 * comp_norm)
    r0_art = 0.38
    p_ext_art = probe_pressure_mmhg / (1.0 + (zc_art / 2.0) ** 1.6)
    k_art = np.clip(0.5 + 0.5 * np.tanh((95.0 - p_ext_art + 10.0) / 28.0), 0.35, 1.0)
    b_art = max(0.08, r0_art * k_art)
    a_art = r0_art * (2.0 - k_art)

    ell_art = np.sqrt(((x - xc_art) / a_art) ** 2 + ((z - zc_art) / b_art) ** 2)
    in_art = ell_art < 0.96
    # Pared arterial gruesa + complejo intima-media brillante a 90 grados (arriba y abajo)
    cos_wall_art = np.abs((z - zc_art) / (b_art * np.maximum(ell_art, 1e-3)))
    art_wall = np.exp(-((ell_art - 1.0) * r0_art / 0.042) ** 2) * (0.35 + 1.55 * (cos_wall_art ** 4))
    img = np.where(in_art, 0.012 * speckle, img) + art_wall

    # 4. Vena Yugular Interna (anterolateral, P_int = 8 mmHg -> colapsa salvo TVP)
    xc_vein, zc_vein = 1.62, 1.48 * (1.0 - 0.22 * comp_norm)
    r0_vein = 0.54 * (1.15 if dvt_thrombus_fraction > 0 else 1.0)
    p_ext_vein = probe_pressure_mmhg / (1.0 + (zc_vein / 2.0) ** 1.6)
    p_tm_vein = 8.0 - p_ext_vein

    k_free = np.clip(0.5 + 0.5 * np.tanh((p_tm_vein + 2.0) / 4.2), 0.02, 1.0)
    k_vein = max(k_free, dvt_thrombus_fraction * 0.82)
    b_vein = r0_vein * k_vein
    a_vein = r0_vein * (1.57 - 0.57 * k_vein)

    if b_vein > 0.025:
        ell_vein = np.sqrt(((x - xc_vein) / a_vein) ** 2 + ((z - zc_vein) / b_vein) ** 2)
        in_vein = ell_vein < 0.97
        cos_wall_vein = np.abs((z - zc_vein) / (b_vein * np.maximum(ell_vein, 1e-3)))
        vein_wall = np.exp(-((ell_vein - 1.0) * r0_vein / 0.030) ** 2) * (0.25 + 1.15 * (cos_wall_vein ** 4))
        thrombus_echo = (0.010 + 0.16 * dvt_thrombus_fraction) * speckle
        img = np.where(in_vein, thrombus_echo, img) + vein_wall
    else:
        # Coaptacion completa pared-con-pared: linea horizontal fina ecogenica
        coapt_line = (np.abs(x - xc_vein) < a_vein) * np.exp(-((z - zc_vein) / 0.028) ** 2)
        img += 1.20 * coapt_line

    # 5. Fisica metalica de Aguja En Plano (In-Plane) + Algoritmo Mindray iNeedle+
    if needle_inserted:
        rad = np.deg2rad(needle_angle_deg)
        x0_n, z0_n = 0.25, 0.10
        needle_len = 1.95
        x_tip = x0_n + needle_len * np.cos(rad)
        z_tip = z0_n + needle_len * np.sin(rad)

        # Proyeccion de cada pixel sobre el segmento de la aguja
        dx_n, dz_n = x_tip - x0_n, z_tip - z0_n
        seg_len_sq = dx_n ** 2 + dz_n ** 2
        t_proj = np.clip(((x - x0_n) * dx_n + (z - z0_n) * dz_n) / seg_len_sq, 0.0, 1.0)
        dist_shaft = np.sqrt((x - (x0_n + t_proj * dx_n)) ** 2 + (z - (z0_n + t_proj * dz_n)) ** 2)
        dist_tip = np.sqrt((x - x_tip) ** 2 + (z - z_tip) ** 2)

        # Haz convencional a 0 grados vs Haz deflactado iNeedle+ a +40 grados
        beam_steer_deg = 40.0 if ineedle_plus_on else 0.0
        shaft_vis = 0.06 + 0.94 * np.exp(-((needle_angle_deg - beam_steer_deg) / 11.5) ** 2)

        shaft_echo = 3.2 * shaft_vis * np.exp(-(dist_shaft / 0.032) ** 2) * (t_proj < 0.98)
        # El bisel de la punta difracta en 360 grados (siempre brillante) + cola de reverberacion corta
        tip_echo = 3.6 * np.exp(-(dist_tip / 0.052) ** 2)
        reverb_tail = 0.85 * shaft_vis * np.exp(-(dist_shaft / 0.04) ** 2) * (z > (z0_n + t_proj * dz_n)) * np.exp(-((z - (z0_n + t_proj * dz_n)) / 0.22))
        img = np.maximum(img, shaft_echo + tip_echo) + reverb_tail

    # Compresion logaritmica 55 dB estilo Mindray Vascular
    tgc = 0.90 + 0.45 * (z / depth_cm)
    img_db = 20.0 * np.log10(np.maximum(img * tgc, 1e-4) / 2.8)
    return np.clip(((img_db + 55.0) / 55.0) * 255.0, 0, 255).astype(np.uint8)


if __name__ == "__main__":
    fig, axes = plt.subplots(2, 2, figsize=(11, 8), facecolor="#0E1116")
    configs = [
        ("1. Sin Compresion | iNeedle+ OFF (Aguja 42° perdida)", 0.0, 0.0, True, False),
        ("2. Sin Compresion | iNeedle+ ON (+40° Eje Rescatado)", 0.0, 0.0, True, True),
        ("3. Compresion 35 mmHg | Yugular Sana Colapsada", 35.0, 0.0, False, False),
        ("4. Compresion 45 mmHg | TVP Aguda Incompresible", 45.0, 0.88, False, False),
    ]
    for ax, (title, p_mmhg, dvt, ndl, indl) in zip(axes.flat, configs):
        frame = simulate_vascular_frame(p_mmhg, dvt, ndl, 42.0, indl)
        ax.imshow(frame, cmap="gray", vmin=0, vmax=255, extent=[0, 4.0, 3.2, 0])
        ax.set_title(title, color="#F5F8FA", fontsize=9.5, fontweight="bold")
        ax.set_xlabel("Ancho (cm)", color="#C8D6E5")
        ax.set_ylabel("Prof. (cm)", color="#C8D6E5")
        ax.tick_params(colors="#C8D6E5")
    plt.tight_layout()
    plt.show()
