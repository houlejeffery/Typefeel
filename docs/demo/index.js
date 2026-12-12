import { layouts } from './layouts.js';
import { models, soundEnabled, setSound, strike, halt } from './voice.js?v=2';
export { playHero } from './voice.js?v=2';

const sheet = new URL('./demo.css?v=2', import.meta.url).href;
const svg = (content) => `<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"
  aria-hidden="true" width="20" height="20" stroke="currentColor" stroke-width="1.8"
  stroke-linecap="round" stroke-linejoin="round" fill="none">${content}</svg>`;
const speaker = '<path d="M3 9h4l5-4v14l-5-4H3z"/>';
const soundOn = svg(speaker + '<path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>');
const soundOff = svg(speaker + '<path d="m16 10 5 5m0-5-5 5"/>');
const triangle = svg('<path d="M6.5 4.5 19 12 6.5 19.5Z" fill="currentColor"/>');
const stop = svg('<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>');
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
  <div class="tf-board" tabindex="0" role="group" aria-label="Interactive keyboard. Type to hear the current model. Press Escape to finish."></div>
  <div class="tf-caption"><span class="tf-spec"></span><button type="button" class="tf-size" aria-pressed="false">Full layout</button></div>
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
  const size = get('.tf-size');
  const caps = new Map();
  let column = 0;
  const aliases = new Map([
    ['Digit1','KeyL'],['Equal','Minus'],['Delete','Backspace'],['Numpad1','KeyL'],
    ['NumpadDecimal','Period'],['NumpadDivide','Slash'],['NumpadSubtract','Minus']
  ]);
  function resolveKey(code) {
    if (caps.has(code)) return code;
    if (code === 'NumpadEnter') return 'Enter';
    if (current.id === 'smith' && aliases.has(code)) return aliases.get(code);
    if (/^Numpad[0-9]$/.test(code)) return 'Digit' + code.at(-1);
    return code;
  }
  function escapement(code, roll = 'enter') {
    // Only the position of the carriage is kept. No typed characters are retained.
    if (code === 'Enter') column = 0;
    else if (code === 'Backspace') column = Math.max(0,column-1);
    else if (code === 'Tab') column = Math.min(60,column+5-column%5);
    else if (!/^(Shift|CapsLock|Margin)/.test(code)) column = Math.min(60,column+1);
    const carriage = get('.tf-carriage');
    carriage.style.setProperty('--travel', (1.02 - 2.04*column/60).toFixed(3)+'em');
    if (code === 'Enter') carriage.style.setProperty('--duration', roll === 'short' ? '155ms' : roll === 'long' ? '415ms' : '270ms');
    carriage.classList.toggle('tf-returning',code === 'Enter');
    if (!/^(Shift|Enter|Space|Backspace|Tab|Margin|CapsLock)/.test(code) &&
        !matchMedia('(prefers-reduced-motion:reduce)').matches) {
      get('.tf-guide').animate([{translate:'0 0'},{translate:'0 -0.14em',offset:.32},{translate:'0 0'}],{duration:105});
    }
  }
  const pressed = new Map();
  const pushedAt = new WeakMap();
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
    code = resolveKey(code);
    const key = caps.get(code);
    if (!key || (pressed.has(token) && !repeated)) return;
    pressed.set(token, key);
    if (document.activeElement === board) board.dataset.playing = '';
    key.classList.add('tf-depressed');
    pushedAt.set(key, performance.now());
    let stroke = code.endsWith('Enter') ? 'enter' : code === 'Space' ? 'space' : 'down';
    if (current.id === 'smith') {
      if (stroke === 'enter') stroke = column < 6 ? 'short' : column > 23 ? 'long' : 'enter';
      escapement(code,stroke);
      if (code.startsWith('Shift')) {
        board.classList.remove('tf-CapsLock');
        caps.get('CapsLock').setAttribute('aria-pressed','false');
      }
    }
    if (['NumLock','CapsLock','ScrollLock'].includes(code) && !repeated) {
      const enabled = board.classList.toggle('tf-'+code);
      key.setAttribute('aria-pressed',String(enabled));
    }
    sound(stroke,Number(key.dataset.pos));
  }
  function release(token) {
    const key = pressed.get(token);
    if (!key) return;
    pressed.delete(token);
    // A quick tap should still be visible. Never delay the key-up sound.
    const start = pushedAt.get(key);
    const lift = () => {
      if (start === pushedAt.get(key) && ![...pressed.values()].includes(key)) key.classList.remove('tf-depressed');
    };
    const wait = (key.classList.contains('tf-lever') ? 105 : 57) - (performance.now() - start);
    if (wait > 0) later(lift,wait);
    else lift();
    if (key.dataset.code !== 'Enter' || current.id !== 'smith') {
      sound('up', Number(key.dataset.pos));
    }
  }
  function reset() {
    timers.forEach(clearTimeout);
    timers.clear();
    board.querySelectorAll('.tf-depressed').forEach(key => key.classList.remove('tf-depressed'));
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
    const layout = layouts[model.id];
    board.classList.remove('tf-NumLock','tf-CapsLock','tf-ScrollLock');
    board.innerHTML = layout.body;
    board.setAttribute('aria-label', layout.name + '. Interactive keyboard. Type to hear the keys. Press Escape to finish.');
    caps.clear();
    for (const key of board.querySelectorAll('.tf-cap')) {
      caps.set(key.dataset.code,key);
      if (['NumLock','CapsLock','ScrollLock'].includes(key.dataset.code)) key.setAttribute('aria-pressed','false');
    }
    column = 0;
    get('.tf-spec').textContent = layout.name + ' · ' + layout.detail;
    panel.dataset.skin = model.id;
    desc.textContent = model.description;
    panel.querySelectorAll('[data-model]').forEach(button =>
      button.setAttribute('aria-pressed', String(button.dataset.model === current.id)));
  }
  choose(current);
  on(size, 'click', () => {
    const full = panel.classList.toggle('tf-full');
    size.setAttribute('aria-pressed',String(full));
    size.textContent = full ? 'Larger keys' : 'Full layout';
  });
  on(root, 'typefeel:preset', event => choose(models.find(m => m.name === event.detail)));
  on(get('.tf-presets'), 'click', event => {
    const button = event.target.closest('[data-model]');
    if (!button) return;
    choose(models.find(m => m.id === button.dataset.model));
    if (event.detail) board.focus({preventScroll:true});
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
    if (current.id === 'smith') escapement('Enter');
    [...[...'TYPEFEEL'].map(ch => 'Key' + ch), 'Enter'].forEach((code, i) => {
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
    delete board.dataset.playing;
    if (!mutedTip) tip.textContent = 'Click a key, then type on your keyboard.';
    if (!sampling) reset();
  });
  on(board, 'pointerdown', event => {
    const cap = event.target.closest('.tf-cap');
    if (event.button !== 0) return;
    if (!cap) { board.focus({preventScroll:true}); return; }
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
    if (event.isComposing || event.key === 'Tab') return;
    const modifier = /^(Control|Alt|Meta)/.test(event.code);
    if (!modifier && (event.metaKey || event.altKey || event.ctrlKey)) return;
    if (!caps.has(resolveKey(event.code))) return;
    if (event.target !== board && ['Space','Enter'].includes(event.code)) return;
    if (!modifier && !/^(F[0-9]|PrintScreen)/.test(event.code)) event.preventDefault();
    stopSample();
    press(event.code, event.code, event.code === 'Backspace' && event.repeat);
    // Some platforms only emit a CapsLock keydown when latching the key.
    if (event.code === 'CapsLock') later(() => release('CapsLock'),105);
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
