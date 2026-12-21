# Libro de Prompts · Eco Corazón

Registro de las instrucciones entregadas a **Antigravity (AG)**, con lo que respondió cada una, y la secuencia de prompts pendientes para llegar al simulador completo.

- **Autora del proyecto:** dueña de `ecocardio-studio`
- **Redacta los prompts y revisa los resultados:** Claude
- **Ejecuta:** Antigravity (AG), en el PC
- **Inicio del registro:** 2026-12-20

---

## Índice

- [Cómo usar este libro](#cómo-usar-este-libro)
- [Parte I · Historial: lo que ya se hizo](#parte-i--historial-lo-que-ya-se-hizo)
- [Parte II · Prompts de uso permanente](#parte-ii--prompts-de-uso-permanente)
- [Parte III · Fase 1: simular objetos y movimientos](#parte-iii--fase-1-simular-objetos-y-movimientos)
- [Parte IV · Fases 2 a 9](#parte-iv--fases-2-a-9)
- [Parte V · Conexión con la app principal](#parte-v--conexión-con-la-app-principal)
- [Anexo · Tabla de registro](#anexo--tabla-de-registro)

---

## Cómo usar este libro

1. **Un prompt por vez**, en el orden del índice. No se salta ninguno.
2. Los prompts se pegan **en AG, en el PC**.
3. Cuando AG termina, la respuesta o la palabra **"listo"** va a **Claude**. Claude revisa el commit en GitHub y aprueba o corrige.
4. Cada prompt sigue el **ciclo del Patrón** que está en `AGENTS.md`: definir salida → prueba → código mínimo → probar → guardar → preguntar. Por eso los prompts son cortos: el ciclo ya está escrito ahí.
5. Si una prueba falla, AG **se detiene y reporta**. Nunca ajusta la prueba para que pase.
6. Al terminar cada paso se anota una línea en el [Anexo](#anexo--tabla-de-registro).

**Frase final de todo prompt** (ya incluida en cada uno):
> Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.

---

## Parte I · Historial: lo que ya se hizo

| # | Paso | Quién | Instrucción, en corto | Salida, en pocas palabras | Commit |
|---|---|---|---|---|---|
| 0 | Antecedente | AG | Crear un laboratorio aislado con superficie plana, transductor y mano | `laboratorio-basico/` funciona, sin errores, 10/10 pruebas | `3c3bd40` |
| 1 | **P0 · Constitución** | AG | Escribir el Patrón Eco Corazón en `AGENTS.md` | Reglas guardadas; AG las lee en cada conversación | `36aa7fa` |
| 2 | **P1 · Inventario** | Claude | Mapear todo el código: función real, función en código, pruebas, duplicados | `docs/INVENTARIO.md` y `docs/MECANISMOS.md`; 6 duplicados, código sin uso, 5 brechas | `2ad0d5e` |
| 3 | **P2 · Hoja de ruta** | Claude | 9 fases con su condición de cierre; reparar la auditoría del atlas | `docs/HOJA-DE-RUTA.md`; auditoría del atlas pasa (252 estructuras, 0 errores) | `f171a9a` |
| 4 | **Ordenar skills** | AG | Dejar solo las skills útiles para este proyecto | De 56 a 11 skills activas; `.agents/` fuera de GitHub | sin commit (queda en el PC) |
| 5 | **F1-T01 · Movimientos** | AG | Una prueba por cada movimiento del transductor | 7/8 pasan. **Defecto real:** a +180° el motor informa −180°. AG se detuvo sin esconderlo | ver 5b |
| 5b | **F1-T01 · Corrección** | AG | Conservar el signo en ±180°, con o sin imán de ángulos | 8/8 y 10/10. Defecto corregido con 2 líneas; Claude lo revisó y está bien | `bcdf351` |

---

## Parte II · Prompts de uso permanente

Se usan cuando hace falta, en cualquier fase.

### R1 · Reinicio (al abrir AG cada día)
```
Ejecuta git pull origin main. Lee AGENTS.md, docs/HOJA-DE-RUTA.md, docs/MECANISMOS.md, docs/LIBRO-PROMPTS.md y las últimas 10 líneas de laboratorio-basico/BITACORA.md.
Corre node --test "tests/*.test.mjs" y node laboratorio-basico/test-mecanicas.mjs.
Dime en máximo 10 líneas: fase activa, último paso cerrado, pruebas (verde/rojo), qué quedó a medias y cuál es el siguiente prompt del libro.
No modifiques nada.
```

### R2 · Desbloqueo (cuando AG da vueltas o algo se rompe)
```
Detente. No sigas intentando arreglos.
1. En 3 líneas: qué intentabas, qué esperabas, qué pasó.
2. Vuelve al último commit con todas las pruebas en verde (dime cuál) y confirma que ahí funciona.
3. Reproduce el problema con el caso más pequeño posible, aislado.
4. Máximo 2 causas probables y una prueba que distinga entre ellas.
5. Propón UNA corrección mínima y espera mi "sí". Si en 2 intentos no funciona, se revierte y la pieza se divide en partes más pequeñas.
```

### R3 · Cierre de fase
```
Evalúa la puerta de la fase [F] según docs/HOJA-DE-RUTA.md.
1. Corre TODAS las pruebas y pega el resultado.
2. Abre cada laboratorio y la app principal en el navegador: errores de consola (deben ser 0).
3. Tabla de mecanismos de la fase: estado, prueba, fuente pendiente.
4. Veredicto: PUERTA VERDE o ROJA, con la razón.
5. Si es verde: actualiza HOJA-DE-RUTA.md (fase cerrada, siguiente activa) y crea CHANGELOG.md si no existe. Commit "[F]: cierre de fase" y push.
```

### R4 · Revisión cruzada (para pedirle a otra IA que revise a AG)
```
Revisa el último commit de ecocardio-studio (git show HEAD).
1. ¿El cambio hace solo lo que dice el mensaje del commit?
2. ¿Alguna prueba quedó débil o se ajustó para pasar?
3. ¿Algún valor numérico nuevo sin fuente?
Responde en máximo 10 líneas. No modifiques nada.
```

### R5 · Publicar en el sitio
Se usa solo cuando un paso cambia lo que se ve en pantalla.
```
Todas las pruebas están en verde. Aplica la regla de publicación de AGENTS.md: actualiza el ?v= en todo el proyecto, abre el sitio local y confirma 0 errores de consola, commit y push a main. Dame el enlace en vivo y el hash.
```

---

## Parte III · Fase 1: simular objetos y movimientos

**Objetivo:** que mano y transductor se muevan sobre las 8 superficies sin atravesarlas, con una prueba por mecanismo.
**Dónde se trabaja:** `laboratorio-basico/`, `superficies-base/`, `objetos/`.
**Regla de la fase:** no se toca `src/main.js` ni `index.html`.

### Bloque A · Transductor

#### F1-T01 · Una prueba por movimiento ✅ *(hecho: ver Historial 5 y 5b)*

#### F1-T04 · Tipos de sonda ✅ *(hecho: `8b1407f`, fuentes precisadas en `9c76a0b`)*
```
PASO F1-T04 · Sondas lineal, sectorial (phased) y convexa. Aplica el ciclo de AGENTS.md.
Salida: tests/f1-t04-sondas.test.mjs que compruebe, para cada sonda de transductor/transductor-specs.mjs:
- ancho de huella y forma del haz (rectangular / sector / abanico) según su spec,
- que el contacto de 9 puntos use el ancho propio de cada sonda (el rock de 30° levanta (W/2)·sin 30° con su W).
Agrega a SPEC-TRANSDUCTOR-SE3.md una tabla con las medidas de cada sonda y su fuente (ficha técnica de fabricante o texto de física de ultrasonido). Si no hay fuente: PENDIENTE DE VERIFICAR.
No cambies el motor; si una prueba falla, detente y reporta.
Si pasa: MECANISMOS.md (F1-T04 ✅), BITACORA.md, commit "F1-T04: ..." y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-T05 · Plano de corte del haz ✅ *(hecho: `49af947`)*
```
PASO F1-T05 · Plano de corte y campo de visión del haz. Aplica el ciclo de AGENTS.md.
Contexto: transductor/transductor-beam.mjs solo dibuja la línea central; lib/probe-geometry.mjs ya tiene worldToScanPlane y scanPlaneToWorld (los usa la app principal: NO los cambies).

1. SALIDA DEFINIDA: crear objetos/transductor/plano-corte.mjs (sin DOM) que reciba la pose de solveTransducerOnSurface (origin, beamDir, markDir, planeNormal) y una sonda de PROBE_SPECS, con:
   - worldToScan(pose, punto) → { lateralCm, depthCm, elevationCm } (elevationCm = distancia firmada al plano, a lo largo de planeNormal),
   - scanToWorld(pose, lateralCm, depthCm) → punto 3D,
   - isInsideFieldOfView(spec, lateralCm, depthCm, depthMaxCm) → true/false según la forma del haz:
     linear = rectángulo de ancho footprintWidthCm; phased y curvilinear = abanico de apertura apertureDeg con vértice virtual detrás de la piel a (W/2)/tan(apertura/2). Declara esta geometría en la SPEC como modelo del simulador (PENDIENTE DE VERIFICAR contra física de ultrasonido).

2. PRUEBAS en tests/f1-t05-plano-corte.test.mjs:
   a) scanToWorld y worldToScan son inversas (ida y vuelta ±0,001 cm) en 20 puntos.
   b) Coinciden con lib/probe-geometry.mjs (mismo lateral y profundidad ±0,001) para la misma pose.
   c) Un punto 5 cm bajo el centro de la sonda: lateral 0, profundidad 5, elevación 0 (±0,01).
   d) Con rotate 90°, un punto que estaba en el plano (lateral 2 cm) pasa a quedar fuera (|elevación| = 2 ±0,01).
   e) Campo de visión: en la lineal, lateral 2,0 cm a 3 cm de profundidad está dentro y 2,2 cm fuera; en la phased, a 10 cm de profundidad el ancho visible es mayor que en la piel; nada más profundo que depthMaxCm está dentro.

3. LABORATORIO: botón "Mostrar plano de corte" que dibuje una lámina semitransparente con la forma real del campo de visión de la sonda elegida (rectángulo o abanico), desde la piel hasta la profundidad por defecto de la sonda, y que siga a la sonda en los 6 movimientos. Abre el laboratorio: 0 errores de consola. Capturas en laboratorio-basico/capturas/F1-T05-lineal.png, F1-T05-phased.png y F1-T05-convexa.png.

4. No modifiques cinematica-se3.mjs, transductor-specs.mjs, lib/ ni src/. Si una prueba falla, no la ajustes: detente y reporta.

5. Ejecuta node --test "tests/*.test.mjs" y node laboratorio-basico/test-mecanicas.mjs (todo debe seguir en verde).

6. Si pasa: MECANISMOS.md (F1-T05 ✅), BITACORA.md, Anexo de docs/LIBRO-PROMPTS.md. Como cambia lo visible en el laboratorio, aplica la regla de publicación de AGENTS.md (actualizar ?v= en laboratorio-basico y sus imports). Commit "F1-T05: plano de corte y campo de visión" y push.

Responde con: salida de las pruebas, archivos tocados, enlace al laboratorio en vivo, hash del commit y lo que haya fallado.
```

#### F1-T06 · Marcador de orientación (notch) ✅ *(hecho: `cb9a9ba`; convención cardiológica confirmada por Claude en PubMed: Goyal 2021, DOI 10.1053/j.ackd.2021.04.001)*
```
PASO F1-T06 · Marcador de orientación (notch). Aplica el ciclo de AGENTS.md.
Contexto: PROBE_SPECS define defaultMarkerSide (linear "left", phased "right", curvilinear "left"). En la imagen ecográfica, el notch corresponde a un lado de la pantalla según la convención (cardiológica: marcador a la derecha de la pantalla; radiológica/general: a la izquierda). Verifica esto con fuente antes de programar; si no hay fuente verificable, PENDIENTE DE VERIFICAR.

1. SALIDA DEFINIDA: crear objetos/transductor/notch.mjs (sin DOM) con:
   - notchWorldDir(pose) → siempre +markDir de la pose,
   - notchScreenSide(spec, convencion) → "left" | "right",
   - lateralToScreenX(lateralCm, spec, convencion, anchoPantallaPx) → posición horizontal en pantalla, de modo que lo que está del lado del notch aparece del lado del marcador en pantalla.

2. PRUEBAS en tests/f1-t06-notch.test.mjs:
   a) El notch es +markDir en reposo y después de cada uno de los 6 movimientos (y gira con rotate: a 90° apunta a donde antes apuntaba -planeNormal o +planeNormal, según el motor; documenta cuál).
   b) Un punto en el plano con lateral +2 cm (lado del notch) cae del lado del marcador en pantalla, en ambas convenciones.
   c) Cambiar de convención invierte la pantalla izquierda/derecha, pero NO cambia la dirección del notch en 3D.
   d) Rotate 180° invierte qué estructura queda del lado del marcador.

