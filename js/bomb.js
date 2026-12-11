// Hidden bomb. Names: players take turns lifting tiles; one tile hides the bomb, and whoever lifts it is the pick.
// Outcomes: half the tiles are bombs carrying a bad outcome, the rest carry a good one. Lift one tile.
Modes.bomb = {
  label: 'Hidden bomb', min: 2, outcomeEvent: true,
  mount(el, app) {
    const outcomes = app.pool() === 'outcomes', players = U.shuffle(app.items());
    const T = outcomes ? 12 : Math.min(30, Math.max(12, players.length * 2));
    const pickOf = a => a[(Math.random() * a.length) | 0];
    // tiles[i] = { bomb, name } ; names mode has one bomb and no names on tiles
    const bombs = new Set(U.shuffle([...Array(T).keys()]).slice(0, outcomes ? T / 2 : 1));
    const tiles = [...Array(T).keys()].map(i => ({ bomb: bombs.has(i), name: outcomes ? pickOf(bombs.has(i) ? app.bad() : app.good()) : '' }));
    el.innerHTML = `
      <div class="hb">
        <p class="hb-turn" aria-live="polite"></p>
        <div class="hb-grid">${tiles.map((_, i) => `<button class="hb-tile" aria-label="Tile ${i + 1}"></button>`).join('')}</div>
        <div class="controls"><p class="hint">${outcomes ? `${T} tiles and half of them hide a bomb. A bomb gives a bad outcome, a clear tile a good one.` : `${T} tiles, one bomb. Take turns lifting a tile.`}</p></div>
      </div>`;
    const btns = [...el.querySelectorAll('.hb-tile')], turnEl = el.querySelector('.hb-turn');
    let turn = 0, timer = 0;
    const who = () => players[turn % players.length];
    const show = () => { turnEl.innerHTML = '<strong></strong>, lift a tile.'; turnEl.firstChild.textContent = who(); };
    if (outcomes) turnEl.textContent = 'Lift one tile.'; else show();
    const open = (b, t) => {
      b.disabled = true;
      b.classList.add(t.bomb ? 'boom' : 'safe');
      b.innerHTML = (t.bomb ? '<img src="assets/fair/bomb.svg" alt="Bomb">' : '') + (t.name ? '<span></span>' : '');
      if (t.name) b.lastChild.textContent = t.name;
    };
    btns.forEach((b, i) => b.addEventListener('click', () => {
      const t = tiles[i];
      open(b, t);
      if (!t.bomb && !outcomes) { b.setAttribute('aria-label', 'Safe'); Sound.tick(); turn++; return show(); }
      btns.forEach(o => (o.disabled = true));
      app.busy(true);
      if (t.bomb) Sound.bang(); else Sound.ding();
      turnEl.textContent = t.bomb ? 'Boom!' : 'Clear!';
      if (outcomes) setTimeout(() => btns.forEach((o, j) => j !== i && (open(o, tiles[j]), o.classList.add('rest'))), 700);
      timer = setTimeout(() => app.result(outcomes
        ? { name: t.name, line: t.bomb ? 'Boom! The bomb was carrying' : 'Clear tile. You get', safe: !t.bomb }
        : { name: who(), line: 'The bomb was lifted by' }), outcomes ? 2000 : 1400);
    }));
    this.unmount = () => clearTimeout(timer);
  },
};
