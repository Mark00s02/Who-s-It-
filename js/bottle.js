// Spin the bottle. Everyone sits around the table; wherever the neck stops is the pick.
Modes.bottle = {
  label: 'Spin the bottle', min: 2,
  mount(el, app) {
    // shortcut: 24 seats at most so the names stay readable
    const names = U.shuffle(app.items()).slice(0, 24), n = names.length, seg = 360 / n;
    el.innerHTML = `
      <div class="sb">
        <div class="sb-table" style="--n:${n}">
          ${names.map((_, i) => `<span class="sb-seat" style="--a:${i * seg}deg"></span>`).join('')}
          <img class="sb-bottle" src="assets/fair/bottle.svg" alt="">
        </div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls"><button class="btn big">Spin the bottle</button><p class="hint">Space works too.</p></div>
      </div>`;
    const seats = [...el.querySelectorAll('.sb-seat')], bottle = el.querySelector('.sb-bottle');
    const btn = el.querySelector('.btn'), call = el.querySelector('.race-call');
    seats.forEach((s, i) => (s.textContent = names[i]));
    let spun = false, timer = 0;
    function spin() {
      if (spun) return;
      spun = true; btn.disabled = true; app.busy(true);
      const idx = (Math.random() * n) | 0, jitter = (Math.random() - 0.5) * seg * 0.6;
      bottle.style.setProperty('--rot', `${360 * (4 + ((Math.random() * 3) | 0)) + idx * seg + jitter}deg`);
      Sound.whoosh();
      timer = setTimeout(() => {
        Sound.thunk();
        seats[idx].classList.add('hit');
        call.textContent = names[idx];
        timer = setTimeout(() => app.result({ name: names[idx], line: 'The bottle points at' }), 1200);
      }, 4300);
    }
    btn.addEventListener('click', spin);
    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); spin(); } };
    window.addEventListener('keydown', onKey);
    this.unmount = () => { clearTimeout(timer); window.removeEventListener('keydown', onKey); };
  },
};
