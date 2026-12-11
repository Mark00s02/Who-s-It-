// High striker. Swing when the needle is high; the puck climbs the tower and stops on a hidden rung.
Modes.striker = {
  label: 'High striker', min: 2,
  mount(el, app) {
    // shortcut: at most 14 rungs, so a long list only puts 14 entries on the tower
    const rungs = U.shuffle(app.items()).slice(0, 14), n = rungs.length;
    el.innerHTML = `
      <div class="hs">
        <div class="hs-rig">
          <div class="hs-tower">
            <img class="hs-bell" src="assets/fair/bell.svg" alt="">
            <div class="hs-shaft"><ol class="hs-rungs">${rungs.map(() => '<li><span>?</span></li>').join('')}</ol><span class="hs-puck" aria-hidden="true"></span></div>
            <div class="hs-pad" aria-hidden="true"></div>
          </div>
          <div class="hs-meter" aria-hidden="true"><span class="hs-needle"></span></div>
          <img class="hs-hammer" src="assets/fair/hammer.svg" alt="">
        </div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls"><button class="btn">Swing</button><p class="hint">Swing when the needle is high. The rungs stay hidden until the puck stops. Space works too.</p></div>
      </div>`;
    const lis = [...el.querySelectorAll('.hs-rungs li')], puck = el.querySelector('.hs-puck'), needle = el.querySelector('.hs-needle');
    const btn = el.querySelector('.btn'), call = el.querySelector('.race-call'), rig = el.querySelector('.hs-rig');
    let phase = Math.random() * 6, last = 0, raf = 0, swung = false, timer = 0;
    const power = () => (1 - Math.cos(phase)) / 2;
    (function wave(ts) {
      if (last) phase += ((ts - last) / 1000) * 2.8;
      last = ts;
      needle.style.bottom = power() * 100 + '%';
      if (!swung) raf = requestAnimationFrame(wave);
    })(0);

    function swing() {
      if (swung) return;
      swung = true; btn.disabled = true; app.busy(true);
      const p = Math.min(0.999, Math.max(0, power() + (Math.random() - 0.5) * 0.08)), idx = Math.floor(p * n);
      rig.classList.add('hit');
      Sound.thunk();
      const t0 = performance.now() + 180, D = 500 + 800 * p;
      raf = requestAnimationFrame(function up(ts) {
        const t = Math.max(0, Math.min(1, (ts - t0) / D)), e = 1 - (1 - t) ** 3;
        puck.style.bottom = `${((e * (idx + 0.5)) / n) * 100}%`;
        if (t < 1) raf = requestAnimationFrame(up); else land(idx);
      });
    }
    function land(idx) {
      lis.forEach((li, i) => (li.firstChild.textContent = rungs[i]));
      lis[idx].classList.add('hit');
      if (idx === n - 1) { Sound.clang(); el.querySelector('.hs-bell').classList.add('rang'); call.textContent = 'Ding! Right to the top.'; }
      else Sound.tick();
      timer = setTimeout(() => app.result({ name: rungs[idx], line: 'The puck stopped at' }), 1400);
    }
    btn.addEventListener('click', swing);
    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); swing(); } };
    window.addEventListener('keydown', onKey);
    this.unmount = () => { cancelAnimationFrame(raf); clearTimeout(timer); window.removeEventListener('keydown', onKey); };
  },
};
