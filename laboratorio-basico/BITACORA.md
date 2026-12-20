# Bitácora · laboratorio-basico

| Fecha | ID | Pruebas | Resultado | Hash |
|---|---|---|---|---|
| 2026-12-20 | F1-T01 | 8 pruebas (`tests/f1-t01-movimientos.test.mjs`) + 10/10 (`test-mecanicas.mjs`) | ✅ 8/8 y 10/10 · Defecto encontrado y corregido en `applyClinicalRotateSnap` (`cinematica-se3.mjs`): `+180°` se envolvía a `-180°` con `snapRotate=false` y `-180°` pasaba a `+180°` con `snapRotate=true`; ahora conserva el signo de entrada en `±180°` con `snapRotate` activado o desactivado. | commit F1-T01 (base `f171a9a`) |
| 2026-12-20 | F1-T04 | 5 pruebas (`tests/f1-t04-sondas.test.mjs`) · total 13/13 + 10/10 (`test-mecanicas.mjs`) | ✅ 5/5, 13/13 y 10/10 · Tabla de sondas agregada a `SPEC-TRANSDUCTOR-SE3.md` (fuente parcial: 7 campos / 13 valores numéricos PENDIENTE DE VERIFICAR) | commit F1-T04 (base `76b707e`) |
| 2026-12-20 | F1-T05 | 5 pruebas (`tests/f1-t05-plano-corte.test.mjs`) · total 18/18 + 10/10 (`test-mecanicas.mjs`) + navegador 0 errores | ✅ 5/5, 18/18, 10/10 · Botón "Mostrar plano de corte" en `laboratorio-basico/` (`?v=20261220n`) + 3 capturas (`F1-T05-lineal/phased/convexa.png`). Geometría FOV declarada en `SPEC-TRANSDUCTOR-SE3.md` (PENDIENTE DE VERIFICAR). | commit F1-T05 (base `9c76a0b`) |
| 2026-12-20 | UI-NAV | 18/18 + 10/10 + navegador 0 errores | Enlace bidireccional autorizado por la autora (`🧪 Lab F1` en topbar y menú `⋯` de `index.html` con `styles.css?v=20261220o`, sin tocar `src/main.js`; y `← Eco Corazón` en `laboratorio-basico/index.html`). | commit UI-NAV |
