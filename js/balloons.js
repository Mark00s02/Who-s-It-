// Balloon darts. Every entry is hidden inside a balloon on the wall. The sight drifts by itself, so time the throw.
Modes.balloons = {
  label: 'Balloon darts', min: 2,
  mount(el, app) {
    const items = U.shuffle(app.items()), n = items.length;
    const COLOURS = ['#c23b3b', '#2f6f7c', '#d8a42b', '#6b3f7a', '#3f8a5a', '#d0663a', '#2b4f8a'];
    el.innerHTML = `
      <div class="bd">
        <div class="bd-wall" role="img" aria-label="A wall of balloons. A sight drifts across it."><div class="bd-sight"></div></div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls">
          <button class="btn big">Throw a dart</button>
          <p class="hint">The sight drifts by itself. Click the wall or press Space when it's over a balloon.${app.pool() === 'outcomes' ? ' Pop 5: whichever comes up 3 times first, good or bad, is your result.' : ''}</p>
        </div>
      </div>`;
    const wall = el.querySelector('.bd-wall'), sight = el.querySelector('.bd-sight');
    const btn = el.querySelector('.btn'), call = el.querySelector('.race-call');
    const timers = [], later = (fn, ms) => timers.push(setTimeout(fn, ms));
    let W = 0, H = 0, D = 60, t = Math.random() * 10, last = performance.now(), raf = 0, sx = 0, sy = 0;
    let busy = false, won = false, tries = 0;
    const best = app.pool() === 'outcomes' ? U.bestOf5(app.good()) : null; // outcomes: best of 5 pops

    const balloons = items.map((name, i) => {
      const b = document.createElement('div');
      b.className = 'bln';
      b.style.setProperty('--c', COLOURS[i % COLOURS.length]);
      b.style.setProperty('--sway', (Math.random() * 2 + 2).toFixed(2) + 's');
      b.style.animationDelay = -Math.random() * 3 + 's';
      wall.appendChild(b);
      return { el: b, name, x: 0, y: 0 };
    });

    function layout() {
      W = wall.clientWidth; H = Math.max(360, Math.min(520, W * 0.62));
      wall.style.height = H + 'px';
      const cols = Math.max(3, Math.ceil(Math.sqrt(n * (W / H)))), rows = Math.ceil(n / cols);
      const gx = (W - 40) / cols, gy = (H - 40) / rows;
      D = Math.max(34, Math.min(130, gx * 0.82, (gy * 0.82) / 1.2));
      wall.style.setProperty('--d', D + 'px');
      balloons.forEach((b, i) => {
        const row = (i / cols) | 0, inRow = Math.min(cols, n - row * cols), col = i % cols;
        b.x = 20 + (col + 0.5 + (cols - inRow) / 2) * gx + (Math.random() - 0.5) * gx * 0.2;
        b.y = 20 + (row + 0.45) * gy + (Math.random() - 0.5) * gy * 0.15;
        b.el.style.left = b.x - D / 2 + 'px'; b.el.style.top = b.y - D * 0.6 + 'px';
      });
    }

    // The sight loops on an uneven path; the further you get, the faster it moves.
    function step(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!busy) t += dt * (1 + tries * 0.12);
      sx = W / 2 + (W / 2 - 30) * Math.sin(t * 1.1 + 0.7 * Math.sin(t * 0.43));
      sy = H / 2 + (H / 2 - 30) * Math.sin(t * 1.7 + 1.3);
      sight.style.transform = `translate(${sx}px, ${sy}px)`;
      raf = requestAnimationFrame(step);
    }

    function throwDart() {
      if (busy || won) return;
      busy = true; tries++; btn.disabled = true; app.busy(true);
      const x = sx, y = sy;
      const dart = document.createElement('div');
      dart.className = 'bd-dart';
      dart.style.left = x + 'px'; dart.style.top = y + 'px';
      wall.appendChild(dart);
      Sound.whoosh();
      later(() => {
        // a balloon is roughly an ellipse D wide, 1.2D tall
        const hit = balloons.filter(b => !b.gone && ((x - b.x) / (D * 0.5)) ** 2 + ((y - b.y) / (D * 0.6)) ** 2 <= 1)[0];
        if (!hit) {
          Sound.thunk();
          call.textContent = tries === 1 ? 'Missed! Into the wall. Throw again.' : `Missed again. Dart ${tries + 1} coming up.`;
          busy = false; btn.disabled = false; app.busy(false);
          return;
        }
        hit.gone = true; dart.remove();
        hit.el.classList.add('pop'); Sound.bang();
        const tag = document.createElement('span');
        tag.className = 'bd-tag' + (best ? ' small' : ''); tag.textContent = hit.name;
        tag.style.left = hit.x + 'px'; tag.style.top = hit.y + 'px';
        wall.appendChild(tag);
        if (best) {
          const over = best.add(hit.name) || balloons.every(b => b.gone);
          call.textContent = `Pop! ${hit.name}. ${U.tally(best.score())}`;
          if (!over) { busy = false; btn.disabled = false; app.busy(false); return; }
          won = true;
          const r = best.result();
          return later(() => app.result({ name: r.name, line: `${r.won} of ${r.of} balloons came up ${r.safe ? 'good' : 'bad'}. You get`, safe: r.safe }), 1400);
        }
        won = true;
        call.textContent = `Pop! Inside: ${hit.name}`;
        later(() => app.result({ name: hit.name, line: tries > 1 ? `Dart ${tries} popped the balloon` : 'First dart popped the balloon' }), 1400);
      }, 260);
    }

    btn.addEventListener('click', throwDart);
    wall.addEventListener('pointerdown', throwDart);
    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); throwDart(); } };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', layout);
    layout();
    raf = requestAnimationFrame(step);
    this.unmount = () => {
      cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey); window.removeEventListener('resize', layout);
    };
  },
};
