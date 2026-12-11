// Shell game. Cups sit on entries (three for names, half the outcomes for outcomes). Watch them, then follow the one you want through the shuffle.
Modes.shells = {
  label: 'Shell game', min: 2,
  mount(el, app) {
    // shortcut: capped at 8 cups so they still fit side by side
    const items = app.items(), outcomes = app.pool() === 'outcomes';
    const N = outcomes ? Math.min(8, Math.max(2, Math.floor((app.good().length + app.bad().length) / 2))) : 3, under = U.shuffle(items).slice(0, N);
    while (under.length < N) under.push(items[(Math.random() * items.length) | 0]);
    el.innerHTML = `
      <div class="sg">
        <div class="sg-table" style="--n:${N}">${under.map((_, i) => `<button class="sg-cup up" style="--slot:${i}" disabled aria-label="Cup ${i + 1}"><span class="sg-tag"></span><span class="sg-shell"></span></button>`).join('')}</div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls"><button class="btn">Shuffle</button><p class="hint">Remember what's under each cup.</p></div>
      </div>`;
    const cups = [...el.querySelectorAll('.sg-cup')], btn = el.querySelector('.btn'), hint = el.querySelector('.hint'), call = el.querySelector('.race-call');
    cups.forEach((c, i) => (c.querySelector('.sg-tag').textContent = under[i]));
    const slot = cups.map((_, i) => i), timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));

    btn.addEventListener('click', () => {
      btn.disabled = true; app.busy(true);
      cups.forEach(c => c.classList.remove('up'));
      Sound.thunk();
      hint.textContent = 'Keep your eye on the cup.';
      let t = 700;
      for (let k = 0; k < 10 + N * 2; k++) {
        const d = Math.max(190, 480 - k * 24);
        later(() => {
          const a = (Math.random() * N) | 0, b = (a + 1 + ((Math.random() * (N - 1)) | 0)) % N;
          [slot[a], slot[b]] = [slot[b], slot[a]];
          cups.forEach((c, i) => { c.style.transitionDuration = d + 'ms'; c.style.setProperty('--slot', slot[i]); c.classList.toggle('front', i === a); });
          Sound.flip();
        }, t);
        t += d + 50;
      }
      later(() => {
        app.busy(false);
        cups.forEach(c => { c.disabled = false; c.classList.remove('front'); });
        hint.textContent = 'Pick a cup.';
        cups[0].focus({ preventScroll: true });
      }, t + 100);
    });

    cups.forEach((c, i) => c.addEventListener('click', () => {
      cups.forEach(o => (o.disabled = true));
      app.busy(true);
      c.classList.add('up'); Sound.ding();
      call.textContent = under[i];
      later(() => cups.forEach(o => o.classList.add('up')), 700);
      later(() => app.result({ name: under[i], line: 'Under the cup' }), 1500);
    }));
    this.unmount = () => timers.forEach(clearTimeout);
  },
};
