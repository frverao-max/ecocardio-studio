# Auditoría de Fuentes · Mano y Extremidad Superior (`F1-M-FUENTES`)

Auditoría rigurosa de **cada valor numérico** presente en:
- `objetos/mano-biomecanica/anatomia-y-rom.mjs` (`SEGMENT_LENGTHS_CM`, `JOINT_ROM_SPECS`, `GRIP_PROFILES`)
- `objetos/mano-biomecanica/cinematica-mano.mjs` (acople `DIP ≈ 0.67 · PIP`, rotación conjunta CMC, arco palmar, semáforo ergonómico `evaluateHandErgonomics` y ganancias de mapeo maniobra→articulación en `solveHandCoupledToTransducer`)

**Criterio de verificación:**
- Todas las citas fueron consultadas directamente en **PubMed / PMC (NCBI E-utilities XML)** durante esta sesión.
- **CONFIRMADO:** el valor del código coincide con el valor o rango reportado por la fuente verificada.
- **DIFERENTE:** la fuente verificada reporta un valor o umbral claramente distinto al actual en el código.
- **SIN FUENTE:** constante heurística/geométrica del simulador o parámetro sin tabla numérica verificada en PubMed durante esta auditoría.
- **Nota:** ningún valor en el código fue modificado en este paso. Las correcciones de valores `DIFERENTE` quedan pendientes de decisión de la autora antes de `F1-M01..M05`.

---

## 1. Antropometría de segmentos (`SEGMENT_LENGTHS_CM`)

| Parámetro / Ubicación | Valor en código | Fuente verificada (Autor, Año, Revista, PMID, DOI) y valor | Veredicto |
|---|---|---|---|
| `humerus` (`anatomia-y-rom.mjs:11`) | `29.5 cm` (default `"promedio"`) · `32.21 cm` (perfil `"hombre"`) | Quddusi S et al., 2026, *Cureus*, PMID `42666922`, DOI `10.7759/cureus.113588` (n=500 varones adultos del sur de India, 20–35 años, estatura media `173.5 cm`, cinta métrica percutánea lado derecho): húmero der. `32.21 ± 2.37 cm`. Perfil `"promedio"` conservado por defecto; `"hombre"` añadido. | CORREGIDO |
| `ulna` (`anatomia-y-rom.mjs:12`) | `25.5 cm` (default `"promedio"`) · `27.78 cm` (perfil `"hombre"`) | Quddusi S et al., 2026, *Cureus*, PMID `42666922`, DOI `10.7759/cureus.113588`: cúbito der. `27.78 ± 1.75 cm`. Perfil `"promedio"` conservado por defecto; `"hombre"` añadido. | CORREGIDO |
| `radius` (`anatomia-y-rom.mjs:13`) | `24.4 cm` (default `"promedio"`) · `26.57 cm` (perfil `"hombre"`) | Quddusi S et al., 2026, *Cureus*, PMID `42666922`, DOI `10.7759/cureus.113588`: radio der. `26.57 ± 1.68 cm`. Perfil `"promedio"` conservado por defecto; `"hombre"` añadido. | CORREGIDO |
| `forearmInterosseousHalfGap` (`anatomia-y-rom.mjs:14`) | `1.45 cm` | Sin tabla numérica anatómica verificada en PubMed para semiancho interóseo radio-cúbito en posición neutra. | SIN FUENTE |
| `wristCarpiLen` (`anatomia-y-rom.mjs:15`) | `2.6 cm` | Sin tabla numérica verificada en PubMed para longitud aislada del bloque carpiano. | SIN FUENTE |
| `palmWidth` (`anatomia-y-rom.mjs:16`) | `8.2 cm` | Hussein HAM y Mohamed OI, 2025, *Sci Rep*, PMID `40987759`, DOI `10.1038/s41598-025-15447-1` (n=300 adultos): ancho de mano (`Hand B`) `8.28 ± 0.85 cm` (malayos) a `8.70 ± 0.74 cm` (egipcios); mujeres `7.54–8.13 cm`, varones `8.75–9.73 cm`. `8.2 cm` cae dentro del rango adulto mixto. | CONFIRMADO |
| Comentario cabecera: longitud total mano (`anatomia-y-rom.mjs:6`) | `≈ 18.5 cm` | Hussein HAM y Mohamed OI, 2025, *Sci Rep*, PMID `40987759`, DOI `10.1038/s41598-025-15447-1`: longitud de mano (`Hand L`) `17.88 ± 1.23 cm` (malayos), `18.37 ± 1.71 cm` (árabes), `18.85 ± 1.61 cm` (egipcios). | CONFIRMADO |
| `palmThickness` (`anatomia-y-rom.mjs:17`) | `2.2 cm` | Sin tabla numérica verificada en PubMed para espesor palmar medio adulto. | SIN FUENTE |
| `fingers.thumb.metacarpal / proximal / distal` (`anatomia-y-rom.mjs:24-27`) | `4.5 / 3.1 / 2.3 cm` (`middle: 0.0`) | Hussein HAM y Mohamed OI, 2025, *Sci Rep*, PMID `40987759`, solo mide falanges *superficiales* externas (`proximal` `2.82–3.31 cm`, `distal` `3.26–3.57 cm`, no óseas/radiográficas ni metacarpiano 1). No se halló tabla radiográfica ósea completa de los 19 huesos en los XML verificados. *(El dato `middle = 0.0` es anatómico: el pulgar tiene 2 falanges).* | SIN FUENTE |
| `fingers.index.metacarpal / proximal / middle / distal` (`anatomia-y-rom.mjs:33-36`) | `6.7 / 4.0 / 2.4 / 1.8 cm` | Sin tabla radiográfica ósea verificada en PubMed para las longitudes absolutas de metacarpiano 2 y falanges óseas del índice (Hussein 2025, PMID `40987759`, mide segmentos externos de piel: distal `2.52–2.67`, media `2.22–2.37`, proximal `2.24–2.54 cm`). | SIN FUENTE |
| `fingers.middle.metacarpal / proximal / middle / distal` (`anatomia-y-rom.mjs:42-45`) | `6.5 / 4.4 / 2.7 / 1.9 cm` | Sin tabla radiográfica ósea verificada en PubMed para metacarpiano 3 y falanges óseas del dedo medio. | SIN FUENTE |
| `fingers.ring.metacarpal / proximal / middle / distal` (`anatomia-y-rom.mjs:51-54`) | `5.9 / 4.1 / 2.5 / 1.8 cm` | Sin tabla radiográfica ósea verificada en PubMed para metacarpiano 4 y falanges óseas del anular. | SIN FUENTE |
| `fingers.pinky.metacarpal / proximal / middle / distal` (`anatomia-y-rom.mjs:60-63`) | `5.3 / 3.3 / 1.9 / 1.6 cm` | Sin tabla radiográfica ósea verificada en PubMed para metacarpiano 5 y falanges óseas del meñique. | SIN FUENTE |
| `fingers.*.cmcOffset` (D1–D5) (`anatomia-y-rom.mjs:23,32,41,50,59`) | Vectores `[x, y, z]` en cm | Coordenadas locales de modelado geométrico del carpo; sin tabla anatómica estándar en PubMed. | SIN FUENTE |
| `fingers.*.radii` (D1–D5) (`anatomia-y-rom.mjs:28,37,46,55,64`) | Radios `0.30–0.68 cm` | Radios cilíndricos de visualización 3D de falanges/metacarpianos; sin tabla antropométrica verificada. | SIN FUENTE |

