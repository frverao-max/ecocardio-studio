# Mecánica 02 · ECG Verde Sincronizado + Cine Loop Circular en `Freeze`

Submódulo independiente ubicado en `monitor-ecografia-real/mecanicas/02-ecg-cineloop/`.

## Qué aporta
- **Trazo ECG Derivación II (`#22e58b`):** Sincronizado en tiempo real a `cyclePhase` con retardo electromecánico fisiológico (~40 ms entre el pico R del QRS y el cierre mitral/CIV) y escalado no lineal de la diástasis según la frecuencia cardíaca (`FC` en lpm).
- **Cine Loop Circular (`CineLoopBuffer`):** Graba continuamente los últimos `96` cuadros del sector ecográfico junto con su fase exacta del ciclo R-R. Al pulsar **`Freeze`**, habilita la barra deslizadora cuadro a cuadro (`|<`, `Play/Pause`, `>|`) con cursor amarillo sincronizado sobre el ECG para ubicar con precisión **Fin de Diástole (`ED`)** y **Fin de Sístole (`ES`)**.
- **Activable/desactivable desde `✦ Personalizar`.**
