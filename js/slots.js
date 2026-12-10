// Three-reel slot machine. Each reel carries every entry in its own shuffled order.
// The entry that shows up most on the middle line is the pick (the middle reel breaks a three-way tie).
// Reels stop independently and every entry is treated the same, so every entry has an equal chance.
Modes.slots = {
  label: 'Slot machine', min: 2,
  mount(el, app) {
    const items = app.items(), n = items.length, CELL = 64;
    const reels = [0, 1, 2].map(() => ({ order: U.shuffle(items), pos: Math.random() * n }));
    el.innerHTML = `
      <div class="slot">
        <div class="slot-cab">
          <div class="slot-sign">Three of a kind</div>
          <div class="slot-window">
            ${reels.map(() => '<div class="reel"><div class="cell"></div><div class="cell"></div><div class="cell"></div><div class="cell"></div></div>').join('')}
            <div class="payline"></div>
          </div>
          <div class="slot-tray"></div>
        </div>
        <button class="lever" aria-label="Pull the lever"><span class="lever-arm"></span><span class="lever-knob"></span></button>
      </div>
      <p class="race-call" aria-live="polite"></p>
      <div class="controls">
        <button class="btn big">Pull the lever</button>
        <p class="hint">Whatever lands on the middle line most is the pick. Three of a kind is a jackpot.</p>
      </div>`;
    const reelEls = [...el.querySelectorAll('.reel')], btn = el.querySelector('.btn'), lever = el.querySelector('.lever');
    const call = el.querySelector('.race-call'), sign = el.querySelector('.slot-sign');
    const timers = [];
    let raf = 0, spinning = false;

    // Virtual reel: only four cells exist; they're relabelled and shifted as the reel turns.
    function paint(r, i) {
      const base = Math.floor(r.pos), frac = r.pos - base;
      [...reelEls[i].children].forEach((c, k) => {
        c.textContent = r.order[U.mod(base + k, n)];
        c.style.transform = `translateY(${(k - frac) * CELL}px)`;
      });
    }
    const middle = r => r.order[U.mod(Math.round(r.pos) + 1, n)];

    function pull() {
      if (spinning) return;
      spinning = true; btn.disabled = true; app.busy(true);
      lever.classList.remove('pulled'); void lever.offsetWidth; lever.classList.add('pulled');
      sign.classList.remove('lit');
      call.textContent = '';
      Sound.click(); Sound.whoosh();
      const t0 = performance.now();
      const plan = reels.map((r, i) => ({
        from: r.pos,
        to: Math.round(r.pos) + n * (3 + i) + ((Math.random() * n) | 0),
        ms: 1500 + i * 550,
        notch: Math.floor(r.pos),
        stopped: false,
      }));
      const frame = now => {
        let all = true;
        reels.forEach((r, i) => {
          const p = plan[i], k = Math.min(1, (now - t0) / p.ms);
          // ease out, then a quarter-cell bounce at the end so each reel clunks into place
          const bounce = k > 0.9 && k < 1 ? 0.25 * Math.sin(((k - 0.9) / 0.1) * Math.PI) : 0;
          r.pos = p.from + (p.to - p.from) * (1 - Math.pow(1 - k, 3)) + bounce;
          const notch = Math.floor(r.pos);
          if (notch !== p.notch && k < 0.85) { p.notch = notch; if (i === 2 || Math.random() < 0.3) Sound.tick(); }
          if (k === 1 && !p.stopped) { p.stopped = true; r.pos = p.to; Sound.thunk(); reelEls[i].classList.add('stop'); timers.push(setTimeout(() => reelEls[i].classList.remove('stop'), 250)); }
          paint(r, i);
          if (k < 1) all = false;
        });
        if (all) return finish();
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }

    function finish() {
      const line = reels.map(middle);
      const counts = {};
      line.forEach(x => (counts[x] = (counts[x] || 0) + 1));
      const best = Object.keys(counts).find(k => counts[k] === 3) || Object.keys(counts).find(k => counts[k] === 2) || line[1];
      const jackpot = counts[best] === 3;
      if (jackpot) { sign.classList.add('lit'); call.textContent = `Jackpot: ${best}`; }
      else call.textContent = counts[best] === 2 ? `Two of a kind: ${best}` : `No match, the middle reel decides: ${best}`;
      timers.push(setTimeout(() => app.result({ name: best, line: jackpot ? 'Jackpot! Three of a kind:' : 'The machine paid out on' }), jackpot ? 1600 : 1100));
    }

    reels.forEach(paint);
    btn.addEventListener('click', pull);
    lever.addEventListener('click', pull);
    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); pull(); } };
    window.addEventListener('keydown', onKey);
    this.unmount = () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); window.removeEventListener('keydown', onKey); };
  },
};