3. LABORATORIO: el notch visible en la sonda (ya existe una marca: reutilízala), una flecha sobre la superficie que muestre su dirección y una pequeña vista "pantalla" (rectángulo 2D esquemático) con el punto del marcador del lado correcto y un selector de convención. 0 errores de consola. Capturas F1-T06-cardio.png y F1-T06-radio.png.

4. No modifiques cinematica-se3.mjs, transductor-specs.mjs, lib/ ni src/. Si una prueba falla, no la ajustes: detente y reporta.

5. Ejecuta node --test "tests/*.test.mjs" y node laboratorio-basico/test-mecanicas.mjs.

6. Si pasa: MECANISMOS.md (F1-T06 ✅), BITACORA.md, Anexo de docs/LIBRO-PROMPTS.md, ?v= del laboratorio (regla de publicación). Commit "F1-T06: notch y convención de pantalla" y push.

Responde con: salida de las pruebas, archivos tocados, fuente de la convención (o PENDIENTE), enlace al laboratorio en vivo, hash del commit y lo que haya fallado.
```

#### F1-T07 · Movimiento suave (inercia) ✅ *(hecho: `bee1bed`)*
```
PASO F1-T07 · Suavizado del movimiento. Aplica el ciclo de AGENTS.md.
Salida: objetos/transductor/suavizado.mjs (sin DOM) que filtre los cambios de pose entre cuadros:
- con una entrada en escalón (slide de 0 a 3 cm) la pose llega al 95 % en ≤ 300 ms y nunca se pasa del objetivo,
- con la entrada quieta, la pose queda quieta (sin temblor).
Pruebas en tests/f1-t07-suavizado.test.mjs. Conectar solo en el laboratorio, con un interruptor "Suavizado sí/no".
MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Bloque B · Superficies

