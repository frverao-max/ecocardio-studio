---
description: Reglas fijas del proyecto ecocardio-studio (publicación automática en GitHub Pages y control anti-caché).
---

# Reglas fijas de `ecocardio-studio`

## PATRÓN ECO CORAZÓN

- Todo es una pieza (mecanismo) desmontable y montable, con ID [FASE]-[LETRA][NN].
- Cada pieza tiene dos caras: FUNCIÓN REAL (qué hace en la realidad, con fuente) y FUNCIÓN EN CÓDIGO (archivo, entradas, salidas, unidades, prueba).
- Cada pieza se clasifica: 1 reutilizar · 2 corregir/desarrollar · 3 construir conocida · 4 innovar (propuesta propia).
- Una pieza nace aislada (.mjs sin DOM + prueba propia) y se monta solo cuando su prueba está en verde.
- Desmontar una pieza no debe romper las demás.
- Ciclo: definir salida → prueba → código mínimo → probar (Node + navegador 0 errores + captura) → guardar (ficha, bitácora, commit con ID) → preguntar.
- Valores reales con fuente; sin fuente: PENDIENTE DE VERIFICAR. No inventar.
- Nada entra a src/main.js sin autorización explícita.
- Publicar en GitHub Pages solo con todas las pruebas en verde.

## Publicación automática en GitHub Pages tras cada cambio verificado

Cada vez que se termine un cambio **verificado** en `ecocardio-studio` (sintaxis comprobada y validación en vivo sin errores):

1. **Actualizar la versión anti-caché (`?v=...`)** de forma consistente en `index.html` y en las importaciones de módulos ES (`src/*.js`, `lapiz-spen-simulado/*` si aplica) para que navegadores, tablets y GitHub Pages carguen siempre la versión más reciente sin caché obsoleta.
2. **Sincronizar y publicar con Git (`git pull --rebase origin main`, `git commit`, `git push origin main` y `git pull` final)** con un mensaje claro que describa el cambio verificado para mantener local y remoto al día y publicarlo automáticamente en GitHub Pages (`https://frverao-max.github.io/ecocardio-studio/`).
3. **Avisar explícitamente al usuario** cuando el `push` haya finalizado y la nueva versión esté en vivo en GitHub Pages (incluyendo el enlace directo y el hash del commit publicado).

## Enlaces en vivo y Libro Vivo de Ingeniería (reglas permanentes)

1. **Enlaces directos en vivo siempre al inicio:** al terminar cualquier mejora o cambio verificado, abrir la respuesta con los enlaces en vivo de las aplicaciones (`https://frverao-max.github.io/ecocardio-studio/`, `https://frverao-max.github.io/ecocardio-studio/laboratorio-basico/`, `https://frverao-max.github.io/ecocardio-studio/docs/libro-ingenieria/` y cualquier otro laboratorio afectado).
2. **Registro vivo por estructura en `docs/libro-ingenieria/`:** cada vez que se perfeccione o agregue una pieza, actualizar su subcarpeta correspondiente en `docs/libro-ingenieria/estructuras/NN-.../como-se-crea.md` y la tabla cronológica en `docs/libro-ingenieria/LIBRO-MAESTRO.md` (fórmulas exactas, código, traductor visual, fuentes verificadas y aprendizajes).

## Confirmación previa antes de ejecutar y vista en tiempo real (reglas permanentes)

1. **Primero resumir qué se entendió y evaluar si hay una vía más eficiente:** cada vez que el usuario escriba una solicitud nueva, **antes de editar archivos o ejecutar cambios**, responder brevemente con:
   - **Qué se entendió** exactamente del pedido.
   - **Si existe una forma más eficiente, limpia o robusta** de lograrlo (proponiendo alternativas claras si aplica).
   - Esperar la confirmación del usuario (`ok` / `sí` / `dale`) antes de ejecutar, salvo que el usuario pida expresamente ejecutar sin preguntar (`dale directo` / `sin preguntar`).
2. **Vista en tiempo real en la barra derecha:** al verificar cualquier cambio visual o interactivo, abrir/recargar siempre la aplicación en el navegador lateral derecho para que el usuario vea el resultado en vivo en tiempo real.
