// Scratch card. Three tickets are dealt, each hiding a random entry. Pick one, then drag across the silver to scratch it.
Modes.scratch = {
  label: 'Scratch card', min: 2,
  mount(el, app) {
    const items = app.items(), prizes = [0, 1, 2].map(() => items[(Math.random() * items.length) | 0]);
    let win = '';
    el.innerHTML = `
      <div class="lt">
        <div class="lt-pick" role="group" aria-label="Pick a ticket">
          ${[1, 2, 3].map(i => `<button class="lt-stub" style="--tilt:${[-4, 1.5, 4][i - 1]}deg"><span class="lt-head">Lucky ticket</span><span class="lt-no">No. ${String(100 + Math.floor(Math.random() * 900))}</span></button>`).join('')}
        </div>
        <div class="lt-ticket" hidden>
          <p class="lt-head">Lucky ticket</p>
          <div class="lt-win"><span class="lt-name" aria-hidden="true"></span><canvas class="lt-foil" aria-label="Silver panel. Drag across it to scratch."></canvas></div>
          <p class="lt-small">${items.length} entries went into the printer. One came out under the silver.</p>
        </div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls">
          <button class="btn" hidden>Scratch it all off</button>
          <p class="hint">Pick one of the three tickets.</p>
        </div>
      </div>`;
    const box = el.querySelector('.lt-win'), nameEl = el.querySelector('.lt-name'), cv = el.querySelector('canvas');
    const btn = el.querySelector('.btn'), call = el.querySelector('.race-call'), ctx = cv.getContext('2d');
    let done = false, lastPt = null, lastTick = 0, moves = 0, timer = 0, W = 0, H = 0;

    el.querySelectorAll('.lt-stub').forEach((stub, i) => stub.addEventListener('click', () => {
      win = prizes[i];
      Sound.flip();
      el.querySelector('.lt-pick').hidden = true;
      el.querySelector('.lt-ticket').hidden = false;
      btn.hidden = false;
      el.querySelector('.hint').textContent = 'Drag across the silver to scratch it off.';
      nameEl.textContent = win;
      nameEl.style.fontSize = `clamp(22px, ${Math.min(9, 60 / Math.max(4, win.length))}vw, 64px)`;
      foil();
    }));

    function foil() {
      W = box.clientWidth; H = box.clientHeight;
      cv.width = W; cv.height = H;
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#9da5a8'); g.addColorStop(0.45, '#e3e7e8'); g.addColorStop(0.55, '#c4cacc'); g.addColorStop(1, '#868e91');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(60,66,68,.35)'; ctx.font = '700 15px "Alegreya Sans", sans-serif';
      for (let y = 22; y < H; y += 30) for (let x = (y / 30) % 2 ? -40 : 0; x < W; x += 130) ctx.fillText('SCRATCH HERE', x, y);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = 34;
    }

    // Share of the foil already gone, sampled on a coarse grid.
    function cleared() {
      const d = ctx.getImageData(0, 0, W, H).data;
      let gone = 0, all = 0;
      for (let y = 4; y < H; y += 8) for (let x = 4; x < W; x += 8) { all++; if (d[(y * W + x) * 4 + 3] < 40) gone++; }
      return gone / all;
    }
    function reveal() {
      if (done) return;
      done = true; btn.disabled = true; app.busy(true);
      cv.classList.add('gone'); nameEl.removeAttribute('aria-hidden');
      Sound.ding();
      call.textContent = 'Winner!';
      timer = setTimeout(() => app.result({ name: win, line: 'The ticket says' }), 1100);
    }
    const at = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (W / r.width), y: (e.clientY - r.top) * (H / r.height) }; };
    function scratch(e) {
      if (done || !W || !(e.buttons & 1)) return (lastPt = null);
      const p = at(e);
      ctx.beginPath(); ctx.moveTo((lastPt || p).x, (lastPt || p).y); ctx.lineTo(p.x + 0.1, p.y); ctx.stroke();
      lastPt = p;
      if (e.timeStamp - lastTick > 70) { lastTick = e.timeStamp; Sound.tick(); }
      if (++moves % 12 === 0 && cleared() > 0.55) reveal();
    }
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); lastPt = null; scratch(e); });
    cv.addEventListener('pointermove', scratch);
    cv.addEventListener('pointerup', () => (lastPt = null));
    btn.addEventListener('click', () => { if (win) { Sound.whoosh(); reveal(); } });
    this.unmount = () => clearTimeout(timer);
  },
};
