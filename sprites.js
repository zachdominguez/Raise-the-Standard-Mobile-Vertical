// ============================================================================
// sprites.js — Procedural 1987 Sega System 16 Pixel-Art Sprite & Font Engine
// Zero external images; all sprites pre-baked on offscreen canvases.
// ============================================================================

(function () {
window.APA = window.APA || {};

const GAME_W = 270;
const GAME_H = 540;

// --- Crisp 5x7 Pixel Bitmap Font ---
const FONT_5X7 = {
  'A': ['01110','10001','10001','11111','10001','10001','10001'],
  'B': ['11110','10001','10001','11110','10001','10001','11110'],
  'C': ['01111','10000','10000','10000','10000','10000','01111'],
  'D': ['11110','10001','10001','10001','10001','10001','11110'],
  'E': ['11111','10000','10000','11110','10000','10000','11111'],
  'F': ['11111','10000','10000','11110','10000','10000','10000'],
  'G': ['01111','10000','10000','10111','10001','10001','01110'],
  'H': ['10001','10001','10001','11111','10001','10001','10001'],
  'I': ['01110','00100','00100','00100','00100','00100','01110'],
  'J': ['00111','00010','00010','00010','10010','10010','01100'],
  'K': ['10001','10010','10100','11000','10100','10010','10001'],
  'L': ['10000','10000','10000','10000','10000','10000','11111'],
  'M': ['10001','11011','10101','10101','10001','10001','10001'],
  'N': ['10001','11001','10101','10011','10001','10001','10001'],
  'O': ['01110','10001','10001','10001','10001','10001','01110'],
  'P': ['11110','10001','10001','11110','10000','10000','10000'],
  'Q': ['01110','10001','10001','10001','10101','10010','01101'],
  'R': ['11110','10001','10001','11110','10100','10010','10001'],
  'S': ['01111','10000','10000','01110','00001','00001','11110'],
  'T': ['11111','00100','00100','00100','00100','00100','00100'],
  'U': ['10001','10001','10001','10001','10001','10001','01110'],
  'V': ['10001','10001','10001','10001','10001','01010','00100'],
  'W': ['10001','10001','10001','10101','10101','11011','10001'],
  'X': ['10001','10001','01010','00100','01010','10001','10001'],
  'Y': ['10001','10001','01010','00100','00100','00100','00100'],
  'Z': ['11111','00001','00010','00100','01000','10000','11111'],
  '0': ['01110','10011','10101','10101','11001','10001','01110'],
  '1': ['00100','01100','00100','00100','00100','00100','01110'],
  '2': ['01110','10001','00001','00110','01000','10000','11111'],
  '3': ['11110','00001','00001','01110','00001','00001','11110'],
  '4': ['00010','00110','01010','10010','11111','00010','00010'],
  '5': ['11111','10000','11110','00001','00001','10001','01110'],
  '6': ['01110','10000','11110','10001','10001','10001','01110'],
  '7': ['11111','00001','00010','00100','01000','01000','01000'],
  '8': ['01110','10001','10001','01110','10001','10001','01110'],
  '9': ['01110','10001','10001','01111','00001','00001','01110'],
  '!': ['00100','00100','00100','00100','00100','00000','00100'],
  '?': ['01110','10001','00001','00110','00100','00000','00100'],
  '+': ['00000','00100','00100','11111','00100','00100','00000'],
  '-': ['00000','00000','00000','11111','00000','00000','00000'],
  ':': ['00000','00100','00100','00000','00100','00100','00000'],
  '.': ['00000','00000','00000','00000','00000','01100','01100'],
  ',': ['00000','00000','00000','00000','00100','00100','01000'],
  '/': ['00001','00010','00010','00100','01000','01000','10000'],
  '%': ['11001','11010','00010','00100','01000','01011','10011'],
  '#': ['01010','11111','01010','01010','11111','01010','00000'],
  '@': ['01110','10001','10111','10101','10110','10000','01111'],
  '>': ['10000','01000','00100','00010','00100','01000','10000'],
  '<': ['00001','00010','00100','01000','00100','00010','00001'],
  '(': ['00010','00100','01000','01000','01000','00100','00010'],
  ')': ['01000','00100','00010','00010','00010','00100','01000'],
  "'": ['00100','00100','01000','00000','00000','00000','00000'],
  '"': ['01010','01010','00000','00000','00000','00000','00000'],
  '&': ['01100','10010','01100','10101','10010','10010','01101'],
  ' ': ['00000','00000','00000','00000','00000','00000','00000'],
};

function measurePixelText(text, scale = 1, letterSpacing = 1) {
  if (!text) return 0;
  return text.length * (5 + letterSpacing) * scale - letterSpacing * scale;
}

function drawPixelText(ctx, text, x, y, opts = {}) {
  const {
    scale = 1,
    color = '#ffffff',
    shadow = null,
    outline = null,
    align = 'left',
    letterSpacing = 1,
  } = opts;
  const str = String(text).toUpperCase();
  const totalW = measurePixelText(str, scale, letterSpacing);
  let startX = Math.round(x);
  if (align === 'center') startX = Math.round(x - totalW / 2);
  else if (align === 'right') startX = Math.round(x - totalW);
  const startY = Math.round(y);

  const drawPass = (ox, oy, fill) => {
    ctx.fillStyle = fill;
    let cx = startX + ox;
    for (let i = 0; i < str.length; i++) {
      const glyph = FONT_5X7[str[i]] || FONT_5X7[' '];
      for (let r = 0; r < 7; r++) {
        const row = glyph[r];
        for (let c = 0; c < 5; c++) {
          if (row[c] === '1') {
            ctx.fillRect(cx + c * scale, startY + oy + r * scale, scale, scale);
          }
        }
      }
      cx += (5 + letterSpacing) * scale;
    }
  };

  if (shadow) {
    drawPass(Math.max(1, scale), Math.max(1, scale), shadow);
  }
  if (outline) {
    const o = Math.max(1, Math.floor(scale * 0.75));
    drawPass(-o, 0, outline);
    drawPass(o, 0, outline);
    drawPass(0, -o, outline);
    drawPass(0, o, outline);
    drawPass(-o, -o, outline);
    drawPass(o, -o, outline);
    drawPass(-o, o, outline);
    drawPass(o, o, outline);
  }
  drawPass(0, 0, color);
}

// --- Offscreen Canvas Helper ---
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  return { canvas: c, ctx };
}

function px(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// --- Exact APA Chevron Logo (Recreated faithfully from APALogoLH_2024.png — zero white backing) ---
function drawApaLogo(ctx, x, y, scale = 1) {
  // Base coordinate system is 36x36 (normalized from 100x100 -> 0.36x)
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale * 0.36, scale * 0.36);

  // Sweeping Razor-Sharp Crimson Red Chevron '>' (#EC1C24)
  ctx.fillStyle = '#ec1c24';
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(100, 49);
  ctx.lineTo(9, 100);
  ctx.lineTo(75.5, 49);
  ctx.closePath();
  ctx.fill();

  // Helper to draw the iconic slanted italic serif "A" in crisp white with true evenodd transparent counter
  const drawItalicA = (ox) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(ox + 17.5, 38);
    ctx.lineTo(ox + 25.4, 38);
    ctx.lineTo(ox + 21.8, 63.5);
    ctx.lineTo(ox + 12.6, 63.5);
    ctx.lineTo(ox + 15.2, 61.2);
    ctx.lineTo(ox + 16.2, 57.5);
    ctx.lineTo(ox + 9.2, 57.5);
    ctx.lineTo(ox + 6.4, 61.2);
    ctx.lineTo(ox + 8.0, 63.5);
    ctx.lineTo(ox + 0.0, 63.5);
    ctx.lineTo(ox + 3.2, 61.2);
    ctx.lineTo(ox + 18.6, 40.4);
    ctx.lineTo(ox + 16.5, 38.0);
    ctx.closePath();

    // Inner triangular counter cutout (evenodd transparent!)
    ctx.moveTo(ox + 11.4, 53.4);
    ctx.lineTo(ox + 18.5, 43.2);
    ctx.lineTo(ox + 17.2, 53.4);
    ctx.closePath();
    ctx.fill('evenodd');
  };

  // Left "A"
  drawItalicA(0);

  // Center Bold Italic Serif "P" in crisp white with true evenodd transparent counter
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(31.2, 38);
  ctx.lineTo(41.2, 38);
  ctx.bezierCurveTo(47.2, 38, 48.2, 43.2, 46.8, 47.6);
  ctx.bezierCurveTo(45.5, 51.8, 41.6, 53.8, 36.2, 53.8);
  ctx.lineTo(32.8, 53.8);
  ctx.lineTo(30.4, 61.2);
  ctx.lineTo(32.0, 63.5);
  ctx.lineTo(22.2, 63.5);
  ctx.lineTo(25.2, 61.2);
  ctx.lineTo(33.2, 40.4);
  ctx.lineTo(30.4, 38.0);
  ctx.closePath();

  // Inner bowl counter cutout (evenodd transparent!)
  ctx.moveTo(34.2, 49.6);
  ctx.lineTo(36.7, 42.1);
  ctx.lineTo(39.4, 42.1);
  ctx.bezierCurveTo(42.0, 42.1, 42.2, 44.4, 41.4, 46.8);
  ctx.bezierCurveTo(40.6, 49.0, 38.8, 49.6, 36.4, 49.6);
  ctx.closePath();
  ctx.fill('evenodd');

  // Right "A" (nested right inside the red chevron!)
  drawItalicA(34.5);

  ctx.restore();
}

// ============================================================================
// 1. EXACT APA LANYARD SPRITES (Matches lanyard.png)
// ============================================================================

function buildNeckLanyardSprite() {
  // Crisp V-shaped dual-tone lanyard worn around a pilot's neck
  const { canvas, ctx } = makeCanvas(20, 22);
  // Outline/shadow
  // Left strap (Royal/Navy Blue - ALLIED PILOTS ASSOCIATION)
  for (let i = 0; i < 12; i++) {
    const lx = 3 + Math.floor(i * 0.52);
    const ly = 1 + i;
    px(ctx, lx - 1, ly, 4, 1, '#071430');
    px(ctx, lx, ly, 3, 1, i < 3 ? '#2c72d4' : '#124291');
    // White speed stripes near collar & white APA lettering flecks
    if (i === 1 || i === 2) px(ctx, lx + 1, ly, 1, 1, '#f4f8ff');
    if (i === 5 || i === 7 || i === 9) px(ctx, lx + 1, ly, 1, 1, '#d8e8ff');
  }
  // Right strap (Bright Red - RAISE THE STANDARD)
  for (let i = 0; i < 12; i++) {
    const rx = 14 - Math.floor(i * 0.52);
    const ry = 1 + i;
    px(ctx, rx, ry, 4, 1, '#4a0806');
    px(ctx, rx, ry, 3, 1, i < 3 ? '#ff594d' : '#e32e24');
    // White speed stripes near collar & navy-outlined white text flecks
    if (i === 1 || i === 2) px(ctx, rx + 1, lyOr(ry), 1, 1, '#ffffff');
    if (i === 5 || i === 8 || i === 10) {
      px(ctx, rx + 1, ry, 1, 1, '#ffffff');
    }
  }
  // Convergence red tab
  px(ctx, 8, 12, 4, 2, '#d9261c');
  // Black plastic quick-release buckle
  px(ctx, 8, 14, 4, 4, '#14171f');
  px(ctx, 9, 15, 2, 2, '#3d4554');
  // Red bottom loop + Silver metal clip
  px(ctx, 9, 18, 2, 1, '#e32e24');
  px(ctx, 8, 19, 4, 2, '#dce5f2');
  px(ctx, 9, 20, 2, 1, '#7c899c');
  return canvas;
}
function lyOr(v) { return v; }

