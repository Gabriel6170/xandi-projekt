import type { HudState } from '../types';

export interface HudCallbacks {
  onAction: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
}

const ICON_HEART_FULL = `
<svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" fill="#ff4d9d" stroke="#ffc4e1" stroke-width="1.2"/>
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

const ICON_PAUSE = `
<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <rect x="6" y="4" width="4.5" height="16" rx="1.6"/>
  <rect x="13.5" y="4" width="4.5" height="16" rx="1.6"/>
</svg>`;

const ICON_ANDROID = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <rect x="5" y="7" width="14" height="12" rx="4" fill="rgba(41,242,255,0.2)"/>
  <line x1="8" y1="12" x2="16" y2="12" stroke="#29f2ff" stroke-width="2.4"/>
  <line x1="9" y1="3" x2="10.5" y2="7"/>
  <line x1="15" y1="3" x2="13.5" y2="7"/>
</svg>`;

const ICON_TIMER = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <circle cx="12" cy="13" r="8"/>
  <path d="M12 9v4l2.5 2"/>
  <path d="M9 2h6"/>
</svg>`;

const ICON_BOLT = `
<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z"/>
</svg>`;

const ICON_TIGER = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M5 7l2-3 2 2.5h6L17 4l2 3c1.5 2 2 4.5 1.5 7-.6 3-3.6 5.5-8.5 5.5S4.1 17 3.5 14C3 11.5 3.5 9 5 7z"/>
  <path d="M9 12.5h.01M15 12.5h.01"/>
  <path d="M12 14.5l-1.5 1.5h3L12 14.5z"/>
</svg>`;

const ICON_DISMOUNT = `
<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 5v11"/>
  <path d="M7 11l5 5 5-5"/>
  <path d="M5 20h14"/>
</svg>`;

const ICON_MAGNET = `
<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
  <path d="M12 20.5l-1.2-1.1C6.2 15.2 3 12.3 3 8.8 3 6.1 5.1 4 7.8 4c1.6 0 3.1.8 4.2 2 1.1-1.2 2.6-2 4.2-2C18.9 4 21 6.1 21 8.8c0 3.5-3.2 6.4-7.8 10.6L12 20.5z" fill="#ff4d9d"/>
</svg>`;

const ICON_SHIELD = `
<svg viewBox="0 0 24 24" fill="none" stroke="#29f2ff" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true">
  <path d="M12 3l7 3v5c0 5-3 8.4-7 10-4-1.6-7-5-7-10V6l7-3z" fill="rgba(41,242,255,0.22)"/>
</svg>`;

const ICON_TREAT = `
<svg viewBox="0 0 24 24" fill="#ffd166" aria-hidden="true">
  <path d="M12 2l2.7 5.8 6.3.7-4.7 4.4 1.3 6.2L12 16l-5.6 3.1 1.3-6.2L3 8.5l6.3-.7L12 2z"/>
</svg>`;

export class HudView {
  private readonly container: HTMLElement;
  private readonly callbacks: HudCallbacks;

  private readonly scoreEl: HTMLElement;
  private readonly comboEl: HTMLElement;
  private readonly waveEl: HTMLElement;
  private readonly remainingEl: HTMLElement;
  private readonly timerPillEl: HTMLElement;
  private readonly timerEl: HTMLElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly musicBtn: HTMLButtonElement;
  private readonly pauseBtn: HTMLButtonElement;
  private readonly heartsContainer: HTMLElement;
  private readonly heartEls: HTMLElement[] = [];
  private readonly magnetChip: HTMLElement;
  private readonly magnetFill: HTMLElement;
  private readonly shieldChip: HTMLElement;
  private readonly shieldFill: HTMLElement;
  private readonly treatChip: HTMLElement;
  private readonly treatFill: HTMLElement;
  private readonly boostPanel: HTMLElement;
  private readonly boostFill: HTMLElement;
  private readonly boostPctEl: HTMLElement;
  private readonly actionBtn: HTMLButtonElement;
  private readonly actionIconEl: HTMLElement;
  private readonly actionTextEl: HTMLElement;

  // Cached values to avoid redundant DOM writes at 60 FPS
  private lastVisible: boolean | null = null;
  private lastScore = -1;
  private lastCombo = -1;
  private lastWave = '';
  private lastRemaining = -1;
  private lastTotal = -1;
  private lastTimeSec = -1;
  private lastUrgent: boolean | null = null;
  private lastHearts = -1;
  private lastMaxHearts = -1;
  private lastMuted: boolean | null = null;
  private lastMusic: boolean | null = null;
  private lastMagnetOn: boolean | null = null;
  private lastMagnetRatio = -1;
  private lastShieldOn: boolean | null = null;
  private lastShieldRatio = -1;
  private lastTreatOn: boolean | null = null;
  private lastTreatRatio = -1;
  private lastRiding: boolean | null = null;
  private lastCanMount: boolean | null = null;
  private lastBoostRatio = -1;
  private lastBoostLow: boolean | null = null;

