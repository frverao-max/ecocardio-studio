# `monitor-ecografia-real/python-labs/` — Laboratorios Científicos Ejecutables en Python

Scripts independientes extraídos de `../docs/05-VASCULAR-AGUJA-DOPPLER-ESPECTRAL-Y-AUDIO.md` para validar matemáticamente la física vascular, de aguja metálica y Doppler espectral + audio estéreo antes y durante su integración en el simulador web.

## Scripts incluidos

1. **`simulador_vascular_compresion_ineedle.py`**
   - Simula un corte de paquete Yugular Interna + Carótida Común + ECM.
   - Modela compresión transmural progresiva (`0 a 60 mmHg`) colapsando vena normal frente a TVP incompresible.
   - Compara aguja metálica a `42 grados` en Modo B convencional (caña casi invisible + difracción de punta + *tenting*) frente a deflexión electrónica **`iNeedle+`**.

2. **`motor_doppler_pw_fft_audio.py`**
   - Sintetiza señales complejas en cuadratura `I(t) + j Q(t)` para 4 perfiles clínicos (TSVI laminar, arteria periférica/carótida, jet estenótico con aliasing PW vs CW y PW-TDI anular).
   - Aplica filtro de pared, STFT con ventana de Hann, `Auto Trace` (`VPS`, `VFD`, `VTI`, `IR`, `IP`, `4V^2`) y exporta audio Doppler estéreo `.wav`.

## Ejecución rápida (en tu PC con Python 3 + NumPy/SciPy/Matplotlib)

```bash
pip install numpy scipy matplotlib
python3 simulador_vascular_compresion_ineedle.py
python3 motor_doppler_pw_fft_audio.py
```
