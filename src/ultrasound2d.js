/**
 * Compatibility adapter for Eco Corazón 2D Ultrasound Monitor.
 * Delegates all real B-Mode & Color Doppler physics rendering to the portable
 * `monitor-ecografia-real/` module.
 */

import { BModeUltrasoundEngine } from "../monitor-ecografia-real/bmode-engine.mjs?v=20261219h";

export class UltrasoundMonitor2D extends BModeUltrasoundEngine {
  constructor(canvas) {
    super(canvas);
  }
}
