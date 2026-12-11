Modes.cards = {
  label: 'Pick a card', min: 2,
  mount(el, app) {
    const SUITS = [['♠', '#231a14'], ['♥', '#8a2530'], ['♦', '#8a2530'], ['♣', '#231a14']];
    const names = app.items();
    el.innerHTML = `
      <div class="cards">
        <div class="felt-table"></div>
        <div class="controls">
          <button class="btn big">Shuffle and deal</button>
          <p class="hint" aria-live="polite">Shuffle first, then pick a card. No peeking.</p>
        </div>
      </div>`;
    const table = el.querySelector('.felt-table'), btn = el.querySelector('.btn'), hint = el.querySelector('.hint');
    const timers = [], later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const jitter = a => (Math.random() * 2 - 1) * a;
    let spots = [], phase = 'idle';

    const cards = names.map(() => {
      const b = document.createElement('button');
      b.className = 'card';
      b.setAttribute('aria-label', 'Face-down card');
      b.innerHTML = '<span class="card-inner"><span class="card-back"></span><span class="card-face"><span class="corner"></span><span class="pip"></span><span class="cname"></span><span class="corner br"></span></span></span>';
      b.addEventListener('click', () => pick(b));
      table.appendChild(b);
      return b;
    });

    function measure() {
      const W = table.clientWidth, count = cards.length;
      const cols = Math.min(count, Math.max(3, Math.ceil(Math.sqrt(count * 1.8))));
      const w = Math.max(52, Math.min(104, (W - 20) / cols - 14));
      table.style.setProperty('--cw', w + 'px');
      return { cols, w, h: w * 1.42, W };
    }
    const place = (c, { x, y, r }, extra = '') => (c.style.transform = `translate(${x}px,${y}px) rotate(${r}deg) ${extra}`);

    function stack(instant) {
      const { w, h, W } = measure();
      const cx = (W - w) / 2, cy = (table.clientHeight - h) / 2;
      cards.forEach((c, i) => {
        if (instant) c.style.transition = 'none';
        c.style.zIndex = i;
        place(c, { x: cx - i * 0.3, y: cy - i * 0.5, r: jitter(2) });
      });
      if (instant) { void table.offsetHeight; cards.forEach(c => (c.style.transition = '')); }
    }

    function layout() {
      const { cols, w, h, W } = measure();
      const rows = Math.ceil(cards.length / cols), gapX = (W - cols * w) / (cols + 1), gapY = 16;
      const H = rows * h + (rows - 1) * gapY;
      const TH = Math.max(380, H + 70);
      table.style.height = TH + 'px';
      const top = (TH - H) / 2; // not clientHeight: the height is still animating at this point
      spots = cards.map((c, i) => {
        const col = i % cols, row = (i / cols) | 0, inRow = Math.min(cols, cards.length - row * cols);
        const shift = ((cols - inRow) * (w + gapX)) / 2;
        return { x: gapX + col * (w + gapX) + shift + jitter(4), y: top + row * (h + gapY) + jitter(4), r: jitter(5) };
      });
    }

    function assign() {
      U.shuffle(names).forEach((name, i) => {
        const c = cards[i], [suit, color] = SUITS[(Math.random() * 4) | 0];
        c.dataset.name = name;
        c.querySelector('.card-face').style.color = color;
        c.querySelectorAll('.corner').forEach(k => (k.textContent = name[0].toUpperCase() + '\n' + suit));
        c.querySelector('.pip').textContent = suit;
        c.querySelector('.cname').textContent = name;
      });
    }

    function shuffleDeal() {
      if (phase === 'busy' || phase === 'picked') return;
      phase = 'busy'; btn.disabled = true; app.busy(true);
      hint.textContent = 'Shuffling…';
      stack(false);
      later(() => {
        table.classList.add('riffle');
        for (let k = 0; k < 9; k++) later(Sound.tick, k * 50);
      }, 450);
      const gap = Math.max(25, 600 / cards.length);
      later(() => {
        table.classList.remove('riffle');
        assign();
        layout();
        cards.forEach((c, i) => later(() => { place(c, spots[i]); Sound.flip(); }, i * gap));
      }, 1000);
      later(() => {
        phase = 'dealt'; btn.disabled = false; btn.textContent = 'Shuffle again'; app.busy(false);
        hint.textContent = 'Pick a card.';
      }, 1000 + cards.length * gap + 350);
    }

    function pick(c) {
      if (phase !== 'dealt') return;
      phase = 'picked'; btn.disabled = true; app.busy(true);
      cards.forEach(k => k !== c && k.classList.add('dim'));
      const { w, h, W } = measure();
      c.style.zIndex = 999;
      place(c, { x: (W - w) / 2, y: (table.clientHeight - h) / 2, r: 0 }, 'scale(1.8)');
      later(() => { c.classList.add('flipped'); Sound.flip(); c.setAttribute('aria-label', c.dataset.name); }, 450);
      later(() => app.result({ name: c.dataset.name, line: 'You drew' }), 1500);
    }

    const onResize = () => {
      if (phase === 'dealt') { layout(); cards.forEach((c, i) => place(c, spots[i])); }
      else if (phase === 'idle') stack(true);
    };
    btn.addEventListener('click', shuffleDeal);
    window.addEventListener('resize', onResize);
    stack(true);

    this.unmount = () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', onResize);
    };
  },
};