  constructor(container: HTMLElement, callbacks: HudCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.container.innerHTML = `
      <div class="hud-top">
        <div class="hud-row-main">
          <div class="hud-score-group">
            <div class="hud-pill hud-score-pill" aria-label="Punkte">
              <span class="hud-label">PKT</span>
              <span class="hud-score-value tabular" data-hud="score">0</span>
            </div>
            <div class="hud-combo-badge tabular" data-hud="combo" aria-live="polite">x2</div>
          </div>

          <div class="hud-center-group">
            <div class="hud-pill hud-meta-pill">
              <span class="hud-meta-wave tabular" data-hud="wave">L1</span>
              <span class="hud-meta-item tabular" aria-label="Verbleibende Androiden">
                ${ICON_ANDROID}
                <span data-hud="remaining">0/0</span>
              </span>
            </div>
            <div class="hud-pill hud-timer-pill tabular" data-hud="timer-pill" aria-label="Restzeit">
              ${ICON_TIMER}
              <span data-hud="timer">90</span>
            </div>
          </div>

          <div class="hud-actions-group">
            <button type="button" class="hud-icon-btn" data-hud="mute-btn" aria-label="Ton stummschalten"></button>
            <button type="button" class="hud-icon-btn" data-hud="music-btn" aria-label="Musik umschalten"></button>
            <button type="button" class="hud-icon-btn" data-hud="pause-btn" aria-label="Spiel pausieren">${ICON_PAUSE}</button>
          </div>
        </div>

        <div class="hud-row-sub">
          <div class="hud-hearts" data-hud="hearts" aria-label="Herzen"></div>
          <div class="hud-powerups">
            <div class="powerup-chip powerup-chip--magnet" data-hud="magnet-chip" hidden>
              ${ICON_MAGNET}
              <span>Magnet</span>
              <div class="powerup-bar"><div class="powerup-bar-fill" data-hud="magnet-fill"></div></div>
            </div>
            <div class="powerup-chip powerup-chip--shield" data-hud="shield-chip" hidden>
              ${ICON_SHIELD}
              <span>Schild</span>
              <div class="powerup-bar"><div class="powerup-bar-fill" data-hud="shield-fill"></div></div>
            </div>
            <div class="powerup-chip powerup-chip--treat" data-hud="treat-chip" hidden>
              ${ICON_TREAT}
              <span>Leckerli</span>
              <div class="powerup-bar"><div class="powerup-bar-fill" data-hud="treat-fill"></div></div>
            </div>
          </div>
        </div>
      </div>

      <div class="hud-bottom">
        <div class="hud-boost-panel" data-hud="boost-panel" aria-label="Tiger-Turbo-Boost">
          <div class="hud-boost-header">
            <span style="display:inline-flex;align-items:center;gap:4px;">${ICON_BOLT}Turbo-Boost</span>
            <span class="tabular" data-hud="boost-pct">100%</span>
          </div>
          <div class="hud-boost-track">
            <div class="hud-boost-fill" data-hud="boost-fill"></div>
          </div>
        </div>

        <button type="button" class="hud-action-btn" data-hud="action-btn" aria-label="Tiger-Aktion">
          <span data-hud="action-icon">${ICON_TIGER}</span>
          <span class="hud-action-text" data-hud="action-text">TIGER</span>
        </button>
      </div>
    `;

    this.scoreEl = this.mustQuery('[data-hud="score"]');
    this.comboEl = this.mustQuery('[data-hud="combo"]');
    this.waveEl = this.mustQuery('[data-hud="wave"]');
    this.remainingEl = this.mustQuery('[data-hud="remaining"]');
    this.timerPillEl = this.mustQuery('[data-hud="timer-pill"]');
    this.timerEl = this.mustQuery('[data-hud="timer"]');
    this.muteBtn = this.mustQuery<HTMLButtonElement>('[data-hud="mute-btn"]');
    this.musicBtn = this.mustQuery<HTMLButtonElement>('[data-hud="music-btn"]');
    this.pauseBtn = this.mustQuery<HTMLButtonElement>('[data-hud="pause-btn"]');
    this.heartsContainer = this.mustQuery('[data-hud="hearts"]');
    this.magnetChip = this.mustQuery('[data-hud="magnet-chip"]');
    this.magnetFill = this.mustQuery('[data-hud="magnet-fill"]');
    this.shieldChip = this.mustQuery('[data-hud="shield-chip"]');
    this.shieldFill = this.mustQuery('[data-hud="shield-fill"]');
    this.treatChip = this.mustQuery('[data-hud="treat-chip"]');
    this.treatFill = this.mustQuery('[data-hud="treat-fill"]');
    this.boostPanel = this.mustQuery('[data-hud="boost-panel"]');
    this.boostFill = this.mustQuery('[data-hud="boost-fill"]');
    this.boostPctEl = this.mustQuery('[data-hud="boost-pct"]');
    this.actionBtn = this.mustQuery<HTMLButtonElement>('[data-hud="action-btn"]');
    this.actionIconEl = this.mustQuery('[data-hud="action-icon"]');
    this.actionTextEl = this.mustQuery('[data-hud="action-text"]');

    this.bindEvents();
  }

