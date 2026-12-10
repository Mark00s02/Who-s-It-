// Hot potato. Everyone stands in a ring (Kenney "Toon Characters", CC0) and tosses a lit bomb around.
// The fuse length is random and hidden; whoever is holding the bomb when it goes off is the pick.
Modes.potato = {
  label: 'Hot potato', min: 2,
  mount(el, app) {
    const R = 'assets/racers/';
    const CHARS = ['femalePerson', 'malePerson', 'femaleAdventurer', 'maleAdventurer', 'robot', 'zombie'];
    const names = U.shuffle(app.items()), n = names.length;
    el.innerHTML = `
      <div class="pot">
        <div class="pot-ring">
          <div class="pot-bomb" hidden>
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="30" cy="38" r="22" fill="#2a2a2e" stroke="#111" stroke-width="2"/>
              <ellipse cx="22" cy="30" rx="6" ry="4" fill="#fff" opacity=".35" transform="rotate(-30 22 30)"/>
              <rect x="36" y="12" width="10" height="9" rx="2" fill="#5a5f63" stroke="#111" stroke-width="1.5" transform="rotate(35 41 16)"/>
              <path d="M45 12 q6 -8 12 -4" fill="none" stroke="#c9a46a" stroke-width="3" stroke-linecap="round"/>
              <g class="spark"><circle cx="57" cy="8" r="5.5" fill="#ffb02e"/><circle cx="57" cy="8" r="2.5" fill="#fff6c8"/></g>
            </svg>
          </div>
          <div class="pot-boom" hidden></div>
        </div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls">
          <button class="btn big">Light the fuse</button>
          <p class="hint">The bomb gets tossed around until it goes off. Nobody knows how long the fuse is.</p>
        </div>
      </div>`;
    const ring = el.querySelector('.pot-ring'), bomb = el.querySelector('.pot-bomb'), boom = el.querySelector('.pot-boom');
    const btn = el.querySelector('.btn'), call = el.querySelector('.race-call');
    const timers = [], later = (fn, ms) => timers.push(setTimeout(fn, ms));
    let raf = 0, holder = -1, lit = false, S = 0, charH = 0;

    const players = names.map((name, i) => {
      const ch = CHARS[i % CHARS.length];
      const p = document.createElement('div');
      p.className = 'pl';
      p.innerHTML = `<img alt="" src="${R}${ch}_idle.png"><span class="pl-name"></span>`;
      p.querySelector('.pl-name').textContent = name;
      ring.insertBefore(p, bomb);
      return { name, ch, el: p, img: p.querySelector('img'), x: 0, y: 0 };
    });
    CHARS.forEach(c => ['hold', 'cheer1', 'fallDown'].forEach(q => (new Image().src = `${R}${c}_${q}.png`)));
    const pose = (p, q) => (p.img.src = `${R}${p.ch}_${q}.png`);

    function layout() {
      S = Math.max(300, Math.min(el.clientWidth - 44, 620));
      const H = Math.round(S * 0.8);
      ring.style.width = S + 'px'; ring.style.height = H + 'px';
      charH = Math.max(60, Math.min(130, (S * 1.25) / Math.max(4, n)));
      ring.style.setProperty('--ch', charH + 'px');
      ring.classList.toggle('crowd', n > 12);
      const rx = S / 2 - charH * 0.45, ry = H / 2 - charH * 0.62;
      players.forEach((p, i) => {
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
        p.x = S / 2 + Math.cos(a) * rx; p.y = H / 2 + Math.sin(a) * ry;
        p.el.style.left = p.x + 'px'; p.el.style.top = p.y + 'px';
        p.el.style.zIndex = Math.round(p.y);
      });
      bomb.style.width = bomb.style.height = charH * 0.42 + 'px';
      if (holder >= 0) placeBomb(handOf(players[holder]));
    }
    const handOf = p => ({ x: p.x, y: p.y + charH * 0.08 });
    const placeBomb = ({ x, y }, rot = 0) => (bomb.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${rot}deg)`);

    function toss(from, to, ms, done) {
      const a = handOf(players[from]), b = handOf(players[to]);
      const lift = 50 + Math.hypot(b.x - a.x, b.y - a.y) * 0.25, t0 = performance.now();
      Sound.whoosh();
      pose(players[from], 'idle');
      const frame = now => {
        const k = Math.min(1, (now - t0) / ms);
        placeBomb({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - 4 * lift * k * (1 - k) }, k * 540);
        if (k < 1) raf = requestAnimationFrame(frame);
        else { holder = to; pose(players[to], 'hold'); Sound.tick(); done(); }
      };
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (lit) return;
      lit = true; btn.disabled = true; app.busy(true);
      const fuse = 6 + Math.random() * 8; // seconds, never shown
      const t0 = performance.now();
      holder = (Math.random() * n) | 0;
      pose(players[holder], 'hold');
      placeBomb(handOf(players[holder]));
      bomb.hidden = false;
      call.textContent = `${players[holder].name} lights it…`;
      Sound.click();
      const pass = () => {
        const elapsed = (performance.now() - t0) / 1000;
        if (elapsed >= fuse) return explode();
        let to = (Math.random() * (n - 1)) | 0;
        if (to >= holder) to++;
        // Tosses get quicker as the fuse burns down.
        const pace = Math.max(0.32, 0.95 - elapsed * 0.06);
        call.textContent = `${players[holder].name} throws it to ${players[to].name}`;
        toss(holder, to, pace * 1000 * 0.55, () => later(pass, pace * 1000 * 0.45));
      };
      later(pass, 900);
    }

    function explode() {
      const p = players[holder];
      bomb.hidden = true;
      boom.style.left = p.x + 'px'; boom.style.top = p.y + 'px';
      boom.hidden = false;
      Sound.bang();
      pose(p, 'fallDown');
      p.el.classList.add('blown');
      players.forEach(o => o !== p && pose(o, 'cheer1'));
      call.textContent = `BOOM. ${p.name} was holding it.`;
      later(() => app.result({ name: p.name, line: 'The bomb went off on' }), 1700);
    }

    btn.addEventListener('click', start);
    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); start(); } };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', layout);
    layout();
    this.unmount = () => {
      cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey); window.removeEventListener('resize', layout);
    };
  },
};