#### F1-S01 · Plano inclinado ✅ *(`bcc247f`)*
```
PASO F1-S01 · Plano inclinado. Aplica el ciclo de AGENTS.md.
Salida: superficies-base/plano-inclinado.mjs que extienda BaseSurfaceField (mismo contrato que plano-nivel0.mjs), con ángulo configurable 0–45°.
Pruebas en tests/f1-s01-plano-inclinado.test.mjs:
- normal unitaria e igual al ángulo pedido (±0,1°),
- projectPoint y raycast exactos (±0,01 cm),
- el transductor en reposo sobre el plano inclinado: contacto 100 % y airGap 0.
En el laboratorio: selector de superficie "Plano 0 / Inclinado" y control del ángulo. Captura F1-S01.png.
MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-S02 a S04 · Ondulada, cilindro y cúpula ✅ *(`96c34bb`, `8726df2`, `72a7470`)*
```
PASO F1-S02/S03/S04 · Migrar superficies al contrato nuevo. Aplica el ciclo de AGENTS.md.
Hoy existen en superficie-torax/surface-sandbox.mjs (ParametricSurfaceField: wavy, cylinder, dome), que usa la app principal. NO las borres ni las cambies.
Crea en superficies-base/ una versión nueva de cada una que extienda BaseSurfaceField, conservando las mismas medidas.
UNA superficie por commit, en este orden: ondulada (S02), cilindro (S03), cúpula (S04). Detente después de cada una y espera mi "sí".
Pruebas por superficie: normal unitaria, projectPoint exacto, raycast exacto y el mismo punto/normal que la versión antigua (±0,01 cm) en 20 puntos de muestra.
Agrégala al selector del laboratorio. Captura por superficie.
MECANISMOS.md, BITACORA.md, commit "F1-S0X: ..." y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-T03 · Transductor sobre las superficies curvas ✅ *(`8843d64`, lote)*
```
PASO F1-T03 · Transductor sobre S1–S4. Aplica el ciclo de AGENTS.md.
Salida: tests/f1-t03-superficies.test.mjs que repita las 8 pruebas de F1-T01 sobre plano inclinado, ondulada, cilindro y cúpula.
En superficies curvas, la tolerancia de cada prueba se justifica en la SPEC (por ejemplo, contacto < 100 % esperable en la cúpula con sonda lineal).
Además: un slide de 5 cm por la superficie nunca deja la sonda flotando ni la mete dentro de la piel (|signedDistance| ≤ indentación permitida).
No cambies el motor; si falla, detente y reporta.
MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-S05 · Piel deformable ✅ *(`60e2e64`, lote; valores PENDIENTES)*
```
PASO F1-S05 · Superficie que se hunde con la compresión. Aplica el ciclo de AGENTS.md.
Salida: superficies-base/deformable.mjs: la piel se hunde bajo la huella según la rigidez del tejido (stiffness01) y vuelve a su forma al soltar.
Pruebas: hundimiento máximo bajo el centro de la sonda; 0 a más de 3 cm de distancia; vuelve a 0 al quitar la compresión; nunca más profundo que el tope óseo.
Los valores de rigidez y hundimiento llevan fuente o PENDIENTE DE VERIFICAR.
Laboratorio + captura. MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-S06 · Costillas (zonas sin ventana) ✅ *(`e6093f5`, lote; anchos verificados por Claude en PubMed: Kim 2014, DOI 10.2214/AJR.13.11744)*
```
PASO F1-S06 · Costillas. Aplica el ciclo de AGENTS.md.
Salida: superficies-base/costillas.mjs: plano con bandas de hueso (costillas) y espacios intercostales; el contrato informa boneBlocked y boneCoverage por punto.
Pruebas: sobre costilla boneBlocked = true y la sonda no se hunde; en el espacio intercostal sí; una sonda sectorial cabe entre costillas y una lineal ancha queda parcialmente bloqueada.
Ancho de costilla y de espacio intercostal con fuente anatómica o PENDIENTE DE VERIFICAR.
Laboratorio + captura. MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-S07 · Tórax real con respiración ✅ *(`f95795d`, lote)*
```
PASO F1-S07 · Tórax real. Aplica el ciclo de AGENTS.md.
Hoy existe superficie-torax/thorax-surface-field.mjs (ThoraxSurfaceField, con respiración), que usa la app principal. NO la cambies.
Crea un adaptador en superficies-base/torax-real.mjs que la exponga con el contrato BaseSurfaceField.
Pruebas: el contrato se cumple en 50 puntos del tórax; con la respiración la superficie se mueve y vuelve al punto de partida en un ciclo completo; el transductor no queda flotando durante la respiración.
Laboratorio + captura. MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Bloque C · Mano y brazo

