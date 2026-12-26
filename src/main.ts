import './styles.css';
import { SoundEngine } from './audio/synth';
import { GameEngine } from './engine/game';
import { InputManager } from './engine/input';
import { GameRenderer } from './render/renderer';
import type { ControlMode, GameMode, HudState, SoundEvent } from './types';
import { HudView } from './ui/hud';
import { ScreensView } from './ui/screens';

function getElement<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Erforderliches Element #${id} wurde nicht gefunden.`);
  }
  return el as T;
}

function bootstrap(): void {
  const appEl = getElement<HTMLDivElement>('app');
  const canvasEl = getElement<HTMLCanvasElement>('game-canvas');
  const hudEl = getElement<HTMLDivElement>('hud-layer');
  const overlayEl = getElement<HTMLDivElement>('overlay-layer');

  const sound = new SoundEngine();
  const input = new InputManager(canvasEl);
  const renderer = new GameRenderer(canvasEl);

  let hudView: HudView | null = null;
  let screensView: ScreensView | null = null;
  let lastPlaying: boolean | null = null;

  const syncUi = (hud: HudState): void => {
    const isPlaying = hud.screen === 'playing';
    if (isPlaying !== lastPlaying) {
      lastPlaying = isPlaying;
      appEl.dataset.screen = hud.screen;
      sound.setPlaying(isPlaying);
    } else if (appEl.dataset.screen !== hud.screen) {
      appEl.dataset.screen = hud.screen;
    }
    hudView?.update(hud);
    screensView?.update(hud);
  };

  const engine = new GameEngine({
    onSound: (event: SoundEvent) => {
      sound.play(event);
    },
    onHudChange: (hud: HudState) => {
      syncUi(hud);
    },
  });

  // Sync persisted settings between SoundEngine, InputManager and GameEngine
  const initialHud = engine.getHudState();
  input.setControlMode(initialHud.controlMode);
  sound.setMuted(initialHud.muted);
  sound.setMusicEnabled(initialHud.musicEnabled);

  const unlockAudio = (): void => {
    sound.unlock();
  };

  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('keydown', unlockAudio, { passive: true });

  const toggleMute = (): void => {
    unlockAudio();
    const nextMuted = !sound.isMuted();
    sound.setMuted(nextMuted);
    engine.setMuted(nextMuted);
    if (!nextMuted) {
      sound.play('uiClick');
    }
    syncUi(engine.getHudState());
  };

  const toggleMusic = (): void => {
    unlockAudio();
    const nextEnabled = !sound.isMusicEnabled();
    sound.setMusicEnabled(nextEnabled);
    engine.setMusicEnabled(nextEnabled);
    sound.play('uiClick');
    syncUi(engine.getHudState());
  };

  const setControlMode = (mode: ControlMode): void => {
    unlockAudio();
    sound.play('uiClick');
    input.setControlMode(mode);
    engine.setControlMode(mode);
    syncUi(engine.getHudState());
  };

  hudView = new HudView(hudEl, {
    onAction: () => {
      unlockAudio();
      input.triggerAction();
    },
    onPause: () => {
      unlockAudio();
      sound.play('uiClick');
      input.clearBuffer();
      engine.togglePause();
      syncUi(engine.getHudState());
    },
    onToggleMute: toggleMute,
    onToggleMusic: toggleMusic,
  });

  screensView = new ScreensView(overlayEl, {
    onStart: (mode: GameMode) => {
      unlockAudio();
      sound.play('uiClick');
      input.clearBuffer();
      engine.startGame(mode, 1);
      syncUi(engine.getHudState());
    },
    onResume: () => {
      unlockAudio();
      sound.play('uiClick');
      input.clearBuffer();
      engine.setPaused(false);
      syncUi(engine.getHudState());
    },
    onNextLevel: () => {
      unlockAudio();
      sound.play('uiClick');
      input.clearBuffer();
      engine.nextLevel();
      syncUi(engine.getHudState());
    },
    onRestart: () => {
      unlockAudio();
      sound.play('uiClick');
      input.clearBuffer();
      engine.restartLevel();
      syncUi(engine.getHudState());
    },
    onMainMenu: () => {
      unlockAudio();
      sound.play('uiClick');
      input.clearBuffer();
      engine.goToStart();
      syncUi(engine.getHudState());
    },
    onSetControlMode: setControlMode,
    onToggleMute: toggleMute,
    onToggleMusic: toggleMusic,
    onUiClick: () => {
      unlockAudio();
      sound.play('uiClick');
    },
  });

  const handleResize = (): void => {
    const rect = appEl.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width));
    const height = Math.max(1, Math.round(rect.height));
    renderer.resize(width, height);
  };

  handleResize();

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => {
      handleResize();
    });
    ro.observe(appEl);
  }
  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', handleResize);

  // Auto-pause when tab/app goes to background during active play
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && engine.getHudState().screen === 'playing') {
      input.clearBuffer();
      engine.setPaused(true);
      syncUi(engine.getHudState());
    }
  });

  // Initial UI sync
  syncUi(engine.getHudState());

  let lastFrameMs = performance.now();

  const frame = (nowMs: number): void => {
    const rawDt = Math.max(0, (nowMs - lastFrameMs) / 1000);
    lastFrameMs = nowMs;

    const snapshot = input.consumeSnapshot();
    engine.applyInput(snapshot);
    engine.step(rawDt);

    renderer.render(engine.getRenderState());
    syncUi(engine.getHudState());

    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
}

bootstrap();
