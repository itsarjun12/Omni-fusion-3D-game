import './styles.css';
import { GameEngine } from './game/engine.js';
import { FORMS, ALIEN_ORDER } from './game/constants.js';
import { sound } from './game/audio.js';

const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const reticleEl = document.getElementById('reticle');
const titleOverlay = document.getElementById('title-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const watchWheel = document.getElementById('watch-wheel');
const wheelSlotsEl = document.getElementById('wheel-slots');
const watchStripEl = document.getElementById('watch-strip');
const transformFlash = document.getElementById('transform-flash');
const transformBanner = document.getElementById('transform-banner');

const formIconEl = document.getElementById('form-icon');
const formNameEl = document.getElementById('form-name');
const formSubEl = document.getElementById('form-sub');
const waveBadgeEl = document.getElementById('wave-badge');
const hpFillEl = document.getElementById('hp-fill');
const hpTextEl = document.getElementById('hp-text');
const flightPillEl = document.getElementById('flight-pill');
const comboBoxEl = document.getElementById('combo-box');
const comboNumEl = document.getElementById('combo-num');
const killsValEl = document.getElementById('kills-val');
const destrValEl = document.getElementById('destr-val');
const secondaryNameEl = document.getElementById('secondary-name');
const specialRingEl = document.getElementById('special-ring');
const specialCdTextEl = document.getElementById('special-cd-text');
const specialLabelEl = document.getElementById('special-label');

const RING_CIRC = 2 * Math.PI * 34;

let flashTimeout = null;
let bannerTimeout = null;

// Populate title preview chips
const titleFusions = document.getElementById('title-fusions');
ALIEN_ORDER.forEach((id) => {
  const f = FORMS[id];
  const chip = document.createElement('div');
  chip.className = 'preview-chip';
  chip.style.color = f.color;
  chip.innerHTML = `${f.iconSvg}<span>${f.name}</span>`;
  titleFusions.appendChild(chip);
});

const engine = new GameEngine(canvas, {
  onHudUpdate: (data) => updateHud(data),
  onWheelChange: (open, currentFormId) => {
    watchWheel.classList.toggle('hidden', !open);
    if (open) {
      document.querySelectorAll('.wheel-slot').forEach((el) => {
        el.classList.toggle('active', el.dataset.form === currentFormId);
      });
    }
  },
  onTransformFlash: (color, name) => {
    transformFlash.style.background = `radial-gradient(circle, rgba(255,255,255,0.95) 0%, #39ff14 55%, ${color} 100%)`;
    transformFlash.classList.add('active');
    clearTimeout(flashTimeout);
    flashTimeout = setTimeout(() => transformFlash.classList.remove('active'), 40);

    transformBanner.textContent = name;
    transformBanner.classList.add('show');
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(() => transformBanner.classList.remove('show'), 750);
  },
  onGameOver: ({ kills, destruction, wave }) => {
    document.getElementById('go-kills').textContent = kills;
    document.getElementById('go-destr').textContent = destruction;
    document.getElementById('go-wave').textContent = wave;
    gameoverOverlay.classList.remove('hidden');
    reticleEl.classList.add('hidden');
  }
});

// Build bottom-left quick slots (1-5 + Q human revert)
ALIEN_ORDER.forEach((id, idx) => {
  const f = FORMS[id];
  const btn = document.createElement('button');
  btn.className = 'quick-slot';
  btn.dataset.form = id;
  btn.style.color = f.color;
  btn.title = `${f.name} (${idx + 1})`;
  btn.innerHTML = `<span class="slot-key">${idx + 1}</span>${f.iconSvg}`;
  btn.addEventListener('click', () => {
    sound.unlock();
    engine.setForm(id);
  });
  watchStripEl.appendChild(btn);
});

const qBtn = document.createElement('button');
qBtn.className = 'quick-slot';
qBtn.dataset.form = 'human';
qBtn.style.color = '#39ff14';
qBtn.title = 'Revert to Human (Q / Tab)';
qBtn.innerHTML = `<span class="slot-key">Q</span>${FORMS.human.iconSvg}`;
qBtn.addEventListener('click', () => {
  sound.unlock();
  engine.revertHuman();
});
watchStripEl.appendChild(qBtn);

// Build radial holographic Watch Wheel slots
const wheelRadius = 152;
ALIEN_ORDER.forEach((id, idx) => {
  const f = FORMS[id];
  const angle = -Math.PI / 2 + (idx / ALIEN_ORDER.length) * Math.PI * 2;
  const x = 170 + Math.cos(angle) * wheelRadius;
  const y = 170 + Math.sin(angle) * wheelRadius;

  const slot = document.createElement('button');
  slot.className = 'wheel-slot';
  slot.dataset.form = id;
  slot.style.left = `${x}px`;
  slot.style.top = `${y}px`;
  slot.style.color = f.color;
  slot.innerHTML = `${f.iconSvg}<span>${idx + 1} · ${f.name}</span>`;
  slot.addEventListener('click', () => {
    sound.unlock();
    engine.setForm(id);
  });
  wheelSlotsEl.appendChild(slot);
});

document.getElementById('wheel-human-btn').addEventListener('click', () => {
  sound.unlock();
  engine.revertHuman();
});

document.getElementById('play-btn').addEventListener('click', () => {
  titleOverlay.classList.add('hidden');
  hudEl.classList.remove('hidden');
  reticleEl.classList.remove('hidden');
  engine.startGame();
});

document.getElementById('retry-btn').addEventListener('click', () => {
  gameoverOverlay.classList.add('hidden');
  reticleEl.classList.remove('hidden');
  engine.restartGame();
});

const muteBtn = document.getElementById('mute-btn');
muteBtn.addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  muteBtn.textContent = muted ? '🔇' : '🔊';
});

function updateHud({ formId, form, hp, maxHp, specialCd, specialMax, combo, destruction, kills, wave, flying }) {
  formIconEl.innerHTML = form.iconSvg;
  formIconEl.style.color = form.color;
  formIconEl.style.borderColor = form.color;
  formNameEl.textContent = form.name;
  formNameEl.style.color = form.color;
  formSubEl.textContent = form.subtitle;
  waveBadgeEl.textContent = `WAVE ${wave}`;

  const hpPct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  hpFillEl.style.width = `${hpPct}%`;
  hpFillEl.style.background = hpPct < 28
    ? 'linear-gradient(90deg, #dc2626, #f97316)'
    : 'linear-gradient(90deg, #22c55e, #39ff14)';
  hpTextEl.textContent = `${hp} / ${maxHp}`;

  flightPillEl.classList.toggle('hidden', !flying);

  if (combo >= 2) {
    comboBoxEl.classList.remove('hidden');
    comboNumEl.textContent = combo;
  } else {
    comboBoxEl.classList.add('hidden');
  }

  killsValEl.textContent = kills;
  destrValEl.textContent = destruction;

  secondaryNameEl.textContent = form.secondaryName;
  specialLabelEl.textContent = form.specialName;

  const cdRatio = specialMax > 0 ? Math.min(1, specialCd / specialMax) : 0;
  specialRingEl.style.strokeDashoffset = `${RING_CIRC * cdRatio}`;
  specialRingEl.style.stroke = specialCd > 0 ? '#facc15' : '#39ff14';
  specialCdTextEl.textContent = specialCd > 0 ? `${specialCd.toFixed(1)}s` : 'RDY';

  document.querySelectorAll('.quick-slot').forEach((el) => {
    el.classList.toggle('active', el.dataset.form === formId);
  });
}