#### F1-M-FUENTES · Verificar los valores de la mano (antes de programar)
```
PASO F1-M-FUENTES · Fuentes de la mano. NO programes.
Lee objetos/mano-biomecanica/anatomia-y-rom.mjs (SEGMENT_LENGTHS_CM, JOINT_ROM_SPECS, GRIP_PROFILES) y cinematica-mano.mjs (acople IFD ≈ 0,67 · IFP, semáforo de ergonomía).
Usa pubmed-database y citation-checker. Para CADA valor numérico:
- valor actual en el código,
- fuente encontrada (autor, año, revista, DOI) y valor que da la fuente,
- veredicto: CONFIRMADO / DIFERENTE (con el valor correcto) / SIN FUENTE.
No inventes referencias: si citation-checker no confirma una cita, márcala SIN FUENTE.
Entrega objetos/mano-biomecanica/FUENTES.md con la tabla. Commit "F1-M-FUENTES: ..." y push.
Responde con: resumen (cuántos confirmados, diferentes, sin fuente), archivo y hash.
```
> Después de este paso, conviene pasar `FUENTES.md` a otra IA con el prompt R4 para una segunda revisión.

#### F1-M01 a M05 · Una prueba por articulación
```
PASO F1-M01..M05 · Prueba por articulación. Aplica el ciclo de AGENTS.md.
Usando los valores CONFIRMADOS de FUENTES.md (si hay DIFERENTES, corrígelos primero en un commit aparte y avísame):
Crea tests/f1-m-articulaciones.test.mjs con una prueba por articulación, en este orden:
M01 muñeca (flexo-extensión, desviación radial/cubital) · M02 prono-supinación · M03 pulgar (CMC, MCF, IF) · M04 dedos (MCF, IFP, IFD) · M05 acoples entre articulaciones.
Cada prueba: dentro del rango se acepta, fuera del rango se limita al tope, las longitudes de los huesos no cambian al mover.
Si falla, detente y reporta.
MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-M06 · Codo y hombro
```
PASO F1-M06 · Codo y hombro. Aplica el ciclo de AGENTS.md.
Salida: extender la cadena del brazo en objetos/mano-biomecanica/ con codo (flexo-extensión) y hombro (flexión, abducción, rotación), con rangos con fuente (agrégalos a FUENTES.md).
Pruebas: rangos y topes; longitudes constantes; la posición de la mano cambia de forma coherente al mover el hombro con la muñeca fija.
Laboratorio: sliders de codo y hombro en la pestaña Mano. Captura F1-M06.png.
MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-M07 y M08 · Agarres y mano que sigue a la sonda
```
PASO F1-M07/M08 · Agarres y seguimiento. Aplica el ciclo de AGENTS.md.
Pruebas en tests/f1-m07-m08.test.mjs:
- M07: los 3 agarres (palmar, lápiz, pinza) dejan todas las articulaciones dentro de su rango.
- M08: con cada uno de los 6 movimientos del transductor, la mano lo sigue sin salir de rango y sin atravesar la superficie (probar en plano 0, inclinado y cúpula).
- Si el transductor pide una postura imposible, la mano llega al tope y el laboratorio lo indica (no se deforma).
Si falla, detente y reporta.
MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-M09 · Semáforo de ergonomía
```
PASO F1-M09 · Ergonomía. Aplica el ciclo de AGENTS.md.
Revisa en FUENTES.md el criterio del semáforo (verde/amarillo/rojo). Si no tiene fuente, búscala (guías de ergonomía para ecografistas o literatura sobre lesiones musculoesqueléticas del ecografista).
Pruebas: la postura neutra da verde; cada umbral cambia de color exactamente donde dice la fuente.
En el laboratorio, el semáforo muestra qué articulación causa el color. Captura.
MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Bloque D · Integración y cierre de Fase 1

