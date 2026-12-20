# Archivo de Conocimiento Estructurado (`ecocardio-studio`)

Este directorio conserva de forma ordenada y desacoplada toda la **anatomía, coordenadas, proporciones, especificaciones físicas y prototipos de mecánicas** que **no pertenecen al entrenador activo de Eco Corazón**, para reutilizarlos limpiamente en futuros simuladores especializados sin sobrecargar la app cardíaca.

## 1. Anatomía y Proporciones: Cuello, Plexo Braquial, Hombro/Axila e Hígado
- **Guía maestra de coordenadas y proporciones:** [`cuello-plexo-higado/ANATOMIA-PROPORCIONES.md`](./cuello-plexo-higado/ANATOMIA-PROPORCIONES.md)
- **Constructor 3D esculpido (61 mallas · Brazo → Hombro → Axila → Clavícula → Supraclavicular → Interescalénico → Cuello):** [`cuello-plexo-higado/right-arm-neck-plexus-builder.mjs`](./cuello-plexo-higado/right-arm-neck-plexus-builder.mjs)
- **Constructor 3D vasculatura hepática (V. Porta 8 segmentos + Glisson, V. Hepática Izq., Tríada Portal, Vesícula):** [`cuello-plexo-higado/liver-vasculature-builder.mjs`](./cuello-plexo-higado/liver-vasculature-builder.mjs)
- **Atlas estructurado JSON + contratos y auditoría (252 estructuras):** [`../anatomy-atlas-v2/`](../anatomy-atlas-v2/)
  - `anatomy-atlas-v2/data/neck-brachial-plexus.json` (43 estructuras: C5–T1, troncos, escalenos, ECM, VJI, ACC, vertebral, frénico, vago, tiroides, tráquea, cúpula pleural)
  - `anatomy-atlas-v2/data/right-arm-shoulder.json` (54 estructuras: hombro, manguito rotador, axila, brazo, antebrazo, carpo)
  - `anatomy-atlas-v2/data/liver-complete-vasculature.json` (68 estructuras: segmentos de Couinaud I–VIII, tríada portal, venas suprahepáticas, vesícula)
  - `anatomy-atlas-v2/data/systemic-arteries-veins.json` (42 estructuras vasculares continuas)
  - `anatomy-atlas-v2/data/ultrasound-cross-sections.json` (cortes clínicos POCUS calibrados)
  - `anatomy-atlas-v2/data/heart-great-vessels-anchors.json` (anclajes anatómicos corazón-grandes vasos)

## 2. Ecografía Pulmonar y Mecánica Respiratoria (Base para Futuro Simulador Pulmonar)
- **Arquitectura y estado del conocimiento pulmonar:** [`eco-pulmonar/ARQUITECTURA-SIMULADOR-PULMONAR.md`](./eco-pulmonar/ARQUITECTURA-SIMULADOR-PULMONAR.md)
- **Manuales físicos y clínicos estructurados:**
  - [`../specs/05-lung-ultrasound-physics-and-physiology.md`](../specs/05-lung-ultrasound-physics-and-physiology.md) — Física acústica pulmonar (impedancia aire-tejido, líneas A, líneas B, deslizamiento pleural, punto pulmonar, consolidación/hepatización, derrame, Modo M playa/código de barras)
  - [`../specs/06-lung-pleura-diaphragm-ivc-clinical-encyclopedia.md`](../specs/06-lung-pleura-diaphragm-ivc-clinical-encyclopedia.md) — Enciclopedia clínica de pulmón, pleura, diafragma, VCI y protocolos BLUE / FALLS / LUS
- **Prototipo inicial de motor y vista (desconectado de Eco Corazón):**
  - [`../eco-pulmonar/lung-physics-engine.mjs`](../eco-pulmonar/lung-physics-engine.mjs)
  - [`../eco-pulmonar/lung-lab-view.js`](../eco-pulmonar/lung-lab-view.js)
  - [`../eco-pulmonar/lung-lab.css`](../eco-pulmonar/lung-lab.css)

## 3. Monitor de Ultrasonido 2D (`ECO 2D · LIVE`, Mindray TE7, Doppler y Shader GLSL) y Mediciones ETT — Aislados
- **Arquitectura y hoja de ruta aislada:** [`monitor-ultrasonido/ARQUITECTURA-MONITOR-ULTRASONIDO.md`](./monitor-ultrasonido/ARQUITECTURA-MONITOR-ULTRASONIDO.md)
- **Laboratorio autónomo ejecutable (sin 3D):** [`../monitor-ecografia-real/monitor-aislado.html`](../monitor-ecografia-real/monitor-aislado.html)
- **Motor y módulos conservados intactos:** [`../monitor-ecografia-real/`](../monitor-ecografia-real/) (`bmode-engine.mjs`, `monitor-console.js`, `ultrasoundReliefShader.js`, `mecanicas/01..05`, `dual-screen-monitor.html`, `tv-receiver.html`), [`../src/monitor-window.js`](../src/monitor-window.js) y el módulo de **Mediciones ETT / Coach A5C** ([`../coach-a5c/`](../coach-a5c/)).

> **Estado en Eco Corazón:** Ninguno de estos módulos se importa, descarga ni renderiza en la aplicación principal (`index.html` / `src/main.js`), garantizando 0 ms de carga y máximo rendimiento para depurar la mecánica 3D de transductor y superficie torácica.
