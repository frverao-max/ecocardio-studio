# Bitácora · laboratorio-basico

| Fecha | ID | Pruebas | Resultado | Hash |
|---|---|---|---|---|
| 2026-12-20 | F1-T01 | 8 pruebas (`tests/f1-t01-movimientos.test.mjs`) + 10/10 (`test-mecanicas.mjs`) | ✅ 8/8 y 10/10 · Defecto encontrado y corregido en `applyClinicalRotateSnap` (`cinematica-se3.mjs`): `+180°` se envolvía a `-180°` con `snapRotate=false` y `-180°` pasaba a `+180°` con `snapRotate=true`; ahora conserva el signo de entrada en `±180°` con `snapRotate` activado o desactivado. | commit F1-T01 (base `f171a9a`) |
| 2026-12-20 | F1-T04 | 5 pruebas (`tests/f1-t04-sondas.test.mjs`) · total 13/13 + 10/10 (`test-mecanicas.mjs`) | ✅ 5/5, 13/13 y 10/10 · Tabla de sondas agregada a `SPEC-TRANSDUCTOR-SE3.md` (fuente parcial: 7 campos / 13 valores numéricos PENDIENTE DE VERIFICAR) | commit F1-T04 (base `76b707e`) |
