// The screen: drill tabs, question display, keypad, timer, pause, menus, stats.
// Question content comes from generators.js; drawing from table.js and chips.js.

import { money } from './util.js';
import { MODES, KIND_LABEL, nextQuestion } from './generators.js';
import { tableSVG } from './table.js';
import { chipStacksSVG, breakdown, toStacks, TABLE_STACK, LOOK_TABLE } from './chips.js';
import { loadStats, recordAnswer, resetStats } from './stats.js';

// Keep in step with VERSION in sw.js (the tests check this).
export const VERSION = '2.2.0';

const $ = s => document.querySelector(s);
const TIMERS = [5, 10, 15, 20, 30, 0];   // 0 = off
const DRILL_ORDER = ['pot', 'call', 'size', 'odds', 'outs', 'chips'];

const ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a.5.5 0 0 0 .77.42l10-6.5a.5.5 0 0 0 0-.84l-10-6.5A.5.5 0 0 0 8 5.5z"/></svg>';

// localStorage can throw (private browsing, storage blocked); never let that break the app.
const store = {
  get(k){ try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch { /* ignore */ } }
};

const S = {
  mode: 'mix', q: null, input: '', done: false, result: null,
  timer: 10, start: 0, pausedAt: 0, pausedMs: 0, pauseReason: '', raf: 0,
  right: 0, total: 0, streak: 0, best: 0,
  showAmt: false, stats: loadStats()
};
{
  const b = parseInt(store.get('potdrill-best') || '0', 10); if (!isNaN(b)) S.best = b;
  const t = store.get('potdrill-timer'); if (t !== null && TIMERS.includes(+t)) S.timer = +t;
  S.showAmt = store.get('potdrill-amounts') === '1';
}

/* ---------- Rendering ---------- */

function renderModes(){
  $('#modes').innerHTML = MODES.map(m =>
    `<button class="mode" data-mode="${m.id}" aria-pressed="${S.mode === m.id}">${m.label}</button>`).join('');
}

function renderStats(){
  $('#score').textContent = `${S.right}/${S.total}`;
  $('#streak').textContent = S.streak;
  $('#best').textContent = S.best;
  $('#timerBtn').textContent = S.timer ? `Timer ${S.timer}s` : 'Timer off';
  $('#amtBtn').setAttribute('aria-pressed', String(S.showAmt));
}

function renderQuestion(){
  const q = S.q;
  const lines = q.lines.map(l => `<p class="line">${l.s ? `<b>${l.s}:</b> ` : ''}${S.showAmt ? l.ta : l.t}</p>`).join('');
  let html;
  if (q.table){
    // Question first (it says what to do, so no drill label), then the table as
    // big as the space allows; the narration underneath is backup.
    html = `<p class="q top">${q.q}</p>${tableSVG(q.table, S.showAmt)}${lines}`;
  } else {
    html = `<p class="kind">${KIND_LABEL[q.kind]}</p>` + lines + (q.stacks ? chipStacksSVG(q.stacks) : '') + `<p class="q">${q.q}</p>`;
  }
  html += '<div id="result"></div>';
  $('#felt').innerHTML = html;
  if (S.done) renderResult();
}

function renderResult(){
  const q = S.q, { correct, timedOut, secs } = S.result;
  const ans = q.unit === '$' ? money(q.answer) : `${q.answer}%`;
  let verdict;
  if (correct) verdict = `<p class="verdict ok">Correct in ${secs.toFixed(1)}s</p>`;
  else if (timedOut) verdict = `<p class="verdict no">Time. It’s ${ans}.</p>`;
  else verdict = `<p class="verdict no">Not quite. It’s ${ans}.</p>`;
  const close = correct && q.tol && Number(S.input) !== q.answer ? `<p class="tip">Close enough. Exact is ${ans}.</p>` : '';
  $('#result').innerHTML = `<div class="result">${verdict}<ol class="steps">${q.steps.map(s => `<li>${s}</li>`).join('')}</ol>${close}<p class="tip">${q.tip}</p></div>`;
}

