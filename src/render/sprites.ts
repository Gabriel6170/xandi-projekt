import { COLORS, SPEAR_HALF_ANGLE, SPEAR_RANGE } from '../constants';
import type {
  AndroidState,
  Direction,
  GabrielState,
  PowerUpItem,
  TigerState,
} from '../types';

function dirToAngle(dir: Direction, fallback = 0): number {
  switch (dir) {
    case 'right':
      return 0;
    case 'down':
      return Math.PI * 0.5;
    case 'left':
      return Math.PI;
    case 'up':
      return -Math.PI * 0.5;
    case 'none':
      return fallback;
  }
}

function traceHeart(ctx: CanvasRenderingContext2D, size: number): void {
  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.92);
  ctx.bezierCurveTo(-s * 1.18, s * 0.24, -s * 1.15, -s * 0.86, -s * 0.42, -s * 0.86);
  ctx.bezierCurveTo(-s * 0.14, -s * 0.86, 0, -s * 0.56, 0, -s * 0.44);
  ctx.bezierCurveTo(0, -s * 0.56, s * 0.14, -s * 0.86, s * 0.42, -s * 0.86);
  ctx.bezierCurveTo(s * 1.15, -s * 0.86, s * 1.18, s * 0.24, 0, s * 0.92);
  ctx.closePath();
}

