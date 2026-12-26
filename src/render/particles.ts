import { COLORS } from '../constants';
import type { FloatingText, KissEffect, Particle } from '../types';

/**
 * Draws a crisp centered vector heart path (tip at bottom, cleft at top).
 * Uses a local unit scale where `size` is roughly the heart width.
 */
function traceHeartPath(
  ctx: CanvasRenderingContext2D,
  size: number,
): void {
  const s = size * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, s * 0.92);
  ctx.bezierCurveTo(-s * 1.18, s * 0.25, -s * 1.15, -s * 0.85, -s * 0.42, -s * 0.85);
  ctx.bezierCurveTo(-s * 0.14, -s * 0.85, 0, -s * 0.56, 0, -s * 0.44);
  ctx.bezierCurveTo(0, -s * 0.56, s * 0.14, -s * 0.85, s * 0.42, -s * 0.85);
  ctx.bezierCurveTo(s * 1.15, -s * 0.85, s * 1.18, s * 0.25, 0, s * 0.92);
  ctx.closePath();
}

function traceStarPath(
  ctx: CanvasRenderingContext2D,
  outerR: number,
  innerR: number,
  points = 5,
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / points - Math.PI / 2;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function traceKissLips(
  ctx: CanvasRenderingContext2D,
  width: number,
): void {
  const w = width * 0.5;
  const h = width * 0.34;
  ctx.beginPath();
  // Upper lip with cupid's bow
  ctx.moveTo(-w, 0);
  ctx.bezierCurveTo(-w * 0.58, -h * 1.12, -w * 0.22, -h * 1.15, 0, -h * 0.58);
  ctx.bezierCurveTo(w * 0.22, -h * 1.15, w * 0.58, -h * 1.12, w, 0);
  // Lower plump lip
  ctx.bezierCurveTo(w * 0.62, h * 1.18, -w * 0.62, h * 1.18, -w, 0);
  ctx.closePath();
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

/**
 * Renders all active particles using lightweight layered alpha shapes (no shadowBlur).
 */
export function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  tileSize: number,
): void {
  if (particles.length === 0) return;

  ctx.save();
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (p.life <= 0 || p.maxLife <= 0) continue;

    const lifeRatio = clamp01(p.life / p.maxLife);
    const age = 1 - lifeRatio;
    const px = p.x * tileSize;
    const py = p.y * tileSize;
    const baseSize = Math.max(2, p.size * tileSize);

    ctx.save();
    ctx.translate(px, py);

    switch (p.kind) {
      case 'heart': {
        const popScale = age < 0.16 ? 0.4 + (age / 0.16) * 0.8 : 1.2 - age * 0.35;
        const size = baseSize * popScale;
        ctx.rotate(p.rotation);

        // Soft neon halo (alpha layer, no shadowBlur)
        ctx.globalAlpha = lifeRatio * 0.28;
        ctx.fillStyle = p.color;
        traceHeartPath(ctx, size * 1.55);
        ctx.fill();

        // Crisp comic outline + heart body
        ctx.globalAlpha = clamp01(lifeRatio * 1.25);
        traceHeartPath(ctx, size);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = Math.max(1.1, size * 0.1);
        ctx.strokeStyle = COLORS.gabrielOutline;
        ctx.stroke();

        // Top-left specular highlight
        ctx.globalAlpha = lifeRatio * 0.78;
        ctx.fillStyle = COLORS.heartHighlight;
        ctx.beginPath();
        ctx.ellipse(-size * 0.18, -size * 0.18, size * 0.11, size * 0.065, -0.55, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'spark': {
        const speedSq = p.vx * p.vx + p.vy * p.vy;
        const angle = speedSq > 0.04 ? Math.atan2(p.vy, p.vx) : p.rotation;
        const len = baseSize * (1.25 + lifeRatio * 1.15);
        const thick = Math.max(1.5, baseSize * 0.34 * lifeRatio);
        ctx.rotate(angle);

        // Outer neon streak
        ctx.globalAlpha = lifeRatio * 0.42;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, len * 0.95, thick * 1.9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp diamond spark
        ctx.globalAlpha = lifeRatio;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(len * 0.75, 0);
        ctx.lineTo(0, -thick);
        ctx.lineTo(-len * 0.75, 0);
        ctx.lineTo(0, thick);
        ctx.closePath();
        ctx.fill();

        // Hot white core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(len * 0.45, 0);
        ctx.lineTo(0, -thick * 0.46);
        ctx.lineTo(-len * 0.45, 0);
        ctx.lineTo(0, thick * 0.46);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'dust': {
        const grow = 0.7 + age * 0.85;
        const r = baseSize * 0.58 * grow;
        ctx.rotate(p.rotation);

        // Puffy cartoon 3-lobe cloud
        ctx.globalAlpha = lifeRatio * 0.65;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.arc(-r * 0.52, r * 0.22, r * 0.66, 0, Math.PI * 2);
        ctx.arc(r * 0.52, r * 0.16, r * 0.58, 0, Math.PI * 2);
        ctx.fill();

        // Light rim outline for crisp cartoon feel
        ctx.globalAlpha = lifeRatio * 0.4;
        ctx.strokeStyle = COLORS.gabrielOutline;
        ctx.lineWidth = Math.max(1, r * 0.16);
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.96, Math.PI * 0.95, Math.PI * 2.05);
        ctx.stroke();

        // Highlight puff
        ctx.globalAlpha = lifeRatio * 0.45;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-r * 0.18, -r * 0.28, r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'star': {
        const scale = 0.75 + Math.sin(age * Math.PI) * 0.45;
        const outerR = baseSize * 0.78 * scale;
        const innerR = outerR * 0.44;
        ctx.rotate(p.rotation);

        // Soft halo
        ctx.globalAlpha = lifeRatio * 0.28;
        ctx.fillStyle = p.color;
        traceStarPath(ctx, outerR * 1.45, innerR * 1.45);
        ctx.fill();

        // Main star
        ctx.globalAlpha = clamp01(lifeRatio * 1.25);
        traceStarPath(ctx, outerR, innerR);
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = Math.max(1.1, outerR * 0.14);
        ctx.strokeStyle = COLORS.gabrielOutline;
        ctx.lineJoin = 'round';
        ctx.stroke();

        // Tiny white gleam
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = lifeRatio * 0.85;
        ctx.beginPath();
        ctx.arc(-outerR * 0.16, -outerR * 0.18, Math.max(1, outerR * 0.18), 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'zap': {
        const len = baseSize * 1.35;
        ctx.rotate(p.rotation);

        const drawBolt = () => {
          ctx.beginPath();
          ctx.moveTo(-len * 0.55, -len * 0.38);
          ctx.lineTo(-len * 0.08, -len * 0.06);
          ctx.lineTo(-len * 0.24, len * 0.16);
          ctx.lineTo(len * 0.55, len * 0.4);
          ctx.lineTo(len * 0.08, len * 0.04);
          ctx.lineTo(len * 0.24, -len * 0.18);
          ctx.closePath();
        };

        // Soft glow outline
        ctx.globalAlpha = lifeRatio * 0.42;
        ctx.lineWidth = Math.max(4, len * 0.34);
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        ctx.strokeStyle = p.color;
        drawBolt();
        ctx.stroke();

        // Dark cartoon backing
        ctx.globalAlpha = lifeRatio;
        drawBolt();
        ctx.fillStyle = p.color;
        ctx.fill();
        ctx.lineWidth = Math.max(1.2, len * 0.11);
        ctx.strokeStyle = COLORS.gabrielOutline;
        ctx.stroke();

        // Bright lightning center
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(-len * 0.3, -len * 0.2);
        ctx.lineTo(len * 0.04, -len * 0.04);
        ctx.lineTo(len * 0.3, len * 0.2);
        ctx.lineTo(-len * 0.04, len * 0.04);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'ring': {
        const radius = baseSize * (0.45 + age * 1.9);
        const lineW = Math.max(1.2, baseSize * 0.28 * lifeRatio);

        // Wide translucent bloom ring
        ctx.globalAlpha = lifeRatio * 0.32;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = lineW * 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp neon ring
        ctx.globalAlpha = lifeRatio * 0.92;
        ctx.strokeStyle = p.color;
        ctx.lineWidth = lineW;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();

        // Hairline white accent
        ctx.globalAlpha = lifeRatio * 0.65;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(0.7, lineW * 0.35);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }
  ctx.restore();
}

/**
 * Renders comic pop-up scores and exclamations with elastic pop-in and crisp dark outline.
 */
export function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[],
  tileSize: number,
): void {
  if (texts.length === 0) return;

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  for (let i = 0; i < texts.length; i++) {
    const t = texts[i];
    if (t.life <= 0 || t.maxLife <= 0) continue;

    const lifeRatio = clamp01(t.life / t.maxLife);
    const age = 1 - lifeRatio;

    // Elastic pop-in then gentle shrink near exit
    let popScale = 1;
    if (age < 0.14) {
      const k = age / 0.14;
      popScale = 0.35 + k * 0.92; // overshoots to 1.27
    } else if (age < 0.28) {
      const k = (age - 0.14) / 0.14;
      popScale = 1.27 - k * 0.27;
    } else if (lifeRatio < 0.28) {
      popScale = 0.85 + (lifeRatio / 0.28) * 0.15;
    }

    const alpha = lifeRatio < 0.35 ? lifeRatio / 0.35 : 1;
    const basePx = Math.max(11, Math.min(26, tileSize * 0.46)) * (t.scale || 1);
    const px = t.x * tileSize;
    const py = t.y * tileSize;
    const isBigCallout = t.text.includes('!');

    ctx.save();
    ctx.translate(px, py);
    if (isBigCallout) {
      ctx.rotate(Math.sin(age * Math.PI * 1.2) * -0.055);
    }
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = clamp01(alpha);

    ctx.font = `900 ${basePx.toFixed(1)}px 'Trebuchet MS', 'Segoe UI Rounded', system-ui, sans-serif`;

    // Slight drop shadow offset (cheap, super crisp)
    ctx.fillStyle = 'rgba(6, 3, 18, 0.72)';
    ctx.fillText(t.text, 0, basePx * 0.1);

    // Bold dark cartoon outline
    ctx.lineWidth = Math.max(3, basePx * 0.24);
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.strokeText(t.text, 0, 0);

    // Vibrant main fill
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, 0, 0);

    // Thin bright top sheen for extra punch on callouts
    if (isBigCallout && basePx >= 13) {
      ctx.globalAlpha = clamp01(alpha * 0.28);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(t.text, 0, -basePx * 0.055);
    }

    ctx.restore();
  }
  ctx.restore();
}

/**
 * Renders dramatic, funny, family-friendly neon cartoon kiss explosions.
 */
export function drawKissEffects(
  ctx: CanvasRenderingContext2D,
  effects: KissEffect[],
  tileSize: number,
): void {
  if (effects.length === 0) return;

  ctx.save();
  for (let i = 0; i < effects.length; i++) {
    const e = effects[i];
    if (e.life <= 0 || e.maxLife <= 0) continue;

    const lifeRatio = clamp01(e.life / e.maxLife);
    const age = 1 - lifeRatio;
    const px = e.x * tileSize;
    const py = e.y * tileSize;
    const mainR = tileSize * (e.isDouble ? 1.55 : 1.15);

    ctx.save();
    ctx.translate(px, py);

    // 1. Soft radial heart-nova flash behind lips
    const flashRadius = mainR * (0.5 + age * 0.95);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, flashRadius);
    if (e.isDouble) {
      grad.addColorStop(0, `rgba(255, 240, 150, ${(lifeRatio * 0.72).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(255, 77, 157, ${(lifeRatio * 0.5).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 77, 157, 0)');
    } else {
      grad.addColorStop(0, `rgba(255, 196, 225, ${(lifeRatio * 0.68).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(255, 77, 157, ${(lifeRatio * 0.42).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 77, 157, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, flashRadius, 0, Math.PI * 2);
    ctx.fill();

    // 2. Comic action rays bursting outward
    const rayCount = e.isDouble ? 12 : 8;
    const rayStart = tileSize * (0.28 + age * 0.58);
    const rayEnd = tileSize * (0.58 + age * (e.isDouble ? 1.25 : 0.9));
    ctx.lineCap = 'round';
    for (let r = 0; r < rayCount; r++) {
      const a = e.angle + (r * Math.PI * 2) / rayCount + age * 0.25;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const alt = r % 2 === 0;

      ctx.globalAlpha = lifeRatio * (alt ? 0.95 : 0.7);
      ctx.strokeStyle =
        e.isDouble && alt ? COLORS.gabrielGold : alt ? COLORS.heart : COLORS.heartHighlight;
      ctx.lineWidth = Math.max(1.8, tileSize * (alt ? 0.085 : 0.05) * lifeRatio);
      ctx.beginPath();
      ctx.moveTo(cos * rayStart, sin * rayStart);
      ctx.lineTo(cos * rayEnd, sin * rayEnd);
      ctx.stroke();
    }

    // 3. Expanding shockwave ring(s) — double golden rings for Double Combo!
    const ringR1 = tileSize * (0.22 + age * 1.15);
    ctx.globalAlpha = lifeRatio * 0.85;
    ctx.strokeStyle = COLORS.heart;
    ctx.lineWidth = Math.max(1.5, tileSize * 0.095 * lifeRatio);
    ctx.beginPath();
    ctx.arc(0, 0, ringR1, 0, Math.PI * 2);
    ctx.stroke();

    if (e.isDouble) {
      const ringR2 = tileSize * (0.36 + age * 1.52);
      ctx.globalAlpha = lifeRatio * 0.92;
      ctx.strokeStyle = COLORS.gabrielGold;
      ctx.lineWidth = Math.max(1.6, tileSize * 0.08 * lifeRatio);
      ctx.beginPath();
      ctx.arc(0, 0, ringR2, 0, Math.PI * 2);
      ctx.stroke();

      // Orbiting golden combo stars
      for (let s = 0; s < 4; s++) {
        const sa = e.angle + age * 3.8 + (s * Math.PI) / 2;
        const sr = ringR2 * 0.96;
        ctx.save();
        ctx.translate(Math.cos(sa) * sr, Math.sin(sa) * sr);
        ctx.rotate(sa);
        traceStarPath(ctx, tileSize * 0.17 * lifeRatio + 2, tileSize * 0.08 * lifeRatio + 1);
        ctx.fillStyle = COLORS.gabrielGold;
        ctx.fill();
        ctx.lineWidth = Math.max(1, tileSize * 0.03);
        ctx.strokeStyle = COLORS.gabrielOutline;
        ctx.stroke();
        ctx.restore();
      }
    }

    // 4. Side popping mini-hearts
    const heartDist = tileSize * (0.26 + age * 0.82);
    const miniCount = e.isDouble ? 4 : 2;
    for (let h = 0; h < miniCount; h++) {
      const sideAngle =
        miniCount === 2
          ? e.angle + (h === 0 ? -0.9 : 0.9)
          : e.angle + (h * Math.PI * 2) / miniCount + 0.5;
      const hx = Math.cos(sideAngle) * heartDist;
      const hy = Math.sin(sideAngle) * heartDist - age * tileSize * 0.28;
      const hs = tileSize * (0.26 + (1 - age) * 0.12);

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(Math.sin(age * 6 + h) * 0.35);
      ctx.globalAlpha = clamp01(lifeRatio * 1.15);
      traceHeartPath(ctx, hs);
      ctx.fillStyle = h % 2 === 0 ? COLORS.heart : COLORS.heartHighlight;
      ctx.fill();
      ctx.lineWidth = Math.max(1.2, tileSize * 0.035);
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Stylized comic neon-pink kiss lips in center
    const lipScale =
      age < 0.18
        ? 0.3 + (age / 0.18) * 1.05
        : age < 0.34
          ? 1.35 - ((age - 0.18) / 0.16) * 0.28
          : 1.07 - (age - 0.34) * 0.22;
    const lipW = tileSize * (e.isDouble ? 0.92 : 0.78) * Math.max(0.2, lipScale);
    const tilt = Math.sin(e.angle) * 0.28 - 0.14;

    ctx.save();
    ctx.rotate(tilt);
    ctx.globalAlpha = clamp01(lifeRatio * 1.35);

    // Outer neon rim glow
    ctx.globalAlpha = lifeRatio * 0.38;
    ctx.fillStyle = e.isDouble ? COLORS.gabrielGold : COLORS.romanceGlow;
    traceKissLips(ctx, lipW * 1.24);
    ctx.fill();

    // Solid comic lips
    ctx.globalAlpha = clamp01(lifeRatio * 1.3);
    traceKissLips(ctx, lipW);
    ctx.fillStyle = COLORS.heart;
    ctx.fill();
    ctx.lineWidth = Math.max(1.6, tileSize * 0.06);
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.stroke();

    // Center mouth parting crease
    ctx.beginPath();
    ctx.moveTo(-lipW * 0.38, lipW * 0.015);
    ctx.quadraticCurveTo(0, lipW * 0.065, lipW * 0.38, lipW * 0.015);
    ctx.lineWidth = Math.max(1.2, tileSize * 0.045);
    ctx.strokeStyle = COLORS.gabrielOutline;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Glossy cartoon lip shine
    ctx.fillStyle = COLORS.heartHighlight;
    ctx.globalAlpha = clamp01(lifeRatio * 1.1);
    ctx.beginPath();
    ctx.ellipse(-lipW * 0.16, -lipW * 0.12, lipW * 0.12, lipW * 0.045, -0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(lipW * 0.11, lipW * 0.16, lipW * 0.13, lipW * 0.042, 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    ctx.restore();
  }
  ctx.restore();
}
