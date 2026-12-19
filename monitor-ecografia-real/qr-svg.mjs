/**
 * Zero-dependency ISO/IEC 18004 QR Code SVG Generator (Byte Mode, ECC Level L, Versions 1-6).
 * Portable utility for `monitor-ecografia-real/` — renders razor-sharp scannable QR codes
 * with zero external image servers or network calls.
 */

// Version 1..6 tables for ECC Level L (max data bytes: 17, 32, 53, 78, 106, 134)
const VER_SPECS = [
  null,
  { ver: 1, size: 21, totalCodewords: 26,  ecPerBlock: 7,  blocks: 1, align: [] },
  { ver: 2, size: 25, totalCodewords: 44,  ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { ver: 3, size: 29, totalCodewords: 70,  ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { ver: 4, size: 33, totalCodewords: 100, ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { ver: 5, size: 37, totalCodewords: 134, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { ver: 6, size: 41, totalCodewords: 172, ecPerBlock: 18, blocks: 2, align: [6, 34] },
];

// GF(256) log/exp tables (primitive polynomial 0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function rsComputeEcc(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function encodeDataCodewords(utf8Bytes, spec) {
  const dataCap = spec.totalCodewords - spec.ecPerBlock * spec.blocks;
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };

  // Byte mode indicator (0100) + 8-bit character count (for versions 1..9)
  pushBits(0b0100, 4);
  pushBits(utf8Bytes.length, 8);
  for (let i = 0; i < utf8Bytes.length; i++) pushBits(utf8Bytes[i], 8);

  // Terminator (up to 4 zero bits)
  const capBits = dataCap * 8;
  const term = Math.min(4, capBits - bits.length);
  for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(dataCap);
  let byteCount = bits.length / 8;
  for (let i = 0; i < byteCount; i++) {
    let b = 0;
    for (let k = 0; k < 8; k++) b = (b << 1) | bits[i * 8 + k];
    codewords[i] = b;
  }
  const padBytes = [0xec, 0x11];
  let p = 0;
  while (byteCount < dataCap) {
    codewords[byteCount++] = padBytes[p++ & 1];
  }

  // Split into blocks, compute RS ECC, and interleave
  const blockLen = Math.floor(dataCap / spec.blocks);
  const dataBlocks = [];
  const eccBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = codewords.subarray(b * blockLen, (b + 1) * blockLen);
    dataBlocks.push(slice);
    eccBlocks.push(rsComputeEcc(slice, spec.ecPerBlock));
  }

  const full = new Uint8Array(spec.totalCodewords);
  let idx = 0;
  for (let i = 0; i < blockLen; i++) {
    for (let b = 0; b < spec.blocks; b++) full[idx++] = dataBlocks[b][i];
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) full[idx++] = eccBlocks[b][i];
  }
  return full;
}

