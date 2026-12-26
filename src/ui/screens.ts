import type { ControlMode, GameMode, HudState } from '../types';

export interface ScreenCallbacks {
  onStart: (mode: GameMode) => void;
  onResume: () => void;
  onNextLevel: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onSetControlMode: (mode: ControlMode) => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onUiClick: () => void;
}

const SVG_KISS_GUIDE = `
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M12 20.4l-1.2-1.1C6.2 15.1 3.2 12.4 3.2 8.9c0-2.6 2-4.6 4.6-4.6 1.5 0 2.9.7 3.9 1.8l.3.3.3-.3c1-1.1 2.4-1.8 3.9-1.8 2.6 0 4.6 2 4.6 4.6 0 3.5-3 6.2-7.6 10.4L12 20.4z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>
  <path d="M9 11.4c1.1 1.2 2 1.2 3 .1 1 1.1 1.9 1.1 3-.1" stroke="#ffc4e1" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

const SVG_TIGER_GUIDE = `
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M5.5 7.2l1.8-2.8 1.9 2.3h5.6l1.9-2.3 1.8 2.8c1.4 1.8 1.9 4.1 1.4 6.5-.6 2.8-3.4 5.1-7.9 5.1s-7.3-2.3-7.9-5.1c-.5-2.4 0-4.7 1.4-6.5z" fill="#ff8a24" fill-opacity="0.26" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M12.7 8.4l-2.6 4h2.5l-.8 3.4 2.8-4.2h-2.5l.6-3.2z" fill="currentColor"/>
</svg>`;

const SVG_SPEAR_GUIDE = `
<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
  <path d="M12 3l6.5 2.8v4.8c0 4.6-2.7 7.8-6.5 9.4-3.8-1.6-6.5-4.8-6.5-9.4V5.8L12 3z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M6 19L17.5 7.5" stroke="#ff4d9d" stroke-width="2" stroke-linecap="round"/>
  <path d="M15.2 6.8l3.1-.7-.7 3.1" stroke="#ff4d9d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const ICON_SOUND_ON = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M11 5L6 9H2v6h4l5 4V5z"/>
  <path d="M15.5 8.5a5 5 0 0 1 0 7"/>
  <path d="M18.8 5.8a9 9 0 0 1 0 12.4"/>
</svg>`;

const ICON_SOUND_OFF = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M11 5L6 9H2v6h4l5 4V5z"/>
  <line x1="22" y1="9" x2="16" y2="15"/>
  <line x1="16" y1="9" x2="22" y2="15"/>
</svg>`;

const ICON_MUSIC_ON = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M9 18V5l12-2v13"/>
  <circle cx="6" cy="18" r="3"/>
  <circle cx="18" cy="16" r="3"/>
</svg>`;

const ICON_MUSIC_OFF = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M9 18V5l12-2v13"/>
  <circle cx="6" cy="18" r="3"/>
  <circle cx="18" cy="16" r="3"/>
  <line x1="3" y1="3" x2="21" y2="21"/>
</svg>`;