---

## 2. Rangos articulares fisiológicos y zonas ergonómicas (`JOINT_ROM_SPECS`)

| Parámetro / Ubicación | Valor en código | Fuente verificada (Autor, Año, Revista, PMID, DOI) y valor | Veredicto |
|---|---|---|---|
| `shoulderFlexExt.max` (flexión) (`anatomia-y-rom.mjs:79`) | `165°` | Gill TK et al., 2020, *BMC Musculoskelet Disord*, PMID `33046038`, DOI `10.1186/s12891-020-03665-9` (n=2,404): media activa `157.1°–161.5°` (20–24 años hasta `170.8°`, rango `0–180°`). Coherente con la media adulta. | CONFIRMADO |
| `shoulderFlexExt.min` (extensión) (`anatomia-y-rom.mjs:78`) | `-45°` | Meng Q et al., 2019, *Biomed Res Int*, PMID `31976331`, DOI `10.1155/2019/9627438`: extensión máxima hombro sentado `46.78° ± 1.20°` (valor objetivo `45°`). | CONFIRMADO |
| `shoulderFlexExt.safe/caution` (`anatomia-y-rom.mjs:80-83`) | safe `[-10°, 35°]`, caution `[-20°, 55°]` | Sin umbral exacto específico de ecografistas verificado en PubMed (Winder 2025, PMID `41156287`, referencia RULA global de McAtamney & Corlett 1993, PMID `15676903`, cuyos tramos exactos de hombro no figuran en el abstract/tabla extraídos). | SIN FUENTE |
| `shoulderAbdAdd.max` (abducción) (`anatomia-y-rom.mjs`) | `165°` → `150°` | Gill TK et al., 2020, *BMC Musculoskelet Disord*, PMID `33046038`, DOI `10.1186/s12891-020-03665-9` (n=2,404): media activa global `147.7°–151.5°`. Corregido a `150°`. | CORREGIDO |
| `shoulderAbdAdd.min` (aducción) (`anatomia-y-rom.mjs:88`) | `-10°` | Sin referencia normativa exacta verificada en PubMed para aducción glenohumeral en el plano coronal. | SIN FUENTE |
| `shoulderAbdAdd.safeMax` (`anatomia-y-rom.mjs:91`) | `30°` | Coffin CT, 2012, *Work*, PMID `22523026`, DOI `10.3233/WOR-2012-1431`: reducir la abducción de brazo a `≤ 30°` disminuye activación muscular y fatiga (postura ideal para ecografistas). | CONFIRMADO |
| `shoulderAbdAdd.safeMin / caution` (`anatomia-y-rom.mjs:90,92-93`) | safeMin `0°`, caution `[-5°, 45°]` | Sin corte numérico específico validado para `45°` en ecografistas en los PMID verificados. | SIN FUENTE |
| `shoulderRot.max` (rot. ext.) (`anatomia-y-rom.mjs`) | `80°` → `60°` (`min: -80°` sin cambio) | Gill TK et al., 2020, *BMC Musculoskelet Disord*, PMID `33046038`, DOI `10.1186/s12891-020-03665-9`: rotación externa media activa `55.0°–60.9°`. Corregido `max` a `60°`. | CORREGIDO |
| `shoulderRot.safe/caution` (`anatomia-y-rom.mjs:100-103`) | safe `[-35°, 35°]`, caution `[-55°, 55°]` | Sin umbral numérico ergonómico verificado en PubMed para rotación de hombro en ecografistas. | SIN FUENTE |
| `elbowFlex.min / max` (`anatomia-y-rom.mjs:108-109`) | `[0°, 145°]` | Morrey BF et al., 1981, *J Bone Joint Surg Am*, PMID `7240327` (n=33): arco funcional `30°–130°`, máximo AVD (occipucio) `~140°`; Soucie JM et al., 2011, *Haemophilia*, PMID `21070485`, DOI `10.1111/j.1365-2516.2010.02399.x` (tabla pasiva CDC no disponible en abstract). `0°–145°` concuerda con la excursión fisiológica clásica referida por Morrey 1981. | CONFIRMADO |
| `elbowFlex.safe/caution` (`anatomia-y-rom.mjs:110-113`) | safe `[65°, 115°]`, caution `[40°, 130°]` | Sin umbral específico verificado en PubMed para ecografistas en los artículos recuperados (solo la recomendación cualitativa de postura cercana a `90°`). | SIN FUENTE |
| `forearmPronoSup.min / max` (`anatomia-y-rom.mjs`) | `[-85°, 85°]` (sin cambio) | Meng Q et al., 2019, *Biomed Res Int*, PMID `31976331`: pronación `82.05°`, supinación `58.51°` (medición sentado en silla de ruedas — **fuente débil**, no modificada por decisión de la autora). | PENDIENTE DE VERIFICAR (fuente débil) |
| `forearmPronoSup.safe/caution` (`anatomia-y-rom.mjs:120-123`) | safe `[-55°, 45°]`, caution `[-72°, 65°]` | Morrey BF et al., 1981, PMID `7240327`, describe `±50°` como arco *funcional* para AVD, pero no define umbrales de lesión WRMSD en ecografistas para `-55° / -72° / 45° / 65°`. | SIN FUENTE |
| `wristFlexExt.min` (extensión) (`anatomia-y-rom.mjs:128`) | `-70°` | Fan S et al., 2019, *J Hand Microsurg*, PMID `31413492`, DOI `10.1055/s-0038-1676134` (n=30): extensión activa `64.6°–69°` (según posición de antebrazo). Ryu JY et al., 1991, PMID `1861019`: máx. AVD `60°`. | CONFIRMADO |
| `wristFlexExt.max` (flexión) (`anatomia-y-rom.mjs:129`) | `80°` | Fan S et al., 2019, *J Hand Microsurg*, PMID `31413492`, DOI `10.1055/s-0038-1676134` (n=30): flexión activa `72.3°–79°` (neutro/pronación). Ryu JY et al., 1991, PMID `1861019`: máx. AVD `54°`. | CONFIRMADO |
| `wristFlexExt.safe` (`anatomia-y-rom.mjs`) | `[-15°, 15°]` → `[-26.6°, 37.7°]` | Keir PJ et al., 2007, *Hum Factors*, PMID `17315846`, DOI `10.1518/001872007779598127` (n=37): umbral percentil 25 para `25 mmHg` (`26.6°` ext / `37.7°` flex). | CORREGIDO |
| `wristFlexExt.caution` (`anatomia-y-rom.mjs`) | `[-28°, 28°]` → `[-32.7°, 48.6°]` | Keir PJ et al., 2007, *Hum Factors*, PMID `17315846`, DOI `10.1518/001872007779598127`: umbral percentil 25 para `30 mmHg` (`32.7°` ext / `48.6°` flex). | CORREGIDO |
| `wristRadUln.min` (desv. radial) (`anatomia-y-rom.mjs:138`) | `-20°` | Ryu JY et al., 1991, *J Hand Surg Am*, PMID `1861019`, DOI `10.1016/0363-5023(91)90006-w` (n=40): desviación radial funcional máx. AVD `17°`. Meng Q et al., 2019, PMID `31976331`: `29.74°`. | CONFIRMADO |
| `wristRadUln.max` (desv. cubital) (`anatomia-y-rom.mjs:139`) | `40°` | Ryu JY et al., 1991, *J Hand Surg Am*, PMID `1861019`, DOI `10.1016/0363-5023(91)90006-w`: desviación cubital máx. AVD `40°`; Fan S et al., 2019, PMID `31413492`: `33°–44.6°`. | CONFIRMADO |
| `wristRadUln.safeMax / cautionMax` (desv. cubital) (`anatomia-y-rom.mjs`) | safe `20°` → `12.1°`, caution `25°` → `14.5°` | Keir PJ et al., 2007, *Hum Factors*, PMID `17315846`, DOI `10.1518/001872007779598127`: percentil 25 para `25 mmHg` = `12.1°`, para `30 mmHg` = `14.5°`. | CORREGIDO |
| `wristRadUln.safeMin / cautionMin` (desv. radial) (`anatomia-y-rom.mjs`) | safe `-12°` → `-17.8°`, caution `-18°` → `-21.8°` | Keir PJ et al., 2007, *Hum Factors*, PMID `17315846`, DOI `10.1518/001872007779598127`: percentil 25 para `25 mmHg` = `17.8°`, para `30 mmHg` = `21.8°`. | CORREGIDO |
| `palmarArch` (`anatomia-y-rom.mjs:146-154`) | `[0°, 25°]` (safe `22°`, caution `25°`) | Sin estudio goniométrico normativo ni umbral WRMSD verificado en PubMed para arco carpometacarpiano 4.º–5.º. | SIN FUENTE |
| `thumbCmcFlex` (`anatomia-y-rom.mjs:156`) | `[-15°, 50°]` | Sin tabla normativa directa de flexión/extensión CMC del pulgar en los XML verificados (Dinh 2025, PMID `40807797`, mide arcos radial/palmar `31.8°–34.0°` ROM y abducción `52.7°–53.0°`). | SIN FUENTE |
| `thumbCmcAbd` (`anatomia-y-rom.mjs:157`) | `[0°, 60°]` | Dinh HG et al., 2025, *Sensors (Basel)*, PMID `40807797`, DOI `10.3390/s25154633`: goniometría manual CMC abducción radial `52.7° ± 1.2°`, abducción palmar `53.0° ± 1.6°`. | CONFIRMADO |
| `thumbMcpFlex.max` (`anatomia-y-rom.mjs`) | `55°` (sin cambio) | Dinh HG et al., 2025, *Sensors (Basel)*, PMID `40807797` (**n=5 — fuente débil**, no modificada por decisión de la autora; reportó `67.0° ± 1.3°`). | PENDIENTE DE VERIFICAR (fuente débil) |
| `thumbMcpFlex.min` (`anatomia-y-rom.mjs:158`) | `-5°` | Sin referencia normativa exacta para hiperextensión MCP del pulgar en los XML recuperados. | SIN FUENTE |
| `thumbIpFlex.max` (`anatomia-y-rom.mjs`) | `80°` (sin cambio) | Dinh HG et al., 2025, *Sensors (Basel)*, PMID `40807797` (**n=5 — fuente débil**, no modificada por decisión de la autora; reportó `86.5° ± 0.9°`). | PENDIENTE DE VERIFICAR (fuente débil) |
| `thumbIpFlex.min` (`anatomia-y-rom.mjs:159`) | `-10°` | Sin referencia normativa exacta para hiperextensión IP del pulgar en los XML recuperados. | SIN FUENTE |
| `fingerMcpFlex.max` (`anatomia-y-rom.mjs:160`) | `95°` | B K MI et al., 2024, *Indian J Plast Surg*, PMID `39345665`, DOI `10.1055/s-0044-1788593` (n=195): flexión activa MCP `84.2°–86.6°` (regional hasta `91.5°`, SD `7.6°–10.4°`). Funcional: Hume 1990 `61°`, Bain 2015 `19°–71°`. | CONFIRMADO |
| `fingerMcpFlex.min` (extensión) (`anatomia-y-rom.mjs`) | `-15°` → `-22°` | B K MI et al., 2024, *Indian J Plast Surg*, PMID `39345665`, DOI `10.1055/s-0044-1788593`: extensión activa MCP media `22.3°–25.7°`. Corregido a `-22°`. | CORREGIDO |
| `fingerMcpAbd` (`anatomia-y-rom.mjs:161`) | `[-18°, 18°]` | Sin tabla normativa goniométrica verificada en PubMed para abducción/aducción MCP de dedos 2–5. | SIN FUENTE |
| `fingerPipFlex.max` (`anatomia-y-rom.mjs:162`) | `105°` | B K MI et al., 2024, *Indian J Plast Surg*, PMID `39345665`, DOI `10.1055/s-0044-1788593`: flexión activa PIP `96.0°–97.2°` (regional hasta `107.5°`). Funcional: Hume 1990 `60°`, Bain 2015 `23°–87°`. | CONFIRMADO |
| `fingerPipFlex.min` (`anatomia-y-rom.mjs:162`) | `0°` | Referencia neutra de extensión (`0°`) sin hiperextensión en modelo de bisagra; coherente con funcional (Bain 2015 `23°–87°`, Hume 1990 `60°`), aunque B K MI 2024 reporta hiperextensión activa `13.7°–15.6°`. | CONFIRMADO |
| `fingerDipFlex.max` (`anatomia-y-rom.mjs:163`) | `80°` | B K MI et al., 2024, *Indian J Plast Surg*, PMID `39345665`, DOI `10.1055/s-0044-1788593`: flexión activa DIP `81.6° ± 13.9°` (índice) a `84.5° ± 13.1°` (medio). Funcional: Hume 1990 `39°`, Bain 2015 `10°–64°`. | CONFIRMADO |
| `fingerDipFlex.min` (`anatomia-y-rom.mjs:163`) | `0°` | Referencia neutra de extensión (`0°`); coherente con rango funcional (Bain 2015 `10°–64°`). | CONFIRMADO |

