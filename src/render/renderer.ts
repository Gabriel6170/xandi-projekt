import { COLORS, TILE } from '../constants';
import type { JoystickVisual, MazeDefinition, RenderState } from '../types';
import { drawFloatingTexts, drawKissEffects, drawParticles } from './particles';
import {
  drawAndroid,
  drawGabriel,
  drawPowerUp,
  drawSpearDangerCone,
  drawTiger,
} from './sprites';

interface LayoutMetrics {
  tileSize: number;
  offsetX: number;
  offsetY: number;
  mazeW: number;
  mazeH: number;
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
 * High-DPI, 60 FPS canvas renderer with cached static neon maze walls,
 * animated warp portals, layered depth sorting, FX, and floating joystick overlay.
 */
export class GameRenderer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private viewWidth = 390;
  private viewHeight = 760;
  private dpr = 1;

  // Offscreen cache for static neon maze (zero per-frame shadow/wall cost!)
  private mazeCache: HTMLCanvasElement | null = null;
  private cachedMazeId = -1;
  private cachedMazeCols = 0;
  private cachedMazeRows = 0;
  private cachedWallStroke = '';
  private cachedTileSize = 0;
  private cachedDpr = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not acquire 2D rendering context');
    }
    this.ctx = context;

    const rect = canvas.getBoundingClientRect();
    this.resize(rect.width || canvas.clientWidth || 390, rect.height || canvas.clientHeight || 760);
  }

  /**
   * Resizes the backing canvas for crisp Retina display up to 2.5x DPR.
   */
  public resize(width: number, height: number): void {
    const safeW = Math.max(1, Math.floor(width));
    const safeH = Math.max(1, Math.floor(height));
    const nextDpr = Math.min(window.devicePixelRatio || 1, 2.5);

    this.viewWidth = safeW;
    this.viewHeight = safeH;
    this.dpr = nextDpr;

    const backingW = Math.round(safeW * nextDpr);
    const backingH = Math.round(safeH * nextDpr);
    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW;
      this.canvas.height = backingH;
    }
    this.canvas.style.width = `${safeW}px`;
    this.canvas.style.height = `${safeH}px`;
    this.ctx.setTransform(nextDpr, 0, 0, nextDpr, 0, 0);
  }

  private computeLayout(maze: MazeDefinition): LayoutMetrics {
    const padX = Math.min(18, Math.max(6, this.viewWidth * 0.028));
    // Leave clean room for the compact top HUD bar without squeezing the maze
    const padTop = Math.min(72, Math.max(10, this.viewHeight * 0.09));
    const padBottom = Math.min(34, Math.max(10, this.viewHeight * 0.04));

    const availW = Math.max(60, this.viewWidth - padX * 2);
    const availH = Math.max(80, this.viewHeight - padTop - padBottom);

    const tileSize = Math.max(8, Math.min(availW / maze.cols, availH / maze.rows));
    const mazeW = tileSize * maze.cols;
    const mazeH = tileSize * maze.rows;

    const offsetX = Math.floor((this.viewWidth - mazeW) * 0.5);
    const offsetY = Math.floor(padTop + (availH - mazeH) * 0.45);

    return { tileSize, offsetX, offsetY, mazeW, mazeH };
  }

  private ensureMazeCache(maze: MazeDefinition, tileSize: number): HTMLCanvasElement {
    const needsRebuild =
      !this.mazeCache ||
      this.cachedMazeId !== maze.id ||
      this.cachedMazeCols !== maze.cols ||
      this.cachedMazeRows !== maze.rows ||
      this.cachedWallStroke !== maze.theme.wallStroke ||
      Math.abs(this.cachedTileSize - tileSize) > 0.05 ||
      this.cachedDpr !== this.dpr;

    if (!needsRebuild && this.mazeCache) {
      return this.mazeCache;
    }

    const cache = this.mazeCache ?? document.createElement('canvas');
    const glowMargin = Math.ceil(tileSize * 0.4);
    const logicalW = maze.cols * tileSize + glowMargin * 2;
    const logicalH = maze.rows * tileSize + glowMargin * 2;

    cache.width = Math.max(1, Math.round(logicalW * this.dpr));
    cache.height = Math.max(1, Math.round(logicalH * this.dpr));

    const c = cache.getContext('2d');
    if (c) {
      c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      c.clearRect(0, 0, logicalW, logicalH);
      c.save();
      c.translate(glowMargin, glowMargin);
      this.bakeStaticMaze(c, maze, tileSize);
      c.restore();
    }

    this.mazeCache = cache;
    this.cachedMazeId = maze.id;
    this.cachedMazeCols = maze.cols;
    this.cachedMazeRows = maze.rows;
    this.cachedWallStroke = maze.theme.wallStroke;
    this.cachedTileSize = tileSize;
    this.cachedDpr = this.dpr;
    return cache;
  }

  private isWall(maze: MazeDefinition, col: number, row: number): boolean {
    if (row < 0 || row >= maze.rows) return true;
    if (col < 0 || col >= maze.cols) {
      return !maze.warpRows.includes(row);
    }
    return maze.grid[row][col] === TILE.WALL;
  }

  private bakeStaticMaze(
    ctx: CanvasRenderingContext2D,
    maze: MazeDefinition,
    ts: number,
  ): void {
    const { theme, cols, rows, grid } = maze;
    const mazeW = cols * ts;
    const mazeH = rows * ts;

    // 1. Subtle outer arcade bezel frame
    roundRectPath(ctx, -ts * 0.14, -ts * 0.14, mazeW + ts * 0.28, mazeH + ts * 0.28, ts * 0.34);
    ctx.fillStyle = theme.floor;
    ctx.fill();
    ctx.strokeStyle = theme.wallGlow;
    ctx.lineWidth = Math.max(3, ts * 0.18);
    ctx.globalAlpha = 0.22;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 2. Floor tiles (high-contrast checkerboard + subtle neon grid dots + Tiger House markings)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        const x = c * ts;
        const y = r * ts;

        if (cell === TILE.WALL) continue;

        if (cell === TILE.TIGER_HOUSE) {
          // Distinctive security Tiger House floor with diagonal hazard stripes
          ctx.fillStyle = '#181420';
          ctx.fillRect(x, y, ts + 0.5, ts + 0.5);

          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, ts, ts);
          ctx.clip();
          ctx.strokeStyle = 'rgba(255, 190, 59, 0.2)';
          ctx.lineWidth = Math.max(2, ts * 0.14);
          for (let d = -ts; d < ts * 2; d += ts * 0.48) {
            ctx.beginPath();
            ctx.moveTo(x + d, y + ts + 2);
            ctx.lineTo(x + d + ts, y - 2);
            ctx.stroke();
          }
          ctx.restore();

          // Subtle inner amber frame
          ctx.strokeStyle = 'rgba(255, 216, 77, 0.32)';
          ctx.lineWidth = Math.max(1, ts * 0.04);
          ctx.strokeRect(x + 1.5, y + 1.5, ts - 3, ts - 3);
        } else if (cell === TILE.TUNNEL) {
          // Recessed glowing tunnel floor
          ctx.fillStyle = '#130b2c';
          ctx.fillRect(x, y, ts + 0.5, ts + 0.5);
          ctx.fillStyle = theme.accent;
          ctx.globalAlpha = 0.12;
          ctx.fillRect(x + ts * 0.08, y + ts * 0.12, ts * 0.84, ts * 0.76);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = (r + c) % 2 === 0 ? theme.floor : theme.floorAlt;
          ctx.fillRect(x, y, ts + 0.5, ts + 0.5);

          // Tiny neon floor intersection rivet
          ctx.fillStyle = theme.grid;
          ctx.beginPath();
          ctx.arc(x + ts * 0.5, y + ts * 0.5, Math.max(1, ts * 0.042), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Fine neon grid overlay on walkable floor area
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let r = 0; r <= rows; r++) {
      ctx.moveTo(0, r * ts);
      ctx.lineTo(mazeW, r * ts);
    }
    for (let c = 0; c <= cols; c++) {
      ctx.moveTo(c * ts, 0);
      ctx.lineTo(c * ts, mazeH);
    }
    ctx.stroke();

    // 3. Smart neighbor-connected neon walls (bloom pass → body fill → inner bevel → perimeter tubes)
    const wallRadius = ts * 0.24;

    // Pass A: wide translucent outer bloom around every exposed wall edge
    ctx.save();
    ctx.strokeStyle = theme.wallGlow;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(4, ts * 0.34);
    ctx.globalAlpha = 0.24;
    this.traceWallPerimeterEdges(ctx, maze, ts);
    ctx.stroke();

    ctx.lineWidth = Math.max(2.5, ts * 0.18);
    ctx.globalAlpha = 0.42;
    this.traceWallPerimeterEdges(ctx, maze, ts);
    ctx.stroke();
    ctx.restore();

    // Pass B: dark rounded wall blocks
    const inset = ts * 0.04;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] !== TILE.WALL) continue;
        const x = c * ts;
        const y = r * ts;

        const n = this.isWall(maze, c, r - 1);
        const s = this.isWall(maze, c, r + 1);
        const w = this.isWall(maze, c - 1, r);
        const e = this.isWall(maze, c + 1, r);

        const padL = w ? -0.5 : inset;
        const padR = e ? -0.5 : inset;
        const padT = n ? -0.5 : inset;
        const padB = s ? -0.5 : inset;

        const bx = x + padL;
        const by = y + padT;
        const bw = ts - padL - padR;
        const bh = ts - padT - padB;

        // Corner radii only on convex outer corners
        const rTL = !n && !w ? wallRadius : 0;
        const rTR = !n && !e ? wallRadius : 0;
        const rBR = !s && !e ? wallRadius : 0;
        const rBL = !s && !w ? wallRadius : 0;

        ctx.beginPath();
        ctx.moveTo(bx + rTL, by);
        ctx.lineTo(bx + bw - rTR, by);
        if (rTR > 0) ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + rTR);
        ctx.lineTo(bx + bw, by + bh - rBR);
        if (rBR > 0) ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - rBR, by + bh);
        ctx.lineTo(bx + rBL, by + bh);
        if (rBL > 0) ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - rBL);
        ctx.lineTo(bx, by + rTL);
        if (rTL > 0) ctx.quadraticCurveTo(bx, by, bx + rTL, by);
        ctx.closePath();

        ctx.fillStyle = theme.wallFill;
        ctx.fill();

        // Subtle recessed inner bevel facet for tactile arcade depth
        if (!n || !s || !w || !e) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
          ctx.fillRect(
            bx + (w ? 0 : ts * 0.14),
            by + (n ? 0 : ts * 0.14),
            Math.max(1, bw - (w ? 0 : ts * 0.14) - (e ? 0 : ts * 0.14)),
            Math.max(1, bh - (n ? 0 : ts * 0.14) - (s ? 0 : ts * 0.14)),
          );
        }
      }
    }

    // Pass C: crisp bright neon tube border + hairline white inner core
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = theme.wallStroke;
    ctx.lineWidth = Math.max(1.8, ts * 0.082);
    this.traceWallPerimeterEdges(ctx, maze, ts);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = Math.max(0.7, ts * 0.024);
    this.traceWallPerimeterEdges(ctx, maze, ts);
    ctx.stroke();
    ctx.restore();
  }

  private traceWallPerimeterEdges(
    ctx: CanvasRenderingContext2D,
    maze: MazeDefinition,
    ts: number,
  ): void {
    const { cols, rows, grid } = maze;
    const inset = ts * 0.04;
    ctx.beginPath();

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (grid[r][c] !== TILE.WALL) continue;
        const x = c * ts;
        const y = r * ts;

        if (!this.isWall(maze, c, r - 1)) {
          ctx.moveTo(x + (this.isWall(maze, c - 1, r) ? 0 : inset), y + inset);
          ctx.lineTo(x + ts - (this.isWall(maze, c + 1, r) ? 0 : inset), y + inset);
        }
        if (!this.isWall(maze, c, r + 1)) {
          ctx.moveTo(x + (this.isWall(maze, c - 1, r) ? 0 : inset), y + ts - inset);
          ctx.lineTo(x + ts - (this.isWall(maze, c + 1, r) ? 0 : inset), y + ts - inset);
        }
        if (!this.isWall(maze, c - 1, r)) {
          ctx.moveTo(x + inset, y + (this.isWall(maze, c, r - 1) ? 0 : inset));
          ctx.lineTo(x + inset, y + ts - (this.isWall(maze, c, r + 1) ? 0 : inset));
        }
        if (!this.isWall(maze, c + 1, r)) {
          ctx.moveTo(x + ts - inset, y + (this.isWall(maze, c, r - 1) ? 0 : inset));
          ctx.lineTo(x + ts - inset, y + ts - (this.isWall(maze, c, r + 1) ? 0 : inset));
        }
      }
    }
  }

  private drawWarpPortals(
    ctx: CanvasRenderingContext2D,
    maze: MazeDefinition,
    ts: number,
    time: number,
  ): void {
    const portalColor = maze.theme.accent;
    for (let i = 0; i < maze.warpRows.length; i++) {
      const row = maze.warpRows[i];
      const cy = (row + 0.5) * ts;
      const pulse = 0.72 + Math.sin(time * 5.2 + i * 1.4) * 0.28;

      for (const side of ['left', 'right'] as const) {
        const cx = side === 'left' ? ts * 0.08 : maze.cols * ts - ts * 0.08;
        const dir = side === 'left' ? 1 : -1;

        ctx.save();
        ctx.translate(cx, cy);

        // Glowing portal energy pool
        const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, ts * 0.62);
        grad.addColorStop(0, `rgba(255, 255, 255, ${(0.55 * pulse).toFixed(3)})`);
        grad.addColorStop(0.45, portalColor);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.globalAlpha = 0.45 * pulse;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, ts * 0.48, ts * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();

        // Crisp vertical portal rim ellipse
        ctx.globalAlpha = 0.92;
        ctx.strokeStyle = portalColor;
        ctx.lineWidth = Math.max(2, ts * 0.075);
        ctx.beginPath();
        ctx.ellipse(0, 0, ts * 0.14, ts * 0.42, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, ts * 0.028);
        ctx.beginPath();
        ctx.ellipse(0, 0, ts * 0.07, ts * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Animated scrolling chevron hints pointing into tunnel
        for (let ch = 0; ch < 2; ch++) {
          const ct = (time * 1.8 + ch * 0.5) % 1;
          const ox = dir * ts * (0.24 + ct * 0.36);
          ctx.globalAlpha = (1 - ct) * 0.85;
          ctx.strokeStyle = portalColor;
          ctx.lineWidth = Math.max(1.5, ts * 0.052);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(ox + dir * ts * 0.1, -ts * 0.18);
          ctx.lineTo(ox - dir * ts * 0.04, 0);
          ctx.lineTo(ox + dir * ts * 0.1, ts * 0.18);
          ctx.stroke();
        }

        ctx.restore();
      }
    }
  }

  private drawBackground(ctx: CanvasRenderingContext2D, state: RenderState): void {
    const w = this.viewWidth;
    const h = this.viewHeight;

    // Deep neon arcade backdrop
    const bgGrad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.36,
      Math.min(w, h) * 0.08,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78,
    );
    bgGrad.addColorStop(0, '#160e33');
    bgGrad.addColorStop(0.6, COLORS.bg);
    bgGrad.addColorStop(1, '#04020a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle animated outer neon grid lattice
    const gridStep = 36;
    const drift = (state.time * 8) % gridStep;
    ctx.strokeStyle = 'rgba(120, 96, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -gridStep + drift; x < w + gridStep; x += gridStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = -gridStep + drift; y < h + gridStep; y += gridStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  }

  private drawJoystickOverlay(ctx: CanvasRenderingContext2D, joy: JoystickVisual): void {
    if (!joy.active) return;

    const r = Math.max(28, joy.radius || 52);
    const ox = joy.originX;
    const oy = joy.originY;
    const knobX = joy.currentX;
    const knobY = joy.currentY;
    const knobR = r * 0.4;

    ctx.save();

    // Base translucent ring
    ctx.fillStyle = 'rgba(9, 6, 22, 0.36)';
    ctx.strokeStyle = 'rgba(56, 242, 255, 0.52)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ox, oy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle cardinal direction ticks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(a) * (r * 0.72), oy + Math.sin(a) * (r * 0.72));
      ctx.lineTo(ox + Math.cos(a) * (r * 0.88), oy + Math.sin(a) * (r * 0.88));
      ctx.stroke();
    }

    // Active directional tether line
    ctx.strokeStyle = 'rgba(255, 77, 157, 0.45)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(knobX, knobY);
    ctx.stroke();

    // Glowing thumb knob
    const kGrad = ctx.createRadialGradient(
      knobX - knobR * 0.25,
      knobY - knobR * 0.25,
      knobR * 0.1,
      knobX,
      knobY,
      knobR,
    );
    kGrad.addColorStop(0, 'rgba(200, 252, 255, 0.92)');
    kGrad.addColorStop(0.55, 'rgba(56, 242, 255, 0.68)');
    kGrad.addColorStop(1, 'rgba(255, 77, 157, 0.55)');
    ctx.fillStyle = kGrad;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(knobX, knobY, knobR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  /**
   * Renders the full game frame in clean depth order.
   */
  public render(state: RenderState): void {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. Atmospheric Neon Background
    this.drawBackground(ctx, state);

    const { maze, time } = state;
    const layout = this.computeLayout(maze);
    const ts = layout.tileSize;
    const glowMargin = Math.ceil(ts * 0.4);

    // 2. Maze World Transform (centered + camera shake)
    ctx.save();
    ctx.translate(layout.offsetX + state.shakeX, layout.offsetY + state.shakeY);

    // Static cached neon maze (floor + tiger house + connected neon walls)
    const cache = this.ensureMazeCache(maze, ts);
    ctx.drawImage(
      cache,
      -glowMargin,
      -glowMargin,
      maze.cols * ts + glowMargin * 2,
      maze.rows * ts + glowMargin * 2,
    );

    // 3. Animated Warp-Tunnel Portals
    this.drawWarpPortals(ctx, maze, ts, time);

    // 4. Power-Ups
    for (let i = 0; i < state.powerUps.length; i++) {
      drawPowerUp(ctx, state.powerUps[i], ts, time);
    }

    // 5. Spear Danger Cones (underneath characters for crisp silhouette legibility)
    for (let i = 0; i < state.androids.length; i++) {
      drawSpearDangerCone(ctx, state.androids[i], ts, time);
    }

    // 6. Androids (light y-sort for clean 3/4 overlapping)
    const sortedAndroids = [...state.androids].sort((a, b) => a.y - b.y);
    for (let i = 0; i < sortedAndroids.length; i++) {
      drawAndroid(ctx, sortedAndroids[i], ts, time);
    }

    // 7. Tigers (draw mountable tiger highlight & panic boost underneath rider)
    const sortedTigers = [...state.tigers].sort((a, b) => a.y - b.y);
    for (let i = 0; i < sortedTigers.length; i++) {
      const tiger = sortedTigers[i];
      drawTiger(ctx, tiger, ts, time, tiger.id === state.mountableTigerId);
    }

    // 8. Gabriel (drawn after tigers so riding pose sits cleanly on top!)
    drawGabriel(ctx, state.gabriel, ts, time);

    // 9. Particles
    drawParticles(ctx, state.particles, ts);

    // 10. Dramatic Cartoon Kiss Explosions
    drawKissEffects(ctx, state.kissEffects, ts);

    // 11. Floating Comic Texts
    drawFloatingTexts(ctx, state.floatingTexts, ts);

    ctx.restore();

    // 12. Optional brief countdown overlay (when engine sets countdownOverlay > 0)
    if (state.countdownOverlay > 0) {
      const digit = Math.ceil(state.countdownOverlay);
      const frac = state.countdownOverlay - Math.floor(state.countdownOverlay);
      const scale = 0.85 + (1 - frac) * 0.4;
      ctx.save();
      ctx.translate(this.viewWidth * 0.5, layout.offsetY + layout.mazeH * 0.48);
      ctx.scale(scale, scale);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(ts * 2.4)}px 'Trebuchet MS', system-ui, sans-serif`;
      ctx.lineWidth = Math.max(6, ts * 0.28);
      ctx.lineJoin = 'round';
      ctx.strokeStyle = COLORS.gabrielOutline;
      ctx.strokeText(String(digit), 0, 0);
      ctx.fillStyle = COLORS.gabrielGold;
      ctx.fillText(String(digit), 0, 0);
      ctx.restore();
    }

    // 13. Brief Screen Flash (on kiss combo / spear hit)
    if (state.flashColor && state.flashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.6, Math.max(0, state.flashAlpha));
      ctx.fillStyle = state.flashColor;
      ctx.fillRect(0, 0, this.viewWidth, this.viewHeight);
      ctx.restore();
    }

    // 14. Floating Joystick Overlay (only while active)
    this.drawJoystickOverlay(ctx, state.joystick);
  }
}
