// Foot race. Every entry gets a runner (Kenney "Toon Characters", CC0, real run-cycle frames).
// Speeds wander at random with surges and fades, so everyone has the same chance; first across the line is the pick.
Modes.race = {
  label: 'Foot race', min: 2,
  mount(el, app) {
    const R = 'assets/racers/';
    const CHARS = ['femalePerson', 'malePerson', 'femaleAdventurer', 'maleAdventurer', 'robot', 'zombie'];
    const names = U.shuffle(app.items()), n = names.length;
    const laneH = Math.max(34, Math.min(70, Math.floor(420 / n)));
    el.innerHTML = `
      <div class="race">
        <div class="track" style="--lane:${laneH}px">
          <div class="finish"></div>
        </div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls">
          <button class="btn big">Start the race</button>
          <p class="hint">Everyone gets a runner. First across the line is the pick.</p>
        </div>
      </div>`;
    const track = el.querySelector('.track'), btn = el.querySelector('.btn'), call = el.querySelector('.race-call');
    const timers = [], later = (fn, ms) => timers.push(setTimeout(fn, ms));
    let raf = 0, last = 0, t = 0, running = false, done = false;

    const runners = names.map((name, i) => {
      const ch = CHARS[i % CHARS.length];
      const lane = document.createElement('div');
      lane.className = 'rlane';
      lane.innerHTML = `<span class="bib"></span><div class="run-area"><img class="runner" alt="" src="${R}${ch}_idle.png"></div>`;
      lane.querySelector('.bib').textContent = name;
      track.appendChild(lane);
      return { name, ch, img: lane.querySelector('.runner'), area: lane.querySelector('.run-area'), lane, x: 0, v: 0, target: 0, next: 0, phase: Math.random() * 3, frame: -1 };
    });
    // Warm the cache so the first strides don't flicker.
    CHARS.forEach(c => ['run0', 'run1', 'run2', 'cheer1'].forEach(p => (new Image().src = `${R}${c}_${p}.png`)));

    const dist = () => runners[0].area.clientWidth - laneH * 1.1; // where the runner's front reaches the line

    function go() {
      if (running || done) return;
      running = true; btn.disabled = true; app.busy(true);
      ['3', '2', '1'].forEach((s, i) => later(() => { call.textContent = s; Sound.tick(); }, i * 700));
      later(() => {
        call.textContent = 'Go!';
        Sound.click(); Sound.whoosh();
        const base = dist() / 6.5; // about a 6–7 second race
        runners.forEach(r => { r.base = base; r.v = base * (0.5 + Math.random() * 0.3); r.target = base; });
        last = performance.now();
        raf = requestAnimationFrame(step);
      }, 2100);
    }

    function step(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const D = dist();
      let winner = null;
      runners.forEach(r => {
        if (t > r.next) { r.target = r.base * (0.65 + Math.random() * 0.75); r.next = t + 0.35 + Math.random() * 0.8; }
        r.v += (r.target - r.v) * Math.min(1, dt * 2.5);
        const prev = r.x;
        r.x = Math.min(D, r.x + r.v * dt);
        r.phase += r.v * dt / (laneH * 0.45);
        const f = Math.floor(r.phase) % 3;
        if (f !== r.frame) { r.frame = f; r.img.src = `${R}${r.ch}_run${f}.png`; }
        r.img.style.transform = `translateX(${r.x}px)`;
        // Photo finish: if several cross in one frame, the one needing the least time to reach the line wins.
        if (r.x >= D) { r.cross = (D - prev) / r.v; if (!winner || r.cross < winner.cross) winner = r; }
      });
      // Call the leader now and then so it sounds like a race.
      if (Math.floor(t) !== Math.floor(t - dt) && t > 1.5) {
        const lead = runners.reduce((a, b) => (b.x > a.x ? b : a));
        call.textContent = `${lead.name} leads`;
      }
      if (winner) return finish(winner);
      raf = requestAnimationFrame(step);
    }

    function finish(w) {
      done = true; running = false;
      runners.forEach(r => { if (r !== w) r.img.src = `${R}${r.ch}_idle.png`; });
      w.img.src = `${R}${w.ch}_cheer1.png`;
      w.lane.classList.add('won');
      call.textContent = `${w.name} wins it`;
      Sound.ding();
      later(() => app.result({ name: w.name, line: 'First across the line' }), 1300);
    }

    btn.addEventListener('click', go);
    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); go(); } };
    window.addEventListener('keydown', onKey);
    this.unmount = () => { cancelAnimationFrame(raf); timers.forEach(clearTimeout); window.removeEventListener('keydown', onKey); };
  },
};
