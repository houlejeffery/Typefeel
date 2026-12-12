import { models, soundEnabled, setSound, strike, halt } from './voice.js';
export { playHero } from './voice.js';

const sheet = new URL('./demo.css', import.meta.url).href;
const svg = (content) => `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"
  aria-hidden="true" width="20" height="20" stroke="currentColor" stroke-width="1.8"
  stroke-linecap="round" stroke-linejoin="round" fill="none">${content}</svg>`;
const speaker = '<path d="M3 9h4l5-4v14l-5-4H3z"/>';
const soundOn = svg(speaker + '<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>');
const soundOff = svg(speaker + '<path d="m16 10 5 5m0-5-5 5"/>');
const triangle = svg('<path d="M6.5 4.5 19 12 6.5 19.5Z" fill="currentColor"/>');
const stop = svg('<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>');
const shapes = {
  Backspace: svg('<path d="M9 5h12v14H9l-7-7zm2 4 6 6m0-6-6 6"/>'),
  Enter: svg('<path d="M20 5v9H4m5-5-5 5 5 5"/>'),
  ShiftLeft: svg('<path d="M12 3 2 13h6v7h8v-7h6z"/>'),
  ShiftRight: svg('<path d="M12 3 2 13h6v7h8v-7h6z"/>'),
  CapsLock: svg('<path d="M12 3 2 13h6v3h8v-3h6zM8 20h8"/>'),
  Tab: svg('<path d="M4 12h14m-5-5 5 5-5 5m7-10v14"/>'),
  Space: svg('<path d="M2 10v4h20v-4"/>')
};

const letters = (row) => [...row].map(letter => ['Key' + letter, letter]);
const rows = [
  [['Backquote','~'], ...[...'1234567890'].map(n => ['Digit' + n, n]),
    ['Minus','−'], ['Equal','='], ['Backspace','Delete',2]],
  [['Tab','Tab',1.5], ...letters('QWERTYUIOP'), ['BracketLeft','['], ['BracketRight',']'], ['Backslash','\\',1.5]],
  [['CapsLock','Caps Lock',1.75], ...letters('ASDFGHJKL'), ['Semicolon',';'], ['Quote','’'], ['Enter','Return',2.25]],
  [['ShiftLeft','Shift',2.25], ...letters('ZXCVBNM'), ['Comma',','], ['Period','.'], ['Slash','/'], ['ShiftRight','Shift',2.75]],
  [['ControlLeft','ctrl',1.25], ['Fn','fn',1.25], ['AltLeft','opt',1.25], ['MetaLeft','cmd',1.25],
    ['Space','Space',5], ['MetaRight','cmd',1.25], ['AltRight','opt',1.25], ['ArrowLeft','←',1.25], ['ArrowRight','→',1.25]]
];
const compact = /^(Key[A-Z]|ShiftLeft|Comma|Period|Space|Enter|Backspace)$/;
const markup = rows.map((row, i) => {
  let x = 0;
  const caps = row.map(([code, label, width = 1]) => {
    const position = (x + width / 2) / 15;
    x += width;
    const classes = [
      'tf-cap', compact.test(code) ? '' : 'tf-wide', width >= 1.25 ? 'tf-mod' : '',
      code === 'Space' ? 'tf-space' : '', code === 'Enter' ? 'tf-return' : ''
    ];
    return `<button type="button" tabindex="-1" class="${classes.join(' ')}" data-code="${code}"
      data-pos="${position.toFixed(2)}" data-width="${width}" aria-label="${label}">
      <span>${shapes[code] || label}</span></button>`;
  }).join('');
  return `<div class="tf-row tf-row-${i}">${caps}</div>`;
}).join('');

function content() {
  return `<div class="tf-tools">
    <div class="tf-presets" role="group" aria-label="Keyboard sound">
      ${models.map((m, i) => `<button type="button" data-model="${m.id}" aria-pressed="${i === 0}">
        <i aria-hidden="true"></i><span>${m.name}</span></button>`).join('')}
    </div>
    <div class="tf-audio">
      <button type="button" class="tf-play">${triangle}Play sample</button>
      <button type="button" class="tf-sound" aria-label="Sound" aria-pressed="true">${soundOn}</button>
    </div>
  </div>
  <div class="tf-instructions">
    <span class="tf-tip">Click a key, then type on your keyboard.</span>
    <span class="tf-touch-tip">Tap a key to hear it.</span>
    <span class="tf-desc" role="status">${models[0].description}</span>
  </div>
  <div class="tf-board" tabindex="0" role="group" aria-label="Interactive keyboard. Type to hear the current model. Press Escape to finish.">
    <div class="tf-well">${markup}</div>
  </div>
  <div class="tf-note">Sound preview only. Haptic feedback requires the Typefeel Mac app.</div>`;
}

