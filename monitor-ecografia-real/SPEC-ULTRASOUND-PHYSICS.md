# Especificación Física y Clínica — `monitor-ecografia-real/`

> Documento técnico de referencia para el motor de ecografía B-Mode y Color Doppler en tiempo real. Diseñado para docencia clínica real (ecografía vascular, musculoesquelética, pulmonar y ecocardiografía transtorácica).

---

## 1. Pipeline Acústico Real (7 Etapas)

1. **Transductor (`TRANSDUCER_PROFILES`):**
   - **Linear (10–12 MHz, $f_0 = 11\text{ MHz}$):** $\lambda = c/f_0 \approx 0.14\text{ mm}$, huella recta, rayos paralelos, máxima resolución superficial ($0.28\text{ mm}$ axial). En cortes de brazo derecho aprovecha todo el ancho útil del monitor con relación 1:1 isótropa.
   - **Curvilinear (3.5 MHz):** $\lambda \approx 0.44\text{ mm}$, rayos divergentes desde arco convexo, penetración abdominal/subcostal ($8\text{–}24\text{ cm}$).
   - **Phased Array (2.5 MHz):** $\lambda \approx 0.62\text{ mm}$, huella compacta intercostal ($1.7\text{ cm}$), sector en abanico de $82^\circ$ para ecocardiografía transtorácica.
2. **Pulso y PSF dependiente de `Focus`:**
   - Velocidad media en tejido blando: $c = 1540\text{ m/s}$ ($0.154\text{ cm}/\mu\text{s}$).
   - Resolución axial: $\Delta z = \frac{n \cdot \lambda}{2}$ (constante con profundidad).
   - Resolución lateral (PSF): mínima en la zona focal $z_{\text{focus}}$ y divergente en campo cercano y lejano:
     $$\sigma_x(z) = \sigma_{x,0}\sqrt{1 + \left(\frac{z - z_{\text{focus}}}{z_R}\right)^2}$$
   - El deslizador `Focus` (y el marcador interactivo `◁` en la regla de profundidad) desplaza físicamente la zona de máxima nitidez y concentración de energía del haz.
3. **Impedancias Acústicas Reales ($Z = \rho c$, MRayl) y Atenuación ($\alpha$, $\text{dB/(cm}\cdot\text{MHz)}$):**

| Tejido / Estructura | $Z$ (MRayl) | $\alpha$ (dB/cm·MHz) | Backscatter $\beta$ | Anisotropía | Ecotextura clínica |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Sangre / Luz vascular | 1.61 | 0.18 | 0.02 | 0.00 | Anecoica negra + refuerzo posterior |
| Grasa subcutánea | 1.38 | 0.63 | 0.32 | 0.08 | Lóbulos hipoecoicos + septos fibrosos curvos |
| Músculo esquelético | 1.70 | 1.09 | 0.30 | 0.55 | «Cielo estrellado» en eje corto · fibrilar en eje largo ($90^\circ$) |
| Tendón (bíceps, flexores) | 1.78 | 1.45 | 0.88 | 0.92 | Hiperecoico fibrilar denso · caída marcada con `Tilt` |
| Nervio periférico | 1.66 | 0.90 | 0.74 | 0.45 | «Panal de abeja» (fascículos hipoecoicos + epineuro brillante) |
| Pared vascular (íntima-media) | 1.74 | 0.80 | 0.84 | 0.20 | Doble interfaz especular anterior/posterior |
| Fascia / Pericardio / Diafragma | 1.82 | 1.10 | 0.92 | 0.30 | Línea especular muy hiperecoica |
| Hígado / Parénquima | 1.65 | 0.70 | 0.52 | 0.05 | Speckle homogéneo de grano medio |
| Miocardio | 1.68 | 0.85 | 0.56 | 0.28 | Granular medio con endocardio especular |
| Hueso cortical (húmero/radio/cúbito/costillas) | 7.80 | 15.0 | 0.99 | 0.10 | Cortical blanca cegadora + sombra acústica negra |
| Aire / Pleura pulmonar | 0.0004 | 40.0 | 0.99 | 0.05 | Línea pleural brillante + líneas A (reverberación) + sombra sucia |

4. **Artefactos Físicos Reales:**
   - **Reflexión especular tipo Fresnel:** $R_0 = \left(\frac{Z_2 - Z_1}{Z_2 + Z_1}\right)^2$, modulada por incidencia $\cos^p(\theta)$.
   - **Sombra lateral de borde (Edge Shadowing):** atenuación por refracción tangencial en bordes laterales de vasos/cavidades ($|\cos\theta| < 0.32$).
   - **Refuerzo acústico posterior:** menor atenuación dentro de sangre/fluido ($\alpha = 0.18$ vs. $0.85\text{–}1.09$ del tejido adyacente) deja mayor energía remanente detrás del vaso.
   - **Sombra acústica ósea real:** reflexión cortical masiva + absorción total detrás de húmero, radio, cúbito, costillas y esternón.
   - **Reverberaciones pleurales (Líneas A):** ecos horizontales repetidos en múltiplos enteros ($2d, 3d, 4d$) de la distancia piel-pleura con decaimiento exponencial.
   - **Anisotropía real por `Tilt`:** caída de ecogenicidad de tendones ($\sigma_\theta \approx 9.5^\circ$), nervios ($\sigma_\theta \approx 22^\circ$) y músculo al angular el haz fuera de la perpendicularidad.
5. **Envolvente RF + Speckle de Rayleigh coherente al PSF:**
   - Interferencia constructiva/destructiva de dispersores sub-longitud de onda modelada con distribución de Rayleigh ($A = \sqrt{X^2 + Y^2}$, $X,Y \sim \mathcal{N}(0,1)$), muestreada en el dominio de rayos `(ray, sample)` de forma coherente al tamaño de celda PSF de cada transductor.
6. **TGC de 3 bandas + Compresión Logarítmica (`Dynamic Range dB`):**
   - Compensación de ganancia por tiempo (*Near / Mid / Far*) con interpolación suave Hermite para contrarrestar la atenuación exponencial $2\alpha f z$.
   - Compresión logarítmica real en decibelios:
     $$L_{\text{dB}} = 20\log_{10}(\max(\epsilon, E_{\text{RF}} \cdot G_{\text{total}}))$$
     mapeada al rango dinámico seleccionable (`35–80 dB`): menor rango = alto contraste duro; mayor rango = escala de grises amplia y suave.
7. **Conversión de Escaneo, Mapas Chroma/Tint y Color Doppler BART:**
   - Reconstrucción bilineal del plano de rayos hacia píxeles cartesianos.
   - 4 mapas clínicos LUT de 256 entradas: **Gray** (clásico), **Ámbar/Sepia**, **Ice Blue** y **Vascular Gold**.
   - **Color Doppler BART (*Blue Away, Red Toward*):**
     - **Arterias:** flujo pulsátil sincronizado con `cyclePhase` / `pulse01` con **aliasing sistólico** (núcleo rojo $\rightarrow$ amarillo brillante $\rightarrow$ mosaico cian/azul en pico sistólico) y resistencia a `Compress`.
     - **Venas:** flujo continuo/fásico de baja velocidad en azul que se debilita y **se apaga por completo** al colapsar la vena con `Compress`.