---

## 3. Perfiles de agarre (`GRIP_PROFILES`)

| Parámetro / Ubicación | Valor en código | Fuente verificada (Autor, Año, Revista, PMID, DOI) y valor | Veredicto |
|---|---|---|---|
| `pinch.pinchStressBase > palmar.pinchStressBase` (orden cualitativo) (`anatomia-y-rom.mjs:281,301`) | `58` vs `12` | McGorry RW et al., 2014, *J Orthop Res*, PMID `24391059`, DOI `10.1002/jor.22571`: el agarre en pinza eleva más la presión del túnel carpiano que el agarre palmar/potencia en movimientos combinados de muñeca (p. ej. `11.7` vs `7.7 mmHg`). | CONFIRMADO |
| `palmar` / `pencil` / `pinch`: `wristBiasRadUln`, `wristBiasFlexExt`, `pronoBias` (`anatomia-y-rom.mjs:277-299`) | `4/-3/-22°`, `12/-8/-42°`, `22/-18/-64°` | Parámetros posturales de diseño del simulador; sin estudio en PubMed que fije estos ángulos exactos por tipo de agarre ecográfico. | SIN FUENTE |
| `palmar` / `pencil` / `pinch`: `pinchStressBase` numéricos exactos (`anatomia-y-rom.mjs:281,291,301`) | `12 / 28 / 58` | Escala interna adimensional (`0–100`) del semáforo WRMSD; sin fuente numérica publicada. | SIN FUENTE |
| `palmar` / `pencil` / `pinch`: `palmOffsetLocal` (`anatomia-y-rom.mjs:282,292,302`) | `[-2.8,-1.2,-3.6]`, `[-3.5,-1.8,-2.9]`, `[-3.9,-2.1,-4.4] cm` | Desplazamientos geométricos locales de anclaje visual mano-sonda; sin fuente externa. | SIN FUENTE |

