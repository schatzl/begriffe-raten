import { CARDS } from './cards.js';

const BLOCKED = {};
for (const m in CARDS) BLOCKED[m] = new Map(CARDS[m].split('\n').map(l => { const [w, no] = l.split('|'); return [w, no.split(',')]; }));
const SECS = 60, $ = id => document.getElementById(id);
let mode = 'kids', deck = [], card = null, open = false, running = false, endAt = 0, tick = 0, good = 0, bad = 0, ctx = null, lock = null, armedAt = 0, rest = 0, paused = false;

const TINTS = { start: '#00a38c', kids: '#f5672d', adults: '#9775c8' };
const show = id => {
  document.body.className = id === 'home' ? 'start' : mode;
  document.querySelector('meta[name=theme-color]').content = TINTS[document.body.className];
  for (const s of ['home','play','end']) $(s).hidden = s !== id;
};

// Remembers cards already seen so that they do not return the same evening
const load = m => { try { return JSON.parse(localStorage.getItem('begriffe-raten:deck-' + m)) || []; } catch { return []; } };
const save = () => { try { localStorage.setItem('begriffe-raten:deck-' + mode, JSON.stringify(deck)); } catch {} };
function draw() {
  const all = BLOCKED[mode];
  deck = deck.filter(w => all.has(w));
  if (!deck.length) {
    deck = [...all.keys()];
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  }
  const w = deck.pop(); save();
  card = { word: w, no: all.get(w) };
}

function render() {
  $('acts').hidden = paused; $('held').hidden = !paused;
  $('stop').textContent = running ? 'Stopp' : 'Zurück';
  $('count').textContent = running || paused ? good + ' richtig' : '';
  $('face').hidden = !open; $('back').hidden = open;
  for (const b of ['bad','skip','good']) $(b).disabled = !open;
  if (!open) {
    $('bt').textContent = paused ? 'Angehalten' : running ? 'Verdeckt' : 'Karte aufdecken';
    $('bs').textContent = paused ? 'Antippen zum Weiterspielen' : running ? 'Antippen zum Aufdecken, die Zeit läuft' : 'Wer erklärt, nimmt das Handy. Mit dem Antippen läuft die Zeit.';
    return;
  }
  const w = $('word'); w.textContent = card.word;
  $('no').replaceChildren(...card.no.map(t => { const s = document.createElement('span'); s.textContent = t; return s; }));
  let size = 52; w.style.fontSize = size + 'px';
  const text = document.createRange(); text.selectNodeContents(w);
  while ((text.getBoundingClientRect().width > w.clientWidth - 28 || $('face').scrollHeight > $('face').clientHeight) && size > 18) w.style.fontSize = --size + 'px';
}

function clock() {
  const left = Math.max(0, endAt - Date.now());
  $('sec').textContent = Math.ceil(left / 1000);
  $('bar').style.transform = `scaleX(${left / SECS / 1000})`;
  $('play').classList.toggle('late', left <= 10000);
  if (running && !left) finish();
}

function wakeAudio() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // audible on iPhones in silent mode
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch {}
}
function strike(c) {
  // One gong stroke: inharmonic partials [ratio, level, seconds]; the upper ones swell late and fade early
  const out = c.createDynamicsCompressor(), t = c.currentTime + .03; out.connect(c.destination);
  for (const [ratio, level, len] of [[1, .3, 5], [1.006, .22, 5], [1.48, .22, 4.2], [2.02, .26, 3.8], [2.74, .2, 3], [3.41, .16, 2.4], [4.13, .12, 1.8], [5.43, .08, 1.2], [6.79, .05, .8]]) {
    const o = c.createOscillator(), g = c.createGain(), f = 176 * ratio;
    o.frequency.setValueAtTime(f * 1.012, t); o.frequency.exponentialRampToValueAtTime(f, t + .35);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(level, t + .008 + ratio * .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len);
  }
}
function gong() {
  try { navigator.vibrate?.(700); } catch {}
  if (ctx) strike(ctx);
}
async function stayAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch {} }
function stop() { running = false; clearInterval(tick); try { lock?.release(); } catch {} lock = null; }

function ready() {
  stop(); good = bad = 0; open = paused = false; draw(); show('play');
  endAt = Date.now() + SECS * 1000; clock(); render();
}
function choose(m) { mode = m; deck = load(m); wakeAudio(); ready(); }
function begin(ms = SECS * 1000) { running = true; endAt = Date.now() + ms; tick = setInterval(clock, 100); stayAwake(); }
function halt() {
  if (!running) { show('home'); return; }
  rest = endAt - Date.now(); if (rest <= 0) { finish(); return; }
  stop(); paused = true; open = false; armedAt = Date.now() + 500; render(); // ignores a double tap on Stopp
}
function finish() { gong(); result('Zeit abgelaufen'); }
function result(title) {
  stop(); paused = false; $('et').textContent = title;
  $('ng').textContent = good; $('nb').textContent = bad;
  $('last').textContent = 'Letzte Karte: ' + card.word;
  armedAt = Date.now() + 900; // ignores a tap meant for the card buttons
  show('end');
}

$('kids').onclick = () => choose('kids');
$('adults').onclick = () => choose('adults');
$('card').onclick = () => {
  if (paused && Date.now() <= armedAt) return;
  wakeAudio();
  if (paused) { paused = false; open = true; begin(rest); render(); return; }
  open = !open; if (!running) begin(); render();
};
const answer = f => () => { if (!running || !open) return; wakeAudio(); f(); draw(); render(); };
$('good').onclick = answer(() => good++);
$('bad').onclick = answer(() => bad++);
$('skip').onclick = answer(() => {});
$('stop').onclick = halt;
$('settle').onclick = () => { if (Date.now() > armedAt) result('Runde beendet'); };
$('abort').onclick = () => { if (Date.now() > armedAt) { paused = false; show('home'); } };
$('next').onclick = () => { if (Date.now() > armedAt) { wakeAudio(); ready(); } };
$('change').onclick = () => { if (Date.now() > armedAt) show('home'); };
addEventListener('resize', () => { if (!$('play').hidden) render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && running) { stayAwake(); clock(); } });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('service-worker.js').catch(() => {});