function buildSpinningLanyardFrames() {
  const frames = [];
  const size = 40;
  for (let f = 0; f < 8; f++) {
    const { canvas, ctx } = makeCanvas(size, size);
    const angle = (f / 8) * Math.PI * 2;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(angle);

    // Motion blur ring (classic 1987 Shinobi shuriken spin feel!)
    ctx.strokeStyle = f % 2 === 0 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(255, 212, 71, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.stroke();

    // Dual-tone spinning loop — Left Half Royal Blue, Right Half Bright Red
    // Outer dark silhouette for crisp arcade pop
    ctx.lineWidth = 6.5;
    ctx.strokeStyle = '#091124';
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 13, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Left Half: Royal Navy Blue strap
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#12469c';
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 13, 0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();

    // Right Half: Bright Crimson Red strap
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#e62e24';
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 13, 0, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    // Bottom Black Quick-Release Buckle + Red tab + Silver Metal Clip
    px(ctx, -3, 9, 6, 3, '#d9261c');
    px(ctx, -3, 11, 6, 5, '#13161e');
    px(ctx, -2, 12, 4, 3, '#3c4454');
    // Silver clip glinting at bottom
    px(ctx, -2, 16, 4, 3, '#e8f1fc');
    px(ctx, -1, 17, 2, 2, '#8b97a8');
    if (f % 2 === 0) {
      px(ctx, 0, 17, 2, 1, '#ffffff');
    }

    ctx.restore();
    frames.push(canvas);
  }
  return frames;
}

function buildFirstPersonHandSprites() {
  // 4 frames: 0 = Ready holding coiled APA lanyard, 1 = Windup/Snap, 2 = Whip Release, 3 = Follow-through
  const frames = [];
  const W = 124;
  const H = 76;

  for (let state = 0; state < 4; state++) {
    const { canvas, ctx } = makeCanvas(W, H);
    const offsetY = state === 1 ? 6 : state === 2 ? -8 : state === 3 ? -2 : 0;
    const offsetX = state === 1 ? 5 : state === 2 ? -6 : state === 3 ? -2 : 0;

    ctx.save();
    ctx.translate(offsetX, offsetY);

    // --- Pilot Blazer Sleeve (bottom-right angled up into hand) ---
    // Dark Navy AA Captain Jacket Cuff
    ctx.fillStyle = '#091229';
    ctx.beginPath();
    ctx.moveTo(58, 78); ctx.lineTo(74, 42); ctx.lineTo(114, 52); ctx.lineTo(106, 80);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#152954';
    ctx.beginPath();
    ctx.moveTo(61, 78); ctx.lineTo(76, 45); ctx.lineTo(111, 54); ctx.lineTo(103, 80);
    ctx.closePath();
    ctx.fill();

    // Rim highlight on blazer sleeve
    ctx.fillStyle = '#27488a';
    ctx.beginPath();
    ctx.moveTo(61, 78); ctx.lineTo(76, 45); ctx.lineTo(82, 47); ctx.lineTo(68, 78);
    ctx.closePath();
    ctx.fill();

    // 4 Gleaming Silver Captain Cuff Stripes!
    for (let s = 0; s < 4; s++) {
      const sy = 52 + s * 5;
      const sx = 73 - s * 2;
      ctx.strokeStyle = '#9aa8bd';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 34, sy + 9);
      ctx.stroke();

      ctx.strokeStyle = '#eef5ff';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx + 1, sy - 0.5);
      ctx.lineTo(sx + 32, sy + 8);
      ctx.stroke();
    }

    // Crisp White Pilot Dress Shirt Cuff peeking above navy jacket
    ctx.fillStyle = '#dce6f5';
    ctx.beginPath();
    ctx.moveTo(74, 43); ctx.lineTo(79, 36); ctx.lineTo(108, 44); ctx.lineTo(106, 51);
    ctx.closePath();
    ctx.fill();
    px(ctx, 78, 38, 12, 3, '#ffffff');

    // --- Coiled / Ready APA Lanyard (Visible in States 0 and 1!) ---
    if (state === 0 || state === 1) {
      const ly = state === 1 ? 5 : 0;
      // Trailing lower loop hanging down left of hand (clean Blue + Red split!)
      // Blue strap (left side)
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#09142b';
      ctx.beginPath();
      ctx.moveTo(64, 26 + ly);
      ctx.bezierCurveTo(32, 10 + ly, 16, 42 + ly, 38, 60 + ly);
      ctx.stroke();

      ctx.lineWidth = 5;
      ctx.strokeStyle = '#12469e';
      ctx.beginPath();
      ctx.moveTo(64, 26 + ly);
      ctx.bezierCurveTo(32, 10 + ly, 16, 42 + ly, 38, 60 + ly);
      ctx.stroke();

      // Red strap (right side of loop)
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#470907';
      ctx.beginPath();
      ctx.moveTo(76, 22 + ly);
      ctx.bezierCurveTo(60, 4 + ly, 52, 44 + ly, 44, 60 + ly);
      ctx.stroke();

      ctx.lineWidth = 5;
      ctx.strokeStyle = '#e62e24';
      ctx.beginPath();
      ctx.moveTo(76, 22 + ly);
      ctx.bezierCurveTo(60, 4 + ly, 52, 44 + ly, 44, 60 + ly);
      ctx.stroke();

      // Black plastic quick-release buckle + silver clip dangling below loop
      px(ctx, 37, 56 + ly, 9, 4, '#e32e24');
      px(ctx, 37, 60 + ly, 9, 8, '#14171f');
      px(ctx, 39, 62 + ly, 5, 4, '#3d4657');
      px(ctx, 39, 68 + ly, 5, 5, '#e8f2ff');
      px(ctx, 40, 70 + ly, 3, 2, '#8b97a8');
    }

    // --- Motion Whip Streaks during Release (State 2) ---
    if (state === 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      px(ctx, 48, 4, 3, 22, '#ffffff');
      px(ctx, 56, 0, 2, 24, '#79c2ff');
      px(ctx, 64, 3, 2, 20, '#ff685e');
      px(ctx, 40, 10, 2, 16, '#ffd447');
    }

    // --- Expressive 16-bit Pixel Hand ---
    const skinBase = '#e8ad82';
    const skinLight = '#fbd0ad';
    const skinShade = '#b5764f';
    const skinOutline = '#3d2214';

    if (state === 0 || state === 1) {
      // Gripping hand (thumb + curled fingers holding the lanyard)
      px(ctx, 64, 18, 34, 24, skinOutline);
      px(ctx, 66, 20, 30, 20, skinBase);
      // Knuckle highlights
      px(ctx, 68, 20, 18, 5, skinLight);
      px(ctx, 84, 24, 10, 14, skinShade);
      // Curled fingers gripping strap
      px(ctx, 58, 22, 12, 16, skinOutline);
      px(ctx, 60, 24, 9, 12, skinLight);
      px(ctx, 60, 28, 9, 1, skinShade);
      px(ctx, 60, 32, 9, 1, skinShade);
      // Thumb over top
      px(ctx, 68, 13, 14, 10, skinOutline);
      px(ctx, 70, 15, 10, 7, skinLight);
      px(ctx, 70, 20, 10, 2, skinShade);
    } else if (state === 2) {
      // Dynamic forward whip open hand (Shinobi shuriken release pose!)
      px(ctx, 58, 12, 34, 26, skinOutline);
      px(ctx, 60, 14, 30, 22, skinBase);
      // Extended pointing/flicking fingers
      px(ctx, 52, 8, 14, 7, skinOutline);
      px(ctx, 54, 10, 11, 4, skinLight);
      px(ctx, 56, 15, 14, 6, skinLight);
      px(ctx, 64, 22, 18, 10, skinBase);
      px(ctx, 78, 26, 12, 10, skinShade);
    } else {
      // Follow-through relaxed open palm
      px(ctx, 64, 17, 32, 23, skinOutline);
      px(ctx, 66, 19, 28, 19, skinBase);
      px(ctx, 66, 19, 16, 6, skinLight);
      px(ctx, 82, 24, 12, 13, skinShade);
      px(ctx, 60, 15, 10, 6, skinLight);
    }

    ctx.restore();
    frames.push(canvas);
  }
  return frames;
}

// ============================================================================
// 2. CHARACTER SPRITES — PILOTS (4 Variants) & TRAVELERS (5 Types)
// ============================================================================

function drawPilotFrame(ctx, variant, phase, happy) {
  // Base 44x64 sprite facing RIGHT (flipped horizontally when moving left)
  const isCaptain = variant.rank === 4;
  const isFemale = variant.female;
  const skin = variant.skin;
  const skinShade = variant.skinShade;
  const hair = variant.hair;

  const stride = phase === 1 ? 3 : phase === 3 ? -3 : 0;
  const bob = phase === 1 || phase === 3 ? -1 : 0;

  // --- Roller Flight Bag / Pilot Suitcase trailed behind (left side) ---
  const bagX = 2 + (phase % 2);
  const bagY = 38 + (phase === 1 ? -1 : 0);
  // Telescoping handle up to pilot's rear hand
  px(ctx, bagX + 7, bagY - 12, 2, 13, '#8894a8');
  px(ctx, bagX + 6, bagY - 13, 4, 2, '#1f2430');
  // Black pilot flight roller bag
  px(ctx, bagX, bagY, 12, 19, '#090c14');
  px(ctx, bagX + 1, bagY + 1, 10, 17, '#1d2230');
  px(ctx, bagX + 2, bagY + 3, 8, 6, '#2c3347'); // front zip pocket
  px(ctx, bagX + 2, bagY + 11, 8, 5, '#252b3b');
  px(ctx, bagX + 3, bagY + 3, 6, 1, '#586480'); // silver zipper sheen
  // Crew luggage tag (red APA accent!)
  px(ctx, bagX + 10, bagY + 2, 2, 4, '#e32e24');
  // Wheels
  px(ctx, bagX + 2, 58, 3, 3, '#0a0c12');
  px(ctx, bagX + 8, 58, 3, 3, '#0a0c12');

  // --- Ground Contact Shadow ---
  ctx.fillStyle = 'rgba(0, 8, 24, 0.34)';
  ctx.fillRect(10, 60, 24, 3);

  // --- Legs & Polished Black Pilot Shoes (Dark Navy Trousers) ---
  const legL = 18 - stride;
  const legR = 23 + stride;
  // Back leg
  px(ctx, legL, 42 + bob, 6, 16, '#0b142b');
  px(ctx, legL + 1, 42 + bob, 4, 15, '#122145');
  px(ctx, legL, 57, 8, 4, '#080b12');
  px(ctx, legL + 4, 58, 3, 1, '#53607a'); // shoe shine
  // Front leg
  px(ctx, legR, 42 + bob, 6, 16, '#0b142b');
  px(ctx, legR + 1, 42 + bob, 4, 15, '#1a3061');
  px(ctx, legR, 57, 8, 4, '#080b12');
  px(ctx, legR + 4, 58, 3, 1, '#687796');

  // --- Rear Arm holding roller suitcase handle ---
  px(ctx, 11, 25 + bob, 6, 12, '#0b142b');
  px(ctx, 12, 26 + bob, 4, 10, '#142650');
  px(ctx, 10, 35 + bob, 4, 4, skinShade); // hand gripping handle

  // --- American Airlines Navy Blazer Torso ---
  px(ctx, 15, 22 + bob, 16, 22, '#081024'); // outline
  px(ctx, 16, 23 + bob, 14, 20, '#142652'); // AA dark navy blazer
  px(ctx, 17, 24 + bob, 4, 18, '#1e3975'); // shoulder/chest highlight

  // Crisp White Pilot Dress Shirt V-Front & Dark Navy Tie
  px(ctx, 20, 22 + bob, 7, 12, '#eef4ff');
  px(ctx, 21, 23 + bob, 5, 10, '#ffffff');
  px(ctx, 23, 23 + bob, 2, 11, '#0d1a3b'); // dark navy tie
  px(ctx, 23, 24 + bob, 1, 8, '#1e3a78');  // tie sheen

  // Gleaming Silver Wing Pin on Left Chest (iconic AA pilot detail!)
  px(ctx, 17, 27 + bob, 4, 2, '#d8e4f5');
  px(ctx, 18, 27 + bob, 2, 1, '#ffffff');
  // Blazer silver buttons
  px(ctx, 22, 35 + bob, 2, 2, '#b8c8de');
  px(ctx, 22, 39 + bob, 2, 2, '#b8c8de');

  // --- Front Arm + Silver Rank Cuff Stripes (3 FO / 4 Captain) ---
  if (happy) {
    // Celebratory raised Thumbs-Up!
    px(ctx, 28, 22 + bob, 8, 12, '#081024');
    px(ctx, 29, 23 + bob, 6, 10, '#1a3269');
    // Raised forearm
    px(ctx, 32, 14 + bob, 7, 13, '#081024');
    px(ctx, 33, 15 + bob, 5, 11, '#1e3975');
    // Silver cuff stripes (3 or 4 crisp silver bands!)
    for (let s = 0; s < variant.rank; s++) {
      px(ctx, 33, 17 + s * 2 + bob, 5, 1, s % 2 === 0 ? '#ffffff' : '#c6d6eb');
    }
    // White cuff + Thumbs-Up hand!
    px(ctx, 33, 14 + bob, 5, 2, '#ffffff');
    px(ctx, 33, 9 + bob, 6, 6, '#3b2113');
    px(ctx, 34, 10 + bob, 4, 4, skin);
    px(ctx, 35, 7 + bob, 2, 4, skin); // thumb up!
  } else {
    const armSwing = -stride;
    px(ctx, 25 + Math.floor(armSwing * 0.5), 24 + bob, 7, 16, '#081024');
    px(ctx, 26 + Math.floor(armSwing * 0.5), 25 + bob, 5, 14, '#1b356e');
    // Silver rank stripes on the cuff! (3 for FO, 4 for Captain)
    const cx = 26 + Math.floor(armSwing * 0.5);
    for (let s = 0; s < variant.rank; s++) {
      px(ctx, cx, 32 + s * 2 + bob, 5, 1, '#e6f0ff');
    }
    // Hand
    px(ctx, cx + 1, 39 + bob, 4, 4, skin);
  }

  // --- Head, Hair, Face & Captain Cap ---
  const hx = 17;
  const hy = 7 + bob;

  // Back hair for female pilots
  if (isFemale) {
    px(ctx, hx - 2, hy + 5, 5, 10, hair);
    px(ctx, hx - 3, hy + 8, 4, 6, hair);
  }

  // Head silhouette & shaded skin
  px(ctx, hx, hy + 3, 12, 12, '#381e12');
  px(ctx, hx + 1, hy + 4, 10, 10, skin);
  px(ctx, hx + 1, hy + 10, 4, 4, skinShade);

  // Face features (facing right)
  px(ctx, hx + 7, hy + 7, 2, 2, '#101524'); // eye
  px(ctx, hx + 7, hy + 7, 1, 1, '#ffffff'); // glint
  if (happy) {
    // Big proud grin!
    px(ctx, hx + 6, hy + 11, 4, 2, '#ffffff');
    px(ctx, hx + 7, hy + 10, 3, 1, '#c94c4c');
  } else {
    // Confident neutral expression
    px(ctx, hx + 7, hy + 11, 3, 1, '#7a4534');
  }

  // Hair / Classic AA Pilot Captain Cap
  if (isCaptain) {
    // Dark navy officer cap with silver hat badge & visor
    px(ctx, hx - 1, hy, 14, 5, '#081024');
    px(ctx, hx, hy + 1, 12, 4, '#172e63');
    px(ctx, hx + 1, hy + 1, 10, 1, '#2c519e'); // crown sheen
    px(ctx, hx + 1, hy + 4, 13, 2, '#070a12'); // glossy black visor brim
    px(ctx, hx + 10, hy + 4, 4, 1, '#485670'); // visor shine
    px(ctx, hx + 5, hy + 2, 3, 2, '#eef5ff');  // silver AA cap emblem!
    // Side hair beneath cap
    px(ctx, hx, hy + 5, 3, 4, hair);
  } else {
    // Styled hair (First Officer without cap — varied silhouette!)
    px(ctx, hx - 1, hy + 1, 12, 5, hair);
    px(ctx, hx, hy + 4, 4, 4, hair);
    if (isFemale) {
      px(ctx, hx - 3, hy + 4, 5, 8, hair); // neat bun/bob
    }
  }
}

function buildPilotSprites() {
  const variants = [
    { id: 'pilot_m_cap', rank: 4, female: false, skin: '#eab084', skinShade: '#bd7d52', hair: '#4a3525' },
    { id: 'pilot_f_cap', rank: 4, female: true,  skin: '#f2be98', skinShade: '#c48963', hair: '#d4a13b' },
    { id: 'pilot_m_fo',  rank: 3, female: false, skin: '#8f5838', skinShade: '#5e351e', hair: '#18181f' },
    { id: 'pilot_f_fo',  rank: 3, female: true,  skin: '#c9885b', skinShade: '#945b35', hair: '#21191a' },
  ];
  return variants.map((v) => {
    const walk = [];
    const happy = [];
    for (let p = 0; p < 4; p++) {
      const w = makeCanvas(44, 64);
      drawPilotFrame(w.ctx, v, p, false);
      walk.push(w.canvas);

      const h = makeCanvas(44, 64);
      drawPilotFrame(h.ctx, v, p, true);
      happy.push(h.canvas);
    }
    return { id: v.id, rank: v.rank, walk, happy };
  });
}

// --- Traveler 1: Coffee Commuter ---
function drawCoffeeTraveler(ctx, phase, hit) {
  const stride = phase === 1 ? 3 : phase === 3 ? -3 : 0;
  const bob = hit ? -4 : (phase === 1 || phase === 3 ? -1 : 0);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 8, 24, 0.32)';
  ctx.fillRect(10, 60, 22, 3);

  // Legs (charcoal slacks)
  px(ctx, 17 - stride, 42 + bob, 6, 16, '#252a34');
  px(ctx, 22 + stride, 42 + bob, 6, 16, '#363d4a');
  px(ctx, 17 - stride, 57, 7, 4, '#3d2415');
  px(ctx, 22 + stride, 57, 7, 4, '#3d2415');

  // Khaki/Tan Commuter Coat + Messenger Bag
  px(ctx, 13, 22 + bob, 16, 22, '#4a3a24');
  px(ctx, 14, 23 + bob, 14, 20, '#c7a471');
  px(ctx, 15, 24 + bob, 5, 18, '#dec090');
  // Brown leather messenger bag strap
  px(ctx, 15, 24 + bob, 3, 18, '#6e4020');
  px(ctx, 11, 34 + bob, 8, 10, '#593218');
  px(ctx, 12, 35 + bob, 6, 7, '#7d4925');

  // Head
  px(ctx, 16, 9 + bob, 11, 12, '#3d2113');
  px(ctx, 17, 10 + bob, 9, 10, '#edb68e');
  px(ctx, 15, 7 + bob, 12, 5, '#422c1f'); // hair
  px(ctx, 22, 13 + bob, 2, 2, '#141720');
  if (hit) {
    // Shocked open mouth + raised annoyed arms!
    px(ctx, 22, 17 + bob, 3, 2, '#8a1c1c');
    // Both arms thrown up startled!
    px(ctx, 26, 16 + bob, 6, 11, '#c7a471');
    px(ctx, 28, 13 + bob, 4, 4, '#edb68e');
    px(ctx, 9, 18 + bob, 5, 10, '#b08e5c');
    px(ctx, 9, 15 + bob, 4, 4, '#edb68e');
  } else {
    // Front arm holding hot coffee cup!
    px(ctx, 25, 25 + bob, 8, 6, '#c7a471');
    px(ctx, 31, 26 + bob, 4, 4, '#edb68e');
    // Prominent Hot Coffee Cup (white + green sleeve + dark lid + steam!)
    px(ctx, 32, 21 + bob, 7, 10, '#221a16');
    px(ctx, 33, 22 + bob, 5, 8, '#f7f9fc');
    px(ctx, 33, 25 + bob, 5, 3, '#228c4e'); // coffee sleeve
    px(ctx, 32, 20 + bob, 7, 2, '#3a2c24'); // lid
    // Steam wisps
    const st = phase % 2;
    px(ctx, 34 + st, 16 + bob, 1, 3, 'rgba(255,255,255,0.85)');
    px(ctx, 36 - st, 14 + bob, 1, 3, 'rgba(255,255,255,0.75)');
  }
}