---

## 4. Cinemática acoplada y semáforo ergonómico (`cinematica-mano.mjs`)

| Parámetro / Ubicación | Valor en código | Fuente verificada (Autor, Año, Revista, PMID, DOI) y valor | Veredicto |
|---|---|---|---|
| Acople tendinoso `DIP = k · PIP` (`cinematica-mano.mjs`, `anatomia-y-rom.mjs`) | `0.67` → `0.76` | Hahn P et al., 1995, *J Hand Surg Br*, PMID `8543884`, DOI `10.1016/s0266-7681(05)80139-1`: `0.76` en índice in vivo (n=34). | CORREGIDO |
| Rotación conjunta CMC pulgar `cmcPron` (`cinematica-mano.mjs:170`) | `0.55 · cmcAbd + 0.35 · cmcFlex` (tope `58°`) | Fórmula empírica del simulador; sin ecuación validada con estos coeficientes en los PMID recuperados. | SIN FUENTE |
| Reparto de arco palmar (`ring`/`pinky`) (`cinematica-mano.mjs:158-162`) | `0.45 / 0.35` (D4), `0.95 / 0.75` (D5) | Pesos geométricos del simulador; sin fuente numérica publicada. | SIN FUENTE |
| Semáforo `evaluateHandErgonomics` (`cinematica-mano.mjs`) | Pesos propios `+14/+30` → **RULA Steps 3–4** + Keir 2007 | McAtamney & Corlett 1993, *Appl Ergon*, PMID `15676903` (solo Steps 3–4: muñeca + torsión de antebrazo; ver `SPEC-MANO-BIOMECANICA.md` §4). | CORREGIDO |
| Ganancias maniobra→articulación en `solveHandCoupledToTransducer` (`cinematica-mano.mjs:408-414`) | `0.55` rot→prono, `0.68` tilt→wFE, `0.72` rock→wRU, `3.8 / 3.2 / 2.4`, compresión `10°` / `0.35 cm` | Factores cinemáticos heurísticos de acoplamiento mano-transductor; sin validación cuantitativa publicada en PubMed. | SIN FUENTE |
| Guardia cutánea `minClear` y atracción de meñique (`cinematica-mano.mjs:247,253`) | `radii[3] + 0.04 cm`, umbral `2.2 cm` | Parámetros de control de colisión geométrica del simulador; sin fuente anatómica. | SIN FUENTE |
| Acortamiento visual del húmero en modo acoplado (`cinematica-mano.mjs:483`) | `18.0 cm` | Simplificación explícita de cámara (comentario en código); no representa longitud anatómica real. | SIN FUENTE |

