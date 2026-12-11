// Claw machine. Every entry is on the hidden tag of a plush toy in the pit. Steer the claw, drop it, and hope the grip holds.
// You can't see whose name a plush carries, and the claw drops 40% of what it grabs, just like the real thing.
Modes.claw = {
  label: 'Claw machine', min: 2,
  mount(el, app) {
    const items = U.shuffle(app.items()), n = items.length;
    // Prizes are plush animals (Kenney "Animal Pack Remastered", CC0); the name is on a tag you only see once it's won.
    const PLUSH = U.shuffle(['bear', 'buffalo', 'chick', 'chicken', 'cow', 'crocodile', 'dog', 'duck', 'elephant', 'frog', 'giraffe', 'goat', 'gorilla', 'hippo', 'horse', 'monkey', 'moose', 'narwhal', 'owl', 'panda', 'parrot', 'penguin', 'pig', 'rabbit', 'rhino', 'sloth', 'snake', 'walrus', 'whale', 'zebra']);
    const GRIP = 0.6, RAIL = 14, HEAD = 70;
    el.innerHTML = `
      <div class="claw">
        <div class="claw-glass">
          <div class="claw-rail"></div>
          <div class="claw-rig">
            <div class="claw-cable"></div>
            <svg class="claw-head" viewBox="0 0 80 70" aria-hidden="true">
              <g class="prong l"><path d="M34 12 C 15 22, 8 44, 22 63" fill="none" stroke="#5d6669" stroke-width="7" stroke-linecap="round"/><path d="M34 12 C 15 22, 8 44, 22 63" fill="none" stroke="#a7afb1" stroke-width="3" stroke-linecap="round"/></g>
              <g class="prong r"><path d="M46 12 C 65 22, 72 44, 58 63" fill="none" stroke="#5d6669" stroke-width="7" stroke-linecap="round"/><path d="M46 12 C 65 22, 72 44, 58 63" fill="none" stroke="#a7afb1" stroke-width="3" stroke-linecap="round"/></g>
              <rect x="26" y="0" width="28" height="18" rx="5" fill="#c79a3e" stroke="#231a14" stroke-width="2.5"/>
              <circle cx="40" cy="9" r="3.5" fill="#231a14"/>
            </svg>
          </div>
          <div class="claw-chute"><span>Prize</span></div>
        </div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls">
          <button class="btn big">Drop the claw</button>
          <p class="hint">Steer with your mouse or the arrow keys. Click inside the glass or press the button to drop. You can't see whose name is on each tag, and the grip can slip.</p>
        </div>
      </div>`;
    const glass = el.querySelector('.claw-glass'), rig = el.querySelector('.claw-rig'), cable = el.querySelector('.claw-cable');
    const head = el.querySelector('.claw-head'), btn = el.querySelector('.btn'), call = el.querySelector('.race-call');
    let GW = 0, GH = 380, CW = 100, D = n > 24 ? 40 : 52, alive = true, busy = false, won = false, tries = 0;
    let clawX = 0, goalX = 0, L = 12, raf = 0;
    const caps = [];

    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const tween = (a, b, ms, fn) => new Promise(res => {
      const t0 = performance.now();
      const f = now => {
        if (!alive) return;
        const k = Math.min(1, (now - t0) / ms), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        fn(a + (b - a) * e, k);
        if (k < 1) requestAnimationFrame(f); else res();
      };
      requestAnimationFrame(f);
    });

    const render = () => {
      rig.style.transform = `translateX(${clawX - 40}px)`;
      cable.style.height = L + 'px';
      head.style.top = L + 'px';
    };
    const place = c => (c.el.style.transform = `translate(${c.x - D / 2}px, ${c.y - D / 2}px) rotate(${c.r}deg)`);
    const pitLeft = () => CW + 14, pitRight = () => GW - 10, floorY = () => GH - 8;

    function build() {
      GW = Math.max(300, Math.min(el.clientWidth - 44, 580));
      glass.style.width = GW + 'px'; glass.style.height = GH + 'px';
      glass.style.setProperty('--cap', D + 'px');
      const w = pitRight() - pitLeft(), perRow = Math.max(3, Math.floor(w / (D * 1.02)));
      items.forEach((name, j) => {
        let c = caps[j];
        if (!c) {
          const e = document.createElement('div');
          e.className = 'cap';
          e.style.backgroundImage = `url(assets/plush/${PLUSH[j % PLUSH.length]}.png)`;
          e.innerHTML = '<span class="cap-tag"></span>';
          e.querySelector('.cap-tag').textContent = name;
          glass.appendChild(e);
          c = caps[j] = { el: e, name, r: (Math.random() - 0.5) * 50 };
        }
        const row = Math.floor(j / perRow), col = j % perRow, shift = row % 2 ? D / 2 : 0;
        c.x = Math.min(pitRight() - D / 2, pitLeft() + D / 2 + shift + col * ((w - D) / Math.max(1, perRow - 1)) + (Math.random() - 0.5) * 6);
        c.y = floorY() - D / 2 - row * D * 0.8;
        place(c);
      });
      clawX = goalX = clawX || (pitLeft() + pitRight()) / 2;
      render();
    }

    // Idle loop: the claw glides toward wherever you're steering it.
    let last = performance.now();
    const idle = now => {
      if (!alive) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!busy && Math.abs(goalX - clawX) > 0.5) {
        clawX += Math.sign(goalX - clawX) * Math.min(Math.abs(goalX - clawX), 360 * dt);
        render();
      }
      raf = requestAnimationFrame(idle);
    };
    const clampX = x => Math.max(pitLeft() + 10, Math.min(pitRight() - 10, x));

    function landingY(c) {
      let y = floorY() - D / 2;
      caps.forEach(o => { if (o !== c && !o.gone && Math.abs(o.x - c.x) < D * 0.9) y = Math.min(y, o.y - D * 0.8); });
      return y;
    }

    async function drop() {
      if (busy || won) return;
      busy = true; btn.disabled = true; app.busy(true); tries++;
      call.textContent = '';
      // the top-most plush close enough under the claw
      const under = caps.filter(c => !c.gone && Math.abs(c.x - clawX) < D * 0.55).sort((a, b) => a.y - b.y)[0];
      const depth = under ? under.y - RAIL - 46 : floorY() - RAIL - HEAD + 4;
      Sound.whoosh();
      await tween(L, depth, 900, v => { L = v; render(); });
      head.classList.add('closed'); Sound.click();
      await sleep(380);
      if (!under) {
        call.textContent = 'Nothing but air.';
        await tween(L, 12, 800, v => { L = v; render(); });
        head.classList.remove('closed');
        busy = false; btn.disabled = false; app.busy(false);
        return;
      }
      const holds = Math.random() < GRIP, slipAt = 0.3 + Math.random() * 0.5;
      let slipped = false;
      await tween(L, 12, 1000, (v, k) => {
        L = v; render();
        if (slipped) return;
        under.x = clawX; under.y = RAIL + L + 46; place(under);
        if (!holds && k > slipAt) {
          slipped = true;
          head.classList.remove('closed'); Sound.clang();
          const from = under.y, to = landingY(under);
          tween(from, to, 420, y => { under.y = y; place(under); }).then(() => Sound.thunk());
        }
      });
      if (slipped) {
        call.textContent = tries === 1 ? 'It slipped! Try again.' : `Slipped again. Try ${tries + 1}.`;
        busy = false; btn.disabled = false; app.busy(false);
        return;
      }
      call.textContent = 'Got one…';
      const chuteX = CW / 2;
      await tween(clawX, chuteX, 900, v => { clawX = v; under.x = v; render(); place(under); });
      head.classList.remove('closed'); Sound.click();
      under.gone = true;
      await tween(under.y, GH - 52, 420, y => { under.y = y; place(under); });
      Sound.thunk();
      won = true;
      under.r = 0; place(under);
      under.el.classList.add('open'); Sound.ding();
      call.textContent = `The tag says: ${under.name}`;
      await sleep(1300);
      if (alive) app.result({ name: under.name, line: tries > 1 ? `Took ${tries} goes. The tag on the plush says` : 'First go! The tag on the plush says' });
    }

    glass.addEventListener('pointermove', e => { goalX = clampX(e.clientX - glass.getBoundingClientRect().left); });
    glass.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') goalX = clampX(e.clientX - glass.getBoundingClientRect().left); });
    btn.addEventListener('click', drop);
    // clicking inside the glass sends the claw to that spot, then drops it
    glass.addEventListener('click', async e => {
      if (busy || won) return;
      goalX = clampX(e.clientX - glass.getBoundingClientRect().left);
      while (alive && !busy && Math.abs(goalX - clawX) > 0.5) await sleep(16);
      if (alive) drop();
    });
    const onKey = e => {
      if (!app.keyOK(e)) return;
      if (e.code === 'ArrowLeft') { e.preventDefault(); goalX = clampX(goalX - 30); }
      else if (e.code === 'ArrowRight') { e.preventDefault(); goalX = clampX(goalX + 30); }
      else if (e.code === 'Space' || e.code === 'ArrowDown') { e.preventDefault(); drop(); }
    };
    window.addEventListener('keydown', onKey);
    build();
    raf = requestAnimationFrame(idle);
    this.unmount = () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); };
  },
};
