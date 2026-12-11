// Bingo cage. Every entry is a numbered ball. Turn the crank and one ball rolls out.
Modes.bingo = {
  label: 'Bingo cage', min: 2,
  mount(el, app) {
    // shortcut: 30 balls at most, so a long list only puts 30 entries in the cage
    const balls = U.shuffle(app.items()).slice(0, 30), n = balls.length;
    const HUE = [8, 38, 140, 200, 280];
    el.innerHTML = `
      <div class="bg">
        <div class="bg-rig">
          <div class="bg-cage"><div class="bg-wire"></div>${balls.map((_, i) => `<span class="bg-ball" style="--h:${HUE[i % 5]}">${i + 1}</span>`).join('')}</div>
          <div class="bg-chute"></div>
        </div>
        <ol class="bg-board">${balls.map(b => `<li></li>`).join('')}</ol>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls"><button class="btn big">Turn the crank</button><p class="hint">Each ball carries the entry with its number on the board.</p></div>
      </div>`;
    const els = [...el.querySelectorAll('.bg-ball')], rows = [...el.querySelectorAll('.bg-board li')];
    const btn = el.querySelector('.btn'), call = el.querySelector('.race-call'), cage = el.querySelector('.bg-cage');
    rows.forEach((li, i) => (li.textContent = balls[i]));
    const timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    // Spots as fractions of the cage radius; settled balls rest in the lower half.
    function place(settled) {
      els.forEach(b => {
        const a = settled ? Math.PI * (0.12 + Math.random() * 0.76) : Math.random() * Math.PI * 2;
        const r = settled ? 0.45 + Math.random() * 0.38 : Math.sqrt(Math.random()) * 0.82;
        b.style.left = 50 + Math.cos(a) * r * 50 + '%';
        b.style.top = 50 + Math.sin(a) * r * 50 + '%';
      });
    }
    place(true);
    btn.addEventListener('click', () => {
      btn.disabled = true; app.busy(true);
      cage.classList.add('turning');
      for (let t = 0; t < 2600; t += 130) later(() => { place(false); if (t % 390 === 0) Sound.tick(); }, t);
      later(() => {
        cage.classList.remove('turning'); place(true);
        const i = (Math.random() * n) | 0;
        els[i].classList.add('out'); Sound.thunk();
        later(() => {
          rows[i].classList.add('hit'); rows[i].scrollIntoView({ block: 'nearest' });
          call.textContent = `Ball ${i + 1}: ${balls[i]}`; Sound.ding();
          later(() => app.result({ name: balls[i], line: `Out rolls ball ${i + 1}` }), 1300);
        }, 800);
      }, 2700);
    });
    this.unmount = () => timers.forEach(clearTimeout);
  },
};