---

## 5. Resumen de conteo

- **CONFIRMADO:** 17
- **CORREGIDO:** 12
- **DIFERENTE:** 0
- **PENDIENTE DE VERIFICAR (fuente débil):** 3
- **SIN FUENTE:** 29
- **Total de filas auditadas:** 61

**Hallazgos `DIFERENTE` prioritarios antes de `F1-M01..M05`:**
1. **`wristRadUln` (`safeMax 20° / cautionMax 25°`):** más permisivo que los límites de presión del túnel carpiano de Keir 2007 (`12.1°` a `25 mmHg`, `14.5°` a `30 mmHg`).
2. **`DIP = 0.67 · PIP`:** distinto del clásico `0.76` (Hahn 1995) y de las pendientes diferenciadas por dedo de Roda-Sales 2022 (`0.52` índice/anular, `0.75` medio, `0.80` meñique).
3. **`humerus / ulna / radius` (`29.5 / 25.5 / 24.4 cm`):** ~2.2–2.7 cm más cortos que la media masculina de Quddusi 2026 (`32.21 / 27.78 / 26.57 cm`).
4. **`thumbMcpFlex.max` (`55°`) y `thumbIpFlex.max` (`80°`):** menores que la goniometría manual de Dinh 2025 (`67.0°` y `86.5°`).
5. **`fingerMcpFlex.min` (`-15°`):** subestima la extensión activa media reportada por B K MI 2024 (`22.3°–25.7°`).
6. **`evaluateHandErgonomics`:** usa puntuación heurística propia (`+14/+30`, cortes `25/55`) en lugar del estándar **RULA** (`1–2 / 3–4 / 5–6 / ≥ 7`).

