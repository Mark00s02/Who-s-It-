Modes.wheel = {
  label: 'The wheel', min: 2,
  mount(el, app) {
    // Start mixed: items arrive grouped (all good outcomes, then all bad), which clumps the slices.
    const names = U.shuffle(app.items()), n = names.length, TAU = Math.PI * 2, seg = TAU / n, POINTER = -Math.PI / 2;
    const palette = [['#8a2530', '#ece2cb'], ['#ece2cb', '#231a14'], ['#2f6f7c', '#ece2cb'], ['#d8a42b', '#231a14'], ['#5b3352', '#ece2cb'], ['#e2d2a8', '#231a14']];
    // Avoid the last slice matching the first when they meet.
    const colorFor = i => palette[(i === n - 1 && i % palette.length === 0) ? 2 : i % palette.length];

    el.innerHTML = `
      <div class="wheel">
        <div class="wheel-box">
          <canvas aria-label="Wheel with ${n} names"></canvas>
          <svg class="flapper" viewBox="0 0 40 60" aria-hidden="true"><path d="M20 58 L8 15 A12 12 0 1 1 32 15 Z"/><circle cx="20" cy="14" r="4.5"/></svg>
        </div>
        <div class="controls"><div class="wheel-btns"><button class="btn big" data-act="spin">Spin</button><button class="btn" data-act="shuffle">Shuffle</button></div><p class="hint">or press space to spin</p></div>
      </div>`;
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
    const flap = el.querySelector('.flapper'), btn = el.querySelector('[data-act=spin]'), shufBtn = el.querySelector('[data-act=shuffle]');
    let size = 0, rot = Math.random() * TAU, vel = 0, raf = 0, last = 0, flapA = 0, spinning = false, alive = true;
    let prevIdx = U.segmentAt(rot, n, POINTER);

    function fitText(t, x, maxPx, maxW) {
      let px = Math.max(12, Math.floor(maxPx));
      const font = () => (ctx.font = `${px}px Rye, Georgia, serif`);
      font();
      while (ctx.measureText(t).width > maxW && px > 12) { px--; font(); }
      if (ctx.measureText(t).width <= maxW) return ctx.fillText(t, x, 1);
      let s = t;
      while (ctx.measureText(s + '…').width > maxW && s.length > 1) s = s.slice(0, -1);
      ctx.fillText(s + '…', x, 1);
    }

    function draw() {
      const r = size / 2, R = r - 16;
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(r, r);

      let g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.2, 0, 0, r);
      g.addColorStop(0, '#f3d98f'); g.addColorStop(0.7, '#c79a3e'); g.addColorStop(1, '#6e4f1c');
      ctx.beginPath(); ctx.arc(0, 0, r - 1, 0, TAU); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = 2; ctx.strokeStyle = '#231a14'; ctx.stroke();

      ctx.save();
      ctx.rotate(rot);
      for (let i = 0; i < n; i++) {
        const [bg, fg] = colorFor(i);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, i * seg, (i + 1) * seg); ctx.closePath();
        ctx.fillStyle = bg; ctx.fill();
        ctx.strokeStyle = 'rgba(35,26,20,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.save();
        ctx.rotate(i * seg + seg / 2);
        ctx.fillStyle = fg; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
        fitText(names[i], R - 18, Math.min(28, R * seg * 0.42), R * 0.68);
        ctx.restore();
      }
      for (let i = 0; i < n; i++) {
        const a = i * seg;
        ctx.beginPath(); ctx.arc(Math.cos(a) * (R + 8), Math.sin(a) * (R + 8), 3.4, 0, TAU);
        ctx.fillStyle = '#fff3c9'; ctx.fill(); ctx.strokeStyle = '#231a14'; ctx.lineWidth = 1; ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.strokeStyle = '#231a14'; ctx.lineWidth = 2.5; ctx.stroke();
      g = ctx.createRadialGradient(-R * 0.04, -R * 0.04, 2, 0, 0, R * 0.14);
      g.addColorStop(0, '#fbe6a6'); g.addColorStop(1, '#8d6726');
      ctx.beginPath(); ctx.arc(0, 0, R * 0.13, 0, TAU); ctx.fillStyle = g; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * 0.04, 0, TAU); ctx.fillStyle = '#231a14'; ctx.fill();
      ctx.restore();
    }

    function resize() {
      size = Math.max(240, Math.min(el.clientWidth - 44, 540));
      const d = window.devicePixelRatio || 1;
      cv.width = cv.height = Math.round(size * d);
      cv.style.width = cv.style.height = size + 'px';
      ctx.setTransform(d, 0, 0, d, 0, 0);
      draw();
    }

    function spin() {
      if (spinning) return;
      spinning = true; btn.disabled = shufBtn.disabled = true; app.busy(true);
      vel = 16 + Math.random() * 10;
      last = performance.now();
      Sound.whoosh();
      raf = requestAnimationFrame(step);
    }

    function step(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      // Friction plus a constant drag, so it slows naturally and actually stops.
      vel = Math.max(0, vel - (0.6 + 0.35 * vel) * dt);
      if (vel < 0.03) vel = 0;
      rot += vel * dt;
      const idx = U.segmentAt(rot, n, POINTER);
      if (idx !== prevIdx) {
        prevIdx = idx;
        Sound.tick();
        flapA = -Math.min(30, 8 + vel * 1.6);
        if (vel) vel = Math.max(0.0, vel - 0.04); // each peg steals a little speed
      }
      flapA *= 0.8;
      flap.style.transform = `rotate(${flapA}deg)`;
      draw();
      if (vel > 0 || Math.abs(flapA) > 0.4) raf = requestAnimationFrame(step);
      else finish(idx);
    }

    function finish(idx) {
      spinning = false; btn.disabled = shufBtn.disabled = false;
      flap.style.transform = '';
      app.result({ name: names[idx], line: 'The wheel stopped on' });
    }

    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); spin(); } };
    function shuffle() {
      if (spinning) return;
      spinning = true; btn.disabled = shufBtn.disabled = true;
      Sound.whoosh();
      for (let k = 0; k < 6; k++) setTimeout(Sound.tick, 60 + k * 70);
      cv.classList.remove('shuffling'); void cv.offsetWidth; cv.classList.add('shuffling');
      // Swap the order while the wheel is at its smallest, mid-animation.
      setTimeout(() => { if (!alive) return; names.splice(0, n, ...U.shuffle(names)); prevIdx = U.segmentAt(rot, n, POINTER); draw(); }, 280);
      setTimeout(() => { if (!alive) return; cv.classList.remove('shuffling'); spinning = false; btn.disabled = shufBtn.disabled = false; }, 620);
    }

    btn.addEventListener('click', spin);
    shufBtn.addEventListener('click', shuffle);
    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKey);
    resize();
    if (document.fonts) document.fonts.ready.then(() => alive && draw());

    this.unmount = () => {
      alive = false;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
    };
  },
};
