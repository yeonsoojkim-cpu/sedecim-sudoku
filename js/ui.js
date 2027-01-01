/* Page wiring: rendering, input, generation worker, timer, autosave. */
(function () {
  'use strict';

  const E = window.Sedecim;
  const { createGame, loadGame } = window.SedecimGame;
  const $ = (id) => document.getElementById(id);
  const SAVE_KEY = 'sedecim.save';
  const PREFS_KEY = 'sedecim.prefs';
  /* The daily has its own slot, so opening it never discards another game. */
  const DAILY_SAVE_KEY = 'sedecim.daily';
  const STATS_KEY = 'sedecim.streak';
  const D = window.SedecimDaily;
  const today = () => D.dateKey(new Date());
  const I = window.SedecimText;
  const t = I.t;

  const store = {
    get(key) {
      try {
        return JSON.parse(localStorage.getItem(key));
      } catch (err) {
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch (err) {
        /* private mode or full storage: play on without saving */
      }
    },
  };

  const prefs = Object.assign({ theme: null, level: 3, best: {} }, store.get(PREFS_KEY));
  let game = null;
  let selected = -1;
  let spotlight = 0; // symbol highlighted when no filled cell is selected
  let notesMode = false;
  let quick = !!prefs.quick; // pick a symbol first, then tap cells
  let armed = 0; // the symbol being placed in quick mode
  let autoArmed = false; // picked for the player: a tap on it must not switch it off
  let paused = false;
  let hint = null; // { chain, index }
  let wrong = new Set();
  let lastTick = 0;
  let byKeyboard = false; // the selection was last moved with the arrow keys
  let shownDay = today();

  /* ---------- board and keypad construction ---------- */
  const cells = [];
  const board = $('board');
  for (let i = 0; i < E.CELLS; i++) {
    const el = document.createElement('div');
    el.setAttribute('role', 'gridcell');
    el.dataset.i = i;
    const c = E.COL[i];
    const r = E.ROW[i];
    el.base = 'cell';
    if (((r >> 2) + (c >> 2)) % 2) el.base += ' alt';
    if (c === 15) el.base += ' edge-x';
    else if (c % 4 === 3) el.base += ' bx';
    if (r === 15) el.base += ' edge-y';
    else if (r % 4 === 3) el.base += ' by';
    board.appendChild(el);
    cells.push(el);
  }

  const keys = [];
  for (let v = 1; v <= 16; v++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = E.SYMBOLS[v - 1] + '<small></small>';
    b.addEventListener('click', () => {
      byKeyboard = false;
      enter(v, false);
    });
    $('keypad').appendChild(b);
    keys.push(b);
  }

  /* ---------- rendering ---------- */
  function marksHtml(mask, cut, key, hi) {
    let html = '<span class="' + (hi && mask ? 'marks focus' : 'marks') + '">';
    for (let d = 0; d < 16; d++) {
      const bit = 1 << d;
      if (!(mask & bit)) html += '<i></i>';
      else {
        const cls = cut & bit ? 'cut' : key & bit ? 'key' : hi === d + 1 ? 'hi' : '';
        html += '<i' + (cls ? ' class="' + cls + '"' : '') + '>' + E.SYMBOLS[d] + '</i>';
      }
    }
    return html + '</span>';
  }

  /* Candidates and highlights for the hint step being shown. */
  function hintOverlay() {
    if (!hint) return null;
    const state = E.stateFrom(game.values);
    for (let k = 0; k < hint.index; k++) E.applyStep(state, hint.chain[k]);
    const step = hint.chain[hint.index];
    const out = { marks: new Map(), pattern: new Set(step.cells), unit: new Set(), target: new Set(), cut: new Map(), key: 0 };
    for (const u of step.units) for (const i of E.UNITS[u]) out.unit.add(i);
    for (const d of step.digits) out.key |= 1 << d;
    for (const [i, d] of step.elims) {
      out.cut.set(i, (out.cut.get(i) || 0) | (1 << d));
      out.target.add(i);
    }
    for (const [i] of step.places) out.target.add(i);
    for (const i of [...out.pattern, ...out.target]) if (!state.val[i]) out.marks.set(i, state.cand[i]);
    return out;
  }

  function render() {
    if (!game) return;
    const conflicts = game.conflicts();
    const overlay = hintOverlay();
    const selValue = selected >= 0 ? game.values[selected] : 0;
    const match = (quick && armed) || selValue || spotlight;
    $('quick').setAttribute('aria-pressed', quick);
    /* Pencilling is tentative: no row, column or box tint, which reads like a placed symbol. */
    const pencilling = notesMode || (selected >= 0 && !selValue && game.notes[selected]);

    for (let i = 0; i < E.CELLS; i++) {
      const el = cells[i];
      const v = game.values[i];
      let cls = el.base;
      if (v) cls += game.puzzle[i] ? ' given' : ' entry';
      if (overlay) {
        if (overlay.pattern.has(i)) cls += ' pattern';
        else if (overlay.unit.has(i)) cls += ' unit';
        if (overlay.target.has(i)) cls += ' target';
      } else if (!pencilling && selected >= 0 && i !== selected && E.PEERS[selected].includes(i)) cls += ' peer';
      if (match && v === match) cls += ' same';
      if (i === selected) cls += ' selected';
      if (conflicts.has(i)) cls += ' conflict';
      if (wrong.has(i)) cls += ' wrong';
      if (el.className.includes(' flash')) cls += ' flash';
      if (el.className !== cls) el.className = cls;

      let html = v ? E.SYMBOLS[v - 1] : '';
      if (!v) {
        if (overlay && overlay.marks.has(i)) html = marksHtml(overlay.marks.get(i), overlay.cut.get(i) || 0, overlay.key, 0);
        else if (game.notes[i]) html = marksHtml(game.notes[i], 0, 0, match);
      }
      if (el.drawn !== html) {
        el.drawn = html;
        el.innerHTML = html;
      }
      el.setAttribute('aria-selected', i === selected);
    }

    const left = game.remaining();
    for (let v = 1; v <= 16; v++) {
      const b = keys[v - 1];
      const noted = notesMode && selected >= 0 && game.notes[selected] & (1 << (v - 1));
      b.className = (left[v] <= 0 ? 'complete ' : '') + ((quick && armed ? armed === v : noted || (!notesMode && match === v)) ? 'on' : '');
      b.lastChild.textContent = left[v] > 0 ? left[v] : '';
      b.setAttribute('aria-label', t('left', { symbol: E.SYMBOLS[v - 1], n: left[v] }));
    }
    $('keypad').classList.toggle('noting', notesMode);
    $('notes').setAttribute('aria-pressed', notesMode);
    $('undo').disabled = game.done || !game.undoStack.length;
    $('redo').disabled = game.done || !game.redoStack.length;
    for (const id of ['erase', 'notes', 'auto', 'wipe', 'check', 'hint', 'pause']) $(id).disabled = game.done;

    const filled = game.values.reduce((n, v) => n + (v ? 1 : 0), 0);
    $('filled').textContent = filled + ' / 256';
    $('filled-bar').style.width = (filled / 2.56) + '%';
    $('puzzle-label').textContent = game.daily
      ? t('dailyLabel', { date: game.daily, level: I.levelName(E.LEVELS[game.level]) })
      : I.levelName(E.LEVELS[game.level]) + ' · #' + game.number;
    renderInspector();
    renderTimer();
  }

  function renderInspector() {
    const box = $('inspect');
    if (quick && armed && selected < 0) {
      box.innerHTML = t('armed', { symbol: '<b>' + E.SYMBOLS[armed - 1] + '</b>' });
      return;
    }
    if (selected < 0) {
      box.textContent = t('selectCell');
      return;
    }
    let text = E.cellName(selected) + ' · ';
    const v = game.values[selected];
    if (v) text += t(game.puzzle[selected] ? 'given' : 'yours') + ' ' + '<b>' + E.SYMBOLS[v - 1] + '</b>';
    else if (game.notes[selected]) {
      const list = [];
      for (let d = 0; d < 16; d++) if (game.notes[selected] & (1 << d)) list.push(E.SYMBOLS[d]);
      text += t('notesWord') + ' <b>' + list.join(' ') + '</b>';
    } else text += t('empty');
    box.innerHTML = text;
  }

  const clock = (seconds) => {
    const s = Math.floor(seconds);
    const h = Math.floor(s / 3600);
    const mm = String(Math.floor(s / 60) % 60).padStart(2, '0');
    return (h ? h + ':' : '') + mm + ':' + String(s % 60).padStart(2, '0');
  };
  function renderTimer() {
    $('timer').textContent = clock(game ? game.elapsed : 0);
  }
  const say = (text) => {
    $('message').textContent = text;
  };

  /* ---------- timer and saving ---------- */
  const running = () => game && !game.done && !paused && !document.querySelector('dialog[open]');
  function tick() {
    const now = performance.now();
    if (running()) game.elapsed += (now - lastTick) / 1000;
    lastTick = now;
  }
  setInterval(() => {
    if (today() !== shownDay) newDay();
    const before = game ? Math.floor(game.elapsed) : 0;
    tick();
    if (game && Math.floor(game.elapsed) !== before) {
      renderTimer();
      if (Math.floor(game.elapsed) % 5 === 0) save();
    }
  }, 250);

  function save() {
    if (game) store.set(game.daily ? DAILY_SAVE_KEY : SAVE_KEY, game.serialize());
  }

  function setPaused(value) {
    if (!game || game.done) value = false;
    tick();
    paused = value;
    $('pause-cover').hidden = !paused;
    $('pause').textContent = paused ? '▶' : '❚❚';
    $('pause').setAttribute('aria-label', t(paused ? 'resume' : 'pause'));
    if (paused) {
      closeHint();
      save();
      $('resume').focus();
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      setPaused(true);
      save();
    } else if (today() !== shownDay) newDay();
  });
  window.addEventListener('pagehide', () => {
    tick();
    save();
  });

  /* ---------- moves ---------- */
  function playable() {
    return game && !game.done && !paused;
  }

  function after(changed) {
    if (!changed) return render();
    wrong = new Set();
    say('');
    save();
    render();
    if (game.done) win();
  }

  function enter(v, forceNote) {
    if (!game || paused) return;
    closeHint();
    /* Typing into a cell reached with the arrows (or Shift+symbol) enters it directly. */
    const typing = forceNote || (byKeyboard && selected >= 0 && !game.puzzle[selected]);
    if (quick && !typing) {
      armed = armed === v && !autoArmed ? 0 : v;
      autoArmed = false;
      selected = -1;
      spotlight = 0;
      return render();
    }
    put(v, forceNote);
  }
  function put(v, forceNote) {
    if (selected < 0 || game.puzzle[selected] || game.done) {
      spotlight = spotlight === v ? 0 : v;
      if (selected >= 0 && game.values[selected] !== spotlight) selected = -1;
      return render();
    }
    spotlight = 0;
    if (notesMode || forceNote) return after(game.toggleNote(selected, v));
    const before = E.UNITS.map(unitDone);
    const wasDone = symbolDone(v);
    const changed = game.setValue(selected, v);
    if (changed && !wasDone && symbolDone(v)) moveOn(v);
    after(changed);
    if (changed) E.UNITS.forEach((unit, u) => !before[u] && unitDone(unit) && flash(unit));
  }
  const unitDone = (unit) => unit.every((i) => game.values[i] === game.solution[i]);
  const symbolDone = (v) => game.solution.every((s, i) => s !== v || game.values[i] === v);
  /* A symbol is finished: pick the next one (after it, wrapping) that still has cells left. */
  function moveOn(v) {
    const left = game.remaining();
    for (let k = 1; k < 16; k++) {
      const next = ((v - 1 + k) % 16) + 1;
      if (left[next] <= 0) continue;
      if (quick && armed) {
        armed = next;
        autoArmed = true;
      }
      else spotlight = next;
      selected = -1;
      return;
    }
  }
  function flash(unit) {
    for (const i of unit) {
      cells[i].classList.add('flash');
      setTimeout(() => cells[i].classList.remove('flash'), 750);
    }
  }

  function erase() {
    if (!playable() || selected < 0) return;
    closeHint();
    after(game.erase(selected));
  }
  function history(direction) {
    if (!playable()) return;
    closeHint();
    const cell = direction === 'undo' ? game.undo() : game.redo();
    if (cell === null) return;
    selected = cell;
    after(true);
    reveal();
  }

  function select(i) {
    selected = i;
    spotlight = 0;
    render();
    reveal();
  }
  function reveal() {
    const scroller = $('board-scroll');
    if (selected < 0 || !scroller.classList.contains('zoomed')) return;
    const el = cells[selected];
    const pad = el.offsetWidth;
    scroller.scrollLeft = Math.min(Math.max(scroller.scrollLeft, el.offsetLeft + 2 * pad - scroller.clientWidth), el.offsetLeft - pad);
    scroller.scrollTop = Math.min(Math.max(scroller.scrollTop, el.offsetTop + 2 * pad - scroller.clientHeight), el.offsetTop - pad);
  }

  /* ---------- hints and checking ---------- */
  function showHint() {
    if (!playable()) return;
    if (hint) return closeHint(true);
    const mistakes = game.mistakes();
    if (mistakes.length) {
      wrong = new Set(mistakes);
      selected = mistakes[0];
      say(mistakes.length === 1
        ? t('oneWrongHint', { cell: E.cellName(mistakes[0]) })
        : t('manyWrongHint', { n: mistakes.length }));
      render();
      return reveal();
    }
    const chain = E.hintChain(game.values);
    if (!chain) return say(t('noStep'));
    game.hints++;
    hint = { chain, index: 0 };
    say('');
    showHintStep();
    save();
  }

  function showHintStep() {
    const step = hint.chain[hint.index];
    $('hint-panel').hidden = false;
    writeHint();
    $('hint-back').disabled = hint.index === 0;
    selected = -1;
    spotlight = 0;
    render();
    if ($('board-scroll').classList.contains('zoomed')) {
      selected = (step.places[0] || step.elims[0])[0];
      reveal();
      selected = -1;
    } else if (matchMedia('(orientation: portrait) and (max-width: 1100px), (max-width: 600px)').matches) {
      $('board-scroll').scrollIntoView({ block: 'nearest' });
    }
  }

  function writeHint() {
    const step = hint.chain[hint.index];
    $('hint-title').textContent = I.technique(E, step.tech);
    $('hint-count').textContent = t('step', { i: hint.index + 1, n: hint.chain.length });
    $('hint-text').textContent = I.describe(E, step);
    $('hint-next').textContent =
      hint.index === hint.chain.length - 1 ? t('place', { symbol: E.SYMBOLS[step.places[0][1]] }) : t('next');
  }

  function closeHint(redraw) {
    if (!hint) return;
    hint = null;
    $('hint-panel').hidden = true;
    if (redraw) render();
  }

  $('hint-next').addEventListener('click', () => {
    if (!hint) return;
    if (hint.index < hint.chain.length - 1) {
      hint.index++;
      return showHintStep();
    }
    const [cell, d] = hint.chain[hint.index].places[0];
    closeHint();
    selected = cell;
    const keep = notesMode;
    notesMode = false;
    put(d + 1, false);
    notesMode = keep;
    render();
    reveal();
  });
  $('hint-back').addEventListener('click', () => {
    if (hint && hint.index > 0) {
      hint.index--;
      showHintStep();
    }
  });
  $('hint-close').addEventListener('click', () => closeHint(true));

  function check() {
    if (!playable()) return;
    closeHint();
    wrong = new Set(game.mistakes());
    say(wrong.size === 1 ? t('wrongOne') : wrong.size ? t('wrongMany', { n: wrong.size }) : t('noMistakes'));
    render();
  }

  /* ---------- winning ---------- */
  function win() {
    setPaused(false);
    const key = game.level;
    const time = Math.round(game.elapsed);
    const previous = prefs.best[key];
    const record = !game.hints && (!previous || time < previous);
    if (record) prefs.best[key] = time;
    store.set(PREFS_KEY, prefs);
    $('win-text').textContent =
      t('win', { level: I.levelName(E.LEVELS[game.level]), number: game.number, time: clock(time) }) +
      (game.hints === 1 ? t('winHint') : game.hints ? t('winHints', { n: game.hints }) : t(record ? 'winBest' : 'winEnd'));
    finishDaily(time);
    $('win-dialog').returnValue = '';
    $('win-dialog').showModal();
    confetti();
  }
  $('win-dialog').addEventListener('close', () => {
    if ($('win-dialog').returnValue === 'new') openNewGame();
    if ($('win-dialog').returnValue === 'share') openDaily();
  });

  /* ---------- daily puzzle and streaks ---------- */
  const stats = () => D.sanitize(store.get(STATS_KEY));

  function finishDaily(time) {
    $('win-daily').hidden = !game.daily;
    $('win-share').hidden = true;
    if (!game.daily) return;
    const result = D.record(stats(), game.daily, today(), { time, hints: game.hints });
    if (result.counted) store.set(STATS_KEY, result.stats);
    $('win-daily').textContent = result.counted
      ? t('dailyDone', { n: D.summary(result.stats, today()).current })
      : t('dailyLate');
    $('win-share').hidden = !result.counted;
    renderBadge();
  }

  function renderBadge() {
    const s = D.summary(stats(), today());
    $('daily-count').textContent = s.current;
    $('daily').setAttribute('aria-label', t('daily') + ', ' + t('streakCurrent') + ' ' + s.current);
    $('daily').classList.toggle('done', !!s.today);
  }

  function savedDaily() {
    const saved = loadGame(E, store.get(DAILY_SAVE_KEY));
    if (!saved || !saved.daily || Number.isNaN(D.dayNumber(saved.daily))) return null;
    const want = D.spec(saved.daily);
    return saved.level === want.level && saved.number === want.number ? saved : null;
  }

  /* The game for a date: the one on screen or in the daily slot, if it is that date's. */
  function dailyGame(date) {
    if (game && game.daily === date) return game;
    const saved = savedDaily();
    return saved && saved.daily === date ? saved : null;
  }

  /* Yesterday's unfinished daily can still count if it is finished today. */
  function unfinishedYesterday() {
    const saved = dailyGame(D.addDays(today(), -1));
    return saved && !saved.done ? saved : null;
  }

  /* The date whose result the dialog can share: today's, or one just finished late. */
  function shareable() {
    const days = stats().days;
    if (days[today()]) return today();
    const yesterday = D.addDays(today(), -1);
    return days[yesterday] && game && game.daily === yesterday ? yesterday : null;
  }

  function shareText(date) {
    const entry = stats().days[date];
    const s = D.summary(stats(), today());
    const lines = [
      t('shareTitle', { date, level: I.levelName(E.LEVELS[D.spec(date).level]) }),
      t('shareSolved', { time: clock(entry.time) }) +
        (entry.hints === 1 ? t('shareHint') : entry.hints ? t('shareHints', { n: entry.hints }) : t('shareNoHints')),
      t('shareStreak', { n: s.current, best: s.best }),
    ];
    if (/^https?:$/.test(location.protocol)) lines.push(location.origin + location.pathname + '#daily');
    return lines.join('\n');
  }

  function renderDaily() {
    const date = today();
    const level = E.LEVELS[D.spec(date).level];
    const s = D.summary(stats(), date);
    const current = dailyGame(date);
    const late = unfinishedYesterday();

    $('daily-date').textContent = date + ' · ' + I.levelName(level);
    $('daily-current').textContent = s.current;
    $('daily-best').textContent = s.best;
    $('daily-total').textContent = s.total;
    $('daily-status').textContent = s.today
      ? t('dailySolved', { time: clock(s.today.time) })
      : current
        ? t('dailyProgress', { time: clock(current.elapsed) })
        : t('dailyNew');
    $('daily-play').textContent = t(s.today || (current && current.done) ? 'dailyView' : current ? 'dailyContinue' : 'dailyStart');
    $('daily-play').hidden = !!s.today && !current;
    $('daily-yesterday').hidden = !late;
    $('daily-replaces').hidden = !late || !!current;

    const shared = shareable();
    $('daily-share-box').hidden = !shared;
    if (shared) {
      const text = shareText(shared);
      $('daily-share-text').value = text;
      $('daily-share-text').rows = text.split('\n').length;
    }
    $('daily-back').hidden = !(game && game.daily && loadGame(E, store.get(SAVE_KEY)));
  }

  function openDaily() {
    closeHint(true);
    tick();
    save();
    if ($('new-dialog').open) $('new-dialog').close();
    $('daily-generating').hidden = true;
    $('daily-share-note').textContent = '';
    $('daily-play').disabled = false;
    renderDaily();
    if (!$('daily-dialog').open) $('daily-dialog').showModal();
    ($('daily-play').hidden ? $('daily-share') : $('daily-play')).focus();
  }

  async function playDaily() {
    const date = today();
    const saved = dailyGame(date);
    if (saved) {
      if (saved !== game) begin(saved);
      $('daily-dialog').close();
      return setHash();
    }
    const mine = ++request;
    const { level, number } = D.spec(date);
    $('daily-play').disabled = true;
    $('daily-generating').hidden = false;
    $('daily-gen-bar').style.width = '0';
    $('daily-gen-text').textContent = t('building');
    try {
      const data = await requestPuzzle(level, number, (p) => {
        $('daily-gen-bar').style.width = Math.round(p.fraction * 100) + '%';
        $('daily-gen-text').textContent = t('candidate', { n: p.attempt });
      });
      if (mine !== request) return;
      begin(createGame(E, Object.assign({ daily: date }, data)));
      $('daily-dialog').close();
      setHash();
    } catch (err) {
      if (mine === request) $('daily-gen-text').textContent = t('buildFailed');
    } finally {
      if (mine === request) $('daily-play').disabled = false;
    }
  }

  function playSaved(saved) {
    if (!saved) return;
    if (saved !== game) begin(saved);
    $('daily-dialog').close();
    setHash();
  }

  /* The calendar date changed while the page was open. */
  function newDay() {
    shownDay = today();
    renderBadge();
    if ($('daily-dialog').open) renderDaily();
    else if (game && game.daily && !game.done) say(t(D.countsOn(game.daily, shownDay) ? 'newDailyOpen' : 'dailyExpired'));
  }

  async function share() {
    const text = $('daily-share-text').value;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        return await navigator.share({ text });
      } catch (err) {
        if (err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      $('daily-share-note').textContent = t('copied');
    } catch (err) {
      $('daily-share-text').select();
      $('daily-share-note').textContent = t('copyManually');
    }
  }

  $('daily').addEventListener('click', openDaily);
  $('daily-from-new').addEventListener('click', openDaily);
  $('daily-play').addEventListener('click', playDaily);
  $('daily-yesterday').addEventListener('click', () => playSaved(unfinishedYesterday()));
  $('daily-back').addEventListener('click', () => playSaved(loadGame(E, store.get(SAVE_KEY))));
  $('daily-share').addEventListener('click', share);
  $('daily-dialog').addEventListener('close', () => {
    request++;
    stopWorker();
    lastTick = performance.now();
    if (!game) openNewGame();
  });

  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas = $('confetti');
    const ctx = canvas.getContext('2d');
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const colors = ['#6d5dfc', '#eab308', '#10b981', '#f43f5e', '#38bdf8'];
    const bits = Array.from({ length: 160 }, (_, k) => ({
      x: Math.random() * canvas.width,
      y: -Math.random() * canvas.height,
      vx: (Math.random() - 0.5) * 2,
      vy: 2 + Math.random() * 4,
      size: 5 + Math.random() * 7,
      spin: Math.random() * 6,
      color: colors[k % colors.length],
    }));
    const start = performance.now();
    (function frame(now) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (now - start > 4000) return;
      for (const b of bits) {
        b.x += b.vx;
        b.y += b.vy;
        b.spin += 0.1;
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.size, b.size * Math.abs(Math.cos(b.spin)));
      }
      requestAnimationFrame(frame);
    })(start);
  }

  /* ---------- generating puzzles ---------- */
  function workerMain() {
    /* runs inside the worker, after createEngine's source */
    const engine = createEngine();
    self.onmessage = (e) => {
      try {
        let sent = 0;
        const result = engine.generate(e.data.level, e.data.number, (p) => {
          const now = Date.now();
          if (now - sent > 60) {
            sent = now;
            self.postMessage({ progress: p });
          }
        });
        self.postMessage({ result });
      } catch (err) {
        self.postMessage({ error: String(err) });
      }
    };
  }

  let worker = null;
  function stopWorker() {
    if (worker) worker.terminate();
    worker = null;
  }
  /*
   * The worker is built from source text in a Blob so that it also works when the
   * page is opened from disk. If workers are unavailable, generate on the page.
   */
  function requestPuzzle(level, number, onProgress) {
    stopWorker();
    return new Promise((resolve, reject) => {
      const inPage = () => {
        stopWorker();
        setTimeout(() => {
          try {
            resolve(E.generate(level, number));
          } catch (err) {
            reject(err);
          }
        }, 50);
      };
      try {
        const source = window.createEngine.toString() + '\n(' + workerMain.toString() + ')();';
        const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        worker = new Worker(url);
        URL.revokeObjectURL(url);
      } catch (err) {
        return inPage();
      }
      worker.onmessage = (e) => {
        if (e.data.progress) return onProgress(e.data.progress);
        stopWorker();
        if (e.data.result) resolve(e.data.result);
        else reject(new Error(e.data.error));
      };
      worker.onerror = (e) => {
        e.preventDefault();
        inPage();
      };
      worker.postMessage({ level, number });
    });
  }

  let request = 0;
  async function startNewGame(level, number) {
    const mine = ++request;
    $('start').disabled = true;
    $('generating').hidden = false;
    $('gen-bar').style.width = '0';
    $('gen-text').textContent = t('building');
    try {
      const data = await requestPuzzle(level, number, (p) => {
        $('gen-bar').style.width = Math.round(p.fraction * 100) + '%';
        $('gen-text').textContent = t('candidate', { n: p.attempt });
      });
      if (mine !== request) return;
      begin(createGame(E, data));
      $('new-dialog').close();
      setHash();
    } catch (err) {
      if (mine === request) $('gen-text').textContent = t('buildFailed');
    } finally {
      if (mine === request) $('start').disabled = false;
    }
  }

  function begin(next) {
    game = next;
    selected = -1;
    armed = 0;
    spotlight = 0;
    wrong = new Set();
    notesMode = false;
    closeHint();
    setPaused(false);
    lastTick = performance.now();
    say('');
    prefs.active = game.daily ? 'daily' : 'free';
    store.set(PREFS_KEY, prefs);
    save();
    render();
  }

  /* The address bar carries the puzzle id, e.g. index.html#hard-42 */
  function setHash() {
    try {
      window.history.replaceState(null, '', '#' + (game.daily ? 'daily' : E.LEVELS[game.level].key + '-' + game.number));
    } catch (err) {
      /* some file:// setups refuse; the label still shows the number */
    }
  }
  function puzzleFromHash() {
    if (location.hash === '#daily') return { daily: true };
    const m = /^#([a-z]+)-(\d{1,9})$/.exec(location.hash);
    if (!m) return null;
    const level = E.LEVELS.findIndex((l) => l && l.key === m[1]);
    return level > 0 && Number(m[2]) > 0 ? { level, number: Number(m[2]) } : null;
  }

  /* ---------- new game dialog ---------- */
  for (const level of E.LEVELS.slice(1)) {
    const label = document.createElement('label');
    label.innerHTML =
      '<input type="radio" name="level" value="' + level.id + '"><b></b><span></span><em></em>';
    $('levels').appendChild(label);
  }

  function openNewGame(preset) {
    if (preset && preset.daily) preset = null;
    closeHint(true);
    const level = preset ? preset.level : prefs.level;
    for (const input of document.querySelectorAll('input[name=level]')) {
      input.checked = Number(input.value) === level;
      const best = prefs.best[input.value];
      input.parentNode.lastChild.textContent = best ? t('best', { time: clock(best) }) : '';
    }
    $('number').value = preset ? preset.number : '';
    $('generating').hidden = true;
    $('start').disabled = false;
    $('cancel-new').hidden = !game;
    tick();
    if (!$('new-dialog').open) $('new-dialog').showModal();
    document.querySelector('input[name=level]:checked').focus();
  }

  $('start').addEventListener('click', () => {
    const level = Number(document.querySelector('input[name=level]:checked').value);
    let number = Math.floor(Number($('number').value));
    if (!(number >= 1 && number <= 999999999)) number = 1 + Math.floor(Math.random() * 999999);
    prefs.level = level;
    store.set(PREFS_KEY, prefs);
    startNewGame(level, number);
  });
  $('number').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!$('start').disabled) $('start').click();
    }
  });
  $('new-dialog').addEventListener('cancel', (e) => {
    if (!game) e.preventDefault();
  });
  $('new-dialog').addEventListener('close', () => {
    if (!$('daily-dialog').open) {
      request++;
      stopWorker();
    }
    lastTick = performance.now();
  });
  $('help-dialog').addEventListener('close', () => {
    lastTick = performance.now();
  });

  /* ---------- controls ---------- */
  board.addEventListener('click', (e) => {
    const el = e.target.closest('.cell');
    if (!el || !game) return;
    closeHint();
    byKeyboard = false;
    const i = Number(el.dataset.i);
    select(i);
    if (!quick || !armed || !playable()) return;
    if (game.puzzle[i]) {
      armed = game.puzzle[i];
      return render();
    }
    autoArmed = false;
    put(armed, false);
    render();
  });
  $('quick').addEventListener('click', () => {
    quick = prefs.quick = !quick;
    store.set(PREFS_KEY, prefs);
    armed = 0;
    selected = -1;
    spotlight = 0;
    say(quick ? t('quickHint') : '');
    render();
    renderInspector();
  });
  $('new').addEventListener('click', () => openNewGame());
  $('help').addEventListener('click', () => {
    tick();
    $('help-dialog').showModal();
  });
  $('pause').addEventListener('click', () => setPaused(!paused));
  $('resume').addEventListener('click', () => setPaused(false));
  $('undo').addEventListener('click', () => history('undo'));
  $('redo').addEventListener('click', () => history('redo'));
  $('erase').addEventListener('click', erase);
  $('notes').addEventListener('click', () => {
    notesMode = !notesMode;
    render();
  });
  $('auto').addEventListener('click', () => {
    if (!playable()) return;
    closeHint();
    after(game.autoNotes());
  });
  $('wipe').addEventListener('click', () => {
    if (!playable()) return;
    closeHint();
    after(game.clearNotes());
  });
  $('check').addEventListener('click', check);
  $('hint').addEventListener('click', showHint);
  $('zoom').addEventListener('click', () => {
    const on = $('board-scroll').classList.toggle('zoomed');
    $('zoom').setAttribute('aria-pressed', on);
    $('zoom').textContent = t(on ? 'zoomOut' : 'zoomIn');
    reveal();
  });

  function applyTheme() {
    if (prefs.theme) document.documentElement.dataset.theme = prefs.theme;
  }
  $('theme').addEventListener('click', () => {
    const current = prefs.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    prefs.theme = current === 'dark' ? 'light' : 'dark';
    store.set(PREFS_KEY, prefs);
    applyTheme();
  });

  document.addEventListener('keydown', (e) => {
    if (!game || document.querySelector('dialog[open]')) return;
    const key = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey) {
      if (key === 'z') history(e.shiftKey ? 'redo' : 'undo');
      else if (key === 'y') history('redo');
      else return;
      return e.preventDefault();
    }
    if (e.altKey) return;
    if (key === 'p') return setPaused(!paused);
    if (paused) return;

    const move = { arrowleft: [0, -1], arrowright: [0, 1], arrowup: [-1, 0], arrowdown: [1, 0] }[key];
    if (move) {
      e.preventDefault();
      closeHint();
      byKeyboard = true;
      armed = 0;
      if (selected < 0) return select(0);
      const r = (E.ROW[selected] + move[0] + 16) % 16;
      const c = (E.COL[selected] + move[1] + 16) % 16;
      return select(r * 16 + c);
    }

    /* e.code first, so that Shift+1 still reads as 1 */
    const code = /^(?:Digit|Numpad|Key)([1-9A-G])$/.exec(e.code);
    const symbol = code && (!/^Key/.test(e.code) || /^[a-g]$/.test(key)) ? code[1] : key.toUpperCase();
    const d = symbol.length === 1 ? E.SYMBOLS.indexOf(symbol) : -1;
    if (d >= 0) {
      e.preventDefault();
      return enter(d + 1, e.shiftKey);
    }
    if (key === 'delete' || key === 'backspace' || key === '0') {
      e.preventDefault();
      erase();
    } else if (key === 'n') {
      notesMode = !notesMode;
      render();
    } else if (key === 'h') showHint();
    else if (key === 'escape') {
      closeHint();
      selected = -1;
      spotlight = 0;
      render();
    }
  });

  window.addEventListener('hashchange', () => {
    const wanted = puzzleFromHash();
    if (wanted) follow(wanted);
  });

  /* Act on the puzzle named in the address, unless it is already on screen. */
  function follow(wanted) {
    if (wanted.daily) {
      if (!(game && game.daily === today())) openDaily();
    } else if (!(game && !game.daily && game.level === wanted.level && game.number === wanted.number)) openNewGame(wanted);
  }

  /* ---------- language ---------- */
  function applyLanguage() {
    document.documentElement.lang = I.lang;
    document.title = t('title');
    const each = (attr, fn) => document.querySelectorAll('[' + attr + ']').forEach((el) => fn(el, t(el.getAttribute(attr))));
    each('data-i18n', (el, s) => (el.textContent = s));
    each('data-i18n-html', (el, s) => (el.innerHTML = s));
    each('data-i18n-title', (el, s) => (el.title = s));
    each('data-i18n-label', (el, s) => el.setAttribute('aria-label', s));
    each('data-i18n-placeholder', (el, s) => (el.placeholder = s));
    for (const input of document.querySelectorAll('input[name=level]')) {
      const level = E.LEVELS[input.value];
      const [, name, needs, best] = input.parentNode.childNodes;
      name.textContent = I.levelName(level);
      needs.textContent = I.levelNeeds(level);
      if (best.textContent) best.textContent = t('best', { time: clock(prefs.best[input.value]) });
    }
    const other = I.lang === 'ko' ? 'English' : '한국어';
    $('lang').textContent = I.lang === 'ko' ? 'EN' : '한';
    $('lang').title = other;
    $('lang').setAttribute('aria-label', other);
    $('lang-new').textContent = other;
    $('pause').setAttribute('aria-label', t(paused ? 'resume' : 'pause'));
    $('zoom').textContent = t($('board-scroll').classList.contains('zoomed') ? 'zoomOut' : 'zoomIn');
    $('puzzle-label').textContent = t('subtitle');
    say('');
    if (hint) writeHint();
    if (game) render();
    else renderInspector();
  }
  function toggleLanguage() {
    I.lang = prefs.lang = I.lang === 'ko' ? 'en' : 'ko';
    store.set(PREFS_KEY, prefs);
    const url = new URL(location.href);
    if (url.searchParams.has('lang')) {
      url.searchParams.delete('lang');
      try {
        window.history.replaceState(null, '', url.href);
      } catch (err) {
        /* some file:// setups refuse */
      }
    }
    applyLanguage();
    renderBadge();
    if ($('daily-dialog').open) renderDaily();
  }
  $('lang').addEventListener('click', toggleLanguage);
  $('lang-new').addEventListener('click', toggleLanguage);

  /* ---------- start ---------- */
  applyTheme();
  /* ?lang=ko wins, then the saved choice, then the browser's language */
  I.lang = new URLSearchParams(location.search).get('lang') || prefs.lang || (/^ko\b/i.test(navigator.language) ? 'ko' : 'en');
  applyLanguage();
  renderBadge();
  const wanted = puzzleFromHash();
  const free = loadGame(E, store.get(SAVE_KEY));
  const daily = savedDaily();
  const named = wanted && !wanted.daily && free && free.level === wanted.level && free.number === wanted.number;
  const saved = prefs.active === 'daily' && !named ? daily || free : free || daily;
  if (saved) {
    begin(saved);
    /* A finished or expired daily from an earlier day gives way to today's. */
    const stale = saved.daily && saved.daily !== today() && (saved.done || !D.countsOn(saved.daily, today()));
    if (wanted) follow(wanted);
    else if (stale) openDaily();
  } else if (wanted && wanted.daily) openDaily();
  else openNewGame(wanted);
})();