// --- Traveler 2: Parent with Baby Stroller (Wider 58x64 canvas!) ---
function drawStrollerTraveler(ctx, phase, hit) {
  const stride = phase === 1 ? 3 : phase === 3 ? -3 : 0;
  const bob = phase === 1 || phase === 3 ? -1 : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 8, 24, 0.32)';
  ctx.fillRect(8, 60, 44, 3);

  // Parent (left side, pushing stroller right)
  px(ctx, 11 - stride, 42 + bob, 5, 16, '#2f4569'); // denim jeans
  px(ctx, 16 + stride, 42 + bob, 5, 16, '#3c5885');
  px(ctx, 11 - stride, 57, 7, 4, '#d9dde6'); // white sneakers
  px(ctx, 16 + stride, 57, 7, 4, '#d9dde6');

  // Sage/Olive Casual Cardigan
  px(ctx, 9, 22 + bob, 14, 21, '#263b2b');
  px(ctx, 10, 23 + bob, 12, 19, '#5e8c68');
  px(ctx, 11, 24 + bob, 5, 16, '#7cb087');
  // Pushing arm extended to stroller handlebar
  px(ctx, 20, 26 + bob, 12, 5, '#5e8c68');
  px(ctx, 30, 26 + bob, 4, 4, '#f0be99');

  // Parent Head
  px(ctx, 11, 9 + bob, 11, 12, '#3b2113');
  px(ctx, 12, 10 + bob, 9, 10, '#f0be99');
  px(ctx, 9, 8 + bob, 12, 5, '#6b3e26'); // ponytail hair
  px(ctx, 7, 11 + bob, 4, 7, '#6b3e26');
  px(ctx, 18, 13 + bob, 2, 2, '#141720');
  if (hit) {
    px(ctx, 18, 17 + bob, 2, 2, '#a82222'); // gasped expression
  }

  // --- Baby Stroller (Right Side, bright sky-teal!) ---
  const sx = 30;
  const sy = 28 + (hit ? (phase % 2 === 0 ? -1 : 1) : 0);
  // Stroller metal frame & push handle
  px(ctx, sx, sy, 2, 16, '#7d8a9c');
  px(ctx, sx, sy + 14, 22, 3, '#586475');
  px(ctx, sx + 4, sy + 16, 2, 11, '#7d8a9c');
  px(ctx, sx + 18, sy + 16, 2, 11, '#7d8a9c');
  // Wheels
  px(ctx, sx + 2, 54, 6, 6, '#131720');
  px(ctx, sx + 4, 56, 2, 2, '#b0bccf');
  px(ctx, sx + 16, 54, 6, 6, '#131720');
  px(ctx, sx + 18, 56, 2, 2, '#b0bccf');

  // Stroller bassinet / seat (bright teal & white)
  px(ctx, sx + 3, sy + 5, 20, 12, '#0d4454');
  px(ctx, sx + 4, sy + 6, 18, 10, '#27a3bd');
  px(ctx, sx + 5, sy + 7, 16, 4, '#56c7de');
  // Retracted sun canopy
  px(ctx, sx + 3, sy - 2, 10, 9, '#1b7a91');
  px(ctx, sx + 4, sy - 1, 7, 6, '#3bb5cf');

  // Cute Pixel Baby peeking out!
  px(ctx, sx + 12, sy - 1, 9, 9, '#4a291a');
  px(ctx, sx + 13, sy, 7, 7, '#ffd2b3');
  px(ctx, sx + 14, sy - 2, 4, 2, '#f2c14e'); // tuft of baby hair
  if (hit) {
    // CRYING BABY! Wide wailing mouth + spraying blue pixel tears!
    px(ctx, sx + 14, sy + 2, 2, 1, '#1a1e29'); // squeezed eye
    px(ctx, sx + 18, sy + 2, 2, 1, '#1a1e29');
    px(ctx, sx + 15, sy + 4, 4, 3, '#c72626'); // wide crying mouth!
    // Animated spraying tears!
    const tOff = phase % 2;
    px(ctx, sx + 10 - tOff, sy + 1, 3, 2, '#6be0ff');
    px(ctx, sx + 8 - tOff, sy + 3, 2, 2, '#b8f2ff');
    px(ctx, sx + 21 + tOff, sy + 1, 3, 2, '#6be0ff');
    px(ctx, sx + 23 + tOff, sy + 3, 2, 2, '#b8f2ff');
  } else {
    px(ctx, sx + 17, sy + 2, 2, 2, '#141720');
    px(ctx, sx + 16, sy + 5, 2, 1, '#e87676'); // happy baby smile
  }
}

// --- Traveler 3: Rushing Suitcase Traveler ---
function drawSuitcaseTraveler(ctx, phase, hit) {
  const stride = phase === 1 ? 4 : phase === 3 ? -4 : 0;
  const bob = hit ? 2 : (phase === 1 || phase === 3 ? -2 : 0);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 8, 24, 0.34)';
  ctx.fillRect(6, 60, 32, 3);

  // Big Bright-Yellow Wheeled Hardshell Suitcase (trailed behind)
  if (hit) {
    // TILTED / POPPED OPEN SUITCASE with tumbling clothes!
    ctx.save();
    ctx.translate(8, 52);
    ctx.rotate(-0.45);
    px(ctx, -6, -16, 13, 18, '#5c3b08');
    px(ctx, -5, -15, 11, 16, '#f2b724');
    // Popped-open top lid!
    px(ctx, -8, -19, 12, 4, '#ffd659');
    // Tumbling pixel clothes peeking out!
    px(ctx, -3, -21, 5, 4, '#e3447c');
    px(ctx, 2, -20, 4, 3, '#4bc2ff');
    ctx.restore();
    px(ctx, 3, 57, 3, 3, '#111');
  } else {
    px(ctx, 9, 29 + bob, 2, 11, '#8c97a8');
    px(ctx, 2, 38, 12, 20, '#593b08');
    px(ctx, 3, 39, 10, 18, '#f0b624');
    px(ctx, 5, 41, 2, 14, '#ffd766');
    px(ctx, 9, 41, 2, 14, '#c78c10');
    px(ctx, 4, 58, 3, 3, '#111');
    px(ctx, 10, 58, 3, 3, '#111');
  }

  // Legs (jogging/stumbling)
  px(ctx, 19 - stride, 42 + bob, 6, 16, '#1f2d42');
  px(ctx, 25 + stride, 42 + bob, 6, 16, '#2a3d59');
  px(ctx, 19 - stride, 57, 8, 4, '#d94c26'); // bright running shoes
  px(ctx, 25 + stride, 57, 8, 4, '#d94c26');

  // Forest-Green Backpack on back
  px(ctx, 13, 24 + bob, 7, 14, '#173823');
  px(ctx, 14, 25 + bob, 5, 12, '#2d7a47');

  // Bright Orange/Amber Windbreaker (leaning forward!)
  const lean = hit ? 3 : 1;
  px(ctx, 18 + lean, 22 + bob, 14, 21, '#6e2708');
  px(ctx, 19 + lean, 23 + bob, 12, 19, '#f26a1b');
  px(ctx, 20 + lean, 24 + bob, 5, 17, '#ff9447');
  px(ctx, 25 + lean, 24 + bob, 2, 16, '#ffffff'); // sporty stripe

  // Arms
  if (hit) {
    // Arms flung up in stumbling frustration!
    px(ctx, 27 + lean, 12 + bob, 6, 12, '#f26a1b');
    px(ctx, 29 + lean, 9 + bob, 4, 4, '#d6976c');
    px(ctx, 15 + lean, 14 + bob, 5, 10, '#d45513');
    px(ctx, 15 + lean, 11 + bob, 4, 4, '#d6976c');
  } else {
    px(ctx, 26 + lean, 26 + bob, 8, 5, '#ff9447');
    px(ctx, 32 + lean, 27 + bob, 4, 4, '#d6976c');
  }

  // Head
  px(ctx, 20 + lean, 9 + bob, 11, 12, '#3d2113');
  px(ctx, 21 + lean, 10 + bob, 9, 10, '#d6976c');
  px(ctx, 19 + lean, 7 + bob, 12, 5, '#292220');
  px(ctx, 26 + lean, 13 + bob, 2, 2, '#141720');
  if (hit) {
    px(ctx, 26 + lean, 17 + bob, 3, 2, '#9c1b1b');
  }
}

// --- Traveler 4: Vacation Tourist (Sunhat, Hawaiian Shirt & Camera) ---
function drawTouristTraveler(ctx, phase, hit) {
  const stride = phase === 1 ? 3 : phase === 3 ? -3 : 0;
  const bob = phase === 1 || phase === 3 ? -1 : 0;

  ctx.fillStyle = 'rgba(0, 8, 24, 0.32)';
  ctx.fillRect(10, 60, 24, 3);

  // Khaki shorts + tanned legs + sandals
  px(ctx, 17 - stride, 41 + bob, 6, 8, '#c9b485');
  px(ctx, 22 + stride, 41 + bob, 6, 8, '#d9c598');
  px(ctx, 18 - stride, 49 + bob, 4, 9, '#d99668');
  px(ctx, 23 + stride, 49 + bob, 4, 9, '#e8a678');
  px(ctx, 17 - stride, 57, 7, 4, '#704423');
  px(ctx, 22 + stride, 57, 7, 4, '#704423');

  // Bright Teal Floral Hawaiian Shirt
  px(ctx, 14, 22 + bob, 16, 20, '#0d4a4d');
  px(ctx, 15, 23 + bob, 14, 18, '#1fb8bf');
  px(ctx, 16, 24 + bob, 5, 16, '#4adce3');
  // Floral pixel blossoms (coral & yellow!)
  px(ctx, 17, 26 + bob, 3, 3, '#ff6e7f');
  px(ctx, 24, 29 + bob, 3, 3, '#ffe052');
  px(ctx, 18, 34 + bob, 3, 3, '#ffe052');
  px(ctx, 25, 36 + bob, 3, 2, '#ff6e7f');

  // Arms
  px(ctx, 26, 25 + bob, 6, 12, '#e8a678');

  // Black Tourist Camera hanging on chest (bounces wildly when hit!)
  const camX = hit ? 29 : 21;
  const camY = hit ? 25 + (phase % 2) * 3 : 29 + bob;
  px(ctx, 21, 22 + bob, 2, 8, '#1b1d24'); // strap
  px(ctx, camX, camY, 8, 6, '#11141c');
  px(ctx, camX + 1, camY + 1, 6, 4, '#2e3545');
  px(ctx, camX + 3, camY + 2, 3, 3, '#7ac6ff'); // lens glint

  // Head + Sunglasses
  px(ctx, 16, 10 + bob, 11, 11, '#3d2113');
  px(ctx, 17, 11 + bob, 9, 9, '#e8a678');
  px(ctx, 21, 13 + bob, 6, 3, '#101420'); // shades!
  px(ctx, 22, 13 + bob, 2, 1, '#7ce0ff'); // lens reflection
  if (hit) {
    // Angry grumbling frown + flushed cheek
    px(ctx, 20, 17 + bob, 5, 2, '#c72a2a');
  }

  // Wide-Brim Straw Sunhat (knocked hilariously askew when hit!)
  ctx.save();
  if (hit) {
    ctx.translate(21, 8 + bob);
    ctx.rotate(phase % 2 === 0 ? -0.35 : -0.2);
    px(ctx, -10, 0, 20, 3, '#a88132');
    px(ctx, -9, 0, 18, 2, '#f7d979');
    px(ctx, -6, -4, 12, 4, '#f0ca59');
    px(ctx, -6, -1, 12, 2, '#e33b49'); // red hat ribbon
  } else {
    px(ctx, 11, 9 + bob, 21, 3, '#a88132');
    px(ctx, 12, 9 + bob, 19, 2, '#f7d979');
    px(ctx, 15, 5 + bob, 13, 4, '#f0ca59');
    px(ctx, 15, 8 + bob, 13, 2, '#e33b49');
  }
  ctx.restore();
}

// --- Traveler 5: Headphones / Phone Walker ---
function drawPhoneTraveler(ctx, phase, hit) {
  const stride = phase === 1 ? 3 : phase === 3 ? -3 : 0;
  const bob = phase === 1 || phase === 3 ? -1 : 0;

  ctx.fillStyle = 'rgba(0, 8, 24, 0.32)';
  ctx.fillRect(10, 60, 22, 3);

  // Joggers + Sneakers
  px(ctx, 17 - stride, 42 + bob, 6, 16, '#1f232e');
  px(ctx, 22 + stride, 42 + bob, 6, 16, '#2d3342');
  px(ctx, 17 - stride, 57, 7, 4, '#ffffff');
  px(ctx, 22 + stride, 57, 7, 4, '#ffffff');
  px(ctx, 19 - stride, 58, 3, 2, '#39c2b4');
  px(ctx, 24 + stride, 58, 3, 2, '#39c2b4');

  // Berry-Magenta Hoodie (distinct silhouette!)
  px(ctx, 14, 22 + bob, 16, 21, '#47133a');
  px(ctx, 15, 23 + bob, 14, 19, '#a62b85');
  px(ctx, 16, 24 + bob, 5, 17, '#cf48aa');
  px(ctx, 14, 22 + bob, 6, 5, '#85206a'); // hood behind neck

  // Head tilted down reading phone (or snapped UP shocked when hit!)
  const hy = hit ? 8 + bob : 11 + bob;
  px(ctx, 17, hy, 11, 11, '#3b2113');
  px(ctx, 18, hy + 1, 9, 9, '#f0be99');
  px(ctx, 16, hy - 2, 12, 4, '#241c1a'); // hair

  // Chunky Bright Teal Over-Ear Headphones!
  px(ctx, 18, hy - 3, 7, 2, '#22d6c4'); // headband
  px(ctx, 18, hy + 2, 5, 6, '#127a70'); // earcup outline
  px(ctx, 19, hy + 3, 3, 4, '#3bf2df'); // bright earcup!

  px(ctx, 24, hy + 4, 2, 2, '#141720'); // eye

  if (hit) {
    // Shocked O-mouth + fumbling hands reaching up for flying glowing phone!
    px(ctx, 24, hy + 7, 2, 2, '#a82222');
    px(ctx, 26, 20 + bob, 8, 5, '#cf48aa');
    px(ctx, 32, 17 + bob, 4, 4, '#f0be99');
    // Phone spinning mid-air above their hand!
    const fy = phase % 2 === 0 ? 5 : 9;
    ctx.save();
    ctx.translate(36, fy);
    ctx.rotate(phase * 0.9);
    px(ctx, -3, -4, 6, 9, '#121826');
    px(ctx, -2, -3, 4, 7, '#6be8ff'); // glowing cyan screen!
    ctx.restore();
  } else {
    // Hands holding glowing smartphone in front
    px(ctx, 25, 27 + bob, 8, 5, '#cf48aa');
    px(ctx, 31, 27 + bob, 4, 4, '#f0be99');
    px(ctx, 33, 21 + bob, 4, 7, '#121826');
    px(ctx, 34, 22 + bob, 2, 5, '#70eeff'); // bright glowing screen
    // Subtle cyan glow on face
    px(ctx, 26, hy + 4, 2, 4, 'rgba(112, 238, 255, 0.45)');
  }
}

