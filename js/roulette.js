// One live round in six. An NPC holds the gun to his own head and pulls once per turn, cycling through
// the list, and whatever turn it fires on is the pick. Character parts: Kenney (CC0). Revolver: OpenGameArt (CC0).
Modes.roulette = {
  label: 'Roulette', min: 2, outcomeEvent: true,
  mount(el, app) {
    // Names: he pulls once per name until it fires. Outcomes: one pull, click = good, bang = bad.
    const outcomes = app.pool() === 'outcomes';
    const order = outcomes ? [] : U.shuffle(app.items());
    const pickOf = arr => arr[(Math.random() * arr.length) | 0];
    const C = 200, rad = d => (d * Math.PI) / 180;
    const at = (deg, r) => [C + Math.cos(rad(deg)) * r, C + Math.sin(rad(deg)) * r];
    const bullet = (Math.random() * 6) | 0;
    let turn = 0, rot = 0, spun = false, locked = false, raf = 0;
    const timers = [], later = (fn, ms) => timers.push(setTimeout(fn, ms));

    const flutes = [0, 1, 2, 3, 4, 5].map(i => {
      const d = i * 60 - 60, [x, y] = at(d, 160);
      return `<ellipse cx="${x}" cy="${y}" rx="24" ry="40" transform="rotate(${d + 90} ${x} ${y})"/>`;
    }).join('');
    const chambers = [0, 1, 2, 3, 4, 5].map(i => {
      const [x, y] = at(i * 60 - 90, 92);
      return `<circle cx="${x}" cy="${y}" r="37" fill="#262c2e" stroke="#15191a" stroke-width="2"/>
        <circle cx="${x}" cy="${y}" r="29" fill="url(#rr-hole)"/>
        <g class="slug" data-i="${i}" opacity="0"><circle cx="${x}" cy="${y}" r="27" fill="url(#rr-brass)" stroke="#5a4218" stroke-width="2"/><circle cx="${x}" cy="${y}" r="9" fill="#d9b468" stroke="#5a4218" stroke-width="1.5"/></g>`;
    }).join('');
    const A = 'assets/npc-';

    el.innerHTML = `
      <div class="rr">
        <div class="rr-scene">
          <div class="npc" aria-hidden="true">
            <div class="npc-fig">
              <img class="leg l" src="${A}leg.png" alt=""><img class="leg r" src="${A}leg.png" alt="">
              <img class="arm-free" src="${A}arm.png" alt=""><img class="hand-free" src="${A}hand.png" alt="">
              <img class="torso" src="${A}body.png" alt="">
              <img class="head h-calm" src="${A}head.png" alt="">
              <img class="head h-focus" src="${A}headFocus.png" alt="">
              <img class="head h-shock" src="${A}headShock.png" alt="">
              <div class="gunarm">
                <img class="arm" src="${A}arm.png" alt="">
                <img class="gun" src="assets/revolver.png" alt="">
                <img class="hand" src="${A}hand.png" alt="">
              </div>
              <div class="muzzle"></div>
              <div class="bubble">click</div>
            </div>
          </div>
          <div class="bang-flag" hidden>BANG!</div>
        </div>
        <div class="rr-side">
          <svg class="cyl" viewBox="0 0 400 400" role="img" aria-label="Revolver cylinder with six chambers">
            <defs>
              <radialGradient id="rr-steel" cx="38%" cy="32%" r="75%"><stop offset="0" stop-color="#a7afb1"/><stop offset=".55" stop-color="#5d6669"/><stop offset="1" stop-color="#2b3134"/></radialGradient>
              <radialGradient id="rr-hole"><stop offset=".55" stop-color="#0b0908"/><stop offset="1" stop-color="#2d2723"/></radialGradient>
              <radialGradient id="rr-brass" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#fbe6a6"/><stop offset="1" stop-color="#8d6726"/></radialGradient>
              <clipPath id="rr-clip"><circle cx="200" cy="200" r="160"/></clipPath>
            </defs>
            <g class="drum">
              <circle cx="200" cy="200" r="160" fill="url(#rr-steel)" stroke="#15191a" stroke-width="3"/>
              <g clip-path="url(#rr-clip)" fill="#30373a" stroke="#15191a" stroke-width="2">${flutes}</g>
              ${chambers}
              <circle cx="200" cy="200" r="24" fill="url(#rr-steel)" stroke="#15191a" stroke-width="2"/>
              <circle cx="200" cy="200" r="8" fill="#15191a"/>
            </g>
            <path class="hammer" d="M182 4 h36 l-18 30 z" fill="#d8a42b" stroke="#231a14" stroke-width="3" stroke-linejoin="round"/>
          </svg>
          <p class="rr-label">He's pulling for</p>
          <p class="rr-name" aria-live="polite"></p>
          <div class="rr-btns">
            <button class="btn" data-act="spin">Spin the cylinder</button>
            <button class="btn big" data-act="pull" disabled>Pull the trigger</button>
            <button class="btn ghost" data-act="stop" hidden disabled>Stop here</button>
          </div>
          <ol class="rr-order"></ol>
        </div>
        <div class="flashlayer"></div>
      </div>`;
    const drum = el.querySelector('.drum'), hammer = el.querySelector('.hammer'), npc = el.querySelector('.npc');
    const spinBtn = el.querySelector('[data-act=spin]'), pullBtn = el.querySelector('[data-act=pull]');
    const nameEl = el.querySelector('.rr-name'), list = el.querySelector('.rr-order'), root = el.querySelector('.rr');
    const stopBtn = el.querySelector('[data-act=stop]');
    const safe = new Set();
    let clicks = 0; // outcomes mode: how many empty chambers he's survived so far

    const top = () => U.mod(Math.round(-rot / 60), 6);
    const paintDrum = () => drum.setAttribute('transform', `rotate(${rot} 200 200)`);
    function render() {
      if (outcomes) {
        el.querySelector('.rr-label').textContent = clicks ? `Survived ${clicks} pull${clicks > 1 ? 's' : ''}` : 'You decide how many pulls';
        // One bullet, no re-spin: after k clicks the next pull fires with chance 1 in (6 - k).
        nameEl.textContent = clicks ? `Next pull: 1 in ${6 - clicks}` : 'First pull: 1 in 6';
        list.className = 'rr-stakes';
        list.innerHTML = '<li class="good"></li><li class="bad"></li>';
        list.querySelector('.good').textContent = `Stop after a click: ${app.good().join(', ')}`;
        list.querySelector('.bad').textContent = `Bang: ${app.bad().join(', ')}`;
        stopBtn.hidden = false;
        return;
      }
      nameEl.textContent = order[turn];
      list.innerHTML = '';
      order.forEach((n, i) => {
        const li = document.createElement('li');
        li.textContent = n;
        if (i === turn) li.className = 'now';
        else if (safe.has(i)) li.className = 'safe';
        list.appendChild(li);
      });
    }

    function animateTo(target, ms, done) {
      const from = rot, t0 = performance.now();
      let lastNotch = Math.floor(rot / 60);
      const frame = now => {
        const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3);
        rot = from + (target - from) * e;
        const notch = Math.floor(rot / 60);
        if (notch !== lastNotch) { lastNotch = notch; Sound.tick(); }
        paintDrum();
        if (k < 1) raf = requestAnimationFrame(frame); else done && done();
      };
      raf = requestAnimationFrame(frame);
    }

    function spin() {
      if (locked || spun) return;
      locked = true; spinBtn.disabled = pullBtn.disabled = true; app.busy(true);
      Sound.whoosh();
      const turns = 3 + ((Math.random() * 3) | 0), extra = 60 * ((Math.random() * 6) | 0);
      animateTo(rot + (Math.random() < 0.5 ? 1 : -1) * (360 * turns + extra), 1900, () => {
        rot = Math.round(rot / 60) * 60; paintDrum();
        spun = true; locked = false; app.busy(false);
        pullBtn.disabled = false;
        pullBtn.focus();
      });
    }

    function pull() {
      if (!spun || locked) return;
      locked = true; pullBtn.disabled = stopBtn.disabled = true; app.busy(true);
      npc.classList.add('aim');                       // gun up to the temple
      later(() => npc.classList.add('focus'), 350);   // squeeze the eyes shut
      later(() => npc.classList.add('tremble'), 600);
      later(() => {
        hammer.classList.add('fire');
        npc.classList.remove('tremble');
        if (top() === bullet) return bang();
        Sound.click();
        npc.classList.remove('focus');
        npc.classList.add('phew');
        safe.add(turn);
        later(() => { hammer.classList.remove('fire'); npc.classList.remove('aim'); }, 700);
        if (outcomes) clicks++;
        later(() => {
          npc.classList.remove('phew');
          animateTo(rot - 60, 260, () => {
            if (!outcomes) turn = (turn + 1) % order.length;
            render();
            locked = false; pullBtn.disabled = false; stopBtn.disabled = false; app.busy(false);
          });
        }, 1150);
      }, 1500);
    }

    function bang() {
      Sound.bang();
      el.querySelector(`.slug[data-i="${bullet}"]`).setAttribute('opacity', '1');
      npc.classList.remove('focus');
      npc.classList.add('shot');
      root.classList.add('banged');
      later(() => (el.querySelector('.bang-flag').hidden = false), 250);
      later(() => app.result(outcomes
        ? { name: pickOf(app.bad()), line: 'Bang. You get', safe: false }
        : { name: order[turn], line: 'Bang. The pick is' }), 2000);
    }

    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); spun ? pull() : spin(); } };
    stopBtn.addEventListener('click', () => {
      if (locked || !clicks) return;
      locked = true;
      app.result({ name: pickOf(app.good()), line: `Stopped after ${clicks} click${clicks > 1 ? 's' : ''}. You get`, safe: true });
    });
    spinBtn.addEventListener('click', spin);
    pullBtn.addEventListener('click', pull);
    window.addEventListener('keydown', onKey);
    rot = 60 * ((Math.random() * 6) | 0);
    paintDrum();
    render();

    this.unmount = () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey);
    };
  },
};