#### F1-I · Mano + transductor + todas las superficies
```
PASO F1-I · Integración de la Fase 1. Aplica el ciclo de AGENTS.md.
Salida: tests/f1-integracion.test.mjs que recorra 8 superficies × 3 sondas × 3 agarres × los 6 movimientos (valores en -tope, 0 y +tope) y compruebe en cada caso:
ninguna pieza atraviesa la superficie, articulaciones en rango, base ortonormal, contacto informado.
Reporta la tabla de combinaciones que fallen (no las ocultes).
En el laboratorio, la pestaña Integración permite elegir superficie, sonda y agarre. Captura.
Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F1-CIERRE
Usar **R3** con `[F] = F1`.

---

## Parte IV · Fases 2 a 9

Cada fase empieza con **R1** y termina con **R3**. Los prompts de estas fases se afinarán con lo que entregue la fase anterior; su orden y sus salidas ya quedan fijos.

### Fase 2 · Modelar objetos

#### F2-01 · Modelos visuales de sondas y mano
```
PASO F2-01 · Modelos visuales. Aplica el ciclo de AGENTS.md.
Mejora solo la FORMA visual (mallas, materiales, luz) de las 3 sondas (transductor-model.mjs) y de la mano (mano-mesh-builder.mjs, piel sobre el esqueleto).
Regla: la cinemática no cambia. Todas las pruebas de la Fase 1 deben seguir en verde.
Antes/después: capturas por sonda y por agarre. Rendimiento: medir cuadros por segundo antes y después, en PC y en vista de tablet (no debe bajar más de 10 %).
Commit y push. Si cambia lo visible en el sitio, usar R5.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Fase 3 · Anatomía exacta

#### F3-01 · Sistema de coordenadas común
```
PASO F3-01 · Coordenadas anatómicas. NO programes.
Lista cada estructura anatómica que existe (atlas NIH en assets/atlas-nih-v1.3/, AngioTAC en assets/thorax-angiotac/, anatomy-atlas-v2/, src/mesh-builders.js, src/right-arm-anatomy.js).
Para cada una: origen (real o paramétrica), unidades, sistema de coordenadas, licencia.
Propón UN sistema de coordenadas común (en cm) y cómo llevar cada estructura a él.
Entrega docs/F3-COORDENADAS.md. Commit y push. Espera mi "sí" antes de mover nada.
```

#### F3-02 · Una estructura por paso (se repite)
```
PASO F3-02-[ESTRUCTURA] · [corazón / tórax y costillas / pulmón y pleura / diafragma / hígado / aorta / VCI / suprahepáticas / ...]. Aplica el ciclo de AGENTS.md.
Salida: la estructura cargada en el sistema común, con SPEC que declare origen, fuente y licencia.
Pruebas: está en la posición esperada respecto de sus vecinas (distancias clave con fuente anatómica, ±tolerancia justificada); no se cruza con otras estructuras.
Visible en anatomy-atlas-v2/ con captura.
MECANISMOS.md, BITACORA.md, commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Fase 4 · Visor 3D de aprendizaje (estilo Blender)

#### F4-01 · Cámara
```
PASO F4-01 · Cámara estilo Blender. Aplica el ciclo de AGENTS.md.
Salida: un módulo de cámara aislado (sin DOM en la lógica) con: órbita 360° libre, paneo arriba/abajo/izquierda/derecha, zoom con límites (nunca atraviesa el objeto ni lo pierde), vistas fijas (frontal, lateral, superior, eje de la sonda) y botón "volver a la vista inicial". Mouse, teclado y táctil.
Pruebas: límites de zoom, la vista inicial se recupera exacta, la órbita completa vuelve al punto de partida.
Primero en un laboratorio aislado. Captura de cada vista fija. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F4-02 · Aislar estructuras
```
PASO F4-02 · Aislar, ocultar y transparentar. Aplica el ciclo de AGENTS.md.
Salida: en el visor, cada estructura se puede aislar (solo ella), ocultar o hacer transparente; un botón restaura todo.
Pruebas: aislar → solo esa estructura queda visible; restaurar → vuelve el estado inicial.
Captura aislando corazón, hígado y VCI. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Fase 5 · Monitor ecográfico 2D en vivo

#### F5-01 · Pruebas del monitor existente
```
PASO F5-01 · Red de seguridad del monitor. NO cambies su comportamiento.
Escribe pruebas para monitor-ecografia-real/bmode-engine.mjs y acoustic-physics.mjs: con una entrada fija, la imagen generada es siempre la misma (prueba de "foto de referencia"); la atenuación con la profundidad sigue la fórmula de la SPEC.
Abre monitor-aislado.html: 0 errores de consola, captura.
Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F5-02 · Corte del haz sobre la anatomía
```
PASO F5-02 · Del 3D al 2D. Aplica el ciclo de AGENTS.md.
Salida: el plano de corte de F1-T05 corta la anatomía de la Fase 3 y el monitor muestra ese corte en modo B en tiempo real, con el notch del lado correcto.
Pruebas: en las ventanas PLAX, PSAX, A4C, subcostal y VCI (poses de data/acoustic-windows.json), las estructuras esperadas aparecen en el corte.
Primero en un laboratorio aislado. Captura 3D + 2D por ventana. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Fase 6 · Funciones del ecógrafo (una perilla por paso)

#### F6-01 · Inventario de funciones
```
PASO F6-01 · Lista de funciones. NO programes.
Lista las funciones que ya existen en monitor-ecografia-real/ (mecanicas 01–05, monitor-console.js) y mediciones-ett/, y las que faltan: ganancia, TGC, profundidad, foco, rango dinámico, frecuencia, congelar/cine, modo M, Doppler color, PW, CW, mediciones (distancia, área, VTI), presets.
Para cada una: existe / incompleta / falta, archivo y prueba.
Propón el orden de trabajo. Entrega docs/F6-FUNCIONES.md. Commit y push.
```

#### F6-02 · Una función por paso (se repite)
```
PASO F6-02-[FUNCIÓN] · Aplica el ciclo de AGENTS.md.
Salida: la función cambia la imagen como en un equipo real.
Prueba: al mover la perilla de mínimo a máximo, la imagen cambia en el sentido esperado (por ejemplo, más ganancia = más brillo promedio).
Valores y comportamiento con fuente (texto de física de ultrasonido o manual de equipo). Laboratorio + captura. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Fase 7 · Mecánicas fisiológicas