  private mustQuery<T extends HTMLElement = HTMLElement>(selector: string): T {
    const el = this.container.querySelector<T>(selector);
    if (!el) {
      throw new Error(`HUD element missing: ${selector}`);
    }
    return el;
  }

  private bindEvents(): void {
    // Immediate zero-delay mobile tap handling on the Action button
    this.actionBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.callbacks.onAction();
    });
    // Support keyboard activation (Enter/Space) without double-firing on pointer clicks
    this.actionBtn.addEventListener('click', (e) => {
      if (e.detail === 0) {
        this.callbacks.onAction();
      }
    });

    const stopPointer = (e: Event): void => {
      e.stopPropagation();
    };

    this.muteBtn.addEventListener('pointerdown', stopPointer);
    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onToggleMute();
    });

    this.musicBtn.addEventListener('pointerdown', stopPointer);
    this.musicBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onToggleMusic();
    });

    this.pauseBtn.addEventListener('pointerdown', stopPointer);
    this.pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.callbacks.onPause();
    });
  }

  public update(hud: HudState): void {
    const visible = hud.screen === 'playing';
    if (visible !== this.lastVisible) {
      this.lastVisible = visible;
      this.container.dataset.visible = visible ? 'true' : 'false';
      this.container.setAttribute('aria-hidden', visible ? 'false' : 'true');
    }

    if (!visible) return;

    if (hud.score !== this.lastScore) {
      this.lastScore = hud.score;
      this.scoreEl.textContent = hud.score.toLocaleString('de-DE');
    }

    if (hud.combo !== this.lastCombo) {
      const increased = hud.combo > this.lastCombo && hud.combo >= 2;
      this.lastCombo = hud.combo;
      const active = hud.combo >= 2;
      this.comboEl.classList.toggle('is-active', active);
      if (active) {
        this.comboEl.textContent = `x${hud.combo}`;
      }
      if (increased) {
        this.comboEl.classList.remove('is-pop');
        // Restart pop animation cleanly on next frame
        void this.comboEl.offsetWidth;
        this.comboEl.classList.add('is-pop');
      }
    }

    const waveText = hud.waveLabel || (hud.mode === 'endless' ? `W${hud.level}` : `L${hud.level}`);
    if (waveText !== this.lastWave) {
      this.lastWave = waveText;
      this.waveEl.textContent = waveText;
    }

    if (hud.remainingAndroids !== this.lastRemaining || hud.totalAndroids !== this.lastTotal) {
      this.lastRemaining = hud.remainingAndroids;
      this.lastTotal = hud.totalAndroids;
      this.remainingEl.textContent = `${hud.remainingAndroids}/${hud.totalAndroids}`;
    }

    const timeSec = Math.max(0, Math.ceil(hud.timeLeft));
    if (timeSec !== this.lastTimeSec) {
      this.lastTimeSec = timeSec;
      this.timerEl.textContent = `${timeSec}s`;
    }

    const urgent = hud.timeLeft <= 15 && hud.timeLeft > 0;
    if (urgent !== this.lastUrgent) {
      this.lastUrgent = urgent;
      this.timerPillEl.classList.toggle('is-urgent', urgent);
    }

    if (hud.maxHearts !== this.lastMaxHearts) {
      this.lastMaxHearts = hud.maxHearts;
      this.heartsContainer.innerHTML = '';
      this.heartEls.length = 0;
      for (let i = 0; i < hud.maxHearts; i += 1) {
        const span = document.createElement('span');
        span.className = 'hud-heart';
        span.innerHTML = ICON_HEART_FULL;
        this.heartsContainer.appendChild(span);
        this.heartEls.push(span);
      }
      this.lastHearts = -1;
    }

    if (hud.hearts !== this.lastHearts) {
      this.lastHearts = hud.hearts;
      for (let i = 0; i < this.heartEls.length; i += 1) {
        this.heartEls[i].classList.toggle('is-empty', i >= hud.hearts);
      }
    }

    if (hud.muted !== this.lastMuted) {
      this.lastMuted = hud.muted;
      this.muteBtn.innerHTML = hud.muted ? ICON_SOUND_OFF : ICON_SOUND_ON;
      this.muteBtn.classList.toggle('is-off', hud.muted);
      this.muteBtn.setAttribute('aria-label', hud.muted ? 'Ton einschalten' : 'Ton stummschalten');
      this.muteBtn.setAttribute('aria-pressed', hud.muted ? 'true' : 'false');
    }

    if (hud.musicEnabled !== this.lastMusic) {
      this.lastMusic = hud.musicEnabled;
      this.musicBtn.innerHTML = hud.musicEnabled ? ICON_MUSIC_ON : ICON_MUSIC_OFF;
      this.musicBtn.classList.toggle('is-off', !hud.musicEnabled);
      this.musicBtn.setAttribute(
        'aria-label',
        hud.musicEnabled ? 'Musik ausschalten' : 'Musik einschalten',
      );
      this.musicBtn.setAttribute('aria-pressed', hud.musicEnabled ? 'true' : 'false');
    }

    this.updatePowerUp(
      hud.magnetRatio,
      this.magnetChip,
      this.magnetFill,
      this.lastMagnetOn,
      this.lastMagnetRatio,
      (on, r) => {
        this.lastMagnetOn = on;
        this.lastMagnetRatio = r;
      },
    );

    this.updatePowerUp(
      hud.shieldRatio,
      this.shieldChip,
      this.shieldFill,
      this.lastShieldOn,
      this.lastShieldRatio,
      (on, r) => {
        this.lastShieldOn = on;
        this.lastShieldRatio = r;
      },
    );

    this.updatePowerUp(
      hud.treatRatio,
      this.treatChip,
      this.treatFill,
      this.lastTreatOn,
      this.lastTreatRatio,
      (on, r) => {
        this.lastTreatOn = on;
        this.lastTreatRatio = r;
      },
    );

    // Riding Boost Bar & Action Button
    if (hud.riding !== this.lastRiding || hud.canMountTiger !== this.lastCanMount) {
      this.lastRiding = hud.riding;
      this.lastCanMount = hud.canMountTiger;

      this.boostPanel.classList.toggle('is-visible', hud.riding);
      this.actionBtn.classList.toggle('is-riding', hud.riding);
      this.actionBtn.classList.toggle('is-ready', !hud.riding && hud.canMountTiger);

      if (hud.riding) {
        this.actionIconEl.innerHTML = ICON_DISMOUNT;
        this.actionTextEl.textContent = 'ABSPRINGEN';
        this.actionBtn.setAttribute('aria-label', 'Vom Tiger abspringen');
      } else if (hud.canMountTiger) {
        this.actionIconEl.innerHTML = ICON_TIGER;
        this.actionTextEl.textContent = 'TIGER REITEN';
        this.actionBtn.setAttribute('aria-label', 'Auf den Tiger springen');
      } else {
        this.actionIconEl.innerHTML = ICON_TIGER;
        this.actionTextEl.textContent = 'TIGER';
        this.actionBtn.setAttribute('aria-label', 'Kein Tiger in Reichweite');
      }
    }

    if (hud.riding) {
      const clamped = Math.max(0, Math.min(1, hud.boostRatio));
      const quantized = Math.round(clamped * 100);
      if (quantized !== this.lastBoostRatio) {
        this.lastBoostRatio = quantized;
        this.boostFill.style.transform = `scaleX(${clamped.toFixed(3)})`;
        this.boostPctEl.textContent = `${quantized}%`;
      }
      const low = clamped <= 0.25;
      if (low !== this.lastBoostLow) {
        this.lastBoostLow = low;
        this.boostPanel.classList.toggle('is-low', low);
      }
    }
  }

  private updatePowerUp(
    ratio: number,
    chip: HTMLElement,
    fill: HTMLElement,
    prevOn: boolean | null,
    prevRatio: number,
    save: (on: boolean, r: number) => void,
  ): void {
    const on = ratio > 0.01;
    const clamped = Math.max(0, Math.min(1, ratio));
    const quantized = Math.round(clamped * 50);

    if (on !== prevOn) {
      chip.hidden = !on;
    }
    if (on && quantized !== prevRatio) {
      fill.style.transform = `scaleX(${clamped.toFixed(3)})`;
    }
    if (on !== prevOn || (on && quantized !== prevRatio)) {
      save(on, quantized);
    }
  }
}
