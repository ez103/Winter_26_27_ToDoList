(() => {
  'use strict';

  const START = new Date(2026, 11, 17);
  const END = new Date(2027, 0, 9);
  const COIN_TASK = 10;
  const COIN_CLEAR = 20;
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const PHASES = ['morning', 'afternoon', 'evening', 'night'];
  const PHASE_NAMES = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' };

  const svg = (d, extra = '') => `<svg viewBox="0 0 16 16" aria-hidden="true" ${extra}><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ICON = {
    plus: svg('M8 3.5v9M3.5 8h9'),
    x: svg('M4.5 4.5l7 7M11.5 4.5l-7 7'),
    next: svg('M3 8h9M8.5 4.5 12 8l-3.5 3.5'),
    check: svg('M3.5 8.5l3 3 6-7'),
    flake: svg('M8 1.8v12.4M2.6 4.9l10.8 6.2M2.6 11.1l10.8-6.2M6.3 2.8 8 4.3l1.7-1.5M6.3 13.2 8 11.7l1.7 1.5'),
    soundOn: svg('M2.5 6.2h2.3L8 3.5v9L4.8 9.8H2.5zM10.6 5.6a3.3 3.3 0 0 1 0 4.8M12.4 3.8a5.8 5.8 0 0 1 0 8.4'),
    soundOff: svg('M2.5 6.2h2.3L8 3.5v9L4.8 9.8H2.5zM10.5 6l3.5 4M14 6l-3.5 4'),
    morning: svg('M1.5 12.5h13M4.5 12.5a3.5 3.5 0 0 1 7 0M8 2.5v3M5.8 4.3 8 2.3l2.2 2M2.6 8.6l1.2.8M13.4 8.6l-1.2.8'),
    afternoon: svg('M8 5.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6zM8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1'),
    evening: svg('M1.5 12.5h13M4.5 12.5a3.5 3.5 0 0 1 7 0M8 2.3v3.2M5.8 3.5 8 5.5l2.2-2M2.6 8.6l1.2.8M13.4 8.6l-1.2.8'),
    expand: svg('M5 6l3-3 3 3M5 10l3 3 3-3'),
    collapse: svg('M5 3l3 3 3-3M5 13l3-3 3 3'),
    night: svg('M13 9.6A5.4 5.4 0 0 1 6.4 3a5.4 5.4 0 1 0 6.6 6.6z'),
  };

  const $ = (s, r = document) => r.querySelector(s);
  function h(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const pad = n => String(n).padStart(2, '0');
  const dkey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const todayKey = () => dkey(new Date());
  const START_KEY = dkey(START), END_KEY = dkey(END);
  const inRange = k => k >= START_KEY && k <= END_KEY;
  const label = k => { const d = fromKey(k); return `${MONTHS[d.getMonth()]} ${d.getDate()}`; };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const CID = uid();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  let state = null;
  let openAdd = null;

  /* ---------- persistence ---------- */

  function normalize(s) {
    s = s && typeof s === 'object' ? s : {};
    const days = {};
    if (s.days && typeof s.days === 'object') {
      for (const [k, list] of Object.entries(s.days)) {
        if (!Array.isArray(list)) continue;
        days[k] = list.filter(t => t && typeof t.title === 'string').map(t => ({
          id: String(t.id || uid()),
          title: t.title,
          progress: Math.max(0, Math.min(100, Math.round(Number(t.progress) || 0))),
        }));
      }
    }
    const num = v => (Number.isFinite(v) ? v : 0);
    return {
      version: 1,
      days,
      coins: num(s.coins),
      earned: num(s.earned),
      owned: Array.isArray(s.owned) ? s.owned : [],
      sound: s.sound !== false,
    };
  }

  async function load() {
    try {
      const r = await fetch('api/state');
      state = normalize(await r.json());
    } catch {
      state = normalize(null);
      toast('Couldn’t load saved tasks');
    }
    syncCoins();
  }

  let saveTimer = null, inflight = false, dirty = false, errorShown = false;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 200);
  }
  async function flush() {
    saveTimer = null;
    if (inflight) { dirty = true; return; }
    inflight = true;
    dirty = false;
    const body = JSON.stringify(state);
    try {
      const r = await fetch('api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: body.length < 60000,
      });
      if (!r.ok) throw new Error(r.status);
      errorShown = false;
    } catch {
      if (!errorShown) toast('Not saved. Is the app still running?', null, 6000);
      errorShown = true;
    } finally {
      inflight = false;
      if (dirty) flush();
    }
  }

  function ping() { fetch(`api/ping?c=${CID}`).catch(() => {}); }

  addEventListener('pagehide', () => {
    if (state && (saveTimer || dirty)) {
      navigator.sendBeacon('api/state', new Blob([JSON.stringify(state)], { type: 'application/json' }));
    }
    navigator.sendBeacon(`api/bye?c=${CID}`, '');
  });

  /* ---------- calendar ---------- */

  const grid = $('#grid');
  const cellFor = k => grid.querySelector(`.day[data-key="${k}"]`);
  const tasksOf = k => state.days[k] || [];

  /* One week can be expanded to show every task; the others shrink. */
  let weekCount = 0;
  let expanded = (() => {
    try { const v = localStorage.getItem('wb-expanded'); return v === null ? null : Number(v); } catch { return null; }
  })();

  function buildGrid() {
    grid.replaceChildren();
    const first = addDays(START, -START.getDay());
    const last = addDays(END, 6 - END.getDay());
    let w = 0;
    for (let d = first; d <= last; d = addDays(d, 1)) {
      if (d.getDay() === 0) grid.append(weekToggle(w));
      const cell = h('section', 'day');
      cell.dataset.key = dkey(d);
      cell.dataset.week = w;
      grid.append(cell);
      renderDay(dkey(d));
      if (d.getDay() === 6) w++;
    }
    weekCount = w;
    if (expanded != null && !(expanded >= 0 && expanded < weekCount)) expanded = null;
    applyExpanded();
  }

  function weekToggle(w) {
    const b = h('button', 'week-toggle');
    b.type = 'button';
    b.dataset.week = w;
    b.addEventListener('click', () => setExpanded(expanded === w ? null : w));
    return b;
  }

  function setExpanded(w) {
    expanded = w;
    try { w == null ? localStorage.removeItem('wb-expanded') : localStorage.setItem('wb-expanded', String(w)); } catch { /* ignore */ }
    applyExpanded();
    if (w != null) {
      const first = grid.querySelector(`.day[data-week="${w}"]`);
      requestAnimationFrame(() => first && first.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' }));
    }
  }

  function applyExpanded() {
    const rows = [];
    for (let i = 0; i < weekCount; i++) {
      rows.push(i === expanded ? 'max-content' : expanded == null ? 'minmax(0, 1fr)' : 'minmax(84px, 1fr)');
    }
    grid.style.gridTemplateRows = rows.join(' ');
    grid.classList.toggle('has-expanded', expanded != null);
    for (const b of grid.querySelectorAll('.week-toggle')) {
      const on = Number(b.dataset.week) === expanded;
      b.classList.toggle('on', on);
      b.setAttribute('aria-expanded', String(on));
      b.title = on ? 'Collapse week' : 'Show all tasks this week';
      b.innerHTML = on ? ICON.collapse : ICON.expand;
    }
    for (const cell of grid.querySelectorAll('.day')) setCellClass(cell, cell.dataset.key);
    requestAnimationFrame(markAllOverflow);
  }

  function setCellClass(cell, k) {
    const celebrating = cell.classList.contains('celebrate');
    cell.className = dayClasses(k) +
      (celebrating ? ' celebrate' : '') +
      (Number(cell.dataset.week) === expanded ? ' expanded' : '');
  }

  function markAllOverflow() {
    for (const list of grid.querySelectorAll('.tasks')) markOverflow(list);
  }

  function headFor(k) {
    const d = fromKey(k), tasks = tasksOf(k), active = inRange(k);
    const head = h('header', 'day-head');
    head.append(h('span', 'day-num', d.getDate()));
    if (active && (d.getDate() === 1 || k === START_KEY)) head.append(h('span', 'day-month', MONTHS[d.getMonth()]));
    head.append(h('span', 'day-wk', WEEKDAYS[d.getDay()]));
    if (k === todayKey()) head.append(h('span', 'today-tag', 'Today'));
    if (active && tasks.length) {
      const done = tasks.filter(t => t.progress >= 100).length;
      const meta = h('span', 'day-meta');
      if (done === tasks.length) {
        meta.classList.add('all');
        meta.innerHTML = ICON.flake;
      }
      meta.append(`${done}/${tasks.length}`);
      const plus = h('button', 'icon-btn head-add');
      plus.type = 'button';
      plus.title = 'Add task';
      plus.innerHTML = ICON.plus;
      plus.addEventListener('click', () => startAdd(k));
      head.append(plus, meta);
    }
    return head;
  }

  function dayClasses(k) {
    const tk = todayKey(), tasks = tasksOf(k), active = inRange(k);
    let c = 'day';
    if (!active) c += ' out';
    if (k === tk) c += ' today';
    if (active && k < tk) c += ' past';
    if (tasks.length && tasks.every(t => t.progress >= 100)) c += ' all-done';
    return c;
  }

  function renderDay(k) {
    const cell = cellFor(k);
    if (!cell) return;
    const oldList = cell.querySelector('.tasks');
    const scroll = oldList ? oldList.scrollTop : 0;
    setCellClass(cell, k);
    cell.replaceChildren(headFor(k));
    if (!inRange(k)) return;

    const list = h('ul', 'tasks');
    for (const t of tasksOf(k)) list.append(taskEl(k, t));
    cell.append(list);
    list.scrollTop = scroll;

    if (openAdd === k) {
      const form = h('form', 'add-form');
      const input = h('input');
      input.placeholder = 'New task';
      input.maxLength = 80;
      input.setAttribute('aria-label', `New task for ${label(k)}`);
      form.append(input);
      form.addEventListener('submit', e => {
        e.preventDefault();
        const v = input.value.trim();
        if (v) addTask(k, v);
        else closeAdd(k);
      });
      input.addEventListener('keydown', e => { if (e.key === 'Escape') closeAdd(k); });
      // Leaving the field keeps what was typed, without rebuilding the cell
      // (a rebuild would swap out a bar the user may be starting to drag).
      input.addEventListener('blur', () => {
        setTimeout(() => {
          if (!input.isConnected || openAdd !== k) return;
          const v = input.value.trim();
          openAdd = null;
          if (v) {
            const t = { id: uid(), title: v, progress: 0 };
            (state.days[k] ||= []).push(t);
            list.append(taskEl(k, t));
            refreshHead(k);
            recount(cell.querySelector('.day-meta'));
            save();
          }
          form.remove();
          if (!list.children.length) renderDay(k);
          else markOverflow(list);
        }, 0);
      });
      cell.append(form);
      requestAnimationFrame(() => input.focus());
    } else if (!tasksOf(k).length) {
      list.remove();
      cell.append(addButton(k));
    }
    list.addEventListener('click', e => { if (e.target === list) startAdd(k); });
    list.addEventListener('scroll', () => markOverflow(list), { passive: true });
    requestAnimationFrame(() => markOverflow(list));
  }

  function markOverflow(list) {
    const cell = list.closest('.day');
    if (!cell) return;
    const more = list.scrollHeight - list.scrollTop - list.clientHeight > 4;
    list.classList.toggle('more', more);
    let hidden = 0;
    if (more) {
      const bottom = list.scrollTop + list.clientHeight + 2;
      for (const li of list.children) {
        if (li.offsetTop - list.offsetTop + li.offsetHeight > bottom) hidden++;
      }
    }
    let pill = cell.querySelector('.more-pill');
    if (!hidden) { if (pill) pill.remove(); return; }
    if (!pill) {
      pill = h('button', 'more-pill');
      pill.type = 'button';
      pill.title = 'Show all tasks this week';
      pill.addEventListener('click', () => setExpanded(Number(cell.dataset.week)));
      cell.append(pill);
    }
    pill.textContent = `+${hidden} more`;
  }

  function startAdd(k) {
    const prev = openAdd;
    openAdd = k;
    if (prev && prev !== k) renderDay(prev);
    renderDay(k);
  }

  function addButton(k) {
    const add = h('button', 'add');
    add.type = 'button';
    add.innerHTML = `${ICON.plus}<span>Add task</span>`;
    add.addEventListener('click', () => startAdd(k));
    return add;
  }

  function closeAdd(k) {
    openAdd = null;
    renderDay(k);
  }

  function taskEl(k, t) {
    const li = h('li', 'task' + (t.progress >= 100 ? ' done' : ''));
    li.dataset.id = t.id;

    const row = h('div', 'task-row');
    const check = h('span', 'check');
    check.innerHTML = ICON.check;
    const title = h('span', 'task-title', t.title);
    title.title = `${t.title}\nDouble-click to rename`;
    title.addEventListener('dblclick', () => startRename(k, t, title));

    const acts = h('span', 'task-acts');
    if (k !== END_KEY) {
      const next = h('button', 'icon-btn');
      next.type = 'button';
      next.title = 'Copy to next day';
      next.innerHTML = ICON.next;
      next.addEventListener('click', () => copyNext(k, t));
      acts.append(next);
    }
    const del = h('button', 'icon-btn');
    del.type = 'button';
    del.title = 'Delete';
    del.innerHTML = ICON.x;
    del.addEventListener('click', () => deleteTask(k, t.id));
    acts.append(del);
    row.append(check, title, acts);

    const bar = h('div', 'bar');
    bar.tabIndex = 0;
    bar.setAttribute('role', 'slider');
    bar.setAttribute('aria-label', `${t.title} progress`);
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    bar.innerHTML = '<div class="bar-fill"></div><div class="bar-knob"></div><div class="bar-tip"></div>';
    paintBar(bar, t);
    attachDrag(bar, k, t);

    li.append(row, bar);
    return li;
  }

  function paintBar(bar, t) {
    bar.style.setProperty('--p', `${t.progress}%`);
    bar.querySelector('.bar-tip').textContent = t.progress >= 100 ? 'Done' : `${t.progress}%`;
    bar.setAttribute('aria-valuenow', t.progress);
    const li = bar.closest('.task');
    if (li) li.classList.toggle('done', t.progress >= 100);
  }

  function attachDrag(bar, k, t) {
    const set = p => {
      p = Math.max(0, Math.min(100, Math.round(p / 5) * 5));
      if (p === t.progress) return;
      t.progress = p;
      paintBar(bar, t);
      refreshHead(k);
    };

    bar.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      bar.focus({ preventScroll: true });
      bar.setPointerCapture(e.pointerId);
      const before = t.progress, bonusBefore = dayBonus(k);
      const r = bar.getBoundingClientRect();
      const at = ev => set(((ev.clientX - r.left) / r.width) * 100);
      bar.classList.add('dragging');
      at(e);
      const move = ev => at(ev);
      const up = () => {
        bar.classList.remove('dragging');
        bar.removeEventListener('pointermove', move);
        bar.removeEventListener('pointerup', up);
        bar.removeEventListener('pointercancel', up);
        if (t.progress !== before) commit(k, t, bar, before, bonusBefore);
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });

    bar.addEventListener('keydown', e => {
      const step = e.shiftKey ? 25 : 5;
      let p = t.progress;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') p += step;
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') p -= step;
      else if (e.key === 'Home') p = 0;
      else if (e.key === 'End') p = 100;
      else return;
      e.preventDefault();
      const before = t.progress, bonusBefore = dayBonus(k);
      set(p);
      if (t.progress !== before) commit(k, t, bar, before, bonusBefore);
    });
  }

  function refreshHead(k) {
    const cell = cellFor(k);
    if (!cell) return;
    const old = cell.querySelector('.day-head');
    if (old) old.replaceWith(headFor(k));
    setCellClass(cell, k);
  }

  // Coins always follow what is actually complete, so sliding back or
  // deleting a finished task takes its coins away again.
  function commit(k, t, bar, before, bonusBefore) {
    const wasDone = before >= 100, isDone = t.progress >= 100;
    syncCoins();
    if (isDone && !wasDone) {
      bar.classList.remove('shine');
      void bar.offsetWidth;
      bar.classList.add('shine');
      flyCoins(bar, COIN_TASK);
      chime('task');
    } else if (wasDone && !isDone) {
      loseCoins(bar, COIN_TASK);
    }
    const bonusNow = dayBonus(k);
    if (bonusNow && !bonusBefore) {
      setTimeout(() => {
        celebrate(k);
        flyCoins(cellFor(k).querySelector('.day-head'), COIN_CLEAR, true);
        chime('clear');
        toast(`${label(k)} cleared  ·  +${COIN_CLEAR} bonus`);
      }, 650);
    } else if (bonusBefore && !bonusNow) {
      setTimeout(() => loseCoins(cellFor(k).querySelector('.day-meta') || bar, COIN_CLEAR), 250);
    }
    refreshHead(k);
    save();
  }

  // For edits that aren't a slider move (add, delete, undo, copy).
  function recount(anchor) {
    const before = state.coins;
    syncCoins();
    const diff = state.coins - before;
    if (diff < 0) loseCoins(anchor, -diff);
    else if (diff > 0) { floatText(anchor || $('#coins'), `+${diff}`, 'gain'); setCoins(); }
  }

  /* ---------- task actions ---------- */

  function addTask(k, title, keepOpen = true) {
    (state.days[k] ||= []).push({ id: uid(), title, progress: 0 });
    openAdd = keepOpen ? k : null;
    save();
    renderDay(k);
    recount(cellFor(k).querySelector('.day-meta'));
    const list = cellFor(k).querySelector('.tasks');
    list.scrollTop = list.scrollHeight;
    const last = list.lastElementChild;
    if (last) last.classList.add('enter');
  }

  function startRename(k, t, titleEl) {
    const input = h('input', 'rename');
    input.value = t.title;
    input.maxLength = 80;
    titleEl.replaceWith(input);
    input.focus();
    input.select();
    let done = false;
    const finish = ok => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      if (ok && v && v !== t.title) { t.title = v; save(); }
      const li = input.closest('.task');
      if (li) li.replaceWith(taskEl(k, t));
    };
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') finish(false);
    });
    input.addEventListener('blur', () => finish(true));
  }

  function copyNext(k, t) {
    const nk = dkey(addDays(fromKey(k), 1));
    if (!inRange(nk)) return;
    (state.days[nk] ||= []).push({ id: uid(), title: t.title, progress: 0 });
    save();
    renderDay(nk);
    recount(cellFor(nk).querySelector('.day-meta'));
    const list = cellFor(nk).querySelector('.tasks');
    list.scrollTop = list.scrollHeight;
    list.lastElementChild.classList.add('enter');
    toast(`Copied to ${label(nk)}`);
  }

  function deleteTask(k, id) {
    const arr = state.days[k];
    const i = arr.findIndex(t => t.id === id);
    if (i < 0) return;
    const anchor = cellFor(k).querySelector(`.task[data-id="${id}"] .bar`);
    const at = anchor ? anchor.getBoundingClientRect() : null;
    const [t] = arr.splice(i, 1);
    save();
    renderDay(k);
    recount(at);
    toast('Task deleted', {
      label: 'Undo',
      fn: () => {
        const cur = (state.days[k] ||= []);
        cur.splice(Math.min(i, cur.length), 0, t);
        save();
        renderDay(k);
        recount(cellFor(k).querySelector(`.task[data-id="${t.id}"] .bar`));
      },
    });
  }

  /* ---------- coins & effects ---------- */

  const PRICES = Object.fromEntries(Village.items.map(i => [i.id, i.price]));
  const dayBonus = k => {
    const ts = tasksOf(k);
    return inRange(k) && ts.length >= 2 && ts.every(t => t.progress >= 100);
  };
  function syncCoins() {
    let earned = 0;
    for (const k of Object.keys(state.days)) {
      if (!inRange(k)) continue;
      earned += tasksOf(k).filter(t => t.progress >= 100).length * COIN_TASK;
      if (dayBonus(k)) earned += COIN_CLEAR;
    }
    const spent = state.owned.reduce((sum, id) => sum + (PRICES[id] || 0), 0);
    state.earned = earned;
    state.coins = earned - spent;
  }

  // anchor: an element or a DOMRect
  function floatText(anchor, text, kind) {
    const r = anchor instanceof Element ? anchor.getBoundingClientRect() : anchor;
    if (!r) return;
    const el = h('div', `plus ${kind}`, text);
    el.style.left = `${kind === 'loss' ? r.left + r.width - 4 : r.left + r.width / 2}px`;
    el.style.top = `${r.top + r.height / 2}px`;
    document.body.append(el);
    setTimeout(() => el.remove(), 1200);
  }

  function loseCoins(anchor, amount) {
    floatText(anchor || $('#coins'), `−${amount}`, 'loss');
    setCoins();
  }

  let shownCoins = 0, coinAnim = null;
  function setCoins(instant) {
    const el = $('#coinCount');
    const target = state.coins;
    $('#shopCoins').textContent = target;
    $('#coins').classList.toggle('negative', target < 0);
    cancelAnimationFrame(coinAnim);
    if (instant || reduceMotion) {
      shownCoins = target;
      el.textContent = target;
      return;
    }
    const from = shownCoins, t0 = performance.now(), dur = 450;
    const step = now => {
      const p = Math.min(1, (now - t0) / dur);
      shownCoins = Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3)));
      el.textContent = shownCoins;
      if (p < 1) coinAnim = requestAnimationFrame(step);
    };
    coinAnim = requestAnimationFrame(step);
    const pill = $('#coins');
    pill.classList.remove('bump');
    void pill.offsetWidth;
    pill.classList.add('bump');
  }

  function flyCoins(fromEl, amount, big) {
    if (!fromEl) { setCoins(); return; }
    const target = $('#coinIcon').getBoundingClientRect();
    const r = fromEl.getBoundingClientRect();
    const sx = big ? r.left + r.width / 2 : r.left + r.width - 4;
    const sy = r.top + r.height / 2;
    const tx = target.left + target.width / 2, ty = target.top + target.height / 2;

    floatText(new DOMRect(sx, sy, 0, 0), `+${amount}`, 'gain');

    if (reduceMotion) { setCoins(); return; }
    const n = big ? 7 : 4;
    let landed = 0;
    for (let i = 0; i < n; i++) {
      const c = h('div', 'fly-coin');
      c.innerHTML = '<svg><use href="#coin"/></svg>';
      document.body.append(c);
      const spread = (i - (n - 1) / 2) * 14;
      const lift = 36 + Math.abs(spread) * 0.6;
      const anim = c.animate([
        { transform: `translate(${sx - 9}px, ${sy - 9}px) scale(.3)`, opacity: 0 },
        { transform: `translate(${sx - 9 + spread}px, ${sy - 9 - lift}px) scale(1)`, opacity: 1, offset: 0.32 },
        { transform: `translate(${tx - 9}px, ${ty - 9}px) scale(.65)`, opacity: 1 },
      ], { duration: 780 + i * 40, delay: i * 60, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'both' });
      anim.onfinish = () => {
        c.remove();
        if (++landed === 1) setCoins();
      };
    }
  }

  function celebrate(k) {
    const cell = cellFor(k);
    if (!cell) return;
    cell.classList.remove('celebrate');
    void cell.offsetWidth;
    cell.classList.add('celebrate');
    setTimeout(() => cell.classList.remove('celebrate'), 1600);
    if (reduceMotion) return;
    const r = cell.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < 12; i++) {
      const p = h('div', 'burst');
      p.innerHTML = ICON.flake;
      document.body.append(p);
      const a = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
      const d = 60 + Math.random() * 50;
      const anim = p.animate([
        { transform: `translate(${cx - 7}px, ${cy - 7}px) scale(.4) rotate(0deg)`, opacity: 1 },
        { transform: `translate(${cx - 7 + Math.cos(a) * d}px, ${cy - 7 + Math.sin(a) * d}px) scale(1) rotate(${120 + Math.random() * 120}deg)`, opacity: 0 },
      ], { duration: 1100, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' });
      anim.onfinish = () => p.remove();
    }
  }

  let actx = null;
  function chime(kind) {
    if (!state.sound) return;
    try {
      actx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      const now = actx.currentTime;
      const notes = {
        task: [1318.5, 1975.5],
        clear: [1046.5, 1318.5, 1568, 2093],
        buy: [784, 1046.5, 1318.5],
      }[kind] || [1318.5];
      notes.forEach((freq, i) => {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        const t0 = now + i * 0.075;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(0.09, t0 + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.1);
        o.connect(g).connect(actx.destination);
        o.start(t0);
        o.stop(t0 + 1.2);
      });
    } catch { /* audio unavailable */ }
  }

  function renderSound() {
    const b = $('#sound');
    b.innerHTML = state.sound ? ICON.soundOn : ICON.soundOff;
    b.title = state.sound ? 'Sound on' : 'Sound off';
    b.setAttribute('aria-pressed', String(state.sound));
  }

  /* ---------- toasts ---------- */

  function toast(msg, action, ms) {
    const wrap = $('#toasts');
    const t = h('div', 'toast');
    t.append(h('span', null, msg));
    let timer;
    const dismiss = () => {
      clearTimeout(timer);
      t.classList.remove('in');
      setTimeout(() => t.remove(), 300);
    };
    if (action) {
      const b = h('button', 'toast-btn', action.label);
      b.type = 'button';
      b.addEventListener('click', () => { action.fn(); dismiss(); });
      t.append(b);
    }
    wrap.append(t);
    while (wrap.children.length > 3) wrap.firstElementChild.remove();
    requestAnimationFrame(() => t.classList.add('in'));
    timer = setTimeout(dismiss, ms || (action ? 5000 : 2600));
  }

  /* ---------- village shop ---------- */

  const shop = $('#shop');

  function renderShop() {
    const list = $('#shopList');
    list.replaceChildren();
    for (const it of Village.items) {
      const owned = state.owned.includes(it.id);
      const card = h('article', 'item' + (owned ? ' owned' : ''));
      const pv = h('div', 'item-preview' + (it.sky ? ' night-sky' : ''));
      pv.innerHTML = Village.preview(it.id);
      const info = h('div', 'item-info');
      const name = h('h3', null, it.name);
      info.append(name);
      const missing = it.needs && !state.owned.includes(it.needs) ? Village.items.find(x => x.id === it.needs) : null;
      if (!owned && missing) info.append(h('span', 'item-note', `Needs ${missing.name.toLowerCase()}`));
      else if (it.note) info.append(h('span', 'item-note', it.note));
      const btn = h('button', 'buy');
      btn.type = 'button';
      if (owned) {
        btn.innerHTML = `${ICON.check}<span>Placed</span>`;
        btn.disabled = true;
      } else {
        btn.innerHTML = `<svg class="coin-icon"><use href="#coin"/></svg><span>${it.price}</span>`;
        if (missing) {
          btn.disabled = true;
          btn.title = `Buy the ${missing.name.toLowerCase()} first`;
        } else if (state.coins < it.price) {
          btn.disabled = true;
          btn.title = `${it.price - state.coins} more coins`;
        } else {
          btn.title = `Buy ${it.name}`;
          btn.addEventListener('click', () => buy(it));
        }
      }
      card.append(pv, info, btn);
      list.append(card);
    }
    $('#shopCoins').textContent = state.coins;
    $('#shopProgress').textContent = `${state.owned.length} of ${Village.items.length} placed`;
  }

  function buy(it) {
    if (state.coins < it.price || state.owned.includes(it.id)) return;
    if (it.needs && !state.owned.includes(it.needs)) return;
    state.owned.push(it.id);
    syncCoins();
    save();
    setCoins();
    Village.add(it.id);
    applySky();
    chime('buy');
    renderShop();
    toast(state.owned.length === Village.items.length ? 'Village complete' : `${it.name} placed`);
  }

  function openShop() {
    renderShop();
    shop.hidden = false;
    document.body.classList.add('shop-open');
    requestAnimationFrame(() => shop.classList.add('open'));
    shop.focus({ preventScroll: true });
  }
  function closeShop() {
    shop.classList.remove('open');
    document.body.classList.remove('shop-open');
    setTimeout(() => { if (!shop.classList.contains('open')) shop.hidden = true; }, 250);
    $('#openShop').focus();
  }

  function applySky() {
    for (const it of Village.items) {
      if (it.sky) document.body.classList.toggle(`has-${it.id}`, state.owned.includes(it.id));
    }
  }

  /* ---------- time of day ---------- */

  let preview = new URLSearchParams(location.search).get('phase');
  if (!PHASES.includes(preview)) preview = null;
  const phaseNow = () => {
    const hr = new Date().getHours();
    return hr >= 21 || hr < 5 ? 'night' : hr < 12 ? 'morning' : hr < 17 ? 'afternoon' : 'evening';
  };

  function applyPhase() {
    const p = preview || phaseNow();
    if (document.body.dataset.phase !== p) document.body.dataset.phase = p;
    $('#phaseIcon').innerHTML = ICON[p];
    $('#phaseLabel').textContent = PHASE_NAMES[p];
    $('#phaseClock').textContent = preview ? 'Preview' : new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    $('#phase').classList.toggle('previewing', !!preview);
  }

  $('#phase').addEventListener('click', () => {
    const now = phaseNow();
    const from = preview || now;
    const next = PHASES[(PHASES.indexOf(from) + 1) % PHASES.length];
    preview = next === now ? null : next;
    applyPhase();
  });

  function renderRange() {
    const tk = todayKey();
    let text = 'Dec 17 – Jan 9';
    if (inRange(tk)) {
      const day = Math.round((fromKey(tk) - START) / 864e5) + 1;
      const total = Math.round((END - START) / 864e5) + 1;
      text += `  ·  Day ${day} of ${total}`;
    }
    $('#range').textContent = text;
  }

  /* ---------- sky ---------- */

  function stars() {
    const wrap = $('#stars');
    const r = (() => { let s = 11; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();
    for (let i = 0; i < 140; i++) {
      const s = h('i');
      const size = r() < 0.12 ? 2.4 : r() < 0.5 ? 1.6 : 1.1;
      s.style.cssText = `left:${(r() * 100).toFixed(2)}%;top:${(Math.pow(r(), 1.4) * 72).toFixed(2)}%;width:${size}px;height:${size}px;animation-delay:${(r() * 5).toFixed(2)}s;animation-duration:${(3 + r() * 4).toFixed(2)}s`;
      wrap.append(s);
    }
  }

  function snowfall() {
    if (reduceMotion) return;
    const c = $('#snow'), ctx = c.getContext('2d');
    let w = 0, ht = 0, flakes = [];
    const mk = any => {
      const r = Math.pow(Math.random(), 2) * 2.4 + 0.6;
      return { x: Math.random() * w, y: any ? Math.random() * ht : -6, r, vy: 0.22 + r * 0.3, ph: Math.random() * 6.28, a: 0.35 + Math.random() * 0.5 };
    };
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = innerWidth; ht = innerHeight;
      c.width = w * dpr; c.height = ht * dpr;
      c.style.width = `${w}px`; c.style.height = `${ht}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = Math.round((w * ht) / 9000);
      while (flakes.length < n) flakes.push(mk(true));
      flakes.length = n;
    };
    let last = performance.now();
    const frame = t => {
      const dt = Math.min(50, t - last) / 16.67;
      last = t;
      ctx.clearRect(0, 0, w, ht);
      ctx.fillStyle = '#fff';
      for (const fl of flakes) {
        fl.ph += 0.012 * dt;
        fl.y += fl.vy * dt;
        fl.x += (Math.sin(fl.ph) * 0.3 + 0.08) * dt;
        if (fl.y > ht + 6) Object.assign(fl, mk(false));
        if (fl.x > w + 6) fl.x = -6;
        ctx.globalAlpha = fl.a;
        ctx.beginPath();
        ctx.arc(fl.x, fl.y, fl.r, 0, 6.2832);
        ctx.fill();
      }
      requestAnimationFrame(frame);
    };
    resize();
    addEventListener('resize', resize);
    requestAnimationFrame(frame);
  }

  /* ---------- init ---------- */

  let lastToday = todayKey();
  function tick() {
    applyPhase();
    const tk = todayKey();
    if (tk !== lastToday) {
      lastToday = tk;
      buildGrid();
      renderRange();
    }
  }

  async function init() {
    applyPhase();
    stars();
    snowfall();
    await load();
    Village.mount($('#scene'), state.owned);
    applySky();
    buildGrid();
    renderRange();
    renderSound();
    setCoins(true);

    $('#sound').addEventListener('click', () => {
      state.sound = !state.sound;
      renderSound();
      save();
      if (state.sound) chime('task');
    });
    $('#openShop').addEventListener('click', openShop);
    $('#closeShop').addEventListener('click', closeShop);
    $('#scrim').addEventListener('click', closeShop);
    addEventListener('keydown', e => {
      if (e.key === 'Escape' && shop.classList.contains('open')) closeShop();
    });

    const todayCell = cellFor(todayKey());
    if (todayCell && innerWidth < 860) todayCell.scrollIntoView({ block: 'start' });

    new ResizeObserver(() => markAllOverflow()).observe(grid);

    ping();
    setInterval(ping, 30000);
    setInterval(tick, 15000);
  }

  init();
})();
