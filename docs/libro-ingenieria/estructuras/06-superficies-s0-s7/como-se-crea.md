# 06 · Superficies Anatómicas (`S00–S07`)

## 1. Propósito clínico y educativo
Proveer un catálogo progresivo de **8 superficies bajo un mismo contrato matemático (`BaseSurfaceField`)**: desde un plano ideal para aprender cada maniobra aislada, hasta planos inclinados, crestas óseas, cilindros, cúpulas, piel deformable, parrilla costal con espacios intercostales y el tórax real con respiración.

## 2. Fuentes reales vs. `PENDIENTE DE VERIFICAR`
- **Ancho costal y espacio intercostal (S06):** Kim et al. 2014 (**PMID `24951216`**): costilla `1.45 cm`, EIC `1.85 cm` (línea axilar anterior inferior; valores precordiales/rigidez marcados `PENDIENTE DE VERIFICAR`).
- **`PENDIENTE DE VERIFICAR`:** rigidez/hundimiento de piel en S05 (`deformable.mjs`) y parámetros respiratorios finos de `thorax-surface-field.mjs`.

## 3. Fórmulas matemáticas y números exactos
Todas extienden `BaseSurfaceField` (`sampleAt`, `projectPoint`, `raycast`, `getNeutralBasePose`):
- **S00 Plano nivel 0:** $z = 0$, normal constante $[0, 0, 1]$.
- **S01 Plano inclinado:** ángulo $\alpha \in [0^\circ, 45^\circ]$ alrededor de eje horizontal.
- **S02 Ondulada (`zOffset = -5.45`):**
  $$z(u, v) = -0.011u^2 - 0.005v^2 + 0.88(g_L + g_R)$$
  con gaussianas $g_L, g_R$ centradas en $u = \pm 2.9\text{ cm}$ (ancho `1.38`), crestas clasificadas como tejido óseo.
- **S03 Cilindro (`R = 5.4 cm`):** $\theta = \operatorname{clamp}(u/R, -1.34, +1.34)$, $[R\sin\theta,\; v,\; R\cos\theta - 5.4]$.
- **S04 Cúpula (`R = 11.2 cm`, radio máx. `7.4 cm`):** $z = -11.2 + \sqrt{\max(4,\; R^2 - u^2 - v^2)}$.
- **S05 Piel deformable:** núcleo de soporte compacto $R = 3.0\text{ cm}$ (deformación exacta `0` fuera de `3 cm`), tope óseo y retorno elástico exacto a `z = 0`.
- **S06 Costillas y EIC:** bandas periódicas de hueso rígido (`boneBlocked = true`, compresión detenida) y ventanas intercostales deformables.
- **S07 Tórax real:** adaptador no invasivo sobre `thorax-surface-field.mjs` con fase respiratoria `0–100%`.
- **S08 Motor Procedural Biomecánico (`procedural-superficie.mjs`):** 4 geometrías base paramétricas (**Silla de montar** hiperbólica, **Fosa cóncava** 2 ejes, **Reborde óseo** sigmoideo con arco costal rígido + pared abdominal blanda, **Cono anatómico** de radio variable) + sliders procedurales en vivo (`curvatureU`, `curvatureV`, `boneRidgeStrength`, `softness01`) y deformación elástica reversible de soporte compacto respetando zonas `boneBlocked`.

## 4. Código, archivos y pruebas
- `superficies-base/surface-contract.mjs`
- `superficies-base/plano-nivel0.mjs` .. `torax-real.mjs` y `procedural-superficie.mjs`
- **Pruebas:** `f1-s01` .. `f1-s08`, `f1-t03-superficies.test.mjs` (`8/8`) y `m-pro-30-lateralidad-mano.test.mjs` (`5/5`).

## 5. Traductor visual
Cada superficie entrega `buildMesh()` con triángulos y normales; `lab-basico.js` aplica el color personalizable `surface` y dibuja barras costales subsuperficiales semitransparentes en S02/S03/S06.

## 6. Errores históricos corregidos y aprendizajes
- **S02 (`projectPoint`):** la proyección inicial oscilaba en crestas. **Fix:** método de Newton exacto con segundas derivadas analíticas + búsqueda lineal de retroceso.
- **S05:** corregir `-0` en la normal al liberar la compresión.

## 7. Cómo reutilizar y calibrar
Cualquier nueva superficie anatómica (abdomen, cuello, muslo) solo debe implementar `BaseSurfaceField` para funcionar al instante con el transductor, la mano, las pruebas y el Auto-Calibrador.