// --- Traveler 6: Airport Worker Pushing an Older Woman in a Wheelchair (58x64 canvas!) ---
function drawWheelchairTraveler(ctx, phase, hit) {
  const stride = phase === 1 ? 3 : phase === 3 ? -3 : 0;
  const bob = phase === 1 || phase === 3 ? -1 : 0;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 8, 24, 0.34)';
  ctx.fillRect(6, 60, 46, 3);

  // --- Airport Wheelchair Attendant (Left side, pushing right) ---
  // Dark work slacks & sturdy sneakers
  px(ctx, 10 - stride, 42 + bob, 5, 16, '#1f2633');
  px(ctx, 15 + stride, 42 + bob, 5, 16, '#2c3547');
  px(ctx, 10 - stride, 57, 7, 4, '#11151c');
  px(ctx, 15 + stride, 57, 7, 4, '#11151c');

  // Dark polo shirt underneath + Bright High-Visibility Lime-Yellow Airport Safety Vest!
  px(ctx, 8, 22 + bob, 14, 21, '#263010');
  px(ctx, 9, 23 + bob, 12, 19, '#c9e823');   // vibrant hi-vis safety vest
  px(ctx, 10, 24 + bob, 5, 17, '#e2ff42');   // highlight
  // Crisp reflective silver safety vest stripes (iconic airport worker look!)
  px(ctx, 9, 34 + bob, 12, 2, '#eef6ff');
  px(ctx, 9, 38 + bob, 12, 2, '#eef6ff');
  px(ctx, 13, 24 + bob, 2, 11, '#eef6ff');

  // Pushing arm gripping wheelchair handles
  px(ctx, 19, 26 + bob, 11, 5, '#2b3648');
  px(ctx, 28, 26 + bob, 4, 4, '#c78a62');

  // Worker Head & Dark Airport Cap
  px(ctx, 10, 9 + bob, 11, 12, '#3b2113');
  px(ctx, 11, 10 + bob, 9, 10, '#c78a62');
  px(ctx, 9, 7 + bob, 13, 4, '#1c2a45');    // airport baseball cap
  px(ctx, 13, 9 + bob, 11, 2, '#101829');   // cap visor
  px(ctx, 17, 13 + bob, 2, 2, '#141720');   // eye
  if (hit) {
    px(ctx, 17, 17 + bob, 2, 2, '#a82222'); // startled worker gasp!
  }

  // --- Wheelchair & Older Woman (Right side — tilts into startled mini-wheelie when hit!) ---
  ctx.save();
  if (hit) {
    ctx.translate(36, 52);
    ctx.rotate(-0.18 + (phase % 2 === 0 ? -0.04 : 0.04));
    ctx.translate(-36, -52);
  }

  const wx = 29;
  const wy = 26;

  // Wheelchair push handle & metallic backrest frame
  px(ctx, wx - 2, wy, 4, 2, '#141820');     // rubber push grip
  px(ctx, wx + 1, wy, 2, 20, '#8e9eb3');    // backrest vertical rail
  px(ctx, wx + 2, wy + 5, 4, 15, '#1b3563'); // padded navy chair back
  px(ctx, wx + 3, wy + 17, 17, 4, '#1b3563'); // padded navy seat cushion
  px(ctx, wx + 6, wy + 11, 12, 2, '#5c6a80'); // armrest
  px(ctx, wx + 18, wy + 19, 2, 13, '#8e9eb3'); // front frame leg
  px(ctx, wx + 19, wy + 29, 7, 2, '#4a5568');  // footrest!

  // Small front caster wheel
  px(ctx, wx + 17, 54, 6, 6, '#14171f');
  px(ctx, wx + 19, 56, 2, 2, '#a8b7cc');

  // --- Older Woman seated in Wheelchair ---
  // Cozy skirts/slacks & shoes resting on footrest
  px(ctx, wx + 12, wy + 14, 10, 6, '#5c4b75'); // plum/lavender skirt lap
  px(ctx, wx + 18, wy + 18, 5, 11, '#786296'); // legs down to footrest
  px(ctx, wx + 20, wy + 27, 6, 3, '#2b2433');  // shoes

  // Cozy Lavender / Rose Floral Cardigan Torso
  px(ctx, wx + 5, wy + 3, 12, 14, '#592e5e');
  px(ctx, wx + 6, wy + 4, 10, 12, '#b36bb8');
  px(ctx, wx + 7, wy + 5, 4, 10, '#d996de');
  // Small brown handbag/purse held on lap (clutched up when hit!)
  const bagY = hit ? wy + 7 : wy + 12;
  px(ctx, wx + 14, bagY, 6, 5, '#5e3418');
  px(ctx, wx + 15, bagY + 1, 4, 3, '#8a4f26');
  px(ctx, wx + 16, bagY, 2, 1, '#ffd447'); // gold clasp!

  // Woman's Arm & Hand holding purse
  px(ctx, wx + 10, wy + 9, 6, 4, '#b36bb8');
  px(ctx, wx + 14, wy + 10, 3, 3, '#f2c7a8');

  // Older Woman's Head, Silver-White Hair Bun & Round Glasses!
  const hy = wy - 8;
  px(ctx, wx + 3, hy + 1, 5, 5, '#dce3ed');  // charming silver hair bun on back!
  px(ctx, wx + 4, hy + 2, 3, 3, '#ffffff');
  px(ctx, wx + 6, hy, 10, 11, '#4a2b1c');
  px(ctx, wx + 7, hy + 1, 8, 9, '#f2c7a8');  // warm skin
  px(ctx, wx + 6, hy - 1, 10, 4, '#e6ecf5'); // silver-white hair top
  px(ctx, wx + 7, hy - 1, 8, 2, '#ffffff');
  // Round reading glasses!
  px(ctx, wx + 11, hy + 4, 4, 3, '#4f5d75');
  px(ctx, wx + 12, hy + 5, 2, 1, '#bce8ff');
  if (hit) {
    px(ctx, wx + 12, hy + 8, 2, 2, '#b02525'); // surprised "OH MY!" mouth
  } else {
    px(ctx, wx + 12, hy + 8, 2, 1, '#c97171'); // gentle smile
  }

  // Large Spoked Metallic Rear Wheelchair Wheel (drawn in front of frame!)
  const cx = wx + 8;
  const cy = 50;
  ctx.strokeStyle = '#141821';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 9, 0, Math.PI * 2);
  ctx.stroke();
  // Silver metallic hand-push rim
  ctx.strokeStyle = '#c8d6e8';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 7.2, 0, Math.PI * 2);
  ctx.stroke();
  // Rotating wheel spokes!
  const spAng = (phase / 4) * Math.PI * 0.5;
  ctx.strokeStyle = '#9aaabf';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = spAng + (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(cx - Math.cos(a) * 6.5, cy - Math.sin(a) * 6.5);
    ctx.lineTo(cx + Math.cos(a) * 6.5, cy + Math.sin(a) * 6.5);
    ctx.stroke();
  }
  px(ctx, cx - 1, cy - 1, 3, 3, '#eef6ff'); // wheel hub

  ctx.restore();
}

// --- Wheelchair 2nd-Hit Sprites: Fall Out, Front-Facing Fist Shake at Player, Fast Walk-Off Together & Empty Tipped Chair ---
function buildTippedWheelchairSprite() {
  const { canvas, ctx } = makeCanvas(44, 34);
  // Floor shadow
  ctx.fillStyle = 'rgba(0, 8, 24, 0.30)';
  ctx.fillRect(4, 29, 36, 4);

  ctx.save();
  ctx.translate(22, 23);
  ctx.rotate(1.22); // Tipped sideways onto floor!
  ctx.translate(-12, -16);
  // Metallic frame & navy seat/backrest
  px(ctx, 1, 2, 2, 18, '#8e9eb3');
  px(ctx, 2, 6, 4, 13, '#1b3563');
  px(ctx, 3, 16, 15, 4, '#1b3563');
  px(ctx, 5, 11, 11, 2, '#5c6a80');
  px(ctx, 16, 18, 2, 11, '#8e9eb3');
  px(ctx, 17, 27, 6, 2, '#4a5568');
  // Small caster wheel
  px(ctx, 15, 29, 5, 5, '#14171f');
  px(ctx, 17, 31, 2, 2, '#a8b7cc');
  // Large spoked wheel sticking up!
  ctx.strokeStyle = '#141821';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(8, 23, 8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#c8d6e8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(8, 23, 6.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#9aaabf';
  ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(8 - Math.cos(a) * 5.8, 23 - Math.sin(a) * 5.8);
    ctx.lineTo(8 + Math.cos(a) * 5.8, 23 + Math.sin(a) * 5.8);
    ctx.stroke();
  }
  px(ctx, 7, 22, 2, 2, '#eef6ff');
  ctx.restore();
  return canvas;
}

function drawWheelchairFall(ctx, phase) {
  const bob = phase % 2 === 0 ? 0 : -2;
  ctx.fillStyle = 'rgba(0, 8, 24, 0.34)';
  ctx.fillRect(6, 60, 46, 3);

  // Startled Airport Worker (left, hands thrown up in shock!)
  px(ctx, 9, 42, 5, 16, '#1f2633');
  px(ctx, 15, 42, 5, 16, '#2c3547');
  px(ctx, 8, 57, 7, 4, '#11151c');
  px(ctx, 15, 57, 7, 4, '#11151c');
  px(ctx, 8, 22 + bob, 14, 21, '#263010');
  px(ctx, 9, 23 + bob, 12, 19, '#c9e823');
  px(ctx, 10, 24 + bob, 5, 17, '#e2ff42');
  px(ctx, 9, 34 + bob, 12, 2, '#eef6ff');
  px(ctx, 9, 38 + bob, 12, 2, '#eef6ff');
  // Arms thrown up in alarm!
  px(ctx, 20, 17 + bob, 5, 10, '#2b3648');
  px(ctx, 21, 14 + bob, 4, 4, '#c78a62');
  px(ctx, 4, 18 + bob, 5, 9, '#2b3648');
  px(ctx, 4, 15 + bob, 4, 4, '#c78a62');
  // Worker head & gasp
  px(ctx, 10, 9 + bob, 11, 12, '#3b2113');
  px(ctx, 11, 10 + bob, 9, 10, '#c78a62');
  px(ctx, 9, 7 + bob, 13, 4, '#1c2a45');
  px(ctx, 13, 9 + bob, 11, 2, '#101829');
  px(ctx, 17, 13 + bob, 2, 2, '#141720');
  px(ctx, 16, 17 + bob, 3, 2, '#a82222');

  // Older Woman tumbling forward out of wheelchair onto her feet!
  ctx.save();
  ctx.translate(40, 44);
  ctx.rotate(phase % 2 === 0 ? 0.38 : 0.14);
  ctx.translate(-40, -44);
  // Plum skirt & legs kicking out as she lands
  px(ctx, 33, 41, 13, 10, '#5c4b75');
  px(ctx, 35, 50, 4, 8, '#786296');
  px(ctx, 42, 49, 4, 8, '#786296');
  px(ctx, 34, 57, 6, 3, '#2b2433');
  px(ctx, 42, 56, 6, 3, '#2b2433');
  // Lavender cardigan torso
  px(ctx, 33, 27, 13, 15, '#592e5e');
  px(ctx, 34, 28, 11, 13, '#b36bb8');
  px(ctx, 35, 29, 4, 11, '#d996de');
  // Flailing arms + handbag
  px(ctx, 45, 22, 5, 9, '#b36bb8');
  px(ctx, 46, 19, 4, 4, '#f2c7a8');
  px(ctx, 29, 25, 5, 8, '#b36bb8');
  px(ctx, 27, 29, 6, 5, '#5e3418');
  px(ctx, 28, 30, 4, 3, '#8a4f26');
  // Head, silver hair bun, round glasses & startled shout
  px(ctx, 31, 17, 5, 5, '#dce3ed');
  px(ctx, 34, 16, 10, 11, '#4a2b1c');
  px(ctx, 35, 17, 8, 9, '#f2c7a8');
  px(ctx, 34, 15, 10, 4, '#e6ecf5');
  px(ctx, 39, 20, 4, 3, '#4f5d75');
  px(ctx, 40, 21, 2, 1, '#bce8ff');
  px(ctx, 39, 24, 3, 2, '#b02525');
  ctx.restore();
}

