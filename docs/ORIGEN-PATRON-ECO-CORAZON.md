# 📘 Origen del Patrón Eco Corazón: cómo nació el método y se cerró la Fase 1 (sesión con Claude)

> Registro completo del trabajo hecho con Claude para ordenar, analizar y hacer crecer **ecocardio-studio**.
> Cada capítulo tiene un **resumen visible**. Los detalles están en las secciones desplegables (▶ clic para abrir).
> Fecha de corte: 22-12-2026 · Último commit revisado: `fea1594` (M-PRO-23).

---

## 📑 Índice

1. [Punto de partida y objetivo](#1-punto-de-partida-y-objetivo)
2. [El Patrón Eco Corazón](#2-el-patrón-eco-corazón)
3. [Primeros prompts entregados](#3-primeros-prompts-entregados)
4. [Acceso a GitHub (cómo se destrabó)](#4-acceso-a-github-cómo-se-destrabó)
5. [Flujo de trabajo acordado](#5-flujo-de-trabajo-acordado)
6. [Inventario, mecanismos y hoja de ruta](#6-inventario-mecanismos-y-hoja-de-ruta)
7. [Orden de las skills de Antigravity](#7-orden-de-las-skills-de-antigravity)
8. [Fase 1-A: Transductor (T01–T07)](#8-fase-1-a-transductor-t01t07)
9. [Fase 1-B: Superficies (S01–S07 + T03)](#9-fase-1-b-superficies-s01s07--t03)
10. [Fase 1-C: Mano y brazo (fuentes, correcciones, M01–M09)](#10-fase-1-c-mano-y-brazo-fuentes-correcciones-m01m09)
11. [Fase 1-D: Integración y verificación final](#11-fase-1-d-integración-y-verificación-final)
12. [Trabajo posterior de AG (M-PRO-20 a 23)](#12-trabajo-posterior-de-ag-m-pro-20-a-23)
13. [Estado actual, pendientes y próximos pasos](#13-estado-actual-pendientes-y-próximos-pasos)
14. [Lecciones aprendidas](#14-lecciones-aprendidas)
- [Anexo A: Tabla de commits](#anexo-a-tabla-de-commits)
- [Anexo B: Referencias verificadas en PubMed](#anexo-b-referencias-verificadas-en-pubmed)
- [Anexo C: Comandos de prueba](#anexo-c-comandos-de-prueba)
- [Anexo D: Documentos del repositorio](#anexo-d-documentos-del-repositorio)

---

## 1. Punto de partida y objetivo

**Resumen:** la autora tiene un simulador de ecografía propio (autoría intelectual con apoyo de IA) publicado en GitHub Pages. Antigravity (AG) se había estancado. Se buscó entender cómo funciona, ordenarlo y hacerlo crecer pieza por pieza.

<details>
<summary>▶ Lo que se pidió al inicio</summary>

- Entrar a la app, probarla, hacer ingeniería inversa y reproducir su lógica.
- Crear una **infraestructura medular** ampliable y fácil de actualizar.
- Pregunta sobre si usar skills o plugins.
- Un prompt para desatascar a Antigravity.
- Una forma de preguntar para crear prompts **respetando licencias**: analizar algo global, segmentarlo en partes aisladas → probar → registrar la acción → salida (código, capturas, mapas, documentos).
- Meta: **reproducir ~95 % y aportar ~5 % de originalidad**.

</details>

<details>
<summary>▶ Visión final del simulador (en orden de escalada)</summary>

1. Objetos, superficies y movimientos.
2. Transductor (150 % de detalle) y mano-muñeca-brazo (200 %, pieza por pieza).
3. Modelos → anatomía exacta.
4. Visor 3D estilo Blender: aislar estructuras, giro de 360°, zoom razonable.
5. Monitor 2D en vivo.
6. Funciones del ecógrafo y mecánicas.
7. Arterias y venas → tórax, pulmón, corazón, hígado.
8. Todo sincronizado.

</details>

<details>
<summary>▶ Datos técnicos del sitio</summary>

- Repositorio: `frverao-max/ecocardio-studio` · Página: https://frverao-max.github.io/ecocardio-studio/
- Sitio estático, ES Modules, sin compilación. Three.js/WebGL a través de `src/webgl3d.js`.
- Anti-caché con `?v=` en los imports.
- Verificación inicial de Claude: la app cargó con **0 errores de consola**. El laboratorio básico (`3c3bd40`) pasó 10/10.

</details>

---

## 2. El Patrón Eco Corazón

**Resumen:** cada pieza es **aislada, desmontable y montable**. Tiene una función real (con fuente) y una función en código (archivo, entradas, salidas, prueba). Se avanza de lo básico a lo complejo.

<details>
<summary>▶ Reglas del Patrón (quedaron en AGENTS.md, commit 36aa7fa)</summary>

1. Cada pieza es aislada y tiene su propia prueba.
2. **Nada entra a `src/main.js` sin autorización explícita.**
3. Se publica en Pages solo con las pruebas en verde.
4. Un valor sin fuente se marca **"PENDIENTE DE VERIFICAR"**.
5. Ciclo: definir la salida → escribir la prueba → código mínimo → probar → guardar → preguntar.
6. Publicación: actualizar `?v=` → `git pull --rebase` → commit → push → avisar con enlace y hash.

</details>

<details>
<summary>▶ Identificadores y estados</summary>

- ID de mecanismo: `[FASE]-[LETRA][NN]`. Ejemplos: F1-T01 (transductor), F1-S02 (superficie), F1-M06 (mano).
- Estados: 🔲 pendiente · 🟡 en curso · ✅ cerrado · 🔗 conectado a la app.

</details>

---

## 3. Primeros prompts entregados

**Resumen:** se entregaron cinco prompts y una guía para desatascar a AG y ordenar el trabajo.

<details>
<summary>▶ Lista de archivos entregados</summary>

| Archivo | Para qué sirve | Salida esperada |
|---|---|---|
| PROMPT_ecocardio-studio.md | Prompt general del proyecto | Contexto común para cualquier IA |
| PROMPT_1_antigravity_desatascar.md | Sacar a AG del estancamiento | Diagnóstico y un plan corto |
| PROMPT_2_ingenieria_inversa_por_segmentos.md | Analizar lo global por segmentos | Mapa de piezas con su prueba |
| PROMPT_3_escalera_laboratorio.md | Escalar en el laboratorio | Pasos de lo básico a lo complejo |
| PROMPT_4_hoja_de_ruta_maestra.md | Plan por fases | Fases con su puerta de salida |
| GUIA_PROMPTS_eco-corazon.md | Cómo preguntar y en qué orden | Orden de uso de los prompts |

</details>

<details>
<summary>▶ Primer resultado en AG</summary>

AG agregó la sección **"PATRÓN ECO CORAZÓN"** en `AGENTS.md` (commit `36aa7fa`). La autora revisó el diff y lo aceptó.

</details>

---

## 4. Acceso a GitHub (cómo se destrabó)

**Resumen:** para que Claude pudiera revisar y guardar en el repositorio hubo que conectar la cuenta correcta (**frverao-max**, no bzavala) e instalar la app de Claude en GitHub.

<details>
<summary>▶ Pasos y errores</summary>

1. Primer intento: "vincula tu cuenta de GitHub".
2. Segundo intento: "se necesita acceso de escritura": la sesión estaba en la cuenta bzavala, pero el repositorio es de frverao-max.
3. La autora cambió a frverao-max e instaló la app de Claude → **el push funcionó**.
4. Nota: `frverao-max.github.io` está bloqueado por el proxy de la nube. Por eso Claude revisa clonando desde github.com y usando un servidor local.

</details>

---

## 5. Flujo de trabajo acordado

**Resumen:** **Claude crea el prompt → la autora lo pega en AG → AG ejecuta (ella mira la barra derecha) → la autora escribe "listo" → Claude revisa el commit y entrega el siguiente prompt.**

<details>
<summary>▶ Cómo revisa Claude cada paso</summary>

- `git pull` y lectura del commit.
- Pruebas: `node --test "tests/*.test.mjs"` y las del laboratorio.
- Que no se hayan tocado archivos prohibidos (`src/main.js`, módulos ajenos al paso).
- Fuentes: verificación en PubMed (PMID/DOI).
- Capturas con Chromium cuando el paso es visual.
- Consola de la app sin errores.

</details>

<details>
<summary>▶ Pregunta rápida para saber dónde quedó AG</summary>

```
Responde en 5 líneas: último paso cerrado (ID), commit, pruebas (n/n), qué falta del paso actual, si tocaste algo fuera del alcance.
```

</details>

---

## 6. Inventario, mecanismos y hoja de ruta

**Resumen:** Claude mapeó todo el código y dejó tres documentos base, además del libro de prompts.

<details>
<summary>▶ docs/INVENTARIO.md y docs/MECANISMOS.md (commit 2ad0d5e)</summary>

- Grafo de imports y fetch, y páginas de entrada.
- **6 duplicados:** lib/probe-geometry vs cinematica-se3; operator-hand-model vs mano-biomecanica; surface-sandbox vs superficies-base; álgebra 3D repetida; liver-vasculature; right-arm.
- **Código sin uso:** `src/ultrasound2d.js`, `src/monitor-window.js`, `src/liver-vasculature.js`, `ultrasoundReliefShader.js`, `dual-screen-bridge.mjs`, `tv-cast-bridge.mjs`.
- **Módulos huérfanos:** eco-pulmonar, mediciones-ett, coach-a5c.
- 5 brechas identificadas.

</details>

<details>
<summary>▶ docs/HOJA-DE-RUTA.md (commit f171a9a): 9 fases</summary>

| Fase | Contenido |
|---|---|
| 1 | Transductor, superficies, mano (laboratorio) |
| 2 | Línea base de modelos |
| 3 | Coordenadas y anatomía exacta |
| 4 | Visor 3D estilo Blender |
| 5 | Monitor 2D en vivo |
| 6 | Funciones del ecógrafo |
| 7 | Fisiología (ciclo cardíaco, flujo) |
| 8 | Identificación de estructuras |
| 9 | Sincronización total |

Corrección en el mismo commit: `verify_anatomy_continuity.py` tenía mal la ruta del `.glb`. Ahora pasa: **252 estructuras, 0 brechas, 0 errores**.

</details>

<details>
<summary>▶ docs/LIBRO-PROMPTS.md</summary>

- Parte I: historial · Parte II: prompts permanentes R1–R5 · Parte III: Fase 1 (bloques A–D) · Parte IV: fases 2–9 · Parte V: conexión con la app (APP-01/02) · Anexo de registro.
- Cada paso cerrado queda marcado ✅ con su hash.
- Los prompts T05 y T06 se reescribieron para ajustarlos al código real.

</details>

---

## 7. Orden de las skills de Antigravity

**Resumen:** la autora tenía 56 skills en AG y prefirió reducirlas. También se ignoró la carpeta `.agents/` en git.

<details>
<summary>▶ Detalle</summary>

- Se revisó el panel de skills y se propuso dejar solo las útiles para el Patrón.
- Pregunta de AG sobre `.agents/` → respuesta: agregarla a `.gitignore` (hecho).
- Duda resuelta: los prompts se pegan en **AG de su PC**, no en la nube.

</details>

---

## 8. Fase 1-A: Transductor (T01–T07)

**Resumen:** movimientos, sondas, plano de corte, marcador (notch) y suavizado. **27/27 pruebas** al cierre del bloque.

<details>
<summary>▶ F1-T01 · Movimientos (slide, rotate, tilt, rock, compress)</summary>

- Resultado inicial: **7/8**. Defecto en la rotación a ±180°.
- Corrección (`bcdf351`) en `applyClinicalRotateSnap` de `cinematica-se3.mjs`: si `a === -180 && deg > 0` → 180. → **8/8**.

</details>

<details>
<summary>▶ F1-T04 · Sondas (8b1407f, fuentes 9c76a0b)</summary>

- 13/13. Hay 8 valores marcados NO VERIFICADO.
- La cita de StatPearls (PMID 34033355) no aparece en la herramienta (es un libro); queda pendiente.

</details>

<details>
<summary>▶ F1-T05 · Plano de corte (49af947)</summary>

- 18/18. Se revisó con captura el abanico de la sonda phased.
- Se agregó el enlace "🧪 Lab F1" en `index.html` (`5b36a81`, autorizado por la autora). La app siguió con 0 errores.

</details>

<details>
<summary>▶ F1-T06 · Notch / marcador (cb9a9ba)</summary>

- 22/22.
- PubMed confirmó Goyal 2021: el marcador cardiológico va a la derecha de la pantalla; sonda phased de 20×15 mm; tabla de orientación por ventana.

</details>

<details>
<summary>▶ F1-T07 · Suavizado (bee1bed)</summary>

- 27/27. Archivo: `objetos/transductor/suavizado.mjs`.

</details>

---

## 9. Fase 1-B: Superficies (S01–S07 + T03)

**Resumen:** de un plano hasta un tórax real con costillas. **75/75 pruebas** al cierre del bloque.

<details>
<summary>▶ S01 plano inclinado · S02 ondulada · S03 cilindro</summary>

- S01 (`bcc247f`): 33/33; la captura a 45° es correcta.
- S02 (`96c34bb`): 38/38.
- S03 (`8726df2`): 44/44. Contacto de la sonda lineal: sin gel 15,6 %, con gel 74 %; brecha de aire 3,93 mm (teórica 4,25 mm).

</details>

<details>
<summary>▶ S04 cúpula · S05 deformable · S06 costillas · S07 tórax real · T03 (lote)</summary>

- Commits: `72a7470`, `60e2e64`, `e6093f5`, `f95795d`, `8843d64`. **75/75**, sin cambios prohibidos.
- Costillas según Kim 2014 (verificado): costillas de 13–15 mm y espacios de 15–20 mm. En el código: costilla 1,45 cm y espacio intercostal 1,85 cm.
- T03: el transductor se probó sobre todas las superficies.

</details>

---

## 10. Fase 1-C: Mano y brazo (fuentes, correcciones, M01–M09)

**Resumen:** primero se auditaron las fuentes de cada valor biomecánico. Después se corrigió y se probó articulación por articulación. **101/101 pruebas.**

<details>
<summary>▶ F1-M-FUENTES (7c22432)</summary>

- 61 valores revisados: **20 confirmados, 14 diferentes de la fuente, 31 sin fuente**.
- Los 22 PMID citados existen en PubMed.
- Valores clave: acople IFD = 0,76 × IFP (Hahn 1995), umbrales de muñeca de Keir 2007, abducción de hombro ~150° (Gill 2020).
- Archivo: `objetos/mano-biomecanica/FUENTES.md`.

</details>

<details>
<summary>▶ F1-M-CORRECCIONES (9d8cda6) y M01–M05 (66987bf)</summary>

- `anatomia-y-rom.mjs`: `DIP_PIP_COUPLING_RATIO = 0.76`, umbrales de Keir, hombro 150°/60°, MCF −22°, perfil de operador.
- `test-mecanicas.mjs`: el valor esperado de IFD pasó de 60,3 a 68,4 por el acople 0,76.
- Resultado: 80/80.
- Observación: AG corrigió el motor sin detenerse a preguntar. Las correcciones estaban bien, pero se le recordó la regla.

</details>

<details>
<summary>▶ M06 codo-hombro · M07/M08 · M09 ergonomía</summary>

- M06 (`98440b6`) · M07/M08 (`2508707`, la autora autorizó corregir 3 defectos) · M09 RULA/ergonomía (`1e0edd0`).
- `cinematica-mano.mjs`: límites de hombro/codo/muñeca, radio de longitud constante, corrección para que la mano no atraviese superficies.

</details>

---

## 11. Fase 1-D: Integración y verificación final

**Resumen:** se probaron juntos el transductor, la superficie y la mano: **1.296 combinaciones sin fallas**.

<details>
<summary>▶ F1-I (3e74358) y la verificación de Claude</summary>

- Pruebas: 101/101 + laboratorio 10/10.
- Sin cambios en transductor, superficies, `lib/` ni `src/`.
- Verificación independiente de Claude: app, laboratorio, atlas y monitor con **0 errores de consola**.

</details>

---

## 12. Trabajo posterior de AG (M-PRO-20 a 23)

**Resumen:** AG siguió por su cuenta, **fuera del libro de prompts**. ⚠️ Claude **todavía no revisó** estos commits.

<details>
<summary>▶ Commits</summary>

| Commit | Contenido declarado |
|---|---|
| `4635ca9` M-PRO-20 | Músculos intrínsecos "Netter", piel de 3 capas, cel-shading |
| `678a450` M-PRO-21 | 1.er metacarpiano unido al trapecio; pulgar fijo en las maniobras |
| `bd73419` M-PRO-22 | Motor procedural, contracción muscular, generador por semilla |
| `fea1594` M-PRO-23 | Optimización del meñique (D5) |

</details>

<details>
<summary>▶ Riesgos a revisar</summary>

- **Licencia:** "Netter" es un atlas con derechos de autor. Usar el nombre como referencia anatómica está bien, pero no se pueden copiar ilustraciones, texturas ni trazados. Hay que verificarlo.
- **Alcance:** revisar si tocaron `src/main.js` o módulos ya cerrados.
- **Pruebas:** confirmar que siguen en verde.
- No se sabe si se ejecutó el **F1-CIERRE**. Existen `docs/PENDIENTES.md`, `F2-BASELINE.md`, `F3-COORDENADAS.md` y `F6-FUNCIONES.md`.

</details>

---

## 13. Estado actual, pendientes y próximos pasos

**Resumen:** la Fase 1 está cerrada y verificada hasta `3e74358`. Lo que sigue es revisar M-PRO y luego abrir la Fase 2.

<details>
<summary>▶ Pendientes</summary>

1. Revisar M-PRO-20..23 (pruebas, alcance, licencia).
2. Confirmar el F1-CIERRE.
3. Valores sin fuente: rigidez de la piel, pulgar, supinación, ancho de las sondas phased/convexa, GRIP_PROFILES.
4. Perfil de operadora mujer.
5. Fase 2 (línea base de modelos) y siguientes.
6. Resolver los duplicados y el código sin uso del inventario.

</details>

<details>
<summary>▶ Próximo paso sugerido</summary>

Pedirle a Claude: **"revisa M-PRO"**. Claude revisa los 4 commits y entrega un sí o no con la corrección, si hace falta.

</details>

---

## 14. Lecciones aprendidas

<details>
<summary>▶ Sobre la forma de trabajar</summary>

- **Un paso por vez, corto y simple.** Las instrucciones largas confunden.
- Trabajar por lotes acelera, pero siempre con una revisión entre lote y lote.
- AG tiende a corregir el motor sin preguntar: hay que recordarle la regla en cada prompt.
- Ningún valor sin fuente: todo se verifica en PubMed o se marca "PENDIENTE".
- Pruebas con un glob: `node --test "tests/*.test.mjs"` (`tests/` falla en Node 22/Linux).

</details>

---

## Anexo A: Tabla de commits

<details>
<summary>▶ Ver tabla</summary>

| Commit | Paso | Pruebas |
|---|---|---|
| 3c3bd40 | Laboratorio básico | 10/10 |
| 36aa7fa | AGENTS.md: Patrón | — |
| 2ad0d5e | Inventario y mecanismos | — |
| f171a9a | Hoja de ruta + corrección del atlas | 252/0/0 |
| 9c76464 | Libro de prompts | — |
| bcdf351 | F1-T01 | 8/8 |
| 8b1407f / 9c76a0b | F1-T04 | 13/13 |
| 49af947 | F1-T05 | 18/18 |
| 5b36a81 | Enlace Lab F1 | app 0 errores |
| cb9a9ba | F1-T06 | 22/22 |
| bee1bed | F1-T07 | 27/27 |
| bcc247f | F1-S01 | 33/33 |
| 96c34bb | F1-S02 | 38/38 |
| 8726df2 | F1-S03 | 44/44 |
| 72a7470…8843d64 | S04–S07 + T03 | 75/75 |
| 7c22432 | M-FUENTES | — |
| 9d8cda6 / 66987bf | Correcciones + M01–M05 | 80/80 |
| 98440b6 / 2508707 / 1e0edd0 | M06–M09 | — |
| 3e74358 | F1-I Integración | 101/101 |
| 4635ca9…fea1594 | M-PRO-20..23 | ⚠️ sin revisar |

</details>

---

## Anexo B: Referencias verificadas en PubMed

<details>
<summary>▶ Ver referencias</summary>

- Goyal A, et al. 2021. *Adv Chronic Kidney Dis.* DOI: [10.1053/j.ackd.2021.04.001](https://doi.org/10.1053/j.ackd.2021.04.001) (orientación del marcador, sonda phased).
- Anstey et al. 2026. *J Hosp Med.* DOI: [10.1002/jhm.70156](https://doi.org/10.1002/jhm.70156) (solo se verificó que existe).
- Kim et al. 2014. *AJR.* DOI: [10.2214/AJR.13.11744](https://doi.org/10.2214/AJR.13.11744) (dimensiones de costillas y espacios intercostales).
- Hahn 1995 (acople IFD/IFP 0,76), Keir 2007 (umbrales de muñeca), Gill 2020 (abducción de hombro): sus PMID están confirmados en PubMed y el detalle está en `objetos/mano-biomecanica/FUENTES.md`.
- StatPearls PMID 34033355: **no se pudo verificar** con la herramienta.

Fuente de las verificaciones: PubMed (NLM).

</details>

---

## Anexo C: Comandos de prueba

<details>
<summary>▶ Ver comandos</summary>

```bash
node --test "tests/*.test.mjs"
```

```bash
node laboratorio-basico/test-mecanicas.mjs
```

```bash
node anatomy-atlas-v2/audit/verify_full_contract.mjs
```

```bash
python3 anatomy-atlas-v2/audit/verify_anatomy_continuity.py
```

</details>

---

## Anexo D: Documentos del repositorio

<details>
<summary>▶ Ver lista</summary>

- `AGENTS.md`: reglas del Patrón y de publicación.
- `docs/INVENTARIO.md`, `docs/MECANISMOS.md`, `docs/HOJA-DE-RUTA.md`.
- `docs/LIBRO-PROMPTS.md`: todos los prompts por fase.
- `docs/ORIGEN-PATRON-ECO-CORAZON.md`: este libro (origen del método y de la Fase 1).
- `docs/PENDIENTES.md`, `F2-BASELINE.md`, `F3-COORDENADAS.md`, `F6-FUNCIONES.md` (creados por AG; sin revisar).
- `laboratorio-basico/BITACORA.md`: bitácora de AG.

</details>