function renderAnswer(){
  const q = S.q, a = $('#answer');
  const state = S.result ? (S.result.correct ? 'ok' : (S.input ? 'no' : '')) : '';
  a.className = 'answer' + (state ? ' ' + state : '');
  const val = S.input ? `<span class="val">${Number(S.input).toLocaleString('en-US')}</span>` : '<span class="val ph">?</span>';
  const caret = S.done ? '' : '<span class="caret" aria-hidden="true"></span>';
  a.innerHTML = q.unit === '$' ? `<span class="unit">$</span>${val}${caret}` : `${val}<span class="unit">%</span>${caret}`;
}

// The keys themselves are in index.html; only the Check / Next label changes.
function renderPad(){
  $('#goKey').textContent = S.done ? 'Next' : 'Check';
}

/* ---------- Timer and pause ---------- */

const limitFor = q => S.timer ? S.timer + (q.kind === 'pot' ? 5 : 0) : 0;   // counting a pot gets 5s extra

/** Seconds spent on this question, not counting time paused. */
function activeSecs(){
  const now = performance.now();
  return (now - S.start - S.pausedMs - (S.pausedAt ? now - S.pausedAt : 0)) / 1000;
}

function startClock(){
  S.start = performance.now(); S.pausedAt = 0; S.pausedMs = 0; S.pauseReason = '';
  $('#timefill').style.transform = 'scaleX(1)';
  $('#timefill').classList.remove('low');
  renderTimerUI();
  cancelAnimationFrame(S.raf);
  tick();
}

function tick(){
  if (S.done) return;
  const lim = limitFor(S.q);
  if (lim && !S.pausedAt){
    const frac = Math.max(0, 1 - activeSecs() / lim);
    const fill = $('#timefill');
    fill.style.transform = `scaleX(${frac})`;
    fill.classList.toggle('low', frac < .25);
    if (frac <= 0){ finish(false, true); return; }
  }
  S.raf = requestAnimationFrame(tick);
}

function renderTimerUI(){
  $('#timebar').style.visibility = S.timer ? 'visible' : 'hidden';
  $('#timebar').classList.toggle('paused', !!S.pausedAt);
  const btn = $('#pauseBtn');
  btn.hidden = !(S.timer && !S.done);
  const paused = !!S.pausedAt;
  btn.classList.toggle('on', paused);
  btn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
  btn.setAttribute('aria-label', paused ? 'Resume timer' : 'Pause timer');
}

/**
 * reason 'user' = the pause button; 'auto' = app went to the background or a sheet opened.
 * An automatic resume never undoes a pause the user chose.
 */
function pause(reason){
  if (S.done) return;
  if (S.pausedAt){ if (reason === 'user') S.pauseReason = 'user'; return; }
  S.pausedAt = performance.now(); S.pauseReason = reason;
  renderTimerUI();
}
function resume(reason){
  if (!S.pausedAt || (reason === 'auto' && S.pauseReason === 'user')) return;
  S.pausedMs += performance.now() - S.pausedAt; S.pausedAt = 0; S.pauseReason = '';
  renderTimerUI();
}
const togglePause = () => S.pausedAt ? resume('user') : pause('user');

/* ---------- Question flow ---------- */

/* ---------- Zoom: tap a pile on the table to see it big ---------- */

function openZoom(key){
  const t = S.q.table;
  const amount = key === 'pot' ? t.pot : t.bets[key];
  if (!amount) return;
  const who = key === 'pot' ? 'The pot' : (key === t.hero ? 'Your chips' : `${key}’s chips`);
  const z = $('#zoom');
  z.innerHTML = `<h3>${who}${S.showAmt ? ` · ${money(amount)}` : ''}</h3>` +
    chipStacksSVG(toStacks(breakdown(amount), TABLE_STACK), `${who}, zoomed in`, LOOK_TABLE) +
    '<p>Tap anywhere to go back</p>';
  z.hidden = false;
}
const closeZoom = () => { $('#zoom').hidden = true; };