function drawWheelchairFistShake(ctx, phase) {
  // FRONT-FACING AT THE PLAYER! Woman fiercely shakes her raised fist at the camera while worker stands beside her!
  const shakeY = phase % 2 === 0 ? -3 : 2;
  const shakeX = phase === 1 ? -1 : phase === 3 ? 1 : 0;

  ctx.fillStyle = 'rgba(0, 8, 24, 0.34)';
  ctx.fillRect(6, 60, 46, 3);

  // --- Left: Airport Worker facing player, hands up / pointing in disbelief ---
  px(ctx, 10, 42, 5, 16, '#1f2633');
  px(ctx, 16, 42, 5, 16, '#2c3547');
  px(ctx, 9, 57, 6, 4, '#11151c');
  px(ctx, 16, 57, 6, 4, '#11151c');
  // Safety vest facing forward
  px(ctx, 8, 22, 15, 21, '#263010');
  px(ctx, 9, 23, 13, 19, '#c9e823');
  px(ctx, 10, 24, 11, 17, '#e2ff42');
  px(ctx, 9, 34, 13, 2, '#eef6ff');
  px(ctx, 9, 38, 13, 2, '#eef6ff');
  px(ctx, 14, 24, 3, 17, '#2b3648'); // center zipper line
  // Worker arms (hands raised in "come on!" gesture)
  px(ctx, 4, 20 + (phase % 2), 4, 10, '#2b3648');
  px(ctx, 4, 17 + (phase % 2), 4, 4, '#c78a62');
  px(ctx, 23, 22, 4, 9, '#2b3648');
  px(ctx, 23, 19, 4, 4, '#c78a62');
  // Worker head facing forward
  px(ctx, 10, 10, 11, 12, '#3b2113');
  px(ctx, 11, 11, 9, 10, '#c78a62');
  px(ctx, 9, 7, 13, 4, '#1c2a45');
  px(ctx, 10, 10, 11, 2, '#101829');
  px(ctx, 12, 14, 2, 2, '#141720'); // left eye
  px(ctx, 17, 14, 2, 2, '#141720'); // right eye
  px(ctx, 14, 18, 3, 2, '#8f2424'); // exasperated mouth

  // --- Right: Older Woman standing squarely FACING PLAYER & SHAKING HER FIST! ---
  const wx = 31;
  // Legs & shoes planted firmly
  px(ctx, wx + 3, 49, 4, 9, '#786296');
  px(ctx, wx + 9, 49, 4, 9, '#786296');
  px(ctx, wx + 2, 57, 6, 4, '#2b2433');
  px(ctx, wx + 8, 57, 6, 4, '#2b2433');
  // Plum skirt
  px(ctx, wx + 1, 39, 14, 11, '#4a3a61');
  px(ctx, wx + 2, 40, 12, 9, '#665285');
  // Lavender cardigan torso (facing player!)
  px(ctx, wx + 1, 24, 14, 16, '#592e5e');
  px(ctx, wx + 2, 25, 12, 14, '#b36bb8');
  px(ctx, wx + 6, 25, 4, 14, '#f0e6f5'); // white blouse center
  px(ctx, wx + 3, 26, 3, 12, '#d996de');
  // Left hand holding brown purse down at side
  px(ctx, wx - 2, 27, 3, 10, '#b36bb8');
  px(ctx, wx - 3, 36, 6, 6, '#5e3418');
  px(ctx, wx - 2, 37, 4, 4, '#8a4f26');
  px(ctx, wx - 1, 36, 2, 1, '#ffd447');

  // RAISED SHAKING FIST AT THE PLAYER! (Right arm raised high & pumping!)
  const fx = wx + 14 + shakeX;
  const fy = 12 + shakeY;
  px(ctx, wx + 14, 19 + Math.round(shakeY * 0.5), 4, 11, '#b36bb8'); // raised sleeve
  px(ctx, fx - 1, fy, 7, 7, '#4a2b1c');        // bold dark fist outline
  px(ctx, fx, fy + 1, 5, 5, '#f2c7a8');        // clenched skin fist!
  px(ctx, fx + 1, fy + 2, 3, 1, '#c99372');    // clenched knuckles!
  // Cartoon motion/anger lines flashing around her shaking fist!
  if (phase % 2 === 0) {
    px(ctx, fx - 4, fy - 2, 2, 2, '#ff4d45');
    px(ctx, fx + 7, fy - 1, 2, 2, '#ffd447');
    px(ctx, fx + 2, fy - 4, 2, 2, '#ffd447');
  } else {
    px(ctx, fx - 3, fy + 6, 2, 2, '#ffd447');
    px(ctx, fx + 7, fy + 5, 2, 2, '#ff4d45');
  }

  // Older Woman's Front-Facing Angry Head, Silver Hair Bun, Glasses & Scolding Mouth!
  px(ctx, wx + 5, 7, 6, 4, '#dce3ed');         // silver bun peeking at top!
  px(ctx, wx + 6, 8, 4, 2, '#ffffff');
  px(ctx, wx + 2, 11, 12, 12, '#4a2b1c');
  px(ctx, wx + 3, 12, 10, 10, '#f2c7a8');      // front face
  px(ctx, wx + 2, 10, 12, 4, '#e6ecf5');       // silver hair frame
  px(ctx, wx + 3, 10, 10, 2, '#ffffff');
  // Round reading glasses (both lenses facing camera!)
  px(ctx, wx + 3, 15, 4, 3, '#4f5d75');
  px(ctx, wx + 4, 16, 2, 1, '#bce8ff');
  px(ctx, wx + 9, 15, 4, 3, '#4f5d75');
  px(ctx, wx + 10, 16, 2, 1, '#bce8ff');
  px(ctx, wx + 7, 16, 2, 1, '#4f5d75');        // glasses bridge
  // Furrowed angry eyebrows!
  px(ctx, wx + 4, 14, 3, 1, '#4a2b1c');
  px(ctx, wx + 9, 14, 3, 1, '#4a2b1c');
  // Animated scolding open mouth!
  px(ctx, wx + 6, 19, 4, phase % 2 === 0 ? 3 : 2, '#b02525');
}

function drawWheelchairWalkOff(ctx, phase) {
  // BOTH quickly walking off-screen side-by-side (Woman briskly striding on her own two feet + Worker hurrying beside her!)
  const stride = phase === 1 ? 4 : phase === 3 ? -4 : 0;
  const bob = phase === 1 || phase === 3 ? -2 : 0;

  ctx.fillStyle = 'rgba(0, 8, 24, 0.34)';
  ctx.fillRect(6, 60, 46, 3);

  // --- Left: Airport Worker hurrying along right behind/beside her ---
  px(ctx, 9 - stride, 42 + bob, 5, 16, '#1f2633');
  px(ctx, 15 + stride, 42 + bob, 5, 16, '#2c3547');
  px(ctx, 9 - stride, 57, 7, 4, '#11151c');
  px(ctx, 15 + stride, 57, 7, 4, '#11151c');
  px(ctx, 8, 22 + bob, 14, 21, '#263010');
  px(ctx, 9, 23 + bob, 12, 19, '#c9e823');
  px(ctx, 10, 24 + bob, 5, 17, '#e2ff42');
  px(ctx, 9, 34 + bob, 12, 2, '#eef6ff');
  px(ctx, 9, 38 + bob, 12, 2, '#eef6ff');
  // Swinging worker arm
  px(ctx, 15 + stride, 26 + bob, 7, 5, '#2b3648');
  px(ctx, 21 + stride, 27 + bob, 4, 4, '#c78a62');
  // Worker head
  px(ctx, 10, 9 + bob, 11, 12, '#3b2113');
  px(ctx, 11, 10 + bob, 9, 10, '#c78a62');
  px(ctx, 9, 7 + bob, 13, 4, '#1c2a45');
  px(ctx, 13, 9 + bob, 11, 2, '#101829');
  px(ctx, 17, 13 + bob, 2, 2, '#141720');

  // --- Right: Older Woman briskly power-walking on her own two feet! ---
  const wx = 32;
  // Fast swinging legs & shoes!
  px(ctx, wx + 2 - stride, 47 + bob, 4, 11, '#786296');
  px(ctx, wx + 8 + stride, 47 + bob, 4, 11, '#5c4b75');
  px(ctx, wx + 2 - stride, 57, 6, 4, '#2b2433');
  px(ctx, wx + 8 + stride, 57, 6, 4, '#2b2433');
  // Plum skirt
  px(ctx, wx + 1, 38 + bob, 12, 10, '#5c4b75');
  px(ctx, wx + 2, 39 + bob, 10, 8, '#786296');
  // Lavender cardigan torso (leaning slightly forward in determined stomp!)
  px(ctx, wx + 1, 24 + bob, 12, 15, '#592e5e');
  px(ctx, wx + 2, 25 + bob, 10, 13, '#b36bb8');
  px(ctx, wx + 3, 26 + bob, 4, 11, '#d996de');
  // Swinging arm gripping her brown handbag
  px(ctx, wx + 7 + stride, 28 + bob, 6, 4, '#b36bb8');
  px(ctx, wx + 12 + stride, 29 + bob, 3, 3, '#f2c7a8');
  px(ctx, wx + 12 + stride, 32 + bob, 6, 5, '#5e3418');
  px(ctx, wx + 13 + stride, 33 + bob, 4, 3, '#8a4f26');
  px(ctx, wx + 14 + stride, 32 + bob, 2, 1, '#ffd447');
  // Head, silver hair bun, glasses & indignant scowl
  px(ctx, wx - 1, 13 + bob, 5, 5, '#dce3ed');
  px(ctx, wx, 14 + bob, 3, 3, '#ffffff');
  px(ctx, wx + 2, 12 + bob, 10, 11, '#4a2b1c');
  px(ctx, wx + 3, 13 + bob, 8, 9, '#f2c7a8');
  px(ctx, wx + 2, 11 + bob, 10, 4, '#e6ecf5');
  px(ctx, wx + 3, 11 + bob, 8, 2, '#ffffff');
  px(ctx, wx + 7, 16 + bob, 4, 3, '#4f5d75');
  px(ctx, wx + 8, 17 + bob, 2, 1, '#bce8ff');
  px(ctx, wx + 7, 15 + bob, 4, 1, '#4a2b1c'); // angry brow
  px(ctx, wx + 8, 20 + bob, 3, 1, '#b02525'); // firm scowl
}

function buildTravelerSprites() {
  const defs = [
    { type: 'coffee',     w: 44, h: 64, draw: drawCoffeeTraveler },
    { type: 'stroller',   w: 58, h: 64, draw: drawStrollerTraveler },
    { type: 'suitcase',   w: 44, h: 64, draw: drawSuitcaseTraveler },
    { type: 'tourist',    w: 44, h: 64, draw: drawTouristTraveler },
    { type: 'phone',      w: 44, h: 64, draw: drawPhoneTraveler },
    { type: 'wheelchair', w: 58, h: 64, draw: drawWheelchairTraveler },
  ];
  const map = {};
  for (const def of defs) {
    const walk = [];
    const hit = [];
    for (let p = 0; p < 4; p++) {
      const w = makeCanvas(def.w, def.h);
      def.draw(w.ctx, p, false);
      walk.push(w.canvas);

      const h = makeCanvas(def.w, def.h);
      def.draw(h.ctx, p, true);
      hit.push(h.canvas);
    }
    map[def.type] = { walk, hit, w: def.w, h: def.h };
  }

  // Attach wheelchair 2nd-hit comedic sprites (fall out -> shake fist at player -> fast walk-off!)
  const fall = [];
  const fist = [];
  const walkOff = [];
  for (let p = 0; p < 4; p++) {
    const f = makeCanvas(58, 64);
    drawWheelchairFall(f.ctx, p);
    fall.push(f.canvas);

    const s = makeCanvas(58, 64);
    drawWheelchairFistShake(s.ctx, p);
    fist.push(s.canvas);

    const wo = makeCanvas(58, 64);
    drawWheelchairWalkOff(wo.ctx, p);
    walkOff.push(wo.canvas);
  }
  map.wheelchair.fall = fall;
  map.wheelchair.fist = fist;
  map.wheelchair.walkOff = walkOff;
  map.wheelchair.tippedChair = buildTippedWheelchairSprite();

  return map;
}

// ============================================================================
// 3. BUSY AIRPORT TERMINAL BACKGROUND (Pre-baked static + Dynamic Layer)
// ============================================================================

function buildTerminalBackground(includeSignText = true) {
  const { canvas, ctx } = makeCanvas(GAME_W, GAME_H);

  // Top HUD backing (y: 0..45)
  px(ctx, 0, 0, GAME_W, 45, '#070f24');

  // --- 1. Sky Visible Through Tall Floor-to-Ceiling Terminal Windows (y: 58..184) ---
  const skyGrad = ctx.createLinearGradient(0, 58, 0, 156);
  skyGrad.addColorStop(0, '#1e5ba8');
  skyGrad.addColorStop(0.52, '#52a1e8');
  skyGrad.addColorStop(0.86, '#b8dff7');
  skyGrad.addColorStop(1, '#ffe5b8');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 58, GAME_W, 98);

  // Distant Air Traffic Control Tower (Right Window Bay) & Horizon Hangars
  px(ctx, 198, 114, 10, 34, '#879cb8');
  px(ctx, 194, 106, 18, 9, '#667b96');
  px(ctx, 196, 108, 14, 4, '#24476e'); // tower windows
  px(ctx, 202, 98, 2, 8, '#dce8f7');   // radar mast

  // Distant Terminal Concourse Across Tarmac
  px(ctx, 0, 144, GAME_W, 10, '#788ca6');
  px(ctx, 14, 139, 54, 6, '#8fa3bd');
  px(ctx, 178, 138, 72, 7, '#8fa3bd');

  // Tarmac Apron Concrete (y: 154..184)
  px(ctx, 0, 154, GAME_W, 30, '#5a6675');
  px(ctx, 0, 154, GAME_W, 2, '#7d8a9c');
  // Yellow tarmac taxiway guide lines
  for (let x = 14; x < GAME_W; x += 42) {
    px(ctx, x, 164, 20, 1, '#e8c448');
  }

  // --- Parked American-Style Airliners at Left & Right Jet Bridges! ---
  const drawAirliner = (ax, ay, flip) => {
    ctx.save();
    ctx.translate(ax, ay);
    if (flip) ctx.scale(-1, 1);
    // Fuselage (silver-white with AA red/blue cheatline!)
    px(ctx, -38, 0, 68, 10, '#dce5f0');
    px(ctx, -36, 1, 64, 3, '#ffffff');
    px(ctx, -38, 6, 68, 2, '#1a4fa3'); // blue stripe
    px(ctx, -38, 8, 68, 1, '#e32e24'); // red stripe
    // Nose cone & cockpit
    px(ctx, 30, 2, 8, 7, '#dce5f0');
    px(ctx, 36, 4, 4, 4, '#b8c5d6');
    px(ctx, 31, 3, 5, 2, '#1b2b4a'); // cockpit glass
    // Tail fin (red/white/blue diagonal!)
    ctx.fillStyle = '#143c82';
    ctx.beginPath();
    ctx.moveTo(-36, 1); ctx.lineTo(-46, -15); ctx.lineTo(-33, -15); ctx.lineTo(-24, 1);
    ctx.closePath();
    ctx.fill();
    px(ctx, -41, -13, 6, 4, '#e32e24');
    px(ctx, -38, -8, 6, 3, '#ffffff');
    // Wing & jet engine
    px(ctx, -8, 8, 26, 3, '#97a5b8');
    px(ctx, 2, 10, 9, 4, '#434d5c');
    // Passenger windows
    for (let wx = -24; wx <= 24; wx += 4) {
      px(ctx, wx, 3, 2, 2, '#2d456b');
    }
    // Jet Bridge connecting airliner to terminal
    px(ctx, 14, 3, 22, 6, '#94a2b5');
    px(ctx, 14, 4, 22, 2, '#c8d4e3');
    px(ctx, 24, 9, 4, 11, '#4b5563');
    ctx.restore();
  };
  drawAirliner(52, 148, false);
  drawAirliner(218, 147, true);

  // --- 2. Terminal Window Mullions & Ribbed Architecture (8 Crisp Individual Panes!) ---
  const mullionXs = [0, 53, 106, 162, 215, 267];
  for (const wx of mullionXs) {
    px(ctx, wx, 58, 3, 126, '#2b3952');
    px(ctx, wx + 1, 58, 1, 126, '#4c6285');
  }
  // Horizontal window transom bar dividing Upper Row (58..109) & Lower Row (112..180)
  px(ctx, 0, 109, GAME_W, 3, '#2b3952');
  px(ctx, 0, 110, GAME_W, 1, '#587199');
  px(ctx, 0, 180, GAME_W, 6, '#36455e');
  px(ctx, 0, 180, GAME_W, 2, '#6980a3');

  // --- 3. Terminal Ceiling, Skylight Beams & Hanging Gate Signs ---
  px(ctx, 0, 45, GAME_W, 14, '#1a253b');
  px(ctx, 0, 57, GAME_W, 2, '#3a4e73');
  // Recessed skylight panels
  for (let sx = 10; sx < GAME_W; sx += 64) {
    px(ctx, sx, 48, 46, 6, '#2c4166');
    px(ctx, sx + 2, 49, 42, 4, '#6aa6d9');
    px(ctx, sx + 4, 50, 38, 2, '#b8e0ff');
  }

  // Two Crisp Illuminated Hanging Gate Signs (positioned cleanly inside outer window panes)
  const drawGateSign = (gx, label, accent) => {
    px(ctx, gx + 5, 57, 2, 5, '#4e5f7d');
    px(ctx, gx + 39, 57, 2, 5, '#4e5f7d');
    px(ctx, gx, 61, 46, 13, '#0c182e');
    px(ctx, gx + 1, 62, 44, 11, '#123169');
    px(ctx, gx + 1, 62, 44, 2, accent);
    if (includeSignText) {
      drawPixelText(ctx, label, gx + 23, 65, { scale: 1, color: '#ffe570', align: 'center', shadow: '#071024' });
    }
  };
  drawGateSign(5, 'GATE A1', '#3d8bff');
  drawGateSign(219, 'GATE B7', '#e32e24');

  // --- 4. Back Wall Concourse Strip (y: 186..200 — tight along bottom of windows!) ---
  px(ctx, 0, 186, GAME_W, 14, '#c8d1de');
  px(ctx, 0, 186, GAME_W, 2, '#eef4fc');
  px(ctx, 0, 197, GAME_W, 3, '#6e7c94'); // baseboard

  // Left-side Coffee Kiosk (sits flush at y=200 right beneath left window!)
  px(ctx, 8, 158, 74, 41, '#261b17');
  px(ctx, 10, 160, 70, 11, '#1c1310');
  px(ctx, 16, 164, 3, 3, '#6e7c94'); // left mounting bracket visible once sign falls
  px(ctx, 71, 164, 3, 3, '#6e7c94'); // right mounting bracket visible once sign falls
  px(ctx, 10, 171, 70, 1, '#5e4334');
  // Kiosk window interior + glowing espresso machine + barista silhouette
  px(ctx, 13, 172, 64, 14, '#473024');
  px(ctx, 18, 176, 12, 9, '#a6b2c2'); // espresso machine
  px(ctx, 20, 178, 4, 3, '#e33b2b');
  px(ctx, 48, 174, 8, 11, '#222838'); // barista torso
  px(ctx, 49, 172, 6, 4, '#e0ac84');  // barista head
  // Kiosk wood counter
  px(ctx, 10, 186, 70, 13, '#7d4d2a');
  px(ctx, 10, 186, 70, 3, '#ba7c47');
  px(ctx, 33, 182, 5, 4, '#ffffff'); // cup on counter

  // Central Concourse Pillar (bare mounting brackets & power socket behind dynamic 2-hit DepartSign!)
  const pxX = 107;
  px(ctx, pxX, 59, 56, 141, '#34425c');
  px(ctx, pxX + 2, 59, 52, 141, '#5a6c8c');
  px(ctx, pxX + 4, 59, 6, 141, '#7c90b3'); // highlight
  // Bare mounting rail, left/right wall brackets & dark wall cable box
  px(ctx, pxX + 9, 108, 38, 3, '#384661');
  px(ctx, pxX + 10, 106, 5, 6, '#879ab5');  // top-left mounting bracket
  px(ctx, pxX + 41, 106, 5, 6, '#879ab5');  // top-right mounting bracket
  px(ctx, pxX + 22, 122, 12, 10, '#222d42'); // recessed wall power/data outlet
  px(ctx, pxX + 25, 125, 6, 4, '#0f1626');
  px(ctx, pxX + 10, 139, 5, 4, '#6b7d99');  // lower-left support tab
  px(ctx, pxX + 41, 139, 5, 4, '#6b7d99');  // lower-right support tab

  // Right-side Gate Seating Row (Steel & Navy Airport Bench, flush at y=200)
  const bx = 174;
  px(ctx, bx, 184, 58, 12, '#313d52');
  for (let i = 0; i < 4; i++) {
    px(ctx, bx + 2 + i * 14, 183, 12, 7, '#1b3870');
    px(ctx, bx + 3 + i * 14, 184, 10, 3, '#2b54a3');
    px(ctx, bx + 2 + i * 14, 191, 12, 4, '#142a54');
  }
  px(ctx, bx + 5, 195, 2, 5, '#7e8fa8');
  px(ctx, bx + 50, 195, 2, 5, '#7e8fa8');

  // --- 5. Polished Terrazzo Concourse Floor Starting Right Along Bottom of Windows (y: 200..540) ---
  const floorGrad = ctx.createLinearGradient(0, 200, 0, GAME_H);
  floorGrad.addColorStop(0, '#a3b2c7');
  floorGrad.addColorStop(0.32, '#899ab3');
  floorGrad.addColorStop(0.70, '#6b7d99');
  floorGrad.addColorStop(1, '#485870');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 200, GAME_W, GAME_H - 200);

  // Subtle horizontal perspective lane dividers & tile rows across full concourse
  const tileYs = [202, 212, 226, 244, 266, 294, 328, 368, 414, 466, 524];
  for (let i = 0; i < tileYs.length; i++) {
    const ty = tileYs[i];
    if (i % 2 === 0 && i < tileYs.length - 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.fillRect(0, ty, GAME_W, tileYs[i + 1] - ty);
    }
    ctx.fillStyle = 'rgba(30, 46, 74, 0.25)';
    ctx.fillRect(0, ty, GAME_W, 1);
  }

  // Radiating Vanishing-Point Perspective Floor Tile Lines!
  const vpX = GAME_W / 2;
  ctx.strokeStyle = 'rgba(26, 40, 66, 0.26)';
  ctx.lineWidth = 1;
  for (let i = -6; i <= 6; i++) {
    const endX = vpX + i * 62;
    ctx.beginPath();
    ctx.moveTo(vpX + i * 16, 200);
    ctx.lineTo(endX, GAME_H);
    ctx.stroke();
  }

  // Subtle bright terminal window light reflections on the polished floor
  ctx.fillStyle = 'rgba(210, 236, 255, 0.14)';
  for (const rx of [16, 178]) {
    ctx.beginPath();
    ctx.moveTo(rx, 201);
    ctx.lineTo(rx + 46, 201);
    ctx.lineTo(rx + 66, 286);
    ctx.lineTo(rx - 12, 286);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle concourse carpet accent strip along middle walkway (Lane 2)
  ctx.fillStyle = 'rgba(20, 62, 138, 0.15)';
  ctx.fillRect(0, 336, GAME_W, 24);
  ctx.fillStyle = 'rgba(227, 46, 36, 0.17)';
  ctx.fillRect(0, 336, GAME_W, 1);
  ctx.fillRect(0, 359, GAME_W, 1);

  return canvas;
}