#### F7-01 · Pruebas de los motores existentes
```
PASO F7-01 · Red de seguridad fisiológica. NO cambies su comportamiento.
Escribe pruebas para lib/cardiac-cycle.mjs y lib/hemodynamics.mjs:
- ciclo cardíaco: a 60, 90 y 120 lpm, la sístole y la diástole duran lo que dice specs/01; las válvulas abren y cierran en el orden correcto,
- hemodinamia: CSA = π(D/2)², VS = CSA × VTI, GC = VS × FC / 1000, Bernoulli 4v², con casos calculados a mano.
Revisa que specs/01 y specs/04 citen fuente para cada valor; lo que no, PENDIENTE DE VERIFICAR.
Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F7-02 · Respiración
```
PASO F7-02 · Respiración. Aplica el ciclo de AGENTS.md.
Salida: un motor de respiración (sin DOM) que mueva pulmón, diafragma, hígado y VCI, con respiración espontánea y ventilación mecánica.
Pruebas: el ciclo vuelve al inicio; la VCI cambia de diámetro según el modo de ventilación como describe la fuente; el diafragma desciende en inspiración.
Valores con fuente o PENDIENTE DE VERIFICAR. Laboratorio + captura. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F7-03 · Flujo en arterias y venas
```
PASO F7-03 · Flujos. Aplica el ciclo de AGENTS.md.
Salida: perfil de velocidad en el tiempo para arterias (pulsátil, ligado al ciclo cardíaco) y venas (fásico, ligado a la respiración y al corazón).
Pruebas: el pico arterial coincide con la sístole; el flujo venoso cambia con la respiración según la fuente.
Laboratorio + captura. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Fase 8 · Identificar estructuras

#### F8-01 · Etiquetas y modo pregunta
```
PASO F8-01 · Identificación. Aplica el ciclo de AGENTS.md.
Salida: al tocar una estructura en 3D o en 2D aparece su nombre; modo pregunta: "¿qué es esto?" con corrección y puntaje.
Prueba: cada estructura visible en el 2D corresponde a su malla 3D (mismo identificador).
Reutiliza src/tooltip-catalog.js y evalúa si coach-a5c/ sirve como base. Laboratorio + captura. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F8-02 · Recuperar módulos sin página
```
PASO F8-02 · Módulos huérfanos. Aplica el ciclo de AGENTS.md.
eco-pulmonar/, mediciones-ett/ y coach-a5c/ funcionaban pero hoy ninguna página los carga.
Para cada uno: crea su propia página de laboratorio, escribe una prueba mínima de su motor, confirma 0 errores de consola y saca una captura.
Uno por commit. Detente entre cada uno.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

### Fase 9 · Sincronización total

#### F9-01 · Reloj único
```
PASO F9-01 · Reloj único. Aplica el ciclo de AGENTS.md.
Salida: un reloj central (sin DOM) que entrega el mismo instante a ciclo cardíaco, respiración, flujos, deformación 3D, imagen 2D, modo M y Doppler.
Prueba: congelar en un instante y comprobar que todas las vistas muestran la misma fase (por ejemplo, telediástole en 3D, 2D, modo M y Doppler a la vez).
Laboratorio + captura. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### F9-02 · Escenarios clínicos
```
PASO F9-02 · Escenarios. Aplica el ciclo de AGENTS.md.
Usa data/clinical-scenarios.json (normal, bajo gasto, estenosis aórtica, fibrilación auricular).
Salida: cada escenario cambia a la vez la geometría 3D, la imagen 2D y el Doppler (hoy solo cambia el Doppler).
Cada cambio clínico con fuente o PENDIENTE DE VERIFICAR. Laboratorio + captura por escenario. Commit y push.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

---

## Parte V · Conexión con la app principal

Solo cuando una fase está cerrada (R3 en verde) **y** con autorización explícita de la autora.

#### APP-01 · Ordenar `src/main.js` antes de conectar
```
PASO APP-01 · Preparar la app principal. NO cambies lo que se ve.
1. Prueba de humo con Playwright: abre index.html, 0 errores de consola, captura de cada vista.
2. Versión anti-caché en un solo lugar (version.js).
3. Saca UNA sección de src/main.js por vez a src/app/, con la prueba de humo después de cada una y un commit por sección.
Detente después de cada sección y espera mi "sí".
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

