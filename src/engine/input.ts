import { JOYSTICK_MAX_RADIUS, SWIPE_THRESHOLD_PX } from '../constants';
import type { ControlMode, Direction, InputSnapshot, JoystickVisual } from '../types';
import { vecToDir } from './grid';

const JOYSTICK_DEADZONE = 10;

function keyCodeToDir(code: string): Direction {
  switch (code) {
    case 'ArrowUp':
    case 'KeyW':
      return 'up';
    case 'ArrowDown':
    case 'KeyS':
      return 'down';
    case 'ArrowLeft':
    case 'KeyA':
      return 'left';
    case 'ArrowRight':
    case 'KeyD':
      return 'right';
    default:
      return 'none';
  }
}

export class InputManager {
  private readonly canvas: HTMLCanvasElement;
  private controlMode: ControlMode;

  private readonly heldKeyDirs: Direction[] = [];
  private readonly heldKeyMap = new Map<string, Direction>();
  private queuedTapDir: Direction = 'none';

  private actionPressed = false;
  private pausePressed = false;

  private activePointerId: number | null = null;
  private pointerDir: Direction = 'none';
  private swipeAnchorX = 0;
  private swipeAnchorY = 0;

  private readonly joystick: JoystickVisual = {
    active: false,
    originX: 0,
    originY: 0,
    currentX: 0,
    currentY: 0,
    radius: JOYSTICK_MAX_RADIUS,
    dx: 0,
    dy: 0,
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    const dir = keyCodeToDir(e.code);
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (dir !== 'none') {
      if (!this.heldKeyMap.has(e.code)) {
        this.heldKeyMap.set(e.code, dir);
        this.heldKeyDirs.push(dir);
      }
      this.queuedTapDir = dir;
      return;
    }

    if (e.repeat) return;

    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.actionPressed = true;
      return;
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      this.pausePressed = true;
    }
  };

  private readonly handleKeyUp = (e: KeyboardEvent): void => {
    const dir = this.heldKeyMap.get(e.code);
    if (dir) {
      this.heldKeyMap.delete(e.code);
      const idx = this.heldKeyDirs.lastIndexOf(dir);
      if (idx !== -1) {
        this.heldKeyDirs.splice(idx, 1);
      }
    }
  };

  private readonly handlePointerDown = (e: PointerEvent): void => {
    // Only handle primary button for mouse pointers; ignore extra fingers while dragging.
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (this.activePointerId !== null) return;

    e.preventDefault();
    const pos = this.toCanvasCoords(e.clientX, e.clientY);
    this.activePointerId = e.pointerId;
    this.swipeAnchorX = pos.x;
    this.swipeAnchorY = pos.y;
    this.pointerDir = 'none';

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors in synthetic test environments.
    }

    if (this.controlMode === 'joystick' || this.controlMode === 'both') {
      this.joystick.active = true;
      this.joystick.originX = pos.x;
      this.joystick.originY = pos.y;
      this.joystick.currentX = pos.x;
      this.joystick.currentY = pos.y;
      this.joystick.radius = JOYSTICK_MAX_RADIUS;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
    } else {
      this.resetJoystickVisual();
    }
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    if (this.activePointerId === null || e.pointerId !== this.activePointerId) {
      return;
    }
    e.preventDefault();

    const pos = this.toCanvasCoords(e.clientX, e.clientY);
    let swipeTriggeredDir: Direction = 'none';

    // Continuous swipe detection: triggers without lifting finger.
    if (this.controlMode === 'swipe' || this.controlMode === 'both') {
      const sdx = pos.x - this.swipeAnchorX;
      const sdy = pos.y - this.swipeAnchorY;
      const sdist = Math.hypot(sdx, sdy);
      if (sdist >= SWIPE_THRESHOLD_PX) {
        swipeTriggeredDir = vecToDir(sdx, sdy);
        this.pointerDir = swipeTriggeredDir;
        this.queuedTapDir = swipeTriggeredDir;
        // Advance anchor so player can rapidly zig-zag in one drag.
        this.swipeAnchorX = pos.x;
        this.swipeAnchorY = pos.y;
      }
    }

    // Floating joystick vector update.
    if (this.controlMode === 'joystick' || this.controlMode === 'both') {
      const jdx = pos.x - this.joystick.originX;
      const jdy = pos.y - this.joystick.originY;
      const jdist = Math.hypot(jdx, jdy);
      const maxR = this.joystick.radius;

      if (jdist > maxR && jdist > 0) {
        const scale = maxR / jdist;
        this.joystick.currentX = this.joystick.originX + jdx * scale;
        this.joystick.currentY = this.joystick.originY + jdy * scale;
        this.joystick.dx = (jdx / jdist);
        this.joystick.dy = (jdy / jdist);
      } else {
        this.joystick.currentX = pos.x;
        this.joystick.currentY = pos.y;
        this.joystick.dx = maxR > 0 ? jdx / maxR : 0;
        this.joystick.dy = maxR > 0 ? jdy / maxR : 0;
      }

      if (this.controlMode === 'joystick' && jdist >= JOYSTICK_DEADZONE) {
        this.pointerDir = vecToDir(jdx, jdy);
      } else if (
        this.controlMode === 'both' &&
        swipeTriggeredDir === 'none' &&
        jdist >= JOYSTICK_DEADZONE &&
        this.pointerDir === 'none'
      ) {
        this.pointerDir = vecToDir(jdx, jdy);
      }
    }
  };

  private readonly handlePointerUp = (e: PointerEvent): void => {
    if (this.activePointerId === null || e.pointerId !== this.activePointerId) {
      return;
    }
    this.endPointer();
  };

  private readonly handleBlur = (): void => {
    this.clearBuffer();
    this.endPointer();
  };

  constructor(canvas: HTMLCanvasElement, initialMode: ControlMode = 'both') {
    this.canvas = canvas;
    this.controlMode = initialMode;
    this.canvas.style.touchAction = 'none';

    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown, {
      passive: false,
    });
    this.canvas.addEventListener('pointermove', this.handlePointerMove, {
      passive: false,
    });
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
  }

  public setControlMode(mode: ControlMode): void {
    this.controlMode = mode;
    if (mode === 'swipe') {
      this.resetJoystickVisual();
    } else if (this.activePointerId !== null) {
      this.joystick.active = true;
      this.joystick.originX = this.swipeAnchorX;
      this.joystick.originY = this.swipeAnchorY;
      this.joystick.currentX = this.swipeAnchorX;
      this.joystick.currentY = this.swipeAnchorY;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
    }
  }

  public getControlMode(): ControlMode {
    return this.controlMode;
  }

  public triggerAction(): void {
    this.actionPressed = true;
  }

  public triggerPause(): void {
    this.pausePressed = true;
  }

  public clearBuffer(): void {
    this.heldKeyMap.clear();
    this.heldKeyDirs.length = 0;
    this.queuedTapDir = 'none';
    this.pointerDir = 'none';
    this.actionPressed = false;
    this.pausePressed = false;
  }

  public consumeSnapshot(): InputSnapshot {
    let dir: Direction = 'none';
    if (this.pointerDir !== 'none') {
      dir = this.pointerDir;
    } else if (this.heldKeyDirs.length > 0) {
      dir = this.heldKeyDirs[this.heldKeyDirs.length - 1];
    } else if (this.queuedTapDir !== 'none') {
      dir = this.queuedTapDir;
    }

    // Consume single-shot inputs.
    this.queuedTapDir = 'none';
    const actionPressed = this.actionPressed;
    const pausePressed = this.pausePressed;
    this.actionPressed = false;
    this.pausePressed = false;

    return {
      dir,
      actionPressed,
      pausePressed,
      joystick: this.getJoystickVisual(),
    };
  }

  public getJoystickVisual(): JoystickVisual {
    return {
      active: this.joystick.active,
      originX: this.joystick.originX,
      originY: this.joystick.originY,
      currentX: this.joystick.currentX,
      currentY: this.joystick.currentY,
      radius: this.joystick.radius,
      dx: this.joystick.dx,
      dy: this.joystick.dy,
    };
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
  }

  private toCanvasCoords(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  private endPointer(): void {
    this.activePointerId = null;
    this.pointerDir = 'none';
    this.resetJoystickVisual();
  }

  private resetJoystickVisual(): void {
    this.joystick.active = false;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
    this.joystick.currentX = this.joystick.originX;
    this.joystick.currentY = this.joystick.originY;
  }
}