---

## 6. Lista de PMID verificados en esta auditoría

1. **PMID `457719`** *(no usado en filas por falta de abstract numérico en PubMed; referencia histórica citada para contexto)* — Boone DC, Azen SP. *J Bone Joint Surg Am*. 1979. https://pubmed.ncbi.nlm.nih.gov/457719/
2. **PMID `1861019`** — Ryu JY, Cooney WP, Askew LJ, et al. *J Hand Surg Am*. 1991. DOI `10.1016/0363-5023(91)90006-w`. https://pubmed.ncbi.nlm.nih.gov/1861019/
3. **PMID `2324451`** — Hume MC, Gellman H, McKellop H, et al. *J Hand Surg Am*. 1990. DOI `10.1016/0363-5023(90)90102-w`. https://pubmed.ncbi.nlm.nih.gov/2324451/
4. **PMID `7240327`** — Morrey BF, Askew LJ, Chao EY. *J Bone Joint Surg Am*. 1981. https://pubmed.ncbi.nlm.nih.gov/7240327/
5. **PMID `8543884`** — Hahn P, Krimmer H, Hradetzky A, et al. *J Hand Surg Br*. 1995. DOI `10.1016/s0266-7681(05)80139-1`. https://pubmed.ncbi.nlm.nih.gov/8543884/
6. **PMID `15676903`** — McAtamney L, Nigel Corlett E. *Appl Ergon*. 1993. DOI `10.1016/0003-6870(93)90080-s`. https://pubmed.ncbi.nlm.nih.gov/15676903/
7. **PMID `17315846`** — Keir PJ, Bach JM, Hudes M. *Hum Factors*. 2007. DOI `10.1518/001872007779598127`. https://pubmed.ncbi.nlm.nih.gov/17315846/
8. **PMID `21070485`** — Soucie JM, Wang C, Forsyth A, et al. *Haemophilia*. 2011. DOI `10.1111/j.1365-2516.2010.02399.x`. https://pubmed.ncbi.nlm.nih.gov/21070485/
9. **PMID `22523026`** — Coffin CT. *Work*. 2012. DOI `10.3233/WOR-2012-1431`. https://pubmed.ncbi.nlm.nih.gov/22523026/
10. **PMID `23324718`** (`PMC3840125`) — Roll SC, Selhorst L, Evans KD. *Work*. 2014. DOI `10.3233/WOR-121579`. https://pubmed.ncbi.nlm.nih.gov/23324718/
11. **PMID `23887945`** — Baker JP, Coffin CT. *J Ultrasound Med*. 2013. DOI `10.7863/ultra.32.8.1363`. https://pubmed.ncbi.nlm.nih.gov/23887945/
12. **PMID `24391059`** (`PMC4305197`) — McGorry RW, Fallentin N, Andersen JH, et al. *J Orthop Res*. 2014. DOI `10.1002/jor.22571`. https://pubmed.ncbi.nlm.nih.gov/24391059/
13. **PMID `24859993`** — Bain GI, Polites N, Higgs BG, et al. *J Hand Surg Eur Vol*. 2015. DOI `10.1177/1753193414533754`. https://pubmed.ncbi.nlm.nih.gov/24859993/
14. **PMID `31413492`** (`PMC6692155`) — Fan S, Cepek J, Symonette C, et al. *J Hand Microsurg*. 2019. DOI `10.1055/s-0038-1676134`. https://pubmed.ncbi.nlm.nih.gov/31413492/
15. **PMID `31976331`** (`PMC6959149`) — Meng Q, Xie Q, Shao H, et al. *Biomed Res Int*. 2019. DOI `10.1155/2019/9627438`. https://pubmed.ncbi.nlm.nih.gov/31976331/
16. **PMID `33046038`** (`PMC7549223`) — Gill TK, Shanahan EM, Tucker GR, et al. *BMC Musculoskelet Disord*. 2020. DOI `10.1186/s12891-020-03665-9`. https://pubmed.ncbi.nlm.nih.gov/33046038/
17. **PMID `36213496`** (`PMC9541616`) — Roda-Sales A, Sancho-Bru JL, Vergara M. *PeerJ*. 2022. DOI `10.7717/peerj.14051`. https://pubmed.ncbi.nlm.nih.gov/36213496/
18. **PMID `39345665`** (`PMC11436331`) — B K MI, Baba PUF, Singh V, et al. *Indian J Plast Surg*. 2024. DOI `10.1055/s-0044-1788593`. https://pubmed.ncbi.nlm.nih.gov/39345665/
19. **PMID `40807797`** (`PMC12349048`) — Dinh HG, Zhou JY, Benmira A, et al. *Sensors (Basel)*. 2025. DOI `10.3390/s25154633`. https://pubmed.ncbi.nlm.nih.gov/40807797/
20. **PMID `40987759`** (`PMC12457649`) — Hussein HAM, Mohamed OI. *Sci Rep*. 2025. DOI `10.1038/s41598-025-15447-1`. https://pubmed.ncbi.nlm.nih.gov/40987759/
21. **PMID `41156287`** (`PMC12565125`) — Winder M, Hankus M, Ciekalski M, et al. *J Clin Med*. 2025. DOI `10.3390/jcm14207417`. https://pubmed.ncbi.nlm.nih.gov/41156287/
22. **PMID `42666922`** (`PMC13523679`) — Quddusi S, Basha PMA, Mohale A, et al. *Cureus*. 2026. DOI `10.7759/cureus.113588`. https://pubmed.ncbi.nlm.nih.gov/42666922/
23. **PMID `11230943`** — Mall G, Hubig M, Büttner A, Kuznik J, Penning R, Graw M. *Forensic Sci Int*. 2001. DOI `10.1016/s0379-0738(00)00445-x` (n = 79 mujeres adultas, osteometría directa: húmero `30.7 cm`, cúbito `23.8 cm`, radio `22.0 cm` — perfil `"mujer"` añadido en `M-PRO-1`). https://pubmed.ncbi.nlm.nih.gov/11230943/