// --- Simplified Clean Terminal Background (Used ONLY on "How To Play" screens, aligned 1:1 with Vertical Gameplay) ---
function buildSimpleTerminalBackground() {
  const { canvas, ctx } = makeCanvas(GAME_W, GAME_H);

  // 1. Top Ceiling Header (y: 0..45)
  px(ctx, 0, 0, GAME_W, 45, '#0b1429');

  // 2. Sky Visible Through Tall Terminal Windows (y: 58..156)
  const skyGrad = ctx.createLinearGradient(0, 58, 0, 156);
  skyGrad.addColorStop(0, '#1e5ba8');
  skyGrad.addColorStop(0.52, '#52a1e8');
  skyGrad.addColorStop(0.86, '#b8dff7');
  skyGrad.addColorStop(1, '#ffe5b8');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 58, GAME_W, 98);

  // Clean Distant Horizon & Tarmac Apron Concrete (y: 144..184)
  px(ctx, 0, 144, GAME_W, 10, '#788ca6');
  px(ctx, 0, 154, GAME_W, 30, '#5a6675');
  px(ctx, 0, 154, GAME_W, 2, '#7d8a9c');

  // Softened Terminal Window Mullions & Transom Bars
  for (const wx of [0, 53, 106, 162, 215, 267]) {
    ctx.fillStyle = 'rgba(43, 57, 82, 0.40)';
    ctx.fillRect(wx, 58, 3, 126);
    ctx.fillStyle = 'rgba(76, 98, 133, 0.40)';
    ctx.fillRect(wx + 1, 58, 1, 126);
  }
  ctx.fillStyle = 'rgba(43, 57, 82, 0.45)';
  ctx.fillRect(0, 109, GAME_W, 3);
  px(ctx, 0, 180, GAME_W, 6, '#36455e');
  px(ctx, 0, 180, GAME_W, 2, '#6980a3');

  // 3. Terminal Ceiling Beam & Subtle Skylights (y: 45..59)
  px(ctx, 0, 45, GAME_W, 14, '#1a253b');
  px(ctx, 0, 57, GAME_W, 2, '#3a4e73');
  for (let sx = 10; sx < GAME_W; sx += 64) {
    px(ctx, sx, 48, 46, 6, '#263859');
    px(ctx, sx + 2, 49, 42, 4, '#4e7ea8');
    px(ctx, sx + 4, 50, 38, 2, '#86b5db');
  }

  // 4. Clean Back Wall Concourse Strip (y: 186..200)
  px(ctx, 0, 186, GAME_W, 14, '#c8d1de');
  px(ctx, 0, 186, GAME_W, 2, '#eef4fc');
  px(ctx, 0, 197, GAME_W, 3, '#6e7c94');

  // 5. Polished Terrazzo Concourse Floor (y: 200..540)
  const floorGrad = ctx.createLinearGradient(0, 200, 0, GAME_H);
  floorGrad.addColorStop(0, '#a3b2c7');
  floorGrad.addColorStop(0.32, '#899ab3');
  floorGrad.addColorStop(0.70, '#6b7d99');
  floorGrad.addColorStop(1, '#485870');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 200, GAME_W, GAME_H - 200);

  const tileYs = [202, 212, 226, 244, 266, 294, 328, 368, 414, 466, 524];
  for (let i = 0; i < tileYs.length; i++) {
    const ty = tileYs[i];
    if (i % 2 === 0 && i < tileYs.length - 1) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(0, ty, GAME_W, tileYs[i + 1] - ty);
    }
    ctx.fillStyle = 'rgba(30, 46, 74, 0.22)';
    ctx.fillRect(0, ty, GAME_W, 1);
  }

  const vpX = GAME_W / 2;
  ctx.strokeStyle = 'rgba(26, 40, 66, 0.22)';
  ctx.lineWidth = 1;
  for (let i = -6; i <= 6; i++) {
    const endX = vpX + i * 62;
    ctx.beginPath();
    ctx.moveTo(vpX + i * 16, 200);
    ctx.lineTo(endX, GAME_H);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(20, 62, 138, 0.14)';
  ctx.fillRect(0, 336, GAME_W, 24);
  ctx.fillStyle = 'rgba(227, 46, 36, 0.16)';
  ctx.fillRect(0, 336, GAME_W, 1);
  ctx.fillRect(0, 359, GAME_W, 1);

  return canvas;
}

// --- HUD Streak Silver Pilot Wings Icons ---
function buildStreakIcons() {
  const makeIcon = (lit) => {
    const { canvas, ctx } = makeCanvas(22, 12);
    const out   = lit ? '#070e21' : '#0b1224';
    const hi    = lit ? '#ffffff' : '#596985';
    const mid   = lit ? '#d5e2f5' : '#3d4a63';
    const shade = lit ? '#8ea2bd' : '#263042';
    const core  = lit ? '#b8cbe3' : '#2c374d';

    // Crisp dark outline silhouette of swept airline pilot wings
    px(ctx, 0, 2, 22, 3, out);
    px(ctx, 2, 5, 18, 2, out);
    px(ctx, 4, 7, 14, 2, out);
    px(ctx, 8, 1, 6, 10, out);

    // Top wing feather tier (full wingspan)
    px(ctx, 1, 3, 20, 2, mid);
    px(ctx, 1, 3, 20, 1, hi);

    // Middle wing feather tier (stepped inward)
    px(ctx, 3, 5, 16, 2, shade);
    px(ctx, 3, 5, 16, 1, mid);

    // Bottom wing feather tier (tapered inward)
    px(ctx, 5, 7, 12, 1, shade);

    // Subtle feather notch accents on left & right wings
    px(ctx, 4, 4, 1, 1, shade);
    px(ctx, 7, 4, 1, 1, shade);
    px(ctx, 14, 4, 1, 1, shade);
    px(ctx, 17, 4, 1, 1, shade);

    // Central raised silver aviation crest shield
    px(ctx, 9, 2, 4, 8, mid);
    px(ctx, 9, 2, 4, 1, hi);
    px(ctx, 10, 3, 2, 5, core);
    px(ctx, 10, 3, 1, 2, hi); // metallic glint!
    px(ctx, 10, 9, 2, 1, shade);

    return canvas;
  };
  return { off: makeIcon(false), on: makeIcon(true) };
}

// --- Mini Icons for Intro "HOW TO PLAY" Strip ---
function buildMiniIcons() {
  // Mini Pilot Head
  const pilot = makeCanvas(16, 16);
  px(pilot.ctx, 2, 2, 12, 4, '#142b5e'); // cap
  px(pilot.ctx, 6, 3, 4, 2, '#eef5ff');  // silver badge
  px(pilot.ctx, 3, 6, 10, 6, '#ebb286'); // face
  px(pilot.ctx, 5, 8, 2, 2, '#111');
  px(pilot.ctx, 10, 8, 2, 2, '#111');
  px(pilot.ctx, 2, 12, 12, 4, '#142652'); // blazer
  px(pilot.ctx, 6, 12, 4, 4, '#ffffff');  // white shirt
  px(pilot.ctx, 7, 13, 2, 3, '#e32e24');  // lanyard hint

  // Mini Traveler (Sunhat / Coffee)
  const trav = makeCanvas(16, 16);
  px(trav.ctx, 1, 4, 14, 2, '#f5d26b'); // sunhat brim
  px(trav.ctx, 4, 1, 8, 3, '#e8be4a');
  px(trav.ctx, 4, 6, 8, 6, '#e8a678');
  px(trav.ctx, 5, 8, 6, 2, '#111');     // shades
  px(trav.ctx, 2, 12, 12, 4, '#1fb8bf'); // Hawaiian shirt
  px(trav.ctx, 4, 13, 2, 2, '#ff6e7f');

  return { pilot: pilot.canvas, traveler: trav.canvas };
}

