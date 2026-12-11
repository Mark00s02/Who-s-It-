// Lists, saving, tabs and the result card. Each game lives in Modes[id] with mount(el, api) / unmount().
// Every saved list holds names plus good and bad outcomes. The Names / Outcomes switch picks what the games use:
//  - Wheel and cards show the entries (outcomes repeated by their copy counts).
//  - Roulette and the knife board decide by event: a bang or a hit gives a bad outcome, otherwise a good one.
const App = (() => {
  const KEY = 'whosit.v1';
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fresh = names => ({ names, good: 'Safe', bad: 'Not safe', goodN: 1, badN: 1 });
  let state = load(), active = null, lastName = null, remountT = 0, lastRandom = null;

  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!s || !s.lists || !s.lists[s.current]) {
      return { lists: { 'Game night': fresh('Ana\nBen\nChidi\nDani\nEli\nFran') }, current: 'Game night', mode: 'wheel', pool: 'names' };
    }
    for (const k in s.lists) {
      let l = s.lists[k];
      if (Array.isArray(l)) l = { names: l.join('\n') };            // first version: array of names
      if (l.good === undefined) { const f = fresh(l.names || ''); if (l.outcomes) f.good = l.outcomes; l = f; } // second version: one outcomes box
      s.lists[k] = l;
    }
    if (!['names', 'outcomes', 'groups'].includes(s.pool)) s.pool = 'names';
    return s;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { $('#count').textContent = "Your browser blocked saving, so this list will be gone after you close the tab."; }
  }
  const list = () => state.lists[state.current];
  const copies = n => Math.max(1, Math.min(20, Math.round(+n) || 1));
  const repeat = (arr, n) => Array.from({ length: n }, () => arr).flat();
  const names = () => U.lines(list().names);
  const good = () => U.lines(list().good);
  const bad = () => U.lines(list().bad);
  const items = () => state.pool === 'names' ? names() : repeat(good(), copies(list().goodN)).concat(repeat(bad(), copies(list().badN)));
  const pool = () => state.pool;
  const groupEvent = () => ['gifts', 'pairs'].includes(list().event) ? list().event : 'groups';
  const groupCount = () => groupEvent() === 'pairs' ? Math.max(2, Math.floor(names().length / 2)) : Math.max(2, Math.min(12, Math.round(+list().groups) || 2));
  // Seconds everyone gets to swap and squabble before the photo. 0 skips straight to the photo.
  const mingleTime = () => { const m = Math.round(+list().mingle); return list().mingle === undefined || isNaN(m) ? 15 : Math.max(0, Math.min(120, m)); };
  const modeId = () => state.pool === 'groups' ? 'groups' : state.mode;

  function renderCount() {
    const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
    if (state.pool !== 'outcomes') {
      const n = names().length, k = groupCount();
      $('#count').textContent = !n ? 'Empty. Type one name per line.'
        : state.pool === 'groups' ? `${{ gifts: `${n} ${n === 1 ? 'person' : 'people'} swapping presents`, pairs: `${plural(n, 'name')} into ${plural(k, 'pair')}${n % 2 ? ', one pair of three' : ''}` }[groupEvent()] || `${plural(n, 'name')} into ${plural(k, 'group')}`}. Write (boy) or (girl) after a name if the guess is wrong.`
        : `${plural(n, 'name')}. One per line.`;
    } else {
      const g = good().length * copies(list().goodN), b = bad().length * copies(list().badN);
      $('#count').textContent = `Wheel and cards show ${g} good and ${b} bad. In roulette, the knife board and hidden bomb, a bang, a hit or a bomb is bad and anything else is good.`;
    }
  }
  function renderList() {
    $('#listSelect').innerHTML = Object.keys(state.lists)
      .map(n => `<option${n === state.current ? ' selected' : ''}>${esc(n)}</option>`).join('');
    document.querySelectorAll('.pool button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pool === state.pool)));
    $('#namesBox').hidden = state.pool === 'outcomes';
    $('#eventBox').hidden = state.pool !== 'groups';
    $('#mingleBox').hidden = state.pool !== 'groups';
    $('#grpBox').hidden = state.pool !== 'groups' || groupEvent() !== 'groups';
    document.querySelector('.tickets').hidden = state.pool === 'groups';
    $('#outBox').hidden = state.pool !== 'outcomes';
    const l = list();
    $('#entries').value = l.names;
    $('#goodTa').value = l.good; $('#badTa').value = l.bad;
    $('#goodN').value = copies(l.goodN); $('#badN').value = copies(l.badN);
    $('#grpN').value = groupCount();
    $('#grpEvent').value = groupEvent();
    $('#mingleN').value = mingleTime();
    $('#delList').disabled = Object.keys(state.lists).length < 2;
    renderCount();
  }

  function renderTabs() {
    document.querySelectorAll('.ticket').forEach(t => t.setAttribute('aria-selected', String(t.dataset.mode === state.mode)));
  }

  function blocker(m) {
    if (m === Modes.groups) {
      if (groupEvent() === 'gifts') return names().length < 3 ? 'A gift exchange needs at least 3 people.' : '';
      if (groupEvent() === 'pairs') return names().length < 4 ? 'Buddy pairs need at least 4 names.' : names().length > 24 ? 'Buddy pairs fit up to 24 names. Use Make groups for more.' : '';
      return names().length < groupCount() ? `${groupCount()} groups need at least ${groupCount()} names.` : '';
    }
    if (m.usesNames) return names().length < m.min ? `${m.label} needs at least ${m.min} names.` : '';
    if (state.pool === 'outcomes') {
      if (m.outcomeEvent) return good().length && bad().length ? '' : `${m.label} needs at least one good and one bad outcome.`;
      return items().length < 2 ? `${m.label} needs at least 2 outcomes in total.` : '';
    }
    return names().length < m.min ? `${m.label} needs at least ${m.min} names.` : '';
  }

  function mount() {
    clearTimeout(remountT);
    if (active && active.unmount) active.unmount();
    active = null;
    busy(false);
    const stage = $('#stage');
    let m = Modes[modeId()] || Modes.wheel, host = stage;
    stage.innerHTML = '';
    if (modeId() === 'random') {
      // Random: any game the current list can play, never the same one twice in a row
      const ok = [...document.querySelectorAll('.ticket')].map(t => t.dataset.mode).filter(id => Modes[id] && !blocker(Modes[id]));
      const pool = ok.length > 1 ? ok.filter(id => id !== lastRandom) : ok;
      if (pool.length) {
        lastRandom = pool[(Math.random() * pool.length) | 0]; m = Modes[lastRandom];
        stage.innerHTML = `<p class="rnd-pick">Random pick: <strong>${esc(m.label)}</strong></p><div></div>`;
        host = stage.lastChild;
      }
    }
    const why = blocker(m);
    if (why) {
      stage.innerHTML = `<div class="empty"><p>${esc(why)}<br>Type them in the box on the left, one per line.</p></div>`;
      return;
    }
    active = m;
    m.mount(host, api);
  }

  function busy(b) { document.body.classList.toggle('chase', !!b); }

  // safe: true = good news (ding), false = bad (buzz or fanfare). In outcomes mode it defaults to "not a bad outcome".
  function result({ name, line, safe }) {
    busy(false);
    const outcomes = state.pool === 'outcomes';
    if (safe === undefined && outcomes) safe = !bad().includes(name);
    lastName = name;
    $('#resLine').textContent = line;
    $('#resName').textContent = name;
    $('.result-card').classList.toggle('good', outcomes && !!safe);
    const rm = $('#resRemove');
    rm.hidden = outcomes || !!safe || !names().includes(name);
    rm.textContent = `Take ${name} off the list`;
    $('#result').hidden = false;
    $('#resAgain').focus();
    document.body.classList.add('flash');
    setTimeout(() => document.body.classList.remove('flash'), 1100);
    if (safe) Sound.ding(); else if (outcomes) Sound.buzz(); else Sound.fanfare();
  }
  function closeResult() { $('#result').hidden = true; mount(); }

  // Keyboard shortcuts in games should not fire while typing or while the result card is up.
  function keyOK(e) {
    return $('#result').hidden && !/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  }

  // --- wiring ---
  const bulbs = '<span class="bulb"></span>'.repeat(16);
  document.querySelectorAll('.bulbs').forEach(b => (b.innerHTML = bulbs));

  // Every text box and copy count writes straight into the current list.
  document.querySelector('.ledger').addEventListener('input', e => {
    const f = e.target.dataset.field;
    if (!f) return;
    const before = JSON.stringify([names(), items(), good(), bad()]);
    list()[f] = /N$/.test(f) ? copies(e.target.value) : e.target.value;
    if (f === 'mingle') { save(); return; } // read when the next round starts, no rebuild needed
    if (f === 'event') renderList(); // shows or hides the number of groups
    if (f === 'groups' || f === 'event') { save(); renderCount(); clearTimeout(remountT); remountT = setTimeout(() => { if (!document.body.classList.contains('chase')) mount(); }, 700); return; }
    save(); renderCount();
    if (JSON.stringify([names(), items(), good(), bad()]) === before) return;
    // Rebuild the game once typing pauses, but never yank a spin out from under someone.
    clearTimeout(remountT);
    remountT = setTimeout(() => { if (!document.body.classList.contains('chase')) mount(); }, 700);
  });

  document.querySelector('.pool').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || b.dataset.pool === state.pool) return;
    state.pool = b.dataset.pool; save(); renderList(); mount();
  });

  $('#listSelect').addEventListener('change', e => {
    state.current = e.target.value; save(); renderList(); mount();
  });

  $('#newList').addEventListener('click', () => {
    const name = (prompt('Name the new list') || '').trim().slice(0, 40);
    if (!name) return;
    if (!state.lists[name]) state.lists[name] = fresh('');
    state.current = name; save(); renderList(); mount();
    $('#entries').focus();
  });

  $('#renameList').addEventListener('click', () => {
    const name = (prompt('Rename this list', state.current) || '').trim().slice(0, 40);
    if (!name || name === state.current) return;
    if (state.lists[name]) return alert(`There's already a list called "${name}".`);
    // Rebuild so the renamed list keeps its place in the dropdown.
    state.lists = Object.fromEntries(Object.entries(state.lists).map(([k, v]) => [k === state.current ? name : k, v]));
    state.current = name; save(); renderList();
  });

  $('#delList').addEventListener('click', () => {
    if (Object.keys(state.lists).length < 2) return;
    if (!confirm(`Delete the list "${state.current}" with its names and outcomes?`)) return;
    delete state.lists[state.current];
    state.current = Object.keys(state.lists)[0];
    save(); renderList(); mount();
  });

  document.querySelector('.tickets').addEventListener('click', e => {
    const t = e.target.closest('.ticket');
    if (!t || (t.dataset.mode === state.mode && state.mode !== 'random')) return; // clicking Random again rolls a new game
    state.mode = t.dataset.mode; save(); renderTabs(); mount();
  });

  $('#resAgain').addEventListener('click', closeResult);
  $('#resRemove').addEventListener('click', () => {
    $('#result').hidden = true;
    const rows = list().names.split('\n');
    const i = rows.findIndex(r => r.trim().slice(0, 40) === lastName);
    if (i >= 0) rows.splice(i, 1);
    list().names = rows.join('\n');
    save(); renderList(); mount();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#result').hidden) closeResult(); });

  const sb = $('#soundBtn');
  const paintSound = () => { sb.textContent = Sound.on ? 'Sound on' : 'Sound off'; sb.setAttribute('aria-pressed', String(Sound.on)); };
  sb.addEventListener('click', () => { Sound.toggle(); paintSound(); });
  paintSound();

  const api = { items, names, good, bad, pool, busy, result, keyOK, groupCount, groupEvent, mingleTime };
  renderList();
  renderTabs();
  mount();
  return api;
})();
