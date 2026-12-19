---
description: Reglas fijas del proyecto ecocardio-studio (publicación automática en GitHub Pages y control anti-caché).
---

# Reglas fijas de `ecocardio-studio`

## Publicación automática en GitHub Pages tras cada cambio verificado

Cada vez que se termine un cambio **verificado** en `ecocardio-studio` (sintaxis comprobada y validación en vivo sin errores):

1. **Actualizar la versión anti-caché (`?v=...`)** de forma consistente en `index.html` y en las importaciones de módulos ES (`src/*.js`, `lapiz-spen-simulado/*` si aplica) para que navegadores, tablets y GitHub Pages carguen siempre la versión más reciente sin caché obsoleta.
2. **Sincronizar y publicar con Git (`git pull --rebase origin main`, `git commit`, `git push origin main` y `git pull` final)** con un mensaje claro que describa el cambio verificado para mantener local y remoto al día y publicarlo automáticamente en GitHub Pages (`https://frverao-max.github.io/ecocardio-studio/`).
3. **Avisar explícitamente al usuario** cuando el `push` haya finalizado y la nueva versión esté en vivo en GitHub Pages (incluyendo el enlace directo y el hash del commit publicado).
