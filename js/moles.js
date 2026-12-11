// Whack-a-critter. Critters (Kenney Animal Pack, CC0) pop out of the holes wearing name tags. Whack one before it ducks.
Modes.moles = {
  label: 'Whack-a-critter', min: 2,
  mount(el, app) {
    const items = app.items(), HOLES = 9;
    const CRIT = ['bear', 'dog', 'frog', 'monkey', 'panda', 'pig', 'rabbit', 'owl', 'penguin', 'hippo', 'cow', 'chick'];
    el.innerHTML = `
      <div class="wm">
        <div class="wm-field">${Array.from({ length: HOLES }, () => `<div class="wm-hole"><button class="wm-crit" disabled><img alt=""><span class="wm-tag"></span></button></div>`).join('')}</div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls"><button class="btn big">Start</button><p class="hint">Critters pop up wearing name tags. Whack one before it ducks back down.</p></div>
      </div>`;
    const crits = [...el.querySelectorAll('.wm-crit')], btn = el.querySelector('.btn'), call = el.querySelector('.race-call');
    let on = false, timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const pick = a => a[(Math.random() * a.length) | 0];
    function pop() {
      if (!on) return;
      const free = crits.filter(c => !c.classList.contains('up'));
      if (free.length) {
        const c = pick(free), stay = 800 + Math.random() * 700;
        c.dataset.name = pick(items);
        c.querySelector('img').src = `assets/plush/${pick(CRIT)}.png`;
        c.querySelector('.wm-tag').textContent = c.dataset.name;
        c.setAttribute('aria-label', `Critter wearing ${c.dataset.name}`);
        c.classList.add('up'); c.disabled = false;
        later(() => { if (on) { c.classList.remove('up'); c.disabled = true; } }, stay);
      }
      later(pop, 350 + Math.random() * 450);
    }
    btn.addEventListener('click', () => { btn.hidden = true; on = true; call.textContent = 'Go!'; pop(); });
    crits.forEach(c => c.addEventListener('click', () => {
      if (!on || !c.classList.contains('up')) return;
      on = false; app.busy(true);
      crits.forEach(o => { o.disabled = true; if (o !== c) o.classList.remove('up'); });
      c.classList.add('bonk'); Sound.thunk();
      call.textContent = 'Bonk!';
      later(() => app.result({ name: c.dataset.name, line: 'You whacked' }), 1200);
    }));
    this.unmount = () => { on = false; timers.forEach(clearTimeout); };
  },
};
