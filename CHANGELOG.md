# Changelog · ecocardio-studio

Registro de cierres de fase verificados (ver `docs/HOJA-DE-RUTA.md`, `docs/MECANISMOS.md` y `docs/PENDIENTES.md`).

---

## F1 · 2026-12-21 — Simular objetos y movimientos (**PUERTA VERDE**)

Base técnica cerrada en `3e74358` con **101/101 pruebas** (`tests/*.test.mjs`), **10/10** (`laboratorio-basico/test-mecanicas.mjs`), auditorías de `anatomy-atlas-v2/` en `PASS` (`252` estructuras, `0` brechas > 0.5 mm, `0` errores) y **0 errores de consola** en las 4 páginas (`index.html`, `laboratorio-basico/`, `anatomy-atlas-v2/`, `monitor-aislado.html`).

### Qué se construyó y verificó

- **Superficies (`S00`–`S07`):**
  - `plano-nivel0.mjs` (`F1-S00`), `plano-inclinado.mjs` 0°–45° (`F1-S01`), `ondulada.mjs` migrada (`F1-S02`), `cilindro.mjs` R=5.4 cm (`F1-S03`), `cupula.mjs` R=11.2 cm (`F1-S04`), `deformable.mjs` soporte compacto R=3.0 cm (`F1-S05`), `costillas.mjs` con anchos Kim 2014 PMID `24951216` (`F1-S06`), y adaptador `torax-real.mjs` con respiración (`F1-S07`).
- **Transductor SE(3) (`T00`–`T07`):**
  - Cinemática pura y contacto de huella 9 puntos (`cinematica-se3.mjs`), corrección de signo en `±180°` en `applyClinicalRotateSnap` (`F1-T01`), pruebas sobre las 8 superficies (`F1-T03`), catálogo de 3 sondas lineal/phased/convexa con fichas de fabricante (`F1-T04`), plano de corte y FOV (`plano-corte.mjs`, `F1-T05`), marcador notch y convención cardiológica/radiológica verificada con Anstey 2026 y Goyal 2021 (`notch.mjs`, `F1-T06`), y suavizado exponencial independiente de FPS con SLERP en SO(3) (`suavizado.mjs`, `F1-T07`).
- **Mano y extremidad superior (`M00`–`M09`):**
  - Auditoría bibliográfica `objetos/mano-biomecanica/FUENTES.md` con 22 PMIDs verificados en PubMed (`F1-M-FUENTES`, `7c22432`).
  - Correcciones aprobadas por la autora (`F1-M-CORRECCIONES`, `9d8cda6`): acople `IFD = 0.76 · IFP` (Hahn 1995), zonas de muñeca Keir 2007 (25/30 mmHg), RULA Pasos 3–4 (McAtamney 1993), hombro 150°/60° (Gill 2020), MCF ext. `-22°` (B K 2024), perfil de operador configurable (`promedio`/`hombre` Quddusi 2026).
  - Pruebas por articulación + recorte ROM proximal/muñeca + rigidez exacta del radio (`F1-M01..M05`, `66987bf`).
  - Codo y hombro + controles en laboratorio (`F1-M06`, `98440b6`).
  - Agarres palmar/lápiz/pinza, elevación rígida anti-penetración sobre 4 superficies, falanges rígidas e indicador `limitReached`/`clampedJoints` (`F1-M07/M08`, `2508707`).
  - Semáforo WRMSD exacto en umbrales Keir 2007, Coffin 2012 y RULA 3–4 (`F1-M09`, `1e0edd0`).
- **Integración Fase 1 (`F1-I`, `3e74358`):**
  - Barrido de **1.296 combinaciones** (`8 superficies × 3 sondas × 3 agarres × 6 movimientos` en `−tope, 0, +tope`): `0` penetraciones de mano, `0` articulaciones fuera de rango, `0` bases no ortonormales, `0` contactos inválidos.
- **Laboratorio y navegación:**
  - Enlace bidireccional `Eco Corazón ↔ Laboratorio F1` (`5b36a81`), sin modificar `src/main.js`.
  - Capturas de cierre: `F1-CIERRE-app-principal.png`, `F1-CIERRE-laboratorio.png`, `F1-CIERRE-atlas-v2.png`, `F1-CIERRE-monitor-aislado.png`.
- **Pendientes documentados:**
  - `docs/PENDIENTES.md`: `51` ítems (`12` transductor, `7` superficies, `32` mano) + `3` decisiones abiertas de la autora.