export function mountDemo(root) {
  if (!root) return;
  if (![...document.querySelectorAll('link[rel="stylesheet"]')].some(link => link.href === sheet)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = sheet;
    document.head.appendChild(link);
  }
  const panel = document.createElement('div');
  panel.className = 'tf-demo';
  panel.dataset.skin = 'ibm';
  panel.innerHTML = content();
  root.replaceChildren(panel);

  const get = selector => panel.querySelector(selector);
  const board = get('.tf-board');
  const tip = get('.tf-tip');
  const desc = get('.tf-desc');
  const play = get('.tf-play');
  const mute = get('.tf-sound');
  const caps = new Map([...panel.querySelectorAll('.tf-cap')].map(cap => [cap.dataset.code, cap]));
  const pressed = new Map();
  const events = new AbortController();
  const on = (el, type, fn) => el.addEventListener(type, fn, { signal: events.signal });
  const timers = new Set();
  let current = models[0];
  let sampling = false;
  let mutedTip = false;
  function later(fn, delay) {
    const timer = setTimeout(() => { timers.delete(timer); fn(); }, delay);
    timers.add(timer);
  }
  function sound(stroke, position) {
    if (!strike(current.id, stroke, position) && !mutedTip) {
      mutedTip = true;
      get('.tf-touch-tip').textContent = 'Sound is unavailable in this browser.';
      tip.textContent = 'Sound is unavailable in this browser.';
    }
  }
  function press(code, token, repeated = false) {
    const key = caps.get(code);
    if (!key || (pressed.has(token) && !repeated)) return;
    pressed.set(token, key);
    key.classList.add('tf-depressed');
    sound(code === 'Enter' ? 'enter' : code === 'Space' ? 'space' : 'down', Number(key.dataset.pos));
  }
  function release(token) {
    const key = pressed.get(token);
    if (!key) return;
    pressed.delete(token);
    if (![...pressed.values()].includes(key)) key.classList.remove('tf-depressed');
    if (key.dataset.code !== 'Enter' || current.id !== 'smith') {
      sound('up', Number(key.dataset.pos));
    }
  }
  function reset() {
    timers.forEach(clearTimeout);
    timers.clear();
    pressed.forEach(key => key.classList.remove('tf-depressed'));
    pressed.clear();
    if (sampling) play.innerHTML = triangle + 'Play sample';
    sampling = false;
    halt();
  }
  function stopSample() { if (sampling) reset(); }

  function choose(model) {
    if (!model) return;
    reset();
    current = model;
    panel.dataset.skin = model.id;
    desc.textContent = model.description;
    panel.querySelectorAll('[data-model]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.model === current.id)));
  }
  on(root, 'typefeel:preset', event => choose(models.find(m => m.name === event.detail)));
  on(get('.tf-presets'), 'click', event => {
    const button = event.target.closest('[data-model]');
    if (!button) return;
    choose(models.find(m => m.id === button.dataset.model));
    press('KeyT','preview');
    later(() => release('preview'), 95);
  });

  function showSound() {
    mute.innerHTML = soundEnabled() ? soundOn : soundOff;
    mute.setAttribute('aria-pressed', String(soundEnabled()));
    mute.title = soundEnabled() ? 'Mute sound' : 'Enable sound';
    play.title = soundEnabled() ? '' : 'Turn on sound to play a sample';
    play.disabled = !soundEnabled();
  }
  showSound();
  on(mute, 'click', () => {
    stopSample();
    setSound(!soundEnabled());
    showSound();
    if (soundEnabled()) sound('down', .5);
  });

  on(play, 'click', () => {
    if (sampling) return reset();
    reset();
    sampling = true;
    play.innerHTML = stop + 'Stop sample';
    const delays = [0, 143, 337, 472, 735, 914, 1014, 1240, 1530];
    [...letters('TYPEFEEL'), ['Enter']].forEach(([code], i) => {
      const token = 'sample-' + i;
      const playNote = () => press(code, token);
      // The first note must run inside the gesture for iOS audio.
      if (i === 0) playNote();
      else later(playNote, delays[i]);
      later(() => release(token), delays[i] + 78);
    });
    later(reset, 1990);
  });

  on(board, 'focusin', () => {
    if (!mutedTip) tip.textContent = 'Ready to type. Press Esc to finish.';
  });
  on(board, 'focusout', event => {
    if (board.contains(event.relatedTarget)) return;
    if (!mutedTip) tip.textContent = 'Click a key, then type on your keyboard.';
    if (!sampling) reset();
  });
  on(board, 'pointerdown', event => {
    const cap = event.target.closest('.tf-cap');
    if (!cap || event.button !== 0) return;
    event.preventDefault();
    stopSample();
    board.focus({ preventScroll: true });
    if (event.isTrusted) cap.setPointerCapture?.(event.pointerId);
    press(cap.dataset.code, event.pointerId);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    on(board, type, event => release(event.pointerId));
  }
  on(board, 'click', event => {
    // Assistive technologies can activate a button without a pointer event.
    const cap = event.target.closest('.tf-cap');
    if (!cap || event.detail) return;
    stopSample();
    const token = Symbol();
    press(cap.dataset.code, token);
    later(() => release(token), 85);
  });
  // Keystrokes are handled only within the focused keyboard. No global event
  // monitor, editable area, string of typed characters, or persistent storage.
  on(board, 'keydown', event => {
    if (event.key === 'Escape') { document.activeElement.blur(); return; }
    if (event.metaKey || event.altKey || event.ctrlKey || event.isComposing || event.key === 'Tab') return;
    if (!caps.has(event.code)) return;
    if (event.target !== board && ['Space','Enter'].includes(event.code)) return;
    event.preventDefault();
    stopSample();
    press(event.code, event.code, event.code === 'Backspace' && event.repeat);
  });
  on(board, 'keyup', event => release(event.code));
  on(window, 'blur', reset);
  on(document, 'visibilitychange', () => { if (document.hidden) reset(); });
  return () => {
    events.abort();
    reset();
    panel.remove();
  };
}
