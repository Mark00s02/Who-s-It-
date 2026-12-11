// Shooting-gallery stall (Kenney "Shooting Gallery", CC0). Every entry is written on the back of a duck.
// Ducks glide along two lanes; shoot one and it flips round to show what it was carrying.
Modes.ducks = {
  label: 'Duck shoot', min: 2,
  mount(el, app) {
    const G = 'assets/gallery/';
    const SPACING = 150, SPEED = 85; // px between ducks, px per second
    const items = U.shuffle(app.items());
    const colours = ['yellow', 'brown', 'white'];
    el.innerHTML = `
      <div class="gal">
        <div class="gal-booth">
          <img class="gal-tree t1" src="${G}tree_pine.png" alt=""><img class="gal-tree t2" src="${G}tree_oak.png" alt="">
          <img class="gal-cloud c1" src="${G}cloud1.png" alt=""><img class="gal-cloud c2" src="${G}cloud2.png" alt="">
          <div class="lane back"></div>
          <div class="strip grass"></div>
          <div class="lane front"></div>
          <div class="strip water"></div>
          <div class="valance"></div>
          <img class="curtain l" src="${G}curtain.png" alt=""><img class="curtain r" src="${G}curtain.png" alt="">
        </div>
        <p class="hint" aria-live="polite">${app.pool() === 'outcomes' ? 'You get 5 shots. Whichever comes up 3 times first, good or bad, is your result.' : "Shoot a duck. What's on its back is the pick."}</p>
      </div>`;
    const booth = el.querySelector('.gal-booth'), hint = el.querySelector('.hint');
    const lanes = [el.querySelector('.lane.back'), el.querySelector('.lane.front')];
    const timers = [];
    let shot = false;
    const best = app.pool() === 'outcomes' ? U.bestOf5(app.good()) : null; // outcomes: best of 5 shots

    const ducks = items.map((name, i) => {
      const b = document.createElement('button');
      b.className = 'duck';
      b.setAttribute('aria-label', 'Duck');
      b.innerHTML = `
        <span class="duck-bob">
          <span class="duck-flip">
            <img class="duck-front" src="${G}duck_${colours[i % 3]}.png" alt="">
            <span class="duck-back"><img src="${G}duck_back.png" alt=""><span class="duck-tag"></span></span>
          </span>
          <img class="duck-hole" src="${G}shot_brown_large.png" alt="">
        </span>
        <img class="duck-stick" src="${G}stick_wood.png" alt="">`;
      b.querySelector('.duck-tag').textContent = name;
      b.dataset.name = name;
      b.addEventListener('click', e => shoot(b, e));
      return b;
    });

    // Split the ducks over the two lanes and space them evenly along a loop at least as wide as the booth.
    function layout() {
      const W = booth.clientWidth;
      [0, 1].forEach(l => {
        const mine = ducks.filter((_, i) => i % 2 === l);
        const loop = Math.max(W + SPACING, mine.length * SPACING);
        const dur = loop / SPEED;
        lanes[l].style.setProperty('--loop', loop + 'px');
        mine.forEach((d, k) => {
          d.style.animationDuration = dur + 's';
          d.style.animationDelay = -(k * SPACING) / SPEED + 's';
          lanes[l].appendChild(d);
        });
      });
    }

    function shoot(d, e) {
      if (shot || d.classList.contains('hit')) return;
      shot = true;
      app.busy(true);
      Sound.bang();
      booth.classList.add('frozen');
      const r = d.querySelector('.duck-bob').getBoundingClientRect();
      const hole = d.querySelector('.duck-hole');
      hole.style.left = Math.max(10, Math.min(r.width - 40, e.clientX - r.left - 15)) + 'px';
      hole.style.top = Math.max(10, Math.min(r.height - 40, e.clientY - r.top - 15)) + 'px';
      d.classList.add('hit');
      if (best) return tally(d);
      ducks.forEach(o => o !== d && o.classList.add('dim'));
      timers.push(setTimeout(() => { d.classList.add('flipped'); Sound.flip(); hint.textContent = `It says: ${d.dataset.name}`; }, 450));
      timers.push(setTimeout(() => app.result({ name: d.dataset.name, line: 'You shot the duck marked' }), 1600));
    }

    // Outcomes: the shot duck shows its outcome, shrinks back into the lane, and play goes on until one side has 3.
    function tally(d) {
      timers.push(setTimeout(() => {
        d.classList.add('flipped'); Sound.flip();
        const over = best.add(d.dataset.name) || ducks.every(o => o.classList.contains('hit'));
        hint.textContent = `${d.dataset.name}. ${U.tally(best.score())}`;
        if (over) {
          const r = best.result();
          ducks.forEach(o => !o.classList.contains('hit') && o.classList.add('dim'));
          return timers.push(setTimeout(() => app.result({ name: r.name, line: `${r.won} of ${r.of} shots came up ${r.safe ? 'good' : 'bad'}. You get`, safe: r.safe }), 1300));
        }
        timers.push(setTimeout(() => { d.classList.add('done'); booth.classList.remove('frozen'); shot = false; app.busy(false); }, 900));
      }, 450));
    }

    layout();
    window.addEventListener('resize', layout);
    this.unmount = () => { timers.forEach(clearTimeout); window.removeEventListener('resize', layout); };
  },
};