---

## 7. Recurso 3D externo (`M-PRO-5`)

- **Malla 3D esculpida (`objetos/mano-biomecanica/assets/fco-hand.bin`):** *Hand Model Base Mesh* — **3Dimentional** (`https://sketchfab.com/insectscorch`), Sketchfab `329adc60f55144ef95d08b8867453db3`, licencia **CC BY 4.0** (`https://creativecommons.org/licenses/by/4.0/`).
- **Adaptación:** segmentación regional y pivotes/pesos del pulgar y dedos procedentes de **FCO LAB 1.15** (`pulgar.mjs`, `viewer.js`), migrados sin Three.js en `objetos/mano-biomecanica/fco-hand-skin.mjs` y articulados en tiempo real por los ángulos e IK de `M-PRO-1..4`. Ver detalles y SHA-256 original en `objetos/mano-biomecanica/assets/CREDITS-FCO-HAND.md`.

---

## 8. Morfometría radiocarpiana y cinemática DRUJ (`M-PRO-7`)

| Parámetro | Valor en código | Fuente verificada (PubMed) |
|---|---|---|
| `radialInclinationDeg` | `22.8°` | Chaitantipongse S et al., 2026, *J Hand Surg Asian Pac Vol*, **PMID `41508619`**, DOI `10.1142/S2424835526500037` (n=200; `22.8° ± 2.4°`). |
| `volarTiltDeg` | `13.5°` | Chaitantipongse S et al., 2026, **PMID `41508619`** (`13.5°`). Referencia cruzada: Bilgin Y et al., 2023, *North Clin Istanb*, **PMID `37719260`**, DOI `10.14744/nci.2022.56514` (n=981; `15.4° ± 4.3°`). |
| `radialHeightCm` | `1.07 cm` | Chaitantipongse S et al., 2026, **PMID `41508619`** (`10.7 ± 1.3 mm`). Bilgin 2023 (**PMID `37719260`**): `13.6 ± 2.1 mm`. |
| `ulnarVarianceCm` | `-0.02 cm` | Chaitantipongse S et al., 2026, **PMID `41508619`** (`-0.2 ± 1.2 mm`). Bilgin 2023 (**PMID `37719260`**): `0.8 ± 1.9 mm`. |
| Eje prono-supinación / DRUJ | Cabeza radial → cabeza cubital | King GJ et al., 1986, *J Hand Surg Am*, **PMID `3794232`**, DOI `10.1016/s0363-5023(86)80225-8`; Galik K et al., 2007, *J Hand Surg Am*, **PMID `17923306`**, DOI `10.1016/j.jhsa.2007.06.008`. |
| `tfccThicknessCm`, `drujCenterToCenterCm`, coords carpianas | `0.28 cm`, `1.93 cm` | `PENDIENTE DE VERIFICAR` (aproximación geométrica del simulador). |

