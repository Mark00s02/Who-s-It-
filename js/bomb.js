// Hidden bomb. Players take turns lifting tiles; one tile hides the bomb. Whoever lifts it is the pick.
Modes.bomb = {
  label: 'Hidden bomb', min: 2,
  mount(el, app) {
    const players = U.shuffle(app.items()), T = Math.min(30, Math.max(12, players.length * 2)), bomb = (Math.random() * T) | 0;
    el.innerHTML = `
      <div class="hb">
        <p class="hb-turn" aria-live="polite"></p>
        <div class="hb-grid">${Array.from({ length: T }, (_, i) => `<button class="hb-tile" aria-label="Tile ${i + 1}"></button>`).join('')}</div>
        <div class="controls"><p class="hint">${T} tiles, one bomb. Take turns lifting a tile.</p></div>
      </div>`;
    const tiles = [...el.querySelectorAll('.hb-tile')], turnEl = el.querySelector('.hb-turn');
    let turn = 0, timer = 0;
    const who = () => players[turn % players.length];
    const show = () => (turnEl.innerHTML = `<strong></strong>, lift a tile.`, (turnEl.firstChild.textContent = who()));
    show();
    tiles.forEach((t, i) => t.addEventListener('click', () => {
      t.disabled = true;
      if (i !== bomb) { t.classList.add('safe'); t.setAttribute('aria-label', 'Safe'); Sound.tick(); turn++; return show(); }
      t.classList.add('boom'); t.innerHTML = '<img src="assets/fair/bomb.svg" alt="Bomb">';
      tiles.forEach(o => (o.disabled = true));
      app.busy(true); Sound.bang();
      turnEl.textContent = 'Boom!';
      timer = setTimeout(() => app.result({ name: who(), line: 'The bomb was lifted by' }), 1400);
    }));
    this.unmount = () => clearTimeout(timer);
  },
};