const ICON_TROPHY = `
<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
  <path d="M7 4h10v2h3v2c0 2.5-1.7 4.4-4 4.8-.6 1.7-2 3-3.8 3.2V19h3.3v2h-7v-2h3.2v-3c-1.8-.2-3.2-1.5-3.8-3.2C5.7 12.4 4 10.5 4 8V6h3V4zm-1 4c0 1.4.8 2.4 2 2.8V8H6zm12 0h-2v2.8c1.2-.4 2-1.4 2-2.8z"/>
</svg>`;

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export class ScreensView {
  private readonly container: HTMLElement;
  private readonly callbacks: ScreenCallbacks;
  private selectedMode: GameMode = 'campaign';
  private lastRenderKey = '';

  constructor(container: HTMLElement, callbacks: ScreenCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.container.addEventListener('click', (e) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLButtonElement>('[data-action]');
      if (!btn) return;

      const action = btn.dataset.action;
      switch (action) {
        case 'select-mode': {
          const mode = btn.dataset.mode === 'endless' ? 'endless' : 'campaign';
          this.selectedMode = mode;
          this.callbacks.onUiClick();
          // Re-render cleanly using the last hud snapshot by forcing key update via event
          if (this.lastHud) {
            this.update(this.lastHud);
          }
          break;
        }
        case 'set-control': {
          const mode = btn.dataset.control as ControlMode;
          if (mode === 'both' || mode === 'joystick' || mode === 'swipe') {
            this.callbacks.onSetControlMode(mode);
          }
          break;
        }
        case 'start':
          this.callbacks.onStart(this.selectedMode);
          break;
        case 'resume':
          this.callbacks.onResume();
          break;
        case 'next-level':
          this.callbacks.onNextLevel();
          break;
        case 'restart':
          this.callbacks.onRestart();
          break;
        case 'main-menu':
          this.callbacks.onMainMenu();
          break;
        case 'toggle-mute':
          this.callbacks.onToggleMute();
          break;
        case 'toggle-music':
          this.callbacks.onToggleMusic();
          break;
      }
    });
  }

  private lastHud: HudState | null = null;

  public update(hud: HudState): void {
    const prevScreen = this.lastHud?.screen ?? null;
    this.lastHud = hud;

    // Sync selectedMode when returning to start screen
    if (hud.screen === 'start' && prevScreen !== 'start') {
      this.selectedMode = hud.mode;
    }

    if (hud.screen === 'playing') {
      if (this.lastRenderKey !== 'playing') {
        this.lastRenderKey = 'playing';
        this.container.classList.remove('has-overlay', 'is-start');
        this.container.innerHTML = '';
      }
      return;
    }

    const timeExpired = hud.timeLeft <= 0;
    const key = [
      hud.screen,
      hud.screen === 'start' ? this.selectedMode : hud.mode,
      hud.controlMode,
      hud.muted ? '1' : '0',
      hud.musicEnabled ? '1' : '0',
      hud.level,
      hud.levelName,
      hud.waveLabel,
      hud.score,
      hud.highScore,
      hud.isNewRecord ? '1' : '0',
      hud.maxCombo,
      hud.timeBonusEarned,
      timeExpired ? 'T' : 'H',
    ].join('|');

    if (key === this.lastRenderKey) {
      return;
    }
    this.lastRenderKey = key;

    this.container.classList.add('has-overlay');
    this.container.classList.toggle('is-start', hud.screen === 'start');

    switch (hud.screen) {
      case 'start':
        this.container.innerHTML = this.renderStart(hud);
        break;
      case 'paused':
        this.container.innerHTML = this.renderPaused(hud);
        break;
      case 'levelClear':
        this.container.innerHTML = this.renderLevelClear(hud);
        break;
      case 'gameOver':
        this.container.innerHTML = this.renderGameOver(hud, timeExpired);
        break;
    }
  }

  private renderControlSelector(current: ControlMode): string {
    const modes: Array<{ id: ControlMode; label: string; sub: string }> = [
      { id: 'both', label: 'KOMBI', sub: 'Pad + Swipe' },
      { id: 'joystick', label: 'JOYSTICK', sub: 'Frei ziehbar' },
      { id: 'swipe', label: 'SWIPE', sub: 'Wischen' },
    ];
    return `
      <div class="setting-block">
        <span class="setting-label">Steuerung</span>
        <div class="segmented segmented--3" role="group" aria-label="Steuerung wählen">
          ${modes
            .map(
              (m) => `
              <button
                type="button"
                class="seg-btn ${current === m.id ? 'is-active' : ''}"
                data-action="set-control"
                data-control="${m.id}"
                aria-pressed="${current === m.id ? 'true' : 'false'}"
              >
                <span>${m.label}</span>
                <small>${m.sub}</small>
              </button>`,
            )
            .join('')}
        </div>
      </div>
    `;
  }

  private renderStart(hud: HudState): string {
    return `
      <section class="screen-card screen-card--start" aria-label="Startbildschirm">
        <div class="screen-corner-actions">
          <button
            type="button"
            class="hud-icon-btn ${hud.muted ? 'is-off' : ''}"
            data-action="toggle-mute"
            aria-label="${hud.muted ? 'Ton einschalten' : 'Ton stummschalten'}"
            aria-pressed="${hud.muted ? 'true' : 'false'}"
          >
            ${hud.muted ? ICON_SOUND_OFF : ICON_SOUND_ON}
          </button>
          <button
            type="button"
            class="hud-icon-btn ${!hud.musicEnabled ? 'is-off' : ''}"
            data-action="toggle-music"
            aria-label="${hud.musicEnabled ? 'Musik ausschalten' : 'Musik einschalten'}"
            aria-pressed="${hud.musicEnabled ? 'true' : 'false'}"
          >
            ${hud.musicEnabled ? ICON_MUSIC_ON : ICON_MUSIC_OFF}
          </button>
        </div>

        <header class="brand-header">
          <h1 class="brand-title">NEON MAZE</h1>
          <p class="brand-subtitle">Gabriel &amp; The Android Chase</p>
        </header>

        <div class="guide-grid" aria-label="So geht's">
          <article class="guide-card">
            <div class="guide-icon guide-icon--kiss">${SVG_KISS_GUIDE}</div>
            <h2 class="guide-title">Kuss-Jagd</h2>
            <p class="guide-desc">Fang alle Androiden – im Herz-Moment doppelt!</p>
          </article>
          <article class="guide-card">
            <div class="guide-icon guide-icon--tiger">${SVG_TIGER_GUIDE}</div>
            <h2 class="guide-title">Tiger-Ritt</h2>
            <p class="guide-desc">Spring auf träge Wach-Tiger für Turbo-Boost</p>
          </article>
          <article class="guide-card">
            <div class="guide-icon guide-icon--spear">${SVG_SPEAR_GUIDE}</div>
            <h2 class="guide-title">Speer-Alarm</h2>
            <p class="guide-desc">Weich Speeren aus – oder nutze den Schild</p>
          </article>
        </div>

        <div class="setting-block">
          <span class="setting-label">Spielmodus</span>
          <div class="segmented segmented--2" role="group" aria-label="Spielmodus wählen">
            <button
              type="button"
              class="seg-btn ${this.selectedMode === 'campaign' ? 'is-active' : ''}"
              data-action="select-mode"
              data-mode="campaign"
              aria-pressed="${this.selectedMode === 'campaign' ? 'true' : 'false'}"
            >
              <span>KAMPAGNE</span>
              <small>3 Labyrinthe</small>
            </button>
            <button
              type="button"
              class="seg-btn ${this.selectedMode === 'endless' ? 'is-active' : ''}"
              data-action="select-mode"
              data-mode="endless"
              aria-pressed="${this.selectedMode === 'endless' ? 'true' : 'false'}"
            >
              <span>ENDLOS</span>
              <small>Welle um Welle</small>
            </button>
          </div>
        </div>

        ${this.renderControlSelector(hud.controlMode)}

        <div class="highscore-strip" aria-label="Bestwerte">
          <div class="stat-inline">
            <span class="stat-inline-label">Rekord</span>
            <span class="stat-inline-value tabular">${hud.highScore.toLocaleString('de-DE')}</span>
          </div>
          <div class="stat-inline">
            <span class="stat-inline-label">Beste Kombo</span>
            <span class="stat-inline-value tabular">x${Math.max(1, hud.maxCombo)}</span>
          </div>
        </div>

        <button type="button" class="btn-primary btn-primary--play" data-action="start">
          SPIELEN
        </button>
      </section>
    `;
  }

  private renderPaused(hud: HudState): string {
    const label = hud.mode === 'endless' ? `Welle ${hud.level}` : `Level ${hud.level}`;
    return `
      <section class="screen-card" aria-label="Pause">
        <header class="overlay-header">
          <span class="level-chip">${escapeHtml(label)} · ${escapeHtml(hud.levelName)}</span>
          <h2 class="overlay-title overlay-title--pause">PAUSE</h2>
          <p class="overlay-subtitle tabular">Punkte: ${hud.score.toLocaleString('de-DE')}</p>
        </header>

        ${this.renderControlSelector(hud.controlMode)}

        <div class="toggle-row">
          <button
            type="button"
            class="toggle-btn ${!hud.muted ? 'is-on' : 'is-off'}"
            data-action="toggle-mute"
            aria-pressed="${!hud.muted ? 'true' : 'false'}"
          >
            ${hud.muted ? ICON_SOUND_OFF : ICON_SOUND_ON}
            <span>${hud.muted ? 'Ton: Aus' : 'Ton: An'}</span>
          </button>
          <button
            type="button"
            class="toggle-btn ${hud.musicEnabled ? 'is-on' : 'is-off'}"
            data-action="toggle-music"
            aria-pressed="${hud.musicEnabled ? 'true' : 'false'}"
          >
            ${hud.musicEnabled ? ICON_MUSIC_ON : ICON_MUSIC_OFF}
            <span>${hud.musicEnabled ? 'Musik: An' : 'Musik: Aus'}</span>
          </button>
        </div>

        <div class="btn-stack">
          <button type="button" class="btn-primary" data-action="resume">WEITER</button>
          <button type="button" class="btn-secondary" data-action="restart">NEU STARTEN</button>
          <button type="button" class="btn-secondary" data-action="main-menu">HAUPTMENÜ</button>
        </div>
      </section>
    `;
  }

  private renderLevelClear(hud: HudState): string {
    const isEndless = hud.mode === 'endless';
    const heading = isEndless ? 'WELLE GESCHAFFT!' : 'LEVEL GESCHAFFT!';
    const nextLabel = isEndless ? 'NÄCHSTE WELLE' : 'NÄCHSTES LEVEL';

    return `
      <section class="screen-card screen-card--clear" aria-label="${heading}">
        <header class="overlay-header">
          <span class="level-chip">${escapeHtml(hud.waveLabel || `Level ${hud.level}`)}</span>
          <h2 class="overlay-title overlay-title--clear">${heading}</h2>
          <p class="overlay-subtitle">${escapeHtml(hud.levelName)}</p>
        </header>

        <div class="stats-grid">
          <div class="stat-box">
            <span class="stat-box-label">Punkte</span>
            <span class="stat-box-value tabular">${hud.score.toLocaleString('de-DE')}</span>
          </div>
          <div class="stat-box">
            <span class="stat-box-label">Zeitbonus</span>
            <span class="stat-box-value stat-box-value--gold tabular">+${hud.timeBonusEarned.toLocaleString('de-DE')}</span>
          </div>
          <div class="stat-box">
            <span class="stat-box-label">Beste Kombo</span>
            <span class="stat-box-value stat-box-value--pink tabular">x${Math.max(1, hud.maxCombo)}</span>
          </div>
        </div>

        <div class="btn-stack">
          <button type="button" class="btn-primary" data-action="next-level">${nextLabel}</button>
          <button type="button" class="btn-secondary" data-action="main-menu">HAUPTMENÜ</button>
        </div>
      </section>
    `;
  }

  private renderGameOver(hud: HudState, timeExpired: boolean): string {
    const reason = timeExpired
      ? 'Die Zeit ist abgelaufen – beim nächsten Lauf klappt’s!'
      : 'Von einem Speer erwischt – Kopf hoch und nochmal!';

    return `
      <section class="screen-card screen-card--gameover" aria-label="Game Over">
        <header class="overlay-header">
          ${hud.isNewRecord ? `<span class="record-badge">${ICON_TROPHY}NEUER REKORD!</span>` : ''}
          <h2 class="overlay-title overlay-title--gameover">GAME OVER</h2>
          <p class="overlay-subtitle">${reason}</p>
        </header>

        <div class="stats-grid">
          <div class="stat-box">
            <span class="stat-box-label">Endstand</span>
            <span class="stat-box-value tabular">${hud.score.toLocaleString('de-DE')}</span>
          </div>
          <div class="stat-box">
            <span class="stat-box-label">Rekord</span>
            <span class="stat-box-value stat-box-value--gold tabular">${hud.highScore.toLocaleString('de-DE')}</span>
          </div>
          <div class="stat-box">
            <span class="stat-box-label">Beste Kombo</span>
            <span class="stat-box-value stat-box-value--pink tabular">x${Math.max(1, hud.maxCombo)}</span>
          </div>
        </div>

        <div class="btn-stack">
          <button type="button" class="btn-primary" data-action="restart">NOCHMAL SPIELEN</button>
          <button type="button" class="btn-secondary" data-action="main-menu">HAUPTMENÜ</button>
        </div>
      </section>
    `;
  }
}