// --- 7 Bespoke 16-Bit Pixel-Art Ranking Icons (48x28 each) ---
function buildRankIcons() {
  const icons = {};

  // 1. LOST CARRY-ON: Lonely tilted wheeled suitcase with red/white lost tag + floating "?"
  {
    const { canvas, ctx } = makeCanvas(48, 28);
    // Baggage carousel conveyor strip at bottom
    px(ctx, 4, 23, 40, 4, '#253147');
    px(ctx, 5, 24, 38, 2, '#3d4d6b');
    for (let x = 8; x < 42; x += 8) px(ctx, x, 24, 2, 2, '#1b2436');
    // Rolling carry-on bag (tilted slightly lost!)
    px(ctx, 18, 4, 2, 6, '#8fa2bd');   // telescoping handle left
    px(ctx, 26, 4, 2, 6, '#8fa2bd');   // telescoping handle right
    px(ctx, 17, 3, 12, 2, '#1a202e');  // grip
    px(ctx, 15, 9, 16, 13, '#543508'); // dark outline
    px(ctx, 16, 10, 14, 11, '#e8a825'); // golden-amber suitcase shell
    px(ctx, 18, 11, 2, 9, '#ffd86b');  // rib highlight
    px(ctx, 22, 11, 2, 9, '#c48312');  // rib shadow
    px(ctx, 26, 11, 2, 9, '#ffd86b');
    px(ctx, 17, 22, 3, 2, '#111520');  // wheels
    px(ctx, 26, 22, 3, 2, '#111520');
    // Dangling red/white baggage claim tag
    px(ctx, 30, 12, 6, 4, '#ffffff');
    px(ctx, 31, 13, 4, 2, '#e32e24');
    // Bright "?" icon floating beside suitcase
    drawPixelText(ctx, '?', 38, 4, { scale: 1, color: '#ffe552', outline: '#081024' });
    drawPixelText(ctx, '?', 7, 9, { scale: 1, color: '#9ab4d9', outline: '#081024' });
    icons.lost_carry_on = canvas;
  }

  // 2. TARMAC WAND WIGGLER: Crossed glowing orange-red aircraft marshalling light wands + glow bursts!
  {
    const { canvas, ctx } = makeCanvas(48, 28);
    // Warm glow aura behind crossed wands
    ctx.fillStyle = 'rgba(255, 118, 38, 0.24)';
    ctx.fillRect(10, 3, 28, 17);
    const drawWand = (cx, cy, ang) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      // Black rubber handle grip at bottom
      px(ctx, -2, 3, 4, 8, '#0c1220');
      px(ctx, -1, 4, 2, 6, '#39465e');
      // Glowing bright orange-red marshalling cone
      px(ctx, -3, -11, 6, 14, '#7a1908');
      px(ctx, -2, -10, 4, 13, '#ff5b1f');
      px(ctx, -1, -10, 2, 12, '#ffb547');
      px(ctx, -1, -9, 1, 9, '#fff7c2'); // glowing hot core
      ctx.restore();
    };
    drawWand(24, 15, -0.58);
    drawWand(24, 15, 0.58);
    // Wiggle motion arcs & sparkles
    px(ctx, 9, 5, 2, 2, '#ffe552');
    px(ctx, 37, 5, 2, 2, '#ffe552');
    px(ctx, 23, 2, 2, 2, '#ffffff');
    px(ctx, 13, 2, 3, 1, '#ff9e59');
    px(ctx, 32, 2, 3, 1, '#ff9e59');
    icons.tarmac_wand = canvas;
  }

  // 3. SIM TRAINEE: Retro CRT flight-sim horizon display + cockpit control yoke!
  {
    const { canvas, ctx } = makeCanvas(48, 28);
    // Retro CRT Simulator Monitor housing
    px(ctx, 10, 2, 28, 17, '#1d2b45');
    px(ctx, 12, 4, 24, 13, '#0a162e');
    // Artificial horizon: cyan sky + amber ground + crisp white wing pip
    px(ctx, 13, 5, 22, 6, '#2394d6');
    px(ctx, 13, 11, 22, 5, '#8c5322');
    px(ctx, 13, 10, 22, 1, '#ffffff'); // horizon line
    px(ctx, 20, 9, 8, 2, '#ffe552');   // aircraft pitch pip
    // Cockpit Control Yoke in foreground
    px(ctx, 22, 19, 4, 8, '#141a26');  // steering column
    px(ctx, 14, 17, 20, 4, '#0c111c'); // crossbar
    px(ctx, 15, 18, 18, 2, '#4c5c75');
    px(ctx, 13, 13, 4, 9, '#1b2230');  // left horn grip
    px(ctx, 31, 13, 4, 9, '#1b2230');  // right horn grip
    px(ctx, 14, 14, 2, 3, '#e32e24');  // red trim switch!
    px(ctx, 32, 14, 2, 3, '#47c8ff');
    icons.sim_trainee = canvas;
  }

  // 4. TURBULENCE DODGER: Banking AA-striped airliner weaving past storm clouds & lightning bolts!
  {
    const { canvas, ctx } = makeCanvas(48, 28);
    // Left & right storm clouds
    px(ctx, 3, 5, 11, 5, '#465673');
    px(ctx, 5, 3, 7, 4, '#6b7f9e');
    px(ctx, 34, 14, 11, 5, '#465673');
    px(ctx, 36, 12, 7, 4, '#6b7f9e');
    // Bright yellow jagged lightning bolts!
    px(ctx, 8, 10, 2, 4, '#ffe552');
    px(ctx, 6, 13, 3, 2, '#ffe552');
    px(ctx, 7, 15, 2, 4, '#ffffff');
    px(ctx, 39, 4, 2, 4, '#ffe552');
    px(ctx, 37, 7, 3, 2, '#ffffff');
    px(ctx, 38, 9, 2, 3, '#ffe552');
    // Banking silver airliner dodging through the center!
    ctx.save();
    ctx.translate(24, 15);
    ctx.rotate(-0.24);
    px(ctx, -11, -3, 22, 5, '#dce6f5'); // fuselage
    px(ctx, -10, -2, 20, 2, '#ffffff'); // top sheen
    px(ctx, -11, 1, 21, 1, '#1a4fa3');  // AA blue cheatline
    px(ctx, -11, 2, 20, 1, '#e32e24');  // AA red cheatline
    px(ctx, 8, -2, 3, 2, '#14264f');    // cockpit
    px(ctx, -12, -8, 4, 6, '#1a4fa3');  // tail fin
    px(ctx, -12, -8, 3, 2, '#e32e24');
    px(ctx, -3, 2, 9, 2, '#99adc9');    // wing
    ctx.restore();
    icons.turbulence_dodger = canvas;
  }

  // 5. FIRST OFFICER: Crisp AA navy shoulder epaulette with 3 gleaming silver stripes!
  {
    const { canvas, ctx } = makeCanvas(48, 28);
    // Epaulette board with tapered button top
    px(ctx, 8, 3, 32, 22, '#070f24');
    px(ctx, 9, 4, 30, 20, '#132757');
    px(ctx, 10, 5, 28, 18, '#1b3878');
    // Silver uniform button at top
    px(ctx, 22, 5, 4, 3, '#e6f2ff');
    px(ctx, 23, 5, 2, 1, '#ffffff');
    // 3 Gleaming Silver First Officer Stripes
    for (let s = 0; s < 3; s++) {
      const sy = 10 + s * 4;
      px(ctx, 10, sy, 28, 2, '#ffffff');
      px(ctx, 10, sy + 2, 28, 1, '#9ab0cc');
    }
    icons.first_officer = canvas;
  }

  // 6. CHECK AIRMAN: Aviation checkride clipboard + glowing green checkmark + gleaming silver wings!
  {
    const { canvas, ctx } = makeCanvas(48, 28);
    // Clipboard board & metallic top clip
    px(ctx, 13, 3, 22, 23, '#0a1224');
    px(ctx, 14, 4, 20, 21, '#26437d');
    px(ctx, 16, 6, 16, 17, '#eef5ff'); // crisp white checkride paper
    px(ctx, 19, 2, 10, 4, '#8fa2bd');  // silver clip
    px(ctx, 21, 2, 6, 2, '#ffffff');
    // Checklist lines
    px(ctx, 18, 9, 7, 1, '#8c9eb5');
    px(ctx, 18, 12, 6, 1, '#8c9eb5');
    px(ctx, 18, 15, 8, 1, '#8c9eb5');
    // Bold bright green PASS Checkmark!
    px(ctx, 22, 16, 2, 3, '#1db854');
    px(ctx, 24, 18, 2, 3, '#1db854');
    px(ctx, 26, 15, 2, 4, '#38e872');
    px(ctx, 28, 12, 2, 4, '#6eff8e');
    px(ctx, 30, 10, 2, 3, '#6eff8e');
    // Gleaming Silver Wings flanking top
    px(ctx, 5, 8, 8, 2, '#dce8f7');
    px(ctx, 7, 10, 6, 2, '#99adc9');
    px(ctx, 35, 8, 8, 2, '#dce8f7');
    px(ctx, 35, 10, 6, 2, '#99adc9');
    icons.check_airman = canvas;
  }

  // 7. CAPTAIN (Highest Rank): Iconic AA Captain's Officer Cap + 4 Gleaming Silver Stripes + Golden Stars!
  {
    const { canvas, ctx } = makeCanvas(48, 28);
    // Captain's Officer Cap (top half)
    px(ctx, 12, 3, 24, 9, '#070f24');
    px(ctx, 13, 4, 22, 7, '#16316b');
    px(ctx, 15, 4, 18, 2, '#2e5ab8');  // crown highlight
    px(ctx, 14, 10, 20, 3, '#050812'); // glossy black visor
    px(ctx, 18, 11, 10, 1, '#6f85a8'); // visor shine
    // Silver Winged Cap Emblem
    px(ctx, 19, 5, 10, 4, '#eef6ff');
    px(ctx, 23, 5, 2, 4, '#e32e24');   // red APA crest core
    // 4 Gleaming Silver Captain Rank Stripes below cap!
    px(ctx, 10, 15, 28, 11, '#091229');
    for (let s = 0; s < 4; s++) {
      const sy = 16 + s * 2.5;
      px(ctx, 11, Math.round(sy), 26, 1, '#ffffff');
      px(ctx, 11, Math.round(sy) + 1, 26, 1, '#9ab0cc');
    }
    // Golden celebratory stars flanking Captain rank!
    px(ctx, 5, 7, 3, 1, '#ffd447'); px(ctx, 6, 6, 1, 3, '#ffd447');
    px(ctx, 40, 7, 3, 1, '#ffd447'); px(ctx, 41, 6, 1, 3, '#ffd447');
    px(ctx, 6, 19, 2, 2, '#ffe880');
    px(ctx, 40, 19, 2, 2, '#ffe880');
    icons.captain = canvas;
  }

  return icons;
}