function newQuestion(){
  closeZoom();
  S.q = nextQuestion(S.mode);
  S.input = ''; S.done = false; S.result = null;
  renderQuestion(); renderAnswer(); renderPad();
  $('#felt').scrollTop = 0;
  startClock();
}

function finish(correct, timedOut){
  if (S.done) return;
  const secs = activeSecs();
  S.done = true; S.pausedAt = 0;
  cancelAnimationFrame(S.raf);
  S.total++;
  if (correct){
    S.right++; S.streak++;
    if (S.streak > S.best){ S.best = S.streak; store.set('potdrill-best', String(S.best)); }
  } else S.streak = 0;
  recordAnswer(S.stats, S.q.kind, correct, secs);
  S.result = { correct, timedOut, secs };
  renderResult(); renderAnswer(); renderPad(); renderStats(); renderTimerUI();
  requestAnimationFrame(() => { const r = $('#result'); if (r) r.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
}

function press(k){
  if (k === 'go'){
    if (S.done){ newQuestion(); return; }
    if (!S.input) return;
    finish(Math.abs(Number(S.input) - S.q.answer) <= S.q.tol, false);
    return;
  }
  if (S.done) return;
  if (k === 'del') S.input = S.input.slice(0, -1);
  else if (S.input.length < 5) S.input = (S.input === '0' ? '' : S.input) + k;
  renderAnswer();
}

/* ---------- Timer menu ---------- */

const menuOpen = () => !$('#timerMenu').hidden;

function openTimerMenu(){
  const m = $('#timerMenu');
  m.innerHTML = TIMERS.map(t =>
    `<button data-t="${t}" aria-pressed="${S.timer === t}">${t ? t + 's' : 'Off'}</button>`).join('');
  m.hidden = false;
  $('#timerBtn').setAttribute('aria-expanded', 'true');
  m.querySelector('[aria-pressed="true"]')?.focus();
}
function closeTimerMenu(refocus){
  $('#timerMenu').hidden = true;
  $('#timerBtn').setAttribute('aria-expanded', 'false');
  if (refocus) $('#timerBtn').focus();
}

/* ---------- Sheets (Shortcuts, Stats) ---------- */

let openSheetEl = null, sheetOpener = null;

function openSheet(id, opener){
  if (id === 'statsSheet') renderStatsSheet();
  openSheetEl = $('#' + id); sheetOpener = opener;
  openSheetEl.classList.add('open');
  openSheetEl.querySelector('[data-close]').focus();
  pause('auto');
}
function closeSheet(){
  if (!openSheetEl) return;
  openSheetEl.classList.remove('open');
  openSheetEl = null;
  sheetOpener?.focus();
  resume('auto');
}

function renderStatsSheet(){
  const rows = DRILL_ORDER.map(k => {
    const r = S.stats[k];
    const label = MODES.find(m => m.id === k).label;
    if (!r || !r.n) return `<tr><td>${label}</td><td>0</td><td>–</td><td>–</td></tr>`;
    const pct = Math.round(r.right / r.n * 100);
    const avg = r.right ? (r.tSum / r.right).toFixed(1) + 's' : '–';
    return `<tr><td>${label}</td><td>${r.n}</td><td>${pct}%</td><td>${avg}</td></tr>`;
  }).join('');
  $('#statsBody').innerHTML =
    `<p>Best streak: <b>${S.best}</b></p>` +
    `<table class="ref num"><tr><th>Drill</th><th>Answered</th><th>Correct</th><th>Avg time</th></tr>${rows}</table>` +
    '<p class="small">Average time counts correct answers only, without paused time. Saved on this device only.</p>' +
    '<button class="pill danger" id="resetBtn">Reset stats</button>' +
    `<p class="small">Pot Drill ${VERSION}</p>`;
}

/* ---------- Wiring ---------- */

$('#pad').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) press(b.dataset.k); });