function traceHexagon(ctx: CanvasRenderingContext2D, radius: number, rot = 0): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function traceStar(
  ctx: CanvasRenderingContext2D,
  outerR: number,
  innerR: number,
  points = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / points - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawGroundShadow(
  ctx: CanvasRenderingContext2D,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.44,
): void {
  ctx.save();
  ctx.fillStyle = `rgba(3, 1, 10, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const cr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.arcTo(x + w, y, x + w, y + h, cr);
  ctx.arcTo(x + w, y + h, x, y + h, cr);
  ctx.arcTo(x, y + h, x, y, cr);
  ctx.arcTo(x, y, x + w, y, cr);
  ctx.closePath();
}

/**
 * Draws the translucent neon-red frontal spear danger cone underneath characters
 * so players can read lethal zones instantly.
 */
export function drawSpearDangerCone(
  ctx: CanvasRenderingContext2D,
  android: AndroidState,
  tileSize: number,
  time: number,
): void {
  if (!android.hasSpear || !android.spearActive || android.romanceTimer > 0 || android.caught) {
    return;
  }

  const px = android.x * tileSize;
  const py = android.y * tileSize;
  const range = SPEAR_RANGE * tileSize;
  const angle = android.spearAngle;
  const pulse = 0.78 + Math.sin(time * 9 + android.id) * 0.22;

  ctx.save();
  ctx.translate(px, py);

  // Translucent radial danger wedge
  const startA = angle - SPEAR_HALF_ANGLE;
  const endA = angle + SPEAR_HALF_ANGLE;
  const grad = ctx.createRadialGradient(0, 0, tileSize * 0.18, 0, 0, range);
  grad.addColorStop(0, `rgba(255, 46, 99, ${(0.38 * pulse).toFixed(3)})`);
  grad.addColorStop(0.65, `rgba(255, 0, 127, ${(0.22 * pulse).toFixed(3)})`);
  grad.addColorStop(1, `rgba(255, 46, 99, ${(0.08 * pulse).toFixed(3)})`);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, range, startA, endA);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Animated sweeping scan line inside the cone
  const sweepT = (time * 1.9 + android.id * 0.37) % 1;
  const scanR = range * (0.25 + sweepT * 0.75);
  ctx.strokeStyle = `rgba(255, 227, 236, ${((1 - sweepT) * 0.65).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.5, tileSize * 0.048);
  ctx.beginPath();
  ctx.arc(0, 0, scanR, startA + 0.04, endA - 0.04);
  ctx.stroke();

  // Crisp side edges and outer warning arc
  ctx.strokeStyle = `rgba(255, 59, 107, ${(0.72 * pulse).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.3, tileSize * 0.04);
  ctx.beginPath();
  ctx.moveTo(Math.cos(startA) * tileSize * 0.22, Math.sin(startA) * tileSize * 0.22);
  ctx.lineTo(Math.cos(startA) * range, Math.sin(startA) * range);
  ctx.moveTo(Math.cos(endA) * tileSize * 0.22, Math.sin(endA) * tileSize * 0.22);
  ctx.lineTo(Math.cos(endA) * range, Math.sin(endA) * range);
  ctx.stroke();

  ctx.setLineDash([tileSize * 0.14, tileSize * 0.1]);
  ctx.lineDashOffset = -time * tileSize * 0.9;
  ctx.strokeStyle = `rgba(255, 110, 145, ${(0.88 * pulse).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.6, tileSize * 0.046);
  ctx.beginPath();
  ctx.arc(0, 0, range, startA, endA);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

/**
 * Draws a fluttering neon-cyan/pink/gold scarf trailing behind Gabriel.
 */
function drawGabrielScarf(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  facingX: number,
  wave: number,
  tileSize: number,
  isRiding: boolean,
  outlineW: number,
): void {
  const flowDir = facingX >= 0 ? -1 : 1;
  const segLen = tileSize * (isRiding ? 0.21 : 0.16);
  const segs = 4;

  const topPts: { x: number; y: number }[] = [];
  const botPts: { x: number; y: number }[] = [];

  let cx = anchorX;
  let cy = anchorY;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const flutter = Math.sin(wave * 1.15 - i * 1.1) * tileSize * (isRiding ? 0.09 : 0.06) * t;
    const lift = isRiding ? -tileSize * 0.055 * i : tileSize * 0.018 * i;
    const halfW = tileSize * (0.095 - t * 0.032);
    topPts.push({ x: cx, y: cy + flutter + lift - halfW });
    botPts.push({ x: cx, y: cy + flutter + lift + halfW });
    cx += flowDir * segLen;
    cy += Math.cos(wave * 0.9 - i * 0.85) * tileSize * 0.028;
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(topPts[0].x, topPts[0].y);
  for (let i = 1; i <= segs; i++) {
    ctx.lineTo(topPts[i].x, topPts[i].y);
  }
  for (let i = segs; i >= 0; i--) {
    ctx.lineTo(botPts[i].x, botPts[i].y);
  }
  ctx.closePath();

  // Gradient blending neon pink-cyan-gold scarf
  const grad = ctx.createLinearGradient(
    anchorX,
    anchorY,
    topPts[segs].x,
    topPts[segs].y,
  );
  grad.addColorStop(0, COLORS.gabrielPrimary);
  grad.addColorStop(0.55, COLORS.gabrielScarf);
  grad.addColorStop(1, COLORS.gabrielGold);

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = outlineW;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.stroke();

  // Gold center speed stripe
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const mx = (topPts[i].x + botPts[i].x) * 0.5;
    const my = (topPts[i].y + botPts[i].y) * 0.5;
    if (i === 0) ctx.moveTo(mx, my);
    else ctx.lineTo(mx, my);
  }
  ctx.strokeStyle = COLORS.gabrielGold;
  ctx.lineWidth = Math.max(1.2, tileSize * 0.032);
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws Gabriel: tall, sleek cartoon hero with expressive face, flowing scarf,
 * shield hexagon, magnet waves, kiss face, and celebratory tiger-rider pose.
 */
export function drawGabriel(
  ctx: CanvasRenderingContext2D,
  gabriel: GabrielState,
  tileSize: number,
  time: number,
): void {
  const px = gabriel.x * tileSize;
  const py = gabriel.y * tileSize;
  const isRiding = gabriel.ridingTigerId !== null;
  const isKissing = gabriel.kissTimer > 0;
  const outlineW = Math.max(1.5, tileSize * 0.052);

  // Facing left/right mirror hint
  const facingCos = Math.cos(gabriel.facingAngle);
  const flipX = facingCos < -0.18 ? -1 : 1;

  // Invulnerability blink
  if (gabriel.invulnTimer > 0 && Math.floor(time * 16) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.35;
    drawGabrielBody(ctx, gabriel, px, py, tileSize, time, isRiding, isKissing, flipX, outlineW);
    ctx.restore();
  } else {
    drawGabrielBody(ctx, gabriel, px, py, tileSize, time, isRiding, isKissing, flipX, outlineW);
  }

  // Magnet waves (pulsing pink-violet magnetic arcs around Gabriel)
  if (gabriel.magnetTimer > 0) {
    ctx.save();
    ctx.translate(px, py - (isRiding ? tileSize * 0.3 : tileSize * 0.14));
    for (let w = 0; w < 2; w++) {
      const phase = (time * 1.45 + w * 0.5) % 1;
      const r = tileSize * (0.45 + phase * 0.92);
      const alpha = (1 - phase) * 0.72;
      ctx.strokeStyle = w === 0 ? COLORS.heart : COLORS.powerMagnet;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.5, tileSize * 0.058 * (1 - phase * 0.45));
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Two cute magnet arc notches
      ctx.fillStyle = COLORS.heartHighlight;
      ctx.beginPath();
      ctx.arc(
        Math.cos(time * 3 + w * Math.PI) * r,
        Math.sin(time * 3 + w * Math.PI) * r,
        Math.max(1.6, tileSize * 0.055),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.restore();
  }

  // Active rotating cyan hexagon shield
  if (gabriel.shieldTimer > 0) {
    const shieldR = tileSize * (isRiding ? 0.76 : 0.68);
    const rot = time * 1.15;
    const pulse = 0.88 + Math.sin(time * 7) * 0.12;
    const blinkLow = gabriel.shieldTimer < 2.0 ? (Math.sin(time * 22) > 0 ? 1 : 0.45) : 1;

    ctx.save();
    ctx.translate(px, py - (isRiding ? tileSize * 0.28 : tileSize * 0.16));
    ctx.globalAlpha = blinkLow;

    // Translucent cyan energy fill
    traceHexagon(ctx, shieldR * pulse, rot);
    ctx.fillStyle = 'rgba(56, 242, 255, 0.16)';
    ctx.fill();

    // Soft outer halo stroke
    ctx.strokeStyle = 'rgba(56, 242, 255, 0.35)';
    ctx.lineWidth = Math.max(4, tileSize * 0.15);
    ctx.stroke();

    // Crisp neon cyan hexagon rim
    ctx.strokeStyle = COLORS.powerShield;
    ctx.lineWidth = Math.max(1.8, tileSize * 0.06);
    ctx.stroke();

    // Inner counter-rotating subtle hex
    traceHexagon(ctx, shieldR * 0.76, -rot * 0.7);
    ctx.strokeStyle = 'rgba(224, 252, 255, 0.42)';
    ctx.lineWidth = Math.max(1, tileSize * 0.028);
    ctx.stroke();

    // Glowing corner nodes
    ctx.fillStyle = '#e6fdff';
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(
        Math.cos(a) * shieldR * pulse,
        Math.sin(a) * shieldR * pulse,
        Math.max(1.6, tileSize * 0.055),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    ctx.restore();
  }
}

function drawGabrielBody(
  ctx: CanvasRenderingContext2D,
  gabriel: GabrielState,
  px: number,
  py: number,
  tileSize: number,
  time: number,
  isRiding: boolean,
  isKissing: boolean,
  flipX: number,
  outlineW: number,
): void {
  const stride = Math.sin(gabriel.stridePhase);
  const bob = isRiding
    ? Math.abs(Math.sin(time * 16)) * -tileSize * 0.055
    : Math.abs(stride) * -tileSize * 0.065;

  // Lift Gabriel cleanly above the tiger when riding
  const baseY = isRiding ? py - tileSize * 0.31 + bob : py + bob;

  ctx.save();
  ctx.translate(px, baseY);

  // Ground shadow when on foot (tiger already casts shadow underneath when riding)
  if (!isRiding) {
    drawGroundShadow(ctx, tileSize * 0.34 - bob, tileSize * 0.25, tileSize * 0.1, 0.46);
  }

  // Dynamic lean forward while moving or riding
  const lean = isRiding ? flipX * 0.14 : stride * 0.05 + flipX * 0.05;
  ctx.rotate(lean);

  // Tall, slender hero glow aura directly beneath silhouette for high readability
  ctx.globalAlpha = 0.2;
  ctx.fillStyle = COLORS.gabrielPrimary;
  ctx.beginPath();
  ctx.ellipse(0, -tileSize * 0.18, tileSize * 0.28, tileSize * 0.46, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // 1. Long flowing scarf behind body
  drawGabrielScarf(
    ctx,
    -flipX * tileSize * 0.08,
    -tileSize * 0.21,
    flipX,
    gabriel.scarfWave + (isRiding ? time * 10 : 0),
    tileSize,
    isRiding,
    outlineW * 0.85,
  );

  // 2. Legs & neon boots (tall slender silhouette on foot; tucked rider legs on tiger)
  if (isRiding) {
    // Bent rider leg gripping tiger side
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = Math.max(5, tileSize * 0.17);
    ctx.beginPath();
    ctx.moveTo(flipX * tileSize * 0.02, tileSize * 0.06);
    ctx.lineTo(flipX * tileSize * 0.16, tileSize * 0.16);
    ctx.lineTo(flipX * tileSize * 0.06, tileSize * 0.27);
    ctx.stroke();

    ctx.strokeStyle = '#151c38';
    ctx.lineWidth = Math.max(3, tileSize * 0.1);
    ctx.stroke();

    // Cyan boot cuff
    ctx.fillStyle = COLORS.gabrielPrimary;
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = outlineW * 0.78;
    ctx.beginPath();
    ctx.ellipse(flipX * tileSize * 0.08, tileSize * 0.28, tileSize * 0.095, tileSize * 0.055, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    const legSpread = stride * tileSize * 0.14;
    const drawLeg = (hipX: number, footX: number, footLift: number, isBack: boolean) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.lineWidth = Math.max(4.8, tileSize * 0.145);
      ctx.beginPath();
      ctx.moveTo(hipX, tileSize * 0.02);
      ctx.lineTo(footX, tileSize * 0.31 - footLift);
      ctx.stroke();

      ctx.strokeStyle = isBack ? '#0e1730' : '#182447';
      ctx.lineWidth = Math.max(2.6, tileSize * 0.085);
      ctx.stroke();

      // Stylish cyan/gold sneaker boot
      ctx.fillStyle = COLORS.gabrielPrimary;
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.lineWidth = outlineW * 0.78;
      ctx.beginPath();
      ctx.ellipse(
        footX + flipX * tileSize * 0.035,
        tileSize * 0.32 - footLift,
        tileSize * 0.095,
        tileSize * 0.052,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.stroke();
    };

    drawLeg(-tileSize * 0.06, -legSpread, Math.max(0, -stride) * tileSize * 0.05, true);
    drawLeg(tileSize * 0.06, legSpread, Math.max(0, stride) * tileSize * 0.05, false);
  }

  // 3. Tall sleek torso / stylish dark-cyan jacket with gold trim
  const torsoW = tileSize * 0.34;
  const torsoH = tileSize * (isRiding ? 0.34 : 0.38);
  const torsoY = -tileSize * 0.24;

  // Back arm (holding reins if riding, or swinging)
  ctx.lineCap = 'round';
  const backArmAngle = isRiding ? flipX * 0.9 : -stride * 0.45;
  ctx.save();
  ctx.translate(-flipX * tileSize * 0.13, torsoY + tileSize * 0.06);
  ctx.rotate(backArmAngle);
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.lineWidth = Math.max(4, tileSize * 0.125);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(flipX * tileSize * 0.08, tileSize * (isRiding ? 0.2 : 0.23));
  ctx.stroke();
  ctx.strokeStyle = '#142042';
  ctx.lineWidth = Math.max(2.2, tileSize * 0.072);
  ctx.stroke();
  ctx.restore();

  // Jacket body
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.56, torsoY + tileSize * 0.02);
  ctx.lineTo(torsoW * 0.56, torsoY + tileSize * 0.02);
  ctx.lineTo(torsoW * 0.42, torsoY + torsoH);
  ctx.lineTo(-torsoW * 0.42, torsoY + torsoH);
  ctx.closePath();
  const coatGrad = ctx.createLinearGradient(-torsoW * 0.5, torsoY, torsoW * 0.5, torsoY + torsoH);
  coatGrad.addColorStop(0, '#182b52');
  coatGrad.addColorStop(0.55, '#0e1836');
  coatGrad.addColorStop(1, '#10284c');
  ctx.fillStyle = coatGrad;
  ctx.fill();
  ctx.lineWidth = outlineW;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.stroke();

  // Glowing cyan lapel / jacket center stripe
  ctx.beginPath();
  ctx.moveTo(0, torsoY + tileSize * 0.03);
  ctx.lineTo(0, torsoY + torsoH);
  ctx.strokeStyle = COLORS.gabrielPrimary;
  ctx.lineWidth = Math.max(1.8, tileSize * 0.055);
  ctx.stroke();

  // Popped collar wingtips
  ctx.fillStyle = COLORS.gabrielPrimary;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.lineWidth = outlineW * 0.72;
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.46, torsoY + tileSize * 0.02);
  ctx.lineTo(-torsoW * 0.14, torsoY - tileSize * 0.06);
  ctx.lineTo(-torsoW * 0.06, torsoY + tileSize * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(torsoW * 0.46, torsoY + tileSize * 0.02);
  ctx.lineTo(torsoW * 0.14, torsoY - tileSize * 0.06);
  ctx.lineTo(torsoW * 0.06, torsoY + tileSize * 0.06);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden hero belt & buckle
  ctx.fillStyle = COLORS.gabrielGold;
  roundRectPath(
    ctx,
    -torsoW * 0.41,
    torsoY + torsoH - tileSize * 0.08,
    torsoW * 0.82,
    tileSize * 0.058,
    tileSize * 0.02,
  );
  ctx.fill();
  ctx.lineWidth = outlineW * 0.65;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.stroke();

  // Front cheering arm when riding OR dynamic swinging arm on foot
  if (isRiding) {
    const cheerWave = Math.sin(time * 14) * 0.25;
    ctx.save();
    ctx.translate(flipX * tileSize * 0.14, torsoY + tileSize * 0.05);
    ctx.rotate(-flipX * 2.2 + cheerWave);
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = Math.max(4.4, tileSize * 0.13);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, tileSize * 0.25);
    ctx.stroke();
    ctx.strokeStyle = COLORS.gabrielSecondary;
    ctx.lineWidth = Math.max(2.4, tileSize * 0.075);
    ctx.stroke();
    // Cheering fist
    ctx.fillStyle = COLORS.gabrielSkin;
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = outlineW * 0.72;
    ctx.beginPath();
    ctx.arc(0, tileSize * 0.27, tileSize * 0.068, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(flipX * tileSize * 0.14, torsoY + tileSize * 0.06);
    ctx.rotate(stride * 0.5);
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = Math.max(4, tileSize * 0.125);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(flipX * tileSize * 0.05, tileSize * 0.23);
    ctx.stroke();
    ctx.strokeStyle = COLORS.gabrielSecondary;
    ctx.lineWidth = Math.max(2.2, tileSize * 0.07);
    ctx.stroke();
    ctx.fillStyle = COLORS.gabrielSkin;
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = outlineW * 0.65;
    ctx.beginPath();
    ctx.arc(flipX * tileSize * 0.05, tileSize * 0.25, tileSize * 0.052, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 4. Expressive Hero Head (high up for unmistakably tall silhouette!)
  const headY = -tileSize * 0.44;
  const headR = tileSize * 0.235;

  // Neck
  ctx.fillStyle = COLORS.gabrielSkin;
  ctx.fillRect(-tileSize * 0.055, torsoY - tileSize * 0.07, tileSize * 0.11, tileSize * 0.09);

  // Head circle
  ctx.beginPath();
  ctx.arc(0, headY, headR, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.gabrielSkin;
  ctx.fill();
  ctx.lineWidth = outlineW;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.stroke();

  // Stylish swept cartoon hair with cyan neon tip!
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, headY - headR * 0.08, headR * 1.04, Math.PI * 0.92, Math.PI * 2.08);
  ctx.lineTo(flipX * headR * 1.16, headY - headR * 0.56);
  ctx.quadraticCurveTo(flipX * headR * 0.48, headY - headR * 1.38, -flipX * headR * 0.15, headY - headR * 1.08);
  ctx.quadraticCurveTo(-flipX * headR * 0.78, headY - headR * 1.12, -flipX * headR * 1.02, headY - headR * 0.34);
  ctx.closePath();
  ctx.fillStyle = '#1b1442';
  ctx.fill();
  ctx.lineWidth = outlineW * 0.88;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.stroke();

  // Bright cyan highlight swoosh in hair
  ctx.strokeStyle = COLORS.gabrielPrimary;
  ctx.lineWidth = Math.max(1.8, tileSize * 0.055);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-flipX * headR * 0.35, headY - headR * 0.82);
  ctx.quadraticCurveTo(flipX * headR * 0.18, headY - headR * 1.05, flipX * headR * 0.72, headY - headR * 0.52);
  ctx.stroke();
  ctx.restore();

  // Eyes & Mouth (expressive hero vs passionate kiss face!)
  const eyeOffX = flipX * headR * 0.14;
  const eyeSep = headR * 0.36;
  const eyeY = headY - headR * 0.02;

  if (isKissing) {
    // Heart eyes!
    const hPulse = 1 + Math.sin(time * 24) * 0.16;
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(eyeOffX + side * eyeSep, eyeY);
      ctx.scale(hPulse, hPulse);
      traceHeart(ctx, headR * 0.52);
      ctx.fillStyle = COLORS.heart;
      ctx.fill();
      ctx.lineWidth = Math.max(1, outlineW * 0.5);
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.stroke();
      ctx.restore();
    }

    // Rosy cheek blush
    ctx.fillStyle = 'rgba(255, 77, 157, 0.45)';
    ctx.beginPath();
    ctx.ellipse(eyeOffX - eyeSep * 1.25, eyeY + headR * 0.32, headR * 0.2, headR * 0.11, 0, 0, Math.PI * 2);
    ctx.ellipse(eyeOffX + eyeSep * 1.25, eyeY + headR * 0.32, headR * 0.2, headR * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Passionate puckered cartoon kiss mouth!
    const mx = eyeOffX + flipX * headR * 0.12;
    const my = headY + headR * 0.42;
    ctx.save();
    ctx.translate(mx, my);
    ctx.fillStyle = COLORS.heart;
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = outlineW * 0.65;
    ctx.beginPath();
    ctx.ellipse(0, 0, headR * 0.25, headR * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Pucker line
    ctx.fillStyle = '#5c062a';
    ctx.beginPath();
    ctx.arc(flipX * headR * 0.04, 0, headR * 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Sparkling hero cartoon eyes
    for (const side of [-1, 1]) {
      const ex = eyeOffX + side * eyeSep;
      // White sclera
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.lineWidth = Math.max(0.9, outlineW * 0.48);
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, headR * 0.21, headR * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bright cyan-dark pupil
      ctx.fillStyle = '#071c36';
      ctx.beginPath();
      ctx.arc(ex + flipX * headR * 0.055, eyeY + headR * 0.02, headR * 0.12, 0, Math.PI * 2);
      ctx.fill();

      // Eye shine glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex + flipX * headR * 0.02, eyeY - headR * 0.06, headR * 0.058, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cheeky confident grin (wider when riding tiger!)
    const mouthY = headY + headR * 0.36;
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = Math.max(1.3, outlineW * 0.65);
    ctx.lineCap = 'round';
    if (isRiding) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(eyeOffX, mouthY - headR * 0.04, headR * 0.26, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(eyeOffX - headR * 0.22, mouthY);
      ctx.quadraticCurveTo(
        eyeOffX + flipX * headR * 0.06,
        mouthY + headR * 0.24,
        eyeOffX + headR * 0.28,
        mouthY - headR * 0.04,
      );
      ctx.stroke();
    }
  }

  // Scarf collar knot wrapped snugly under chin
  ctx.fillStyle = COLORS.gabrielScarf;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.lineWidth = outlineW * 0.72;
  roundRectPath(
    ctx,
    -tileSize * 0.16,
    torsoY - tileSize * 0.035,
    tileSize * 0.32,
    tileSize * 0.09,
    tileSize * 0.04,
  );
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws a sleek humanoid android in a dark suit with glowing neon visor,
 * optional sci-fi energy spear, and adorable cartoon romance state.
 */
export function drawAndroid(
  ctx: CanvasRenderingContext2D,
  android: AndroidState,
  tileSize: number,
  time: number,
): void {
  if (android.caught && android.catchAnimTimer <= 0) return;

  const px = android.x * tileSize;
  const py = android.y * tileSize;
  const inRomance = android.romanceTimer > 0;
  const outlineW = Math.max(1.4, tileSize * 0.048);

  const facingAngle = dirToAngle(android.dir, android.spearAngle);
  const flipX = Math.cos(facingAngle) < -0.18 ? -1 : 1;

  ctx.save();
  ctx.translate(px, py);

  // Pop-away fade when just kissed/caught
  if (android.caught) {
    const t = Math.max(0, Math.min(1, android.catchAnimTimer / 0.35));
    ctx.globalAlpha = t;
    const s = 0.55 + t * 0.55;
    ctx.scale(s, s);
    ctx.rotate((1 - t) * 0.8);
  }

  // Ground contact shadow
  drawGroundShadow(ctx, tileSize * 0.31, tileSize * 0.25, tileSize * 0.1, 0.44);

  const walk = inRomance ? 0 : Math.sin(android.walkPhase);
  const bob = inRomance
    ? Math.sin(time * 7 + android.id) * tileSize * 0.032
    : Math.abs(walk) * -tileSize * 0.042;
  const sway = inRomance ? Math.sin(time * 4.5 + android.id) * 0.09 : walk * 0.03;

  ctx.translate(0, bob);
  ctx.rotate(sway);

  // Subtle romance aura behind humanoid
  if (inRomance) {
    const p = 0.72 + Math.sin(time * 10 + android.id) * 0.28;
    ctx.fillStyle = `rgba(255, 77, 157, ${(0.28 * p).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, -tileSize * 0.08, tileSize * 0.48 * p, 0, Math.PI * 2);
    ctx.fill();
  }

  const visorColor = inRomance ? COLORS.heart : android.visorColor;

  // 1. Suit legs
  const legSpread = walk * tileSize * 0.1;
  const drawSuitLeg = (hx: number, fx: number, dark: boolean) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = COLORS.androidOutline;
    ctx.lineWidth = Math.max(4.5, tileSize * 0.135);
    ctx.beginPath();
    ctx.moveTo(hx, tileSize * 0.05);
    ctx.lineTo(fx, tileSize * 0.29);
    ctx.stroke();

    ctx.strokeStyle = dark ? '#111626' : COLORS.androidSuit;
    ctx.lineWidth = Math.max(2.6, tileSize * 0.082);
    ctx.stroke();

    // Polished dark dress shoe
    ctx.fillStyle = '#0c101d';
    ctx.strokeStyle = COLORS.androidOutline;
    ctx.lineWidth = outlineW * 0.65;
    ctx.beginPath();
    ctx.ellipse(fx + flipX * tileSize * 0.025, tileSize * 0.3, tileSize * 0.08, tileSize * 0.044, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  };
  drawSuitLeg(-tileSize * 0.075, -legSpread - tileSize * 0.03, true);
  drawSuitLeg(tileSize * 0.075, legSpread + tileSize * 0.03, false);

  // 2. Sharp tailored humanoid suit torso (wider shoulders, slim waist)
  const shoulderW = tileSize * 0.46;
  const torsoTop = -tileSize * 0.18;
  const torsoBot = tileSize * 0.12;
  ctx.beginPath();
  ctx.moveTo(-shoulderW * 0.5, torsoTop + tileSize * 0.03);
  ctx.quadraticCurveTo(0, torsoTop - tileSize * 0.03, shoulderW * 0.5, torsoTop + tileSize * 0.03);
  ctx.lineTo(shoulderW * 0.34, torsoBot);
  ctx.lineTo(-shoulderW * 0.34, torsoBot);
  ctx.closePath();

  const suitGrad = ctx.createLinearGradient(-shoulderW * 0.5, torsoTop, shoulderW * 0.5, torsoBot);
  suitGrad.addColorStop(0, COLORS.androidSuitLight);
  suitGrad.addColorStop(0.55, COLORS.androidSuit);
  suitGrad.addColorStop(1, '#12182b');
  ctx.fillStyle = suitGrad;
  ctx.fill();
  ctx.lineWidth = outlineW;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = COLORS.androidOutline;
  ctx.stroke();

  // Crisp light shirt V-collar
  ctx.fillStyle = '#dce6ff';
  ctx.beginPath();
  ctx.moveTo(-tileSize * 0.085, torsoTop + tileSize * 0.01);
  ctx.lineTo(tileSize * 0.085, torsoTop + tileSize * 0.01);
  ctx.lineTo(0, torsoTop + tileSize * 0.16);
  ctx.closePath();
  ctx.fill();

  // Glowing neon necktie matching visor (turns pink in romance!)
  ctx.fillStyle = visorColor;
  ctx.beginPath();
  ctx.moveTo(-tileSize * 0.025, torsoTop + tileSize * 0.04);
  ctx.lineTo(tileSize * 0.025, torsoTop + tileSize * 0.04);
  ctx.lineTo(tileSize * 0.036, torsoTop + tileSize * 0.21);
  ctx.lineTo(0, torsoTop + tileSize * 0.26);
  ctx.lineTo(-tileSize * 0.036, torsoTop + tileSize * 0.21);
  ctx.closePath();
  ctx.fill();

  // Crisp shoulder highlight rims
  ctx.strokeStyle = 'rgba(180, 205, 255, 0.28)';
  ctx.lineWidth = Math.max(1, tileSize * 0.028);
  ctx.beginPath();
  ctx.moveTo(-shoulderW * 0.44, torsoTop + tileSize * 0.045);
  ctx.lineTo(-shoulderW * 0.18, torsoTop + tileSize * 0.015);
  ctx.moveTo(shoulderW * 0.44, torsoTop + tileSize * 0.045);
  ctx.lineTo(shoulderW * 0.18, torsoTop + tileSize * 0.015);
  ctx.stroke();

  // 3. Arms
  const armSwing = inRomance ? 0.25 : walk * 0.35;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * shoulderW * 0.48, torsoTop + tileSize * 0.055);
    ctx.rotate(side === 1 ? -armSwing : armSwing);
    ctx.strokeStyle = COLORS.androidOutline;
    ctx.lineWidth = Math.max(4, tileSize * 0.115);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(side * tileSize * 0.03, tileSize * 0.2);
    ctx.stroke();
    ctx.strokeStyle = COLORS.androidSuitLight;
    ctx.lineWidth = Math.max(2.2, tileSize * 0.068);
    ctx.stroke();
    ctx.restore();
  }

  // 4. Sleek Humanoid Android Head
  const headY = -tileSize * 0.33;
  const headW = tileSize * 0.34;
  const headH = tileSize * 0.3;

  // Ear sensor pods (glow gently)
  ctx.fillStyle = visorColor;
  ctx.strokeStyle = COLORS.androidOutline;
  ctx.lineWidth = outlineW * 0.65;
  roundRectPath(ctx, -headW * 0.62, headY - headH * 0.16, tileSize * 0.075, headH * 0.38, tileSize * 0.03);
  ctx.fill();
  ctx.stroke();
  roundRectPath(ctx, headW * 0.62 - tileSize * 0.075, headY - headH * 0.16, tileSize * 0.075, headH * 0.38, tileSize * 0.03);
  ctx.fill();
  ctx.stroke();

  // Head dome
  roundRectPath(ctx, -headW * 0.5, headY - headH * 0.5, headW, headH, tileSize * 0.13);
  const headGrad = ctx.createLinearGradient(0, headY - headH * 0.5, 0, headY + headH * 0.5);
  headGrad.addColorStop(0, '#38466e');
  headGrad.addColorStop(0.55, '#1d2642');
  headGrad.addColorStop(1, '#12182e');
  ctx.fillStyle = headGrad;
  ctx.fill();
  ctx.lineWidth = outlineW;
  ctx.strokeStyle = COLORS.androidOutline;
  ctx.stroke();

  // Glowing Neon Visor band across eyes
  const vw = headW * 0.84;
  const vh = headH * 0.42;
  const vx = -vw * 0.5;
  const vy = headY - vh * 0.52;
  roundRectPath(ctx, vx, vy, vw, vh, vh * 0.48);
  ctx.fillStyle = '#070a14';
  ctx.fill();

  // Soft visor bloom layer
  ctx.globalAlpha = inRomance ? 0.45 : 0.34;
  ctx.fillStyle = visorColor;
  roundRectPath(ctx, vx - 1.5, vy - 1.5, vw + 3, vh + 3, vh * 0.5);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Inner bright visor LED strip
  roundRectPath(ctx, vx + tileSize * 0.02, vy + tileSize * 0.018, vw - tileSize * 0.04, vh - tileSize * 0.036, vh * 0.38);
  ctx.fillStyle = visorColor;
  ctx.fill();

  if (inRomance) {
    // Happy curved loving eyes inside visor + cute blushing LED cheeks!
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.2, tileSize * 0.035);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(side * vw * 0.22, headY + vh * 0.05, vh * 0.22, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }

    // Blushing LED cheek pixels
    ctx.fillStyle = '#ff99c8';
    roundRectPath(ctx, -headW * 0.42, headY + headH * 0.16, headW * 0.22, headH * 0.15, 2);
    ctx.fill();
    roundRectPath(ctx, headW * 0.2, headY + headH * 0.16, headW * 0.22, headH * 0.15, 2);
    ctx.fill();
  } else {
    // Sharp LED eye dots
    const eyeShift = flipX * vw * 0.09;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(eyeShift - vw * 0.18, headY - vh * 0.02, vh * 0.14, android.fleeing ? vh * 0.28 : vh * 0.19, 0, 0, Math.PI * 2);
    ctx.ellipse(eyeShift + vw * 0.18, headY - vh * 0.02, vh * 0.14, android.fleeing ? vh * 0.28 : vh * 0.19, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gloss strip along top of visor
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(-vw * 0.18, vy + vh * 0.24, vw * 0.2, vh * 0.11, -0.05, 0, Math.PI * 2);
  ctx.fill();

  // 5. Sci-Fi Energy Spear (for Spear Androids)
  if (android.hasSpear && !android.caught) {
    ctx.save();
    ctx.rotate(android.spearAngle);

    // Lowered casually during romance, thrust forward when active!
    const spearLen = tileSize * (android.spearActive ? 0.88 : 0.62);
    const shiftX = android.spearActive ? tileSize * 0.05 : -tileSize * 0.1;

    // Metallic spear shaft
    ctx.strokeStyle = COLORS.androidOutline;
    ctx.lineWidth = Math.max(4, tileSize * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(shiftX - tileSize * 0.25, tileSize * 0.1);
    ctx.lineTo(shiftX + spearLen * 0.7, tileSize * 0.1);
    ctx.stroke();

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = Math.max(2, tileSize * 0.058);
    ctx.stroke();

    // Glowing plasma tip
    const tipX = shiftX + spearLen;
    const tipBaseX = shiftX + spearLen * 0.64;
    const tipY = tileSize * 0.1;
    const tipW = tileSize * (android.spearActive ? 0.14 : 0.09);

    if (android.spearActive) {
      // Soft plasma bloom (no shadowBlur)
      const glowPulse = 0.7 + Math.sin(time * 16 + android.id) * 0.3;
      ctx.fillStyle = `rgba(255, 0, 127, ${(0.38 * glowPulse).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(
        (tipBaseX + tipX) * 0.52,
        tipY,
        tileSize * 0.28,
        tileSize * 0.16,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipBaseX, tipY - tipW);
    ctx.lineTo(tipBaseX + tileSize * 0.07, tipY);
    ctx.lineTo(tipBaseX, tipY + tipW);
    ctx.closePath();
    ctx.fillStyle = android.spearActive ? COLORS.spearCore : '#8a3250';
    ctx.fill();
    ctx.lineWidth = outlineW * 0.65;
    ctx.strokeStyle = COLORS.androidOutline;
    ctx.stroke();

    // White-hot blade edge
    if (android.spearActive) {
      ctx.fillStyle = COLORS.spearTip;
      ctx.beginPath();
      ctx.moveTo(tipX - tileSize * 0.04, tipY);
      ctx.lineTo(tipBaseX + tileSize * 0.06, tipY - tipW * 0.36);
      ctx.lineTo(tipBaseX + tileSize * 0.09, tipY);
      ctx.lineTo(tipBaseX + tileSize * 0.06, tipY + tipW * 0.36);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // 6. Floating mini hearts orbiting head in Romance mode!
  if (inRomance) {
    for (let h = 0; h < 2; h++) {
      const ha = time * 4.2 + h * Math.PI + android.id;
      const hx = Math.cos(ha) * tileSize * 0.24;
      const hy = headY - headH * 0.85 - Math.abs(Math.sin(ha * 0.8)) * tileSize * 0.16;
      const hs = tileSize * (h === 0 ? 0.21 : 0.16);
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(Math.sin(ha) * 0.25);
      traceHeart(ctx, hs);
      ctx.fillStyle = h === 0 ? COLORS.heart : COLORS.heartHighlight;
      ctx.fill();
      ctx.lineWidth = Math.max(1, outlineW * 0.5);
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.stroke();
      ctx.restore();
    }
  } else if (android.fleeing) {
    // Tiny comic sweat drop on brow when fleeing Gabriel
    const dy = (time * 3 + android.id) % 1;
    ctx.save();
    ctx.translate(flipX * headW * 0.58, headY - headH * 0.25 + dy * tileSize * 0.12);
    ctx.globalAlpha = 1 - dy * 0.45;
    ctx.fillStyle = '#7ce8ff';
    ctx.strokeStyle = COLORS.androidOutline;
    ctx.lineWidth = Math.max(0.9, outlineW * 0.45);
    ctx.beginPath();
    ctx.moveTo(0, -tileSize * 0.075);
    ctx.quadraticCurveTo(tileSize * 0.065, tileSize * 0.02, 0, tileSize * 0.055);
    ctx.quadraticCurveTo(-tileSize * 0.065, tileSize * 0.02, 0, -tileSize * 0.075);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a chunky, hilarious orange-and-black striped security tiger with an oversized
 * waggling rear end, safety belt/badge, mount prompt ring, panic turbo boost, and KO stars.
 */
export function drawTiger(
  ctx: CanvasRenderingContext2D,
  tiger: TigerState,
  tileSize: number,
  time: number,
  isMountable: boolean,
): void {
  const px = tiger.x * tileSize;
  const py = tiger.y * tileSize;
  const isKO = tiger.koTimer > 0;
  const isRiding = tiger.riddenByGabriel;
  const isSlapped = tiger.slapPushTimer > 0;
  const outlineW = Math.max(1.5, tileSize * 0.052);

  const facingAngle = dirToAngle(tiger.dir, 0);
  const flipX = Math.cos(facingAngle) < -0.18 ? -1 : 1;

  ctx.save();
  ctx.translate(px, py);

  // 1. Intuitive pulsing Mount Prompt ring underneath (only when ready to jump on!)
  if (isMountable && !isRiding && !isKO) {
    const pulse = 0.88 + Math.sin(time * 7.5) * 0.14;
    const ringR = tileSize * 0.64 * pulse;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 216, 77, 0.16)';
    ctx.beginPath();
    ctx.arc(0, tileSize * 0.08, ringR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = COLORS.gabrielGold;
    ctx.lineWidth = Math.max(2, tileSize * 0.062);
    ctx.setLineDash([tileSize * 0.18, tileSize * 0.11]);
    ctx.lineDashOffset = -time * tileSize * 1.1;
    ctx.beginPath();
    ctx.arc(0, tileSize * 0.08, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Inner cyan counter ring
    ctx.strokeStyle = 'rgba(56, 242, 255, 0.72)';
    ctx.lineWidth = Math.max(1.2, tileSize * 0.036);
    ctx.beginPath();
    ctx.arc(0, tileSize * 0.08, ringR * 0.82, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Contact shadow
  drawGroundShadow(
    ctx,
    tileSize * (isKO ? 0.24 : 0.3),
    tileSize * (isKO ? 0.5 : 0.44),
    tileSize * (isKO ? 0.18 : 0.14),
    0.48,
  );

  // Panic turbo exhaust flames behind tiger while Gabriel is riding!
  if (isRiding && !isKO) {
    ctx.save();
    ctx.scale(flipX, 1);
    const flameFlicker = 0.85 + Math.sin(time * 38 + tiger.id) * 0.25;
    const exhaustX = -tileSize * 0.46;
    const exhaustY = tileSize * 0.04;

    // Outer orange-pink turbo jet
    ctx.fillStyle = 'rgba(255, 110, 60, 0.72)';
    ctx.beginPath();
    ctx.moveTo(exhaustX, exhaustY - tileSize * 0.14);
    ctx.lineTo(exhaustX - tileSize * 0.58 * flameFlicker, exhaustY);
    ctx.lineTo(exhaustX, exhaustY + tileSize * 0.14);
    ctx.closePath();
    ctx.fill();

    // Inner electric cyan-gold core jet
    ctx.fillStyle = COLORS.gabrielPrimary;
    ctx.beginPath();
    ctx.moveTo(exhaustX, exhaustY - tileSize * 0.08);
    ctx.lineTo(exhaustX - tileSize * 0.38 * flameFlicker, exhaustY);
    ctx.lineTo(exhaustX, exhaustY + tileSize * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Main tiger body orientation (horizontal mirror for crisp 3/4 side cartoon look)
  const waddle = isKO
    ? 0
    : isRiding
      ? Math.sin(tiger.panicPhase * 1.4 + time * 26)
      : Math.sin(tiger.waddlePhase);
  const bodyBob = isKO ? 0 : Math.abs(waddle) * -tileSize * (isRiding ? 0.06 : 0.035);
  const rumpWobbleY = isKO ? 0 : waddle * tileSize * (isRiding ? 0.08 : 0.095);

  ctx.save();
  if (isKO) {
    // Flattened sprawled KO pose
    ctx.translate(0, tileSize * 0.1);
    ctx.rotate(flipX * 0.14);
    ctx.scale(flipX * 1.06, 0.68);
  } else {
    ctx.translate(0, bodyBob + (isRiding ? Math.sin(time * 42) * 1.1 : 0));
    if (isSlapped) {
      ctx.rotate(Math.sin(time * 32) * 0.18);
    } else if (isRiding) {
      ctx.rotate(flipX * -0.05);
    } else {
      ctx.rotate(waddle * 0.055);
    }
    ctx.scale(flipX, 1);
  }

  // 2. Striped wagging tail attached to oversized rear
  const tailWag = isKO ? 0.3 : Math.sin(time * (isRiding ? 22 : 5.5) + tiger.id) * 0.45;
  ctx.save();
  ctx.translate(-tileSize * 0.4, -tileSize * 0.03 + rumpWobbleY * 0.85);
  ctx.rotate(tailWag);
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.lineWidth = Math.max(5, tileSize * 0.14);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-tileSize * 0.18, -tileSize * 0.18, -tileSize * 0.28, -tileSize * 0.06);
  ctx.stroke();
  ctx.strokeStyle = COLORS.tigerFur;
  ctx.lineWidth = Math.max(3, tileSize * 0.086);
  ctx.stroke();
  // Tail stripes
  ctx.strokeStyle = COLORS.tigerStripe;
  ctx.lineWidth = Math.max(1.5, tileSize * 0.045);
  ctx.beginPath();
  ctx.moveTo(-tileSize * 0.14, -tileSize * 0.11);
  ctx.lineTo(-tileSize * 0.12, -tileSize * 0.06);
  ctx.moveTo(-tileSize * 0.25, -tileSize * 0.09);
  ctx.lineTo(-tileSize * 0.23, -tileSize * 0.04);
  ctx.stroke();
  ctx.restore();

  // 3. Chubby stubby paws (frantically flailing in panic turbo boost!)
  const pawCycle = isKO ? 0 : isRiding ? time * 26 : tiger.waddlePhase;
  const drawPaw = (bx: number, by: number, phaseOff: number, isBack: boolean) => {
    const swing = isKO ? 0.4 : Math.sin(pawCycle + phaseOff) * (isRiding ? 0.72 : 0.28);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(swing);
    ctx.fillStyle = isBack ? '#d46c15' : COLORS.tigerFur;
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = outlineW * 0.85;
    roundRectPath(ctx, -tileSize * 0.075, 0, tileSize * 0.15, tileSize * 0.18, tileSize * 0.065);
    ctx.fill();
    ctx.stroke();
    // Cream toe tip
    ctx.fillStyle = COLORS.tigerBelly;
    ctx.beginPath();
    ctx.ellipse(tileSize * 0.015, tileSize * 0.145, tileSize * 0.06, tileSize * 0.036, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawPaw(-tileSize * 0.26, tileSize * 0.11, Math.PI, true);
  drawPaw(tileSize * 0.14, tileSize * 0.11, 0, true);

  // 4. Comically OVERSIZED wiggling rump/hindquarters!
  const rumpX = -tileSize * 0.22;
  const rumpY = tileSize * 0.01 + rumpWobbleY * 0.65;
  const rumpRx = tileSize * 0.31;
  const rumpRy = tileSize * (0.275 + (isRiding ? 0 : Math.abs(waddle) * 0.025));

  ctx.save();
  ctx.translate(rumpX, rumpY);
  ctx.fillStyle = COLORS.tigerFur;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.ellipse(0, 0, rumpRx, rumpRy, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Soft warm highlight on big rump
  ctx.fillStyle = COLORS.tigerFurLight;
  ctx.globalAlpha = 0.52;
  ctx.beginPath();
  ctx.ellipse(-rumpRx * 0.18, -rumpRy * 0.35, rumpRx * 0.48, rumpRy * 0.28, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Bold cartoon tiger stripes on big rump
  ctx.fillStyle = COLORS.tigerStripe;
  for (const sx of [-0.45, -0.06, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(rumpRx * sx - tileSize * 0.04, -rumpRy * 0.9);
    ctx.lineTo(rumpRx * sx + tileSize * 0.04, -rumpRy * 0.88);
    ctx.lineTo(rumpRx * sx + tileSize * 0.005, -rumpRy * 0.1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 5. Front chunky torso & cream belly
  ctx.fillStyle = COLORS.tigerFur;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.ellipse(tileSize * 0.08, tileSize * 0.02, tileSize * 0.28, tileSize * 0.22, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Belly patch
  ctx.fillStyle = COLORS.tigerBelly;
  ctx.beginPath();
  ctx.ellipse(tileSize * 0.02, tileSize * 0.13, tileSize * 0.22, tileSize * 0.095, 0, 0, Math.PI * 2);
  ctx.fill();

  // Front tiger stripes
  ctx.fillStyle = COLORS.tigerStripe;
  for (const bx of [0.02, 0.13]) {
    ctx.beginPath();
    ctx.moveTo(tileSize * bx - tileSize * 0.028, -tileSize * 0.18);
    ctx.lineTo(tileSize * bx + tileSize * 0.028, -tileSize * 0.17);
    ctx.lineTo(tileSize * bx, tileSize * 0.01);
    ctx.closePath();
    ctx.fill();
  }

  // Green Security Belt + Gold Security Badge!
  ctx.save();
  ctx.fillStyle = COLORS.tigerBelt;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.lineWidth = outlineW * 0.78;
  roundRectPath(ctx, -tileSize * 0.04, -tileSize * 0.2, tileSize * 0.11, tileSize * 0.42, tileSize * 0.04);
  ctx.fill();
  ctx.stroke();

  // Shiny gold badge buckle
  traceStar(ctx, tileSize * 0.088, tileSize * 0.046, 5);
  ctx.fillStyle = COLORS.tigerBadge;
  ctx.fill();
  ctx.lineWidth = outlineW * 0.6;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.stroke();
  ctx.restore();

  // Front foreground paws
  drawPaw(-tileSize * 0.18, tileSize * 0.14, 0.3, false);
  drawPaw(tileSize * 0.19, tileSize * 0.14, Math.PI + 0.3, false);

  // 6. Big Expressive Cartoon Tiger Head
  const headX = tileSize * 0.29;
  const headY = -tileSize * 0.09;
  const headR = tileSize * 0.225;

  // Rounded striped ears
  for (const eyOff of [-1, 1]) {
    const ex = headX + (eyOff === -1 ? -headR * 0.48 : headR * 0.36);
    const ey = headY - headR * 0.78;
    ctx.fillStyle = COLORS.tigerFur;
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = outlineW * 0.85;
    ctx.beginPath();
    ctx.arc(ex, ey, headR * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffdfb8';
    ctx.beginPath();
    ctx.arc(ex, ey + headR * 0.04, headR * 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head main shape
  ctx.fillStyle = COLORS.tigerFur;
  ctx.strokeStyle = COLORS.gabrielOutline;
  ctx.lineWidth = outlineW;
  ctx.beginPath();
  ctx.ellipse(headX, headY, headR * 1.06, headR * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream cheek puffs / muzzle
  ctx.fillStyle = COLORS.tigerBelly;
  ctx.beginPath();
  ctx.ellipse(headX + headR * 0.24, headY + headR * 0.32, headR * 0.62, headR * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = outlineW * 0.55;
  ctx.strokeStyle = 'rgba(26, 17, 24, 0.35)';
  ctx.stroke();

  // Forehead stripes
  ctx.fillStyle = COLORS.tigerStripe;
  ctx.beginPath();
  ctx.moveTo(headX - headR * 0.12, headY - headR * 0.9);
  ctx.lineTo(headX + headR * 0.12, headY - headR * 0.9);
  ctx.lineTo(headX, headY - headR * 0.42);
  ctx.closePath();
  ctx.fill();

  // Pink/dark nose
  ctx.fillStyle = '#2b131d';
  ctx.beginPath();
  ctx.ellipse(headX + headR * 0.44, headY + headR * 0.2, headR * 0.2, headR * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Whiskers
  ctx.strokeStyle = COLORS.tigerStripe;
  ctx.lineWidth = Math.max(1, tileSize * 0.024);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(headX + headR * 0.32, headY + headR * 0.34);
  ctx.lineTo(headX + headR * 0.85, headY + headR * 0.24);
  ctx.moveTo(headX + headR * 0.32, headY + headR * 0.42);
  ctx.lineTo(headX + headR * 0.86, headY + headR * 0.46);
  ctx.stroke();

  // Eyes by state!
  const eyeLX = headX - headR * 0.12;
  const eyeRX = headX + headR * 0.42;
  const eyeY = headY - headR * 0.16;

  if (isKO) {
    // Classic swirling spiral KO eyes!
    ctx.strokeStyle = COLORS.tigerStripe;
    ctx.lineWidth = Math.max(1.2, tileSize * 0.036);
    for (const ex of [eyeLX, eyeRX]) {
      ctx.beginPath();
      const turns = 2.2;
      for (let a = 0; a < Math.PI * 2 * turns; a += 0.35) {
        const sr = (a / (Math.PI * 2 * turns)) * headR * 0.24;
        const sx = ex + Math.cos(a + time * 4) * sr;
        const sy = eyeY + Math.sin(a + time * 4) * sr;
        if (a === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
  } else if (isRiding) {
    // Hilariously wide-open panicked cartoon eyes + open screaming mouth!
    for (const ex of [eyeLX, eyeRX]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.lineWidth = outlineW * 0.65;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, headR * 0.28, headR * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny terrified shaking pupil
      const jx = Math.sin(time * 40 + ex) * headR * 0.05;
      ctx.fillStyle = '#070512';
      ctx.beginPath();
      ctx.arc(ex + headR * 0.06 + jx, eyeY, headR * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    // Panicked open mouth
    ctx.fillStyle = '#680f2c';
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = outlineW * 0.6;
    ctx.beginPath();
    ctx.ellipse(headX + headR * 0.36, headY + headR * 0.56, headR * 0.24, headR * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Flying cartoon sweat drops!
    for (let s = 0; s < 2; s++) {
      const st = (time * 3.8 + s * 0.52) % 1;
      const sx = headX + headR * (0.25 - st * 1.1);
      const sy = headY - headR * (0.65 + s * 0.2) + st * st * tileSize * 0.22;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.8);
      ctx.globalAlpha = 1 - st;
      ctx.fillStyle = '#7ce8ff';
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.lineWidth = Math.max(0.9, outlineW * 0.45);
      ctx.beginPath();
      ctx.moveTo(0, -tileSize * 0.07);
      ctx.quadraticCurveTo(tileSize * 0.06, tileSize * 0.02, 0, tileSize * 0.06);
      ctx.quadraticCurveTo(-tileSize * 0.06, tileSize * 0.02, 0, -tileSize * 0.07);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Stern grumpy security guard eyes + furrowed brows
    for (const ex of [eyeLX, eyeRX]) {
      ctx.fillStyle = '#fff5d6';
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.lineWidth = outlineW * 0.58;
      ctx.beginPath();
      ctx.arc(ex, eyeY, headR * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#070512';
      ctx.beginPath();
      ctx.arc(ex + headR * 0.05, eyeY + headR * 0.02, headR * 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Angry tilted security eyebrows
    ctx.strokeStyle = COLORS.tigerStripe;
    ctx.lineWidth = Math.max(1.8, tileSize * 0.058);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eyeLX - headR * 0.24, eyeY - headR * 0.34);
    ctx.lineTo(eyeLX + headR * 0.2, eyeY - headR * 0.14);
    ctx.moveTo(eyeRX - headR * 0.18, eyeY - headR * 0.14);
    ctx.lineTo(eyeRX + headR * 0.24, eyeY - headR * 0.32);
    ctx.stroke();
  }

  ctx.restore();

  // 7. Orbiting golden cartoon stars above head in KO state!
  if (isKO) {
    for (let s = 0; s < 3; s++) {
      const sa = time * 4.4 + (s * Math.PI * 2) / 3;
      const sx = flipX * tileSize * 0.24 + Math.cos(sa) * tileSize * 0.28;
      const sy = -tileSize * 0.28 + Math.sin(sa) * tileSize * 0.095;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sa * 0.8);
      traceStar(ctx, tileSize * 0.12, tileSize * 0.055, 5);
      ctx.fillStyle = COLORS.star;
      ctx.fill();
      ctx.lineWidth = Math.max(1, outlineW * 0.5);
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 8. Floating bouncing upward chevron arrow when tiger is mountable!
  if (isMountable && !isRiding && !isKO) {
    const arrowBob = Math.sin(time * 9) * tileSize * 0.085;
    const arrowY = -tileSize * 0.62 + arrowBob;
    ctx.save();
    ctx.translate(0, arrowY);
    ctx.fillStyle = COLORS.gabrielGold;
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineWidth = outlineW * 0.72;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -tileSize * 0.13);
    ctx.lineTo(tileSize * 0.14, tileSize * 0.03);
    ctx.lineTo(tileSize * 0.055, tileSize * 0.03);
    ctx.lineTo(tileSize * 0.055, tileSize * 0.12);
    ctx.lineTo(-tileSize * 0.055, tileSize * 0.12);
    ctx.lineTo(-tileSize * 0.055, tileSize * 0.03);
    ctx.lineTo(-tileSize * 0.14, tileSize * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws floating, pulsing neon power-up icons: magnet heart, hexagon shield, or golden tiger treat.
 */
export function drawPowerUp(
  ctx: CanvasRenderingContext2D,
  item: PowerUpItem,
  tileSize: number,
  time: number,
): void {
  const px = item.x * tileSize;
  const py = item.y * tileSize;

  // Blink gently during last 3 seconds before despawning
  if (item.lifeTimer > 0 && item.lifeTimer < 3.0 && Math.floor(time * 12) % 2 === 0) {
    return;
  }

  const bobNorm = Math.sin(time * 3.8 + item.pulsePhase);
  const bob = bobNorm * tileSize * 0.08;
  const pulse = 0.94 + Math.sin(time * 6 + item.pulsePhase) * 0.08;
  const outlineW = Math.max(1.4, tileSize * 0.048);

  const auraColor =
    item.type === 'magnet'
      ? 'rgba(192, 132, 252, 0.34)'
      : item.type === 'shield'
        ? 'rgba(56, 242, 255, 0.34)'
        : 'rgba(255, 190, 59, 0.36)';

  ctx.save();
  ctx.translate(px, py);

  // Ground shadow shrinking softly as item bobs up
  drawGroundShadow(
    ctx,
    tileSize * 0.31,
    Math.max(2, tileSize * (0.24 - bobNorm * 0.04)),
    Math.max(1.5, tileSize * 0.08),
    0.36,
  );

  ctx.translate(0, bob - tileSize * 0.04);
  ctx.scale(pulse, pulse);

  // Outer soft halo disk (no shadowBlur)
  ctx.fillStyle = auraColor;
  ctx.beginPath();
  ctx.arc(0, 0, tileSize * 0.42, 0, Math.PI * 2);
  ctx.fill();

  switch (item.type) {
    case 'magnet': {
      // Glowing violet-pink Magnet Heart!
      const s = tileSize * 0.56;
      traceHeart(ctx, s);
      const grad = ctx.createLinearGradient(-s * 0.4, -s * 0.4, s * 0.4, s * 0.4);
      grad.addColorStop(0, COLORS.heart);
      grad.addColorStop(0.55, COLORS.powerMagnet);
      grad.addColorStop(1, COLORS.gabrielPrimary);
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = outlineW;
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.stroke();

      // Tiny cyan-silver magnet poles arc at top
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, tileSize * 0.055);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -tileSize * 0.02, tileSize * 0.12, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();

      // Orbiting pulse dots
      const oa = time * 4 + item.pulsePhase;
      ctx.fillStyle = COLORS.heartHighlight;
      ctx.beginPath();
      ctx.arc(Math.cos(oa) * tileSize * 0.31, Math.sin(oa) * tileSize * 0.24, Math.max(1.8, tileSize * 0.055), 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'shield': {
      // Shimmering Cyan Hexagon Shield
      const r = tileSize * 0.285;
      traceHexagon(ctx, r, Math.PI / 6);
      const grad = ctx.createLinearGradient(-r, -r, r, r);
      grad.addColorStop(0, '#c8fcff');
      grad.addColorStop(0.5, COLORS.powerShield);
      grad.addColorStop(1, '#0284c7');
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.lineWidth = outlineW;
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.stroke();

      // Inner shield emblem
      traceHexagon(ctx, r * 0.56, Math.PI / 6);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fill();
      ctx.strokeStyle = '#e0faff';
      ctx.lineWidth = Math.max(1.2, tileSize * 0.036);
      ctx.stroke();
      break;
    }

    case 'treat': {
      // Golden Sparkling Tiger-Treat (Star-Bone Snack)
      ctx.save();
      ctx.rotate(-0.28);
      const bw = tileSize * 0.2;
      const bh = tileSize * 0.095;
      const knobR = tileSize * 0.088;

      // Single silhouette pass for outline then fill
      ctx.fillStyle = COLORS.powerTreat;
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.lineWidth = outlineW;
      ctx.beginPath();
      ctx.arc(-bw, -bh * 0.72, knobR, 0, Math.PI * 2);
      ctx.arc(-bw, bh * 0.72, knobR, 0, Math.PI * 2);
      ctx.arc(bw, -bh * 0.72, knobR, 0, Math.PI * 2);
      ctx.arc(bw, bh * 0.72, knobR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      roundRectPath(ctx, -bw, -bh * 0.78, bw * 2, bh * 1.56, bh * 0.4);
      ctx.fill();
      ctx.stroke();

      // Inner bright bone fill to hide internal seam strokes
      ctx.fillStyle = '#ffe580';
      roundRectPath(ctx, -bw * 0.92, -bh * 0.55, bw * 1.84, bh * 1.1, bh * 0.35);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-bw, -bh * 0.72, knobR * 0.72, 0, Math.PI * 2);
      ctx.arc(-bw, bh * 0.72, knobR * 0.72, 0, Math.PI * 2);
      ctx.arc(bw, -bh * 0.72, knobR * 0.72, 0, Math.PI * 2);
      ctx.arc(bw, bh * 0.72, knobR * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Sparkling golden star glint orbiting snack
      const spA = time * 4.5 + item.pulsePhase;
      ctx.save();
      ctx.translate(Math.cos(spA) * tileSize * 0.28, Math.sin(spA) * tileSize * 0.26);
      ctx.rotate(time * 3);
      traceStar(ctx, tileSize * 0.11, tileSize * 0.042, 4);
      ctx.fillStyle = '#fff9d6';
      ctx.fill();
      ctx.restore();
      break;
    }
  }

  ctx.restore();
}