// ============================================================================
// LARGE 104x68 RETRO-ARCADE RANK PORTRAITS (For Alternate / Offline Rank Screen)
// ============================================================================
function buildRankPortraits() {
  const portraits = {};
  const W = 104;
  const H = 68;

  const makeCard = (topCol, botCol) => {
    const { canvas, ctx } = makeCanvas(W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, topCol);
    g.addColorStop(1, botCol);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    return { canvas, ctx };
  };

  // 1. LOST CARRY-ON: Lonely tilted suitcase on airport baggage carousel with LOST tag & floating "?"
  {
    const { canvas, ctx } = makeCard('#0b1838', '#152852');
    // Terminal background wall & Claim sign
    px(ctx, 0, 38, W, 12, '#1c3159');
    px(ctx, 0, 37, W, 1, '#3c5b94');
    px(ctx, 4, 6, 33, 12, '#070f24');
    px(ctx, 5, 7, 31, 10, '#122854');
    px(ctx, 5, 7, 31, 2, '#ffd447');
    drawPixelText(ctx, 'BAG 4', 21, 10, { scale: 1, color: '#ffe552', align: 'center' });

    // Moving baggage carousel conveyor belt
    px(ctx, 0, 50, W, 18, '#172033');
    px(ctx, 0, 50, W, 2, '#4a5c7a');
    px(ctx, 0, 52, W, 11, '#26334a');
    for (let x = 4; x < W; x += 12) {
      px(ctx, x, 53, 3, 9, '#1a2438');
      px(ctx, x + 3, 53, 1, 9, '#394a69');
    }
    px(ctx, 0, 63, W, 5, '#0f1626');

    // Lonely rolling amber carry-on suitcase (centered)
    px(ctx, 41, 14, 3, 12, '#a3b6d1');  // left handle tube
    px(ctx, 59, 14, 3, 12, '#a3b6d1');  // right handle tube
    px(ctx, 39, 11, 25, 4, '#141a29');  // handle grip
    px(ctx, 41, 12, 21, 2, '#3a4863');
    // Suitcase body
    px(ctx, 34, 24, 35, 27, '#4a2c04');
    px(ctx, 36, 26, 31, 23, '#e8a825');
    px(ctx, 38, 28, 4, 19, '#ffd86b');  // bright shell ribs
    px(ctx, 45, 28, 4, 19, '#c48312');
    px(ctx, 52, 28, 4, 19, '#ffd86b');
    px(ctx, 59, 28, 4, 19, '#c48312');
    px(ctx, 36, 26, 31, 2, '#ffe89e');  // top gloss
    // Wheels
    px(ctx, 38, 51, 6, 4, '#0c101a');
    px(ctx, 40, 52, 2, 2, '#5e6f8c');
    px(ctx, 59, 51, 6, 4, '#0c101a');
    px(ctx, 61, 52, 2, 2, '#5e6f8c');
    // Dangling red/white LOST tag
    px(ctx, 67, 30, 14, 9, '#ffffff');
    px(ctx, 68, 31, 12, 7, '#e32e24');
    px(ctx, 70, 33, 8, 1, '#ffffff');
    px(ctx, 70, 35, 6, 1, '#ffffff');
    // Floating "?" marks
    drawPixelText(ctx, '?', 78, 10, { scale: 2, color: '#ffe552', outline: '#070f24' });
    drawPixelText(ctx, '?', 18, 20, { scale: 2, color: '#82d4ff', outline: '#070f24' });
    portraits.lost_carry_on = canvas;
  }

  // 2. WAND WIGGLER: Aircraft marshaller in high-vis vest & headset holding 2 glowing orange wands!
  {
    const { canvas, ctx } = makeCard('#091636', '#162952');
    // Distant dusk horizon & tarmac floor with yellow taxiway line
    px(ctx, 0, 44, W, 24, '#212b3d');
    px(ctx, 0, 44, W, 2, '#3d4f6e');
    px(ctx, 0, 56, W, 3, '#e0b024');    // yellow tarmac taxi stripe
    // Distant parked jet tail silhouette
    px(ctx, 74, 24, 14, 20, '#122042');
    px(ctx, 80, 26, 8, 5, '#8c1d18');

    // Warm orange radial glow behind both marshalling wands
    const drawGlow = (gx, gy) => {
      const rg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 20);
      rg.addColorStop(0, 'rgba(255, 168, 56, 0.72)');
      rg.addColorStop(0.55, 'rgba(255, 92, 24, 0.30)');
      rg.addColorStop(1, 'rgba(255, 92, 24, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(gx - 22, gy - 22, 44, 44);
    };
    drawGlow(24, 19);
    drawGlow(80, 19);

    // Legs & work boots on tarmac
    px(ctx, 43, 50, 7, 13, '#111a2e');  // left trouser
    px(ctx, 54, 50, 7, 13, '#111a2e');  // right trouser
    px(ctx, 41, 61, 10, 4, '#080c14');  // left boot
    px(ctx, 53, 61, 10, 4, '#080c14');  // right boot

    // Torso: Dark ramp shirt + bright neon high-visibility safety vest with silver reflective stripes!
    px(ctx, 40, 28, 24, 23, '#142342'); // navy work shirt base
    px(ctx, 42, 29, 20, 21, '#b8f229'); // neon lime-yellow safety vest!
    px(ctx, 44, 29, 16, 20, '#d2ff42');
    px(ctx, 50, 29, 4, 21, '#142342');  // center vest opening/zipper
    // Crisp silver-white reflective stripes (horizontal + vertical)
    px(ctx, 42, 43, 20, 3, '#eef6ff');
    px(ctx, 42, 37, 20, 2, '#eef6ff');
    px(ctx, 45, 29, 2, 16, '#eef6ff');
    px(ctx, 57, 29, 2, 16, '#eef6ff');

    // Raised arms holding the two glowing orange wands!
    // Left arm
    px(ctx, 32, 28, 10, 6, '#142342');
    px(ctx, 26, 23, 8, 7, '#1b2e57');
    px(ctx, 24, 21, 5, 5, '#eab084');   // left hand
    // Right arm
    px(ctx, 62, 28, 10, 6, '#142342');
    px(ctx, 70, 23, 8, 7, '#1b2e57');
    px(ctx, 75, 21, 5, 5, '#eab084');   // right hand

    // Head, ramp cap, ear-defender hearing muffs, and cheerful expression
    px(ctx, 46, 13, 12, 14, '#eab084'); // face
    px(ctx, 46, 24, 12, 3, '#c78c62');  // chin shade
    px(ctx, 49, 18, 2, 2, '#101521');   // left eye
    px(ctx, 54, 18, 2, 2, '#101521');   // right eye
    px(ctx, 49, 22, 6, 2, '#ffffff');   // big grin
    // Ramp cap
    px(ctx, 45, 8, 14, 6, '#142a59');
    px(ctx, 44, 12, 17, 2, '#09142e');  // visor
    // Yellow/black aviation ear-muff headset!
    px(ctx, 45, 7, 14, 2, '#1b2230');   // headband
    px(ctx, 42, 15, 4, 7, '#ffbf26');   // left ear cup
    px(ctx, 43, 16, 2, 5, '#1b2230');
    px(ctx, 58, 15, 4, 7, '#ffbf26');   // right ear cup
    px(ctx, 59, 16, 2, 5, '#1b2230');

    // TWO BRIGHT GLOWING ORANGE MARSHALLING WANDS!
    const drawBigWand = (wx, wy, ang) => {
      ctx.save();
      ctx.translate(wx, wy);
      ctx.rotate(ang);
      // Black rubber handle grip
      px(ctx, -2, 1, 5, 9, '#0a0f1c');
      px(ctx, -1, 2, 3, 7, '#34415c');
      // Blazing orange glowing light wand cone
      px(ctx, -4, -17, 9, 18, '#a82208');
      px(ctx, -3, -16, 7, 17, '#ff5912');
      px(ctx, -2, -16, 5, 16, '#ffa229');
      px(ctx, -1, -15, 3, 14, '#ffe985');
      px(ctx, 0, -14, 1, 12, '#ffffff'); // hot glowing core
      ctx.restore();
    };
    drawBigWand(26, 22, -0.38);
    drawBigWand(78, 22, 0.38);

    // Wiggle motion arcs & bright orange-gold sparkles!
    px(ctx, 9, 9, 3, 2, '#ff9e38');
    px(ctx, 7, 14, 2, 4, '#ffe552');
    px(ctx, 92, 9, 3, 2, '#ff9e38');
    px(ctx, 95, 14, 2, 4, '#ffe552');
    px(ctx, 18, 4, 2, 2, '#ffffff');
    px(ctx, 84, 4, 2, 2, '#ffffff');
    portraits.tarmac_wand = canvas;
  }

  // 3. SIM TRAINEE: Retro cockpit flight simulator with dual CRT artificial horizons & control yoke
  {
    const { canvas, ctx } = makeCard('#07122b', '#13244a');
    // Cockpit window frame + stars/horizon outside
    px(ctx, 6, 4, 92, 16, '#040917');
    px(ctx, 8, 6, 88, 12, '#102954');
    px(ctx, 8, 12, 88, 6, '#1f3b6e');
    px(ctx, 50, 4, 4, 16, '#0c1424');   // center windshield post
    // Dashboard glare shield
    px(ctx, 4, 18, 96, 30, '#1c283d');
    px(ctx, 6, 20, 92, 26, '#101829');
    // Left CRT Artificial Horizon PFD
    px(ctx, 12, 23, 30, 20, '#070d1c');
    px(ctx, 14, 25, 26, 8, '#1fa0e6');  // blue sky
    px(ctx, 14, 33, 26, 8, '#965621');  // amber ground
    px(ctx, 14, 32, 26, 1, '#ffffff');  // horizon bar
    px(ctx, 22, 31, 10, 2, '#ffe552');  // pitch indicator
    // Right CRT Navigation Radar Display
    px(ctx, 62, 23, 30, 20, '#070d1c');
    px(ctx, 64, 25, 26, 16, '#082420');
    px(ctx, 76, 28, 2, 10, '#3dff7c');  // flight path line
    px(ctx, 71, 31, 12, 2, '#3dff7c');
    px(ctx, 75, 36, 4, 3, '#ffe552');   // aircraft blip
    // Center warning/indicator lights
    px(ctx, 46, 24, 4, 3, '#3dff7c');
    px(ctx, 54, 24, 4, 3, '#3dff7c');
    px(ctx, 46, 30, 4, 3, '#ffd447');
    px(ctx, 54, 30, 4, 3, '#ff4d45');
    px(ctx, 46, 36, 12, 5, '#2b3b59');
    // Foreground Control Yoke
    px(ctx, 48, 46, 8, 22, '#0b101c');
    px(ctx, 50, 46, 4, 22, '#2d3a52');
    px(ctx, 28, 44, 48, 8, '#0b101c');
    px(ctx, 30, 46, 44, 4, '#445573');
    px(ctx, 26, 34, 9, 20, '#141c2b');  // left grip horn
    px(ctx, 28, 36, 5, 16, '#2f3d57');
    px(ctx, 69, 34, 9, 20, '#141c2b');  // right grip horn
    px(ctx, 71, 36, 5, 16, '#2f3d57');
    px(ctx, 29, 37, 3, 4, '#e32e24');   // red trim switch
    px(ctx, 72, 37, 3, 4, '#47c8ff');   // autopilot disc switch
    portraits.sim_trainee = canvas;
  }

  // 4. TURBULENCE DODGER: Banking AA-striped silver jet weaving through storm clouds & lightning!
  {
    const { canvas, ctx } = makeCard('#071029', '#1b2f59');
    // Storm cloud banks (top-left & bottom-right)
    const drawCloud = (cx, cy, c1, c2) => {
      px(ctx, cx, cy + 5, 28, 10, c1);
      px(ctx, cx + 4, cy, 18, 10, c2);
      px(ctx, cx + 10, cy - 3, 12, 6, '#768cad');
    };
    drawCloud(4, 6, '#394a69', '#52678a');
    drawCloud(72, 46, '#394a69', '#52678a');
    drawCloud(68, 6, '#2a3854', '#425678');

    // Bright jagged lightning bolts!
    px(ctx, 16, 20, 4, 9, '#ffe552');
    px(ctx, 13, 27, 7, 4, '#ffffff');
    px(ctx, 15, 31, 4, 10, '#ffe552');
    px(ctx, 14, 41, 3, 6, '#ffffff');

    px(ctx, 84, 18, 4, 8, '#ffe552');
    px(ctx, 81, 24, 7, 4, '#ffffff');
    px(ctx, 83, 28, 4, 10, '#ffe552');

    // Speed lines behind banking jet
    px(ctx, 8, 52, 20, 2, 'rgba(130, 212, 255, 0.55)');
    px(ctx, 16, 58, 18, 2, 'rgba(255, 255, 255, 0.45)');

    // Sleek banking silver airliner weaving right through the center!
    ctx.save();
    ctx.translate(52, 35);
    ctx.rotate(-0.24);
    // Tail fin
    px(ctx, -26, -18, 9, 14, '#1a4fa3');
    px(ctx, -26, -18, 7, 5, '#e32e24');
    px(ctx, -24, -12, 5, 2, '#ffffff');
    // Fuselage
    px(ctx, -24, -6, 48, 11, '#dce6f5');
    px(ctx, -22, -5, 44, 4, '#ffffff');
    px(ctx, -24, 1, 46, 2, '#1a4fa3');  // AA blue cheatline
    px(ctx, -24, 3, 44, 2, '#e32e24');  // AA red cheatline
    // Nose cone & cockpit glass
    px(ctx, 22, -4, 6, 8, '#dce6f5');
    px(ctx, 16, -4, 7, 4, '#0c1c3d');
    px(ctx, 17, -3, 4, 2, '#6ed4ff');
    // Cabin windows
    for (let wx = -14; wx <= 10; wx += 5) {
      px(ctx, wx, -2, 2, 2, '#1b3566');
    }
    // Swept wing + jet engine pod
    px(ctx, -8, 4, 22, 5, '#9fb3cf');
    px(ctx, -14, 7, 18, 4, '#6e84a3');
    px(ctx, -2, 8, 9, 5, '#2b3952');
    px(ctx, 6, 9, 2, 3, '#ffad47');     // engine gleam
    ctx.restore();
    portraits.turbulence_dodger = canvas;
  }

  // 5. FIRST OFFICER: Bold navy epaulette with 3 gleaming silver stripes + silver wings pin!
  {
    const { canvas, ctx } = makeCard('#081433', '#132d69');
    // Subtle diagonal metallic sheen
    ctx.fillStyle = 'rgba(130, 212, 255, 0.12)';
    ctx.fillRect(0, 0, W, 20);

    // Large crisp First Officer Epaulette Board
    px(ctx, 20, 6, 64, 40, '#050b1c');
    px(ctx, 22, 8, 60, 36, '#102454');
    px(ctx, 24, 10, 56, 32, '#19377a');
    // Silver uniform button at top
    px(ctx, 48, 11, 8, 6, '#dce8f7');
    px(ctx, 50, 12, 4, 2, '#ffffff');
    // 3 Gleaming Silver First Officer Stripes!
    for (let s = 0; s < 3; s++) {
      const sy = 20 + s * 7;
      px(ctx, 24, sy, 56, 3, '#ffffff');
      px(ctx, 24, sy + 3, 56, 2, '#99b2d1');
    }
    // Gleaming Silver Aviator Wings below epaulette
    px(ctx, 22, 52, 60, 3, '#dce8f7');
    px(ctx, 28, 55, 48, 3, '#9fb5d4');
    px(ctx, 36, 58, 32, 3, '#7289ab');
    px(ctx, 47, 50, 10, 12, '#eef6ff');
    px(ctx, 49, 52, 6, 8, '#1a4fa3');
    px(ctx, 51, 53, 2, 6, '#e32e24');
    // Sparkles
    px(ctx, 11, 14, 3, 1, '#6eff8e'); px(ctx, 12, 13, 1, 3, '#6eff8e');
    px(ctx, 90, 26, 3, 1, '#ffffff'); px(ctx, 91, 25, 1, 3, '#ffffff');
    portraits.first_officer = canvas;
  }

  // 6. CHECK AIRMAN: Aviation checkride clipboard with giant glowing green PASS check & silver wings!
  {
    const { canvas, ctx } = makeCard('#071733', '#123163');
    // Flanking gleaming silver wings behind clipboard
    px(ctx, 6, 20, 24, 5, '#dce8f7');
    px(ctx, 10, 25, 20, 4, '#99b2d1');
    px(ctx, 14, 29, 16, 4, '#6e87ab');
    px(ctx, 74, 20, 24, 5, '#dce8f7');
    px(ctx, 74, 25, 20, 4, '#99b2d1');
    px(ctx, 74, 29, 16, 4, '#6e87ab');

    // Clipboard board & top metallic clip
    px(ctx, 29, 8, 46, 54, '#081021');
    px(ctx, 31, 10, 42, 50, '#22417d');
    px(ctx, 35, 14, 34, 42, '#f0f6ff'); // crisp checkride paper
    px(ctx, 41, 5, 22, 9, '#7d92b0');   // silver clipboard clasp
    px(ctx, 44, 6, 16, 4, '#ffffff');
    px(ctx, 48, 3, 8, 4, '#a8bddb');

    // Checklist lines
    px(ctx, 39, 20, 18, 2, '#8fa3bf');
    px(ctx, 39, 26, 15, 2, '#8fa3bf');
    px(ctx, 39, 32, 19, 2, '#8fa3bf');
    px(ctx, 39, 38, 12, 2, '#8fa3bf');

    // Bold glowing neon-green PASS checkmark!
    px(ctx, 46, 42, 4, 6, '#14a348');
    px(ctx, 50, 46, 4, 6, '#1ec45a');
    px(ctx, 54, 42, 4, 8, '#3dff7c');
    px(ctx, 58, 36, 4, 8, '#3dff7c');
    px(ctx, 62, 30, 4, 8, '#8cffb0');
    px(ctx, 66, 25, 4, 7, '#ffffff');

    // Cyan/gold check stars
    px(ctx, 14, 10, 3, 1, '#52e5ff'); px(ctx, 15, 9, 1, 3, '#52e5ff');
    px(ctx, 86, 10, 3, 1, '#ffd447'); px(ctx, 87, 9, 1, 3, '#ffd447');
    portraits.check_airman = canvas;
  }

  // 7. CAPTAIN: Heroic Airline Captain in Officer Cap, Aviator Sunglasses & 4 Gleaming Stripes + Gold Stars!
  {
    const { canvas, ctx } = makeCard('#0b163b', '#1b2f6e');
    // Golden celebratory starburst glow behind Captain
    const rg = ctx.createRadialGradient(52, 32, 4, 52, 32, 44);
    rg.addColorStop(0, 'rgba(255, 212, 71, 0.36)');
    rg.addColorStop(0.6, 'rgba(255, 212, 71, 0.10)');
    rg.addColorStop(1, 'rgba(255, 212, 71, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    // Captain's Uniform Shoulders & Jacket
    px(ctx, 18, 44, 68, 24, '#0c1836');
    px(ctx, 20, 46, 64, 22, '#142754');
    // White dress shirt & navy tie V-neck
    px(ctx, 43, 44, 18, 24, '#eef5ff');
    px(ctx, 49, 46, 6, 22, '#0c193b');
    px(ctx, 50, 48, 4, 18, '#1a3878');
    // 4 Gleaming Silver Captain Stripes on BOTH Shoulder Epaulettes!
    for (let s = 0; s < 4; s++) {
      const sxL = 22 + s * 4;
      const sxR = 67 + s * 4;
      px(ctx, sxL, 45, 2, 10, '#ffffff');
      px(ctx, sxL + 2, 45, 1, 10, '#8ea6c7');
      px(ctx, sxR, 45, 2, 10, '#ffffff');
      px(ctx, sxR + 2, 45, 1, 10, '#8ea6c7');
    }
    // Silver chest wings badge
    px(ctx, 64, 58, 14, 3, '#eef6ff');
    px(ctx, 67, 61, 8, 2, '#99b2d1');

    // Heroic Captain Head + Cool Aviator Sunglasses + Confident Smile!
    px(ctx, 41, 22, 22, 22, '#eab084');
    px(ctx, 41, 40, 22, 4, '#c4865a');
    // Aviator sunglasses (gold frame + dark reflective lenses)
    px(ctx, 41, 27, 22, 2, '#ffd447');
    px(ctx, 42, 28, 9, 6, '#0b1426');
    px(ctx, 53, 28, 9, 6, '#0b1426');
    px(ctx, 43, 29, 3, 2, '#6ed4ff');   // lens shine
    px(ctx, 54, 29, 3, 2, '#6ed4ff');
    px(ctx, 47, 37, 10, 3, '#ffffff');  // confident smile!

    // Iconic Captain's Officer Cap with APA Red/Silver Winged Emblem!
    px(ctx, 32, 6, 40, 14, '#091229');
    px(ctx, 34, 8, 36, 11, '#16316b');
    px(ctx, 37, 8, 30, 3, '#3062c4');   // crown highlight
    px(ctx, 35, 18, 34, 5, '#050812');  // glossy black visor
    px(ctx, 42, 19, 20, 2, '#6f85a8');  // visor gleam
    // Winged Cap Emblem
    px(ctx, 44, 10, 16, 6, '#eef6ff');
    px(ctx, 50, 10, 4, 6, '#e32e24');
    px(ctx, 51, 11, 2, 4, '#ffd447');

    // Golden celebration stars flanking Captain!
    const drawStar = (sx, sy, col) => {
      px(ctx, sx - 2, sy, 5, 1, col);
      px(ctx, sx, sy - 2, 1, 5, col);
      px(ctx, sx - 1, sy - 1, 3, 3, '#ffffff');
    };
    drawStar(14, 16, '#ffd447');
    drawStar(90, 16, '#ffd447');
    drawStar(12, 36, '#ffe880');
    drawStar(92, 36, '#ffe880');
    portraits.captain = canvas;
  }

  return portraits;
}

// --- Master Sprite Factory ---
function createSpriteBank() {
  return {
    terminalBg: buildTerminalBackground(true),
    terminalBgClean: buildSimpleTerminalBackground(),
    pilots: buildPilotSprites(),
    travelers: buildTravelerSprites(),
    lanyardSpin: buildSpinningLanyardFrames(),
    neckLanyard: buildNeckLanyardSprite(),
    handFrames: buildFirstPersonHandSprites(),
    streakIcons: buildStreakIcons(),
    miniIcons: buildMiniIcons(),
    rankIcons: buildRankIcons(),
    rankPortraits: buildRankPortraits(),
  };
}

Object.assign(window.APA, {
  GAME_W,
  GAME_H,
  measurePixelText,
  drawPixelText,
  makeCanvas,
  drawApaLogo,
  createSpriteBank,
});
})();