---

## 9. Alineación estructural carpo-metacarpianos y epífisis radial sólida (`M-PRO-8`)

- **Sistema de coordenadas articular CMC del pulgar:** Burke SW et al., 2013, *J Biomech*, **PMID `23357698`** (*A thumb carpometacarpal joint coordinate system based on articular surface geometry*) — verificado vía NCBI E-utilities (`esummary.fcgi`).
- **Coordenadas locales ajustadas (`cmcOffset`, `CARPAL_BONES_LOCAL`, `FCO_CARPALS_MM`, `fcoCenterX/Z`):** aproximaciones geométricas del simulador para asentar las 5 bases metacarpianas directamente sobre sus carillas carpianas distales (`D1↔Trapecio`, `D2↔Trapezoide`, `D3↔Grande` en `X=0`, `D4/D5↔Ganchoso`) y centrar el puño FCO con el eje radio/cúbito (`PENDIENTE DE VERIFICAR` contra atlas morfométrico 3D).
- **Epífisis distal radial sólida (`appendFlaredDistalRadius`):** utiliza `radialInclinationDeg = 22.8°` y `volarTiltDeg = 13.5°` de Chaitantipongse et al. 2026 (**PMID `41508619`**).

---

## 10. Atlas Anatómico Netter 5a edición (`M-PRO-9`)

Fuente gráfica local consultada: `eco-corazon/Netter - Atlas de anatomía humana - 5a edición.pdf` (596 págs.).

- **Lám. 427** (*Huesos del antebrazo*): tubérculo dorsal de Lister, apófisis coronoides, membrana interósea antebraquial y cuerda oblicua proximal.
- **Lám. 440–441** (*Huesos y movimientos del carpo*): gancho del ganchoso (*hamulus*), tubérculos del escafoides y trapecio, 2 huesos sesamoideos del pulgar.
- **Lám. 442–443** (*Ligamentos del carpo y túnel carpiano*): retináculo flexor (techo del túnel carpiano), ligamento radiocarpiano palmar (radiocapitado y radioescafosemilunar), cubitocarpiano palmar, radiocarpiano dorsal, colaterales radial y cubital, y ligamentos DRUJ palmar y dorsal.
- **Lám. 444–445** (*Huesos y radiografías de carpo y mano*): proporciones relativas y alineación distal de sesamoideos/metacarpianos.
- **Lám. 446** (*Ligamentos metacarpofalángicos e interfalángicos*): ligamentos metacarpianos transversos profundos, placas palmares (volares) MCP/PIP/DIP y colaterales digitales radial/cubital.
- **Lám. 448** (*Disecciones palmares profundas*): tendones flexores FDS/FDP/FPL cruzando el túnel carpiano y poleas anulares fibrosas A2/A4 (D2–D5) y A1 (pulgar).
- **Lám. 452** (*Tendones flexores y extensores en los dedos*): capuchón/expansión dorsal del extensor y bandeletas central/terminal.
- **Lám. 456–457** (*Disección dorsal superficial y profunda*): retináculo extensor dorsal y tendones extensores EPL/EPB del pulgar.
- *Espesores, radios y anchos de banda geométricos (`piezas-anatomicas-netter.mjs`):* `PENDIENTE DE VERIFICAR` (aproximaciones visuales del simulador).