function formatBits(maskId) {
  // ECC Level L = 01 (2 bits) + 3-bit maskId
  const data = (0b01 << 3) | (maskId & 7);
  let rem = data << 10;
  const poly = 0x537;
  for (let i = 14; i >= 10; i--) {
    if ((rem >>> i) & 1) rem ^= poly << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function buildQrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text));
  let spec = null;
  for (let v = 1; v < VER_SPECS.length; v++) {
    const sp = VER_SPECS[v];
    const maxBytes = sp.totalCodewords - sp.ecPerBlock * sp.blocks - 2;
    if (bytes.length <= maxBytes) {
      spec = sp;
      break;
    }
  }
  if (!spec) {
    throw new Error(`QR text too long (${bytes.length} bytes, max 134)`);
  }

  const N = spec.size;
  const mod = new Uint8Array(N * N);
  const isFunc = new Uint8Array(N * N);

  const setFunc = (x, y, dark) => {
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    mod[y * N + x] = dark ? 1 : 0;
    isFunc[y * N + x] = 1;
  };

  // Finder patterns + 1-module white separator
  const drawFinder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const dark = dist !== 2 && dist !== 4;
        setFunc(cx + dx, cy + dy, dark);
      }
    }
  };
  drawFinder(3, 3);
  drawFinder(N - 4, 3);
  drawFinder(3, N - 4);

  // Timing patterns
  for (let i = 8; i < N - 8; i++) {
    const dark = (i & 1) === 0;
    setFunc(i, 6, dark);
    setFunc(6, i, dark);
  }

  // Alignment patterns (versions 2..6)
  for (const cy of spec.align) {
    for (const cx of spec.align) {
      if ((cx === 6 && cy === 6) || (cx === 6 && cy === N - 7) || (cx === N - 7 && cy === 6)) continue;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          setFunc(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }
  }

  // Reserve format info areas & fixed dark module
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunc(8, i, false);
      setFunc(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) setFunc(N - 1 - i, 8, false);
  for (let i = 0; i < 7; i++) setFunc(8, N - 1 - i, false);
  setFunc(8, N - 8, true); // Dark module

  // Place data + ECC bits in standard 2-column upward/downward zigzag
  const codewords = encodeDataCodewords(bytes, spec);
  let bitIdx = 0;
  const totalBits = codewords.length * 8;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = (((right + 1) & 2) === 0);
    for (let vert = 0; vert < N; vert++) {
      const y = upward ? N - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        if (isFunc[y * N + x]) continue;
        let dark = false;
        if (bitIdx < totalBits) {
          dark = ((codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
          bitIdx++;
        }
        mod[y * N + x] = dark ? 1 : 0;
      }
    }
  }

  const maskCond = (m, x, y) => {
    switch (m) {
      case 0: return ((x + y) & 1) === 0;
      case 1: return (y & 1) === 0;
      case 2: return x % 3 === 0;
      case 3: return (x + y) % 3 === 0;
      case 4: return ((Math.floor(y / 2) + Math.floor(x / 3)) & 1) === 0;
      case 5: return ((x * y) & 1) + ((x * y) % 3) === 0;
      case 6: return ((((x * y) & 1) + ((x * y) % 3)) & 1) === 0;
      default: return ((((x + y) & 1) + ((x * y) % 3)) & 1) === 0;
    }
  };

  const writeFormat = (grid, m) => {
    const bits = formatBits(m);
    for (let i = 0; i <= 5; i++) grid[i * N + 8] = (bits >>> i) & 1;
    grid[7 * N + 8] = (bits >>> 6) & 1;
    grid[8 * N + 8] = (bits >>> 7) & 1;
    grid[8 * N + 7] = (bits >>> 8) & 1;
    for (let i = 9; i < 15; i++) grid[8 * N + (14 - i)] = (bits >>> i) & 1;

    for (let i = 0; i < 8; i++) grid[8 * N + (N - 1 - i)] = (bits >>> i) & 1;
    for (let i = 8; i < 15; i++) grid[(N - 15 + i) * N + 8] = (bits >>> i) & 1;
    grid[(N - 8) * N + 8] = 1;
  };

  const scoreGrid = (grid) => {
    let pen = 0;
    let darkCount = 0;
    for (let y = 0; y < N; y++) {
      let runC = -1, runL = 0;
      for (let x = 0; x < N; x++) {
        const v = grid[y * N + x];
        darkCount += v;
        if (v === runC) {
          runL++;
          if (runL === 5) pen += 3;
          else if (runL > 5) pen += 1;
        } else {
          runC = v;
          runL = 1;
        }
      }
    }
    for (let x = 0; x < N; x++) {
      let runC = -1, runL = 0;
      for (let y = 0; y < N; y++) {
        const v = grid[y * N + x];
        if (v === runC) {
          runL++;
          if (runL === 5) pen += 3;
          else if (runL > 5) pen += 1;
        } else {
          runC = v;
          runL = 1;
        }
      }
    }
    for (let y = 0; y < N - 1; y++) {
      for (let x = 0; x < N - 1; x++) {
        const v = grid[y * N + x];
        if (v === grid[y * N + x + 1] && v === grid[(y + 1) * N + x] && v === grid[(y + 1) * N + x + 1]) {
          pen += 3;
        }
      }
    }
    const pct = Math.abs(darkCount * 100 / (N * N) - 50);
    pen += Math.floor(pct / 5) * 10;
    return pen;
  };

  let bestGrid = null;
  let bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const cand = new Uint8Array(mod);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const idx = y * N + x;
        if (!isFunc[idx] && maskCond(m, x, y)) cand[idx] ^= 1;
      }
    }
    writeFormat(cand, m);
    const sc = scoreGrid(cand);
    if (sc < bestScore) {
      bestScore = sc;
      bestGrid = cand;
    }
  }

  return { size: N, version: spec.ver, modules: bestGrid };
}

/**
 * Render an ISO/IEC 18004 QR Code as a crisp self-contained SVG string with quiet zone.
 */
export function renderQrSvg(text, { px = 176, fg = "#0b0d12", bg = "#ffffff", quiet = 4 } = {}) {
  const { size, modules } = buildQrMatrix(text);
  const full = size + quiet * 2;
  let d = "";
  for (let y = 0; y < size; y++) {
    let x = 0;
    while (x < size) {
      if (modules[y * size + x]) {
        const x0 = x;
        while (x < size && modules[y * size + x]) x++;
        d += `M${x0 + quiet},${y + quiet}h${x - x0}v1h-${x - x0}z`;
      } else {
        x++;
      }
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="Código QR para Smart TV">` +
    `<rect width="${full}" height="${full}" fill="${bg}" rx="2"/>` +
    `<path d="${d}" fill="${fg}"/>` +
    `</svg>`
  );
}
