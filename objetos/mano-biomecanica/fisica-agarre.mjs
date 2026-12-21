/**
 * Física de agarre mano ↔ transductor ↔ piel (M-PRO-4, puro, sin DOM).
 * Calcula equilibrio aproximado de fuerzas de compresión axial, fricción seca vs con gel,
 * carga normal por dedo, apoyo estabilizador cutáneo (anular/meñique en agarre lápiz),
 * riesgo de deslizamiento (`gripSlipRisk01`) y torque en muñeca (`wristTorqueNm`).
 *
 * NOTA: los coeficientes numéricos de fricción, rigidez y escala de fuerza son
 * parámetros educativos del simulador marcados PENDIENTE DE VERIFICAR en docs/PENDIENTES.md.
 */

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function evaluateGripPhysics({
  contactPacket,
  gripContacts = [],
  gripId = "pencil",
  handFrames = null,
}) {
  const mv = contactPacket?.maneuvers || {};
  const comp01 = clamp((mv.compressPct ?? 0) / 100, 0, 1);
  const gelOn = Boolean(contactPacket?.mechanics?.useGel ?? mv.useGel ?? mv.gelEnabled ?? false);
  const pose = contactPacket?.pose;

  // Fuerza axial transmitida a la piel [N] (1.5 N reposo → ~18 N al 100%; PENDIENTE DE VERIFICAR)
  const axialCompressionForceN = +(1.5 + 16.5 * Math.pow(comp01, 1.15)).toFixed(2);

  // Coeficiente de fricción dedo-carcasa (seca vs gel; PENDIENTE DE VERIFICAR)
  let frictionMu;
  if (!gelOn) {
    frictionMu = 0.56;
  } else if (gripId === "palmar") {
    frictionMu = 0.36;
  } else if (gripId === "pencil") {
    frictionMu = 0.28;
  } else {
    frictionMu = 0.24;
  }

  const probeTouchers = gripContacts.filter((c) => c && c.role === "probe" && c.touching);
  const activeProbeFingers = Math.max(1, probeTouchers.length);

  // Fuerza normal total mínima requerida para evitar deslizamiento axial bajo fricción de Coulomb
  const requiredGripForceN = +(axialCompressionForceN / Math.max(0.15, 2 * frictionMu)).toFixed(2);
  const gripConcentration = gripId === "pinch" ? 1.35 : gripId === "pencil" ? 1.1 : 0.92;
  const perFingerForceN = +((requiredGripForceN / activeProbeFingers) * gripConcentration).toFixed(2);

  // Apoyo estabilizador cutáneo (anular / meñique en agarre lápiz)
  const skinTouchers = gripContacts.filter((c) => c && c.role === "skin_anchor" && c.touching);
  const skinAnchorCount = skinTouchers.length;
  const skinAnchorSupportN = +(skinAnchorCount > 0 ? Math.min(axialCompressionForceN * 0.28, 1.4 * skinAnchorCount + comp01 * 1.8) : 0).toFixed(2);

  // Torque aproximado en la muñeca |r_wrist_to_probe × F_axial| descargado parcialmente por apoyo cutáneo
  let leverArmCm = 6.2;
  if (handFrames?.wrist?.origin && pose?.origin) {
    const w = handFrames.wrist.origin;
    const p = pose.origin;
    leverArmCm = Math.max(3.5, Math.min(11.0, Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2])));
  }
  const effectiveLoadN = Math.max(0.5, axialCompressionForceN - skinAnchorSupportN * 0.85);
  const wristTorqueNm = +(effectiveLoadN * (leverArmCm / 100)).toFixed(3);

  // Riesgo de deslizamiento del agarre [0..1]
  const rawSlip =
    (requiredGripForceN / 28.0) * (gelOn ? 1.25 : 0.72) +
    (gripId === "pinch" ? 0.22 : gripId === "pencil" ? 0.08 : 0.0) -
    (skinAnchorCount > 0 ? 0.14 : 0.0) -
    Math.min(0.18, (probeTouchers.length - 1) * 0.05);
  const gripSlipRisk01 = +clamp(rawSlip, 0, 1).toFixed(3);
  const isSlipping = gripSlipRisk01 >= 0.72;

  const stabilityScore01 = +clamp(
    1 - gripSlipRisk01 * 0.75 + Math.min(0.15, skinAnchorCount * 0.075) - (activeProbeFingers < 2 ? 0.25 : 0),
    0,
    1
  ).toFixed(3);

  return {
    axialCompressionForceN,
    frictionMu,
    gelEnabled: gelOn,
    activeProbeFingers: probeTouchers.length,
    requiredGripForceN,
    perFingerForceN,
    skinAnchorCount,
    skinAnchorSupportN,
    leverArmCm: +leverArmCm.toFixed(2),
    wristTorqueNm,
    gripSlipRisk01,
    isSlipping,
    stabilityScore01,
  };
}