$('#modes').addEventListener('click', e => {
  const b = e.target.closest('[data-mode]'); if (!b) return;
  S.mode = b.dataset.mode; renderModes(); newQuestion();
});

$('#timerBtn').addEventListener('click', e => {
  e.stopPropagation();
  menuOpen() ? closeTimerMenu(false) : openTimerMenu();
});
$('#timerMenu').addEventListener('click', e => {
  const b = e.target.closest('[data-t]'); if (!b) return;
  S.timer = +b.dataset.t;
  store.set('potdrill-timer', String(S.timer));
  renderStats();
  closeTimerMenu(true);
  if (!S.done) startClock();   // a new setting starts the countdown over
});
document.addEventListener('click', e => {
  if (menuOpen() && !e.target.closest('.menuwrap')) closeTimerMenu(false);
});

$('#amtBtn').addEventListener('click', () => {
  S.showAmt = !S.showAmt;
  store.set('potdrill-amounts', S.showAmt ? '1' : '0');
  renderStats(); renderQuestion();
});

$('#pauseBtn').addEventListener('click', togglePause);

$('#felt').addEventListener('click', e => { const p = e.target.closest('[data-pile]'); if (p) openZoom(p.dataset.pile); });
$('#zoom').addEventListener('click', closeZoom);

$('#refBtn').addEventListener('click', e => openSheet('refSheet', e.currentTarget));
$('#statsBtn').addEventListener('click', e => openSheet('statsSheet', e.currentTarget));
document.querySelectorAll('.sheet').forEach(sh => {
  sh.addEventListener('click', e => { if (e.target === sh || e.target.closest('[data-close]')) closeSheet(); });
});

// Reset needs two taps, so a stray tap can't wipe the history.
$('#statsBody').addEventListener('click', e => {
  const b = e.target.closest('#resetBtn'); if (!b) return;
  if (!b.classList.contains('armed')){
    b.classList.add('armed'); b.textContent = 'Tap again to reset';
    setTimeout(() => { if (b.isConnected){ b.classList.remove('armed'); b.textContent = 'Reset stats'; } }, 4000);
    return;
  }
  resetStats(S.stats);
  renderStatsSheet();
});

document.addEventListener('keydown', e => {
  if (openSheetEl){ if (e.key === 'Escape') closeSheet(); return; }
  if (menuOpen()){ if (e.key === 'Escape') closeTimerMenu(true); return; }
  if (!$('#zoom').hidden && e.key === 'Escape'){ closeZoom(); return; }
  if (/^[0-9]$/.test(e.key)) press(e.key);
  else if (e.key === 'Backspace') press('del');
  else if (e.key === 'Enter'){ e.preventDefault(); press('go'); }
  else if ((e.key === 'p' || e.key === 'P') && S.timer && !S.done) togglePause();
});

// Switching apps or locking the phone pauses the clock; coming back resumes it.
document.addEventListener('visibilitychange', () => document.hidden ? pause('auto') : resume('auto'));

/* ---------- Fill the whole screen ---------- */
// Opened from the home screen, iPhone reports a viewport shorter than the screen
// (by the status bar), which left an empty band below the keypad. There, use the
// real screen height; in the browser, use the visible window.
function setAppHeight(){
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const portrait = innerHeight >= innerWidth;
  const screenH = portrait ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height);
  const h = standalone ? Math.max(screenH, innerHeight) : innerHeight;
  document.documentElement.style.setProperty('--app-h', h + 'px');
}
setAppHeight();
addEventListener('resize', setAppHeight);
addEventListener('orientationchange', () => setTimeout(setAppHeight, 300));

renderModes(); renderStats(); newQuestion();

// Offline support. On the live site (https) the service worker always runs.
// On this computer (localhost) it stays off unless the address ends in ?sw,
// because its saved copies would otherwise hide every edit while developing.
const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
if ('serviceWorker' in navigator && (location.protocol === 'https:' && !isLocal || isLocal && location.search.includes('sw'))){
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