#### APP-02 · Conectar una pieza nueva (se repite)
```
PASO APP-02-[ID] · Conectar [pieza] a la app principal.
Reemplaza la versión antigua indicada en docs/INVENTARIO.md (sección Duplicados) por la nueva.
Todas las pruebas y la prueba de humo en verde; capturas antes y después.
Usa R5 para publicar. Marca la pieza 🔗 en MECANISMOS.md.
Responde con: salida de las pruebas, archivos tocados, hash del commit y lo que haya fallado.
```

---

## Anexo · Tabla de registro

Una línea por paso terminado.

| Fecha | Prompt | Resultado en pocas palabras | Pruebas | Commit | Revisó |
|---|---|---|---|---|---|
| 2026-12-20 | P0 | Patrón en AGENTS.md | — | `36aa7fa` | Claude |
| 2026-12-20 | P1 | Inventario y catálogo | — | `2ad0d5e` | Claude |
| 2026-12-20 | P2 | Hoja de ruta + auditoría atlas reparada | atlas ✅ | `f171a9a` | Claude |
| 2026-12-20 | Skills | 56 → 11 activas | — | (PC) | Claude |
| 2026-12-20 | F1-T01 | 7/8; defecto ±180° detectado | 7/8 · 10/10 | — | Claude |
| 2026-12-20 | F1-T01 corrección | Signo en ±180° corregido | 8/8 · 10/10 | `bcdf351` | Claude |
| 2026-12-20 | Libro | Este libro de prompts | — | `9c76464` | — |
| 2026-12-20 | F1-T04 | Pruebas 3 sondas + tabla de fuentes (parcial) | 5/5 (13/13) · 10/10 | commit F1-T04 | pendiente |
| 2026-12-20 | F1-T05 | Plano de corte + FOV + botón en laboratorio + 3 capturas | 5/5 (18/18) · 10/10 · 0 err | commit F1-T05 | pendiente |
| 2026-12-20 | UI-NAV | Enlace bidireccional Eco Corazón ↔ Laboratorio F1 (autorizado, sin tocar src/main.js) | 18/18 · 10/10 · 0 err | commit UI-NAV | pendiente |
| 2026-12-20 | F1-T06 | Notch + flecha superficie + pantalla 2D + 2 capturas | 4/4 (22/22) · 10/10 · 0 err | commit F1-T06 | pendiente |
| 2026-12-20 | F1-T07 | Suavizado exponencial SE(3) + SLERP + interruptor lab + captura | 5/5 (27/27) · 10/10 · 0 err | commit F1-T07 | pendiente |
| 2026-12-20 | F1-S01 | Plano inclinado 0°–45° + selector lab + 2 capturas | 6/6 (33/33) · 10/10 · 0 err | commit F1-S01 | pendiente |
| 2026-12-20 | F1-S02 | Superficie ondulada (migrada al contrato) + selector lab + captura | 5/5 (38/38) · 10/10 · 0 err | commit F1-S02 | pendiente |
| 2026-12-20 | F1-S03 | Superficie cilíndrica R=5.4 cm (migrada al contrato) + selector lab + captura | 6/6 (44/44) · 10/10 · 0 err | commit F1-S03 | pendiente |
| 2026-12-20 | F1-S04 | Superficie en cúpula R=11.2 cm (migrada al contrato) + selector lab + captura | 6/6 (50/50) · 10/10 · 0 err | commit F1-S04 | pendiente |
| 2026-12-20 | F1-S05 | Piel deformable soporte compacto R=3 cm + dimple en vivo + captura | 6/6 (56/56) · 10/10 · 0 err | commit F1-S05 | pendiente |
| 2026-12-20 | F1-S06 | Costillas y EIC (Kim 2014 PMID 24951216) + lab + captura | 6/6 (62/62) · 10/10 · 0 err | commit F1-S06 | pendiente |
| 2026-12-20 | F1-S07 | Adaptador tórax real con respiración + slider lab + captura | 5/5 (67/67) · 10/10 · 0 err | commit F1-S07 | pendiente |
| 2026-12-20 | F1-T03 | Transductor SE(3) sobre S0–S07 (8 mov. + slide 5 cm) + captura | 8/8 (75/75) · 10/10 · 0 err | commit F1-T03 | pendiente |
| 2026-12-21 | F1-M-FUENTES | Auditoría de 61 valores numéricos de la mano (22 PMIDs) en `FUENTES.md` | — | `7c22432` | pendiente |
| 2026-12-21 | F1-M-CORRECCIONES | Acople IFD 0.76, zonas Keir 2007, RULA 3–4, hombro 150/60, MCF -22, perfil operador | 75/75 · 10/10 | `9d8cda6` | pendiente |
| 2026-12-21 | F1-M01..M05 | Pruebas 5 grupos articulares + clamp ROM proximal/muñeca + rigidez radio | 5/5 (80/80) · 10/10 · 0 err | `66987bf` | pendiente |
| 2026-12-21 | F1-M06 | Pruebas codo/hombro + sliders hombro en lab + captura `F1-M06.png` | 4/4 (84/84) · 10/10 · 0 err | `98440b6` | pendiente |
| 2026-12-21 | F1-M07/M08 | Agarres y seguimiento en 4 sup. sin penetración/deformación + aviso de tope | 4/4 (88/88) · 10/10 · 0 err | `2508707` | pendiente |
| 2026-12-21 | F1-M09 | Semáforo WRMSD exacto en umbrales Keir 2007, Coffin 2012 y RULA 3–4 | 5/5 (93/93) · 10/10 · 0 err | `1e0edd0` | pendiente |
| 2026-12-21 | F1-I | Integración F1: 8 sup × 3 sondas × 3 agarres × 6 mov (1.296 combos) + `F1-I.png` | 8/8 (101/101) · 10/10 · 0 err | `3e74358` | pendiente |
| 2026-12-21 | F1-CIERRE | Cierre Fase 1 (PUERTA VERDE), `docs/PENDIENTES.md`, `CHANGELOG.md`, 4 capturas, Fase 2 activa | 101/101 · 10/10 · Atlas PASS · 0 err (4 págs) | `3f62a19` | pendiente |
| 2026-12-21 | F2-01 | Línea base Fase 2: mallas, FPS (PC/tablet Chrome CDP) y 6 capturas ANTES | 101/101 · 10/10 · 0 err (6 vistas) | `b9ae6c6` | pendiente |
| 2026-12-21 | F2-02 | Mejora visual de las 3 sondas (carcasa, lente, notch táctil, cable) + 3 capturas DESPUÉS | 4/4 (105/105) · 10/10 · 0 err | `053cfa7` | pendiente |
| 2026-12-21 | F2-03/F2-04 | Mano anatómica + materiales/contraste Atlas y Papel + 4 capturas DESPUÉS | 4/4 (109/109) · 10/10 · 0 err | `fcd3390` | pendiente |
| 2026-12-21 | F2-05/CIERRE | Optimización de mallas (< base), benchmark FPS (60 FPS GPU), cierre Fase 2 | 109/109 · 10/10 · Atlas PASS · 0 err | `fdcb9bb` | pendiente |
| 2026-12-21 | F3-01/A03/CIERRE | Coordenadas comunes SCC-EC, SHA-256 NIH/AngioTAC, relaciones cardinales, cierre Fase 3 | 113/113 · 10/10 · Atlas PASS · 0 err | `adfa79c` | pendiente |
| 2026-12-21 | F4-V01/V02/CIERRE | Visor 3D estilo Blender + aislamiento/transparencia, cierre Fase 4 | 118/118 · 10/10 · 0 err | `f408535` | pendiente |
| 2026-12-21 | F5-01/02/CIERRE | Regresión SHA-256 monitor 2D + puente 3D→2D real, cierre Fase 5 | 125/125 · 10/10 · 0 err | `6c13ad4` | pendiente |
| 2026-12-21 | F6-01/02/CIERRE | Inventario + 12 pruebas de funciones del ecógrafo, cierre Fase 6 | 137/137 · 10/10 · 0 err | `3e79c54` | pendiente |
| 2026-12-21 | F7-01..04/CIERRE | Fisiología base, respiración espontánea/PPV, flujos y pulmón, cierre Fase 7 | 145/145 · 10/10 · 0 err | `f93a48e` | pendiente |
| 2026-12-21 | F8-01/02/CIERRE | Identificación 3D↔2D, quiz y 3 módulos huérfanos, cierre Fase 8 | 150/150 · 10/10 · 0 err | `a6a3534` | pendiente |
| 2026-12-21 | F9-01/02/CIERRE | Reloj único + escenarios clínicos 3D/2D/M/Doppler, cierre Fase 9 (F1–F9 completo) | 153/153 · 10/10 · Atlas PASS · 0 err | `817de11` | pendiente |
| 2026-12-21 | M-PRO-1..4 | Mejora profunda de mano: 8 carpianos, uñas, perfil mujer, IK brazo y dedo↔sonda, físicas agarre | 165/165 · 10/10 · 0 err | `45d2985` | pendiente |
| 2026-12-21 | M-PRO-5 | Malla 3D mano de FCO LAB 1.15 (`hand.bin`, CC BY 4.0) articulada con mecánicas M-PRO + captura | 4/4 (169/169) · 10/10 · 0 err | `95d6c53` | pendiente |
| 2026-12-21 | M-PRO-6 | Coherencia brazo-muñeca-mano FCO (`118.9°→14.4°`), esqueleto híbrido alineado y 0 penetraciones | 171/171 · 10/10 · 0 err | `db0bd1e` | pendiente |
| 2026-12-21 | M-PRO-7 | Mano pieza a pieza (sin 200%) + antebrazo radio-cúbito → escafoides, TFCC, 4 capas, sin brazo | 4/4 (175/175) · 10/10 · 0 err | `cabe195` | pendiente |
| 2026-12-21 | M-PRO-8 | Alineación carpo↔metacarpianos, epífisis radial sólida, tendones pegados y antebrazo concéntrico FCO | 4/4 (179/179) · 10/10 · 0 err | `f9e0720` | pendiente |
| 2026-12-21 | M-PRO-9 | Atlas Netter 5a ed. (20 piezas articuladas: ligamentos, túnel carpiano, poleas, tendones, membrana interósea) + 5 capas | 5/5 (184/184) · 10/10 · 0 err | `65250fd` | pendiente |
| 2026-12-21 | M-PRO-10 | Rediseño Estudio 3D, zoom 1.5–120 cm, acordeones, atajos, Lectura Clínica y 9 paletas + 14 colores por estructura | 4/4 (188/188) · 10/10 · 0 err | `2ad41bb` | pendiente |
| 2026-12-21 | M-PRO-11 | Libro Vivo de Ingeniería (`docs/libro-ingenieria/`), 10 subcarpetas + Auto-Calibrador + reglas fijas en `AGENTS.md` | 4/4 (192/192) · 10/10 · 0 err | commit M-PRO-11 | pendiente |
| | | | | | |
