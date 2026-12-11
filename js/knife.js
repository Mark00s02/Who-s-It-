// Blind knife throwing. Pick 5, 10 or 15 knives, get a look at the spinning board, then the lights go out.
// Every throw lands in the dark; hits are only revealed when the lights come back up.
//  - Names: players take turns throwing; whoever hit her is picked.
//  - Outcomes: any hit gives a bad outcome, a clean round gives a good one.
// The girl is a real sprite (Kenney "Toon Characters", CC0); hits are tested against her actual outline.
Modes.knife = {
  label: 'Knife board', min: 2, outcomeEvent: true,
  mount(el, app) {
    const TAU = Math.PI * 2, outcomes = app.pool() === 'outcomes';
    const order = outcomes ? [] : U.shuffle(app.items());
    const pickOf = arr => arr[(Math.random() * arr.length) | 0];
    el.innerHTML = `
      <div class="kn">
        <p class="kn-turn" aria-live="polite">Pick how many knives, then the lights go out.</p>
        <div class="kn-wrap">
          <canvas class="kn-cv" aria-label="Spinning board. Aim with the pointer and click to throw."></canvas>
          <form class="kn-setup">
            <fieldset class="pills"><legend>How many knives?</legend>
              <label><input type="radio" name="kn-n" value="5"><span>5</span></label>
              <label><input type="radio" name="kn-n" value="10" checked><span>10</span></label>
              <label><input type="radio" name="kn-n" value="15"><span>15</span></label>
            </fieldset>
            <button class="btn big">Lights out</button>
            <p class="hint">You get a few seconds to watch her spin. Then it's dark until the last knife is thrown.</p>
          </form>
        </div>
        <div class="controls">
          <p class="hint">Aim inside the red ring and click to throw. The ring opens and closes. A knife that lands outside it bounces off and you throw again. Space throws at the same spot again.</p>
        </div>
      </div>`;
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d');
    const turnEl = el.querySelector('.kn-turn'), setup = el.querySelector('.kn-setup');
    const GIRL = { x: -0.625, y: -0.66, w: 1.25, h: 1.3 };
    const girlImg = new Image(), hurtImg = new Image();
    girlImg.src = 'assets/girl.png'; hurtImg.src = 'assets/girl-hurt.png';

    let W = 0, H = 0, R = 0, cx = 0, cy = 0;
    let rot = Math.random() * TAU, rotOut = Math.random() * TAU, zr = 0.74, dir = 1, speed = 1.25, spinMul = 1, t = 0, last = performance.now(), raf = 0;
    let phase = 'setup', total = 10, thrown = 0, flying = null, dim = 0, dimTo = 0, ow = 0;
    let aim = null; // last cursor spot on the board, in canvas px
    const knives = [], timers = [], later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const launchY = () => cy + R * 1.2;

    function resize() {
      W = Math.max(260, Math.min(el.clientWidth - 44, 460));
      H = Math.round(W * 1.17);
      const d = window.devicePixelRatio || 1;
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      ctx.setTransform(d, 0, 0, d, 0, 0);
      R = W * 0.42; cx = W / 2; cy = R + W * 0.05;
    }

    function drawKnife(x, y, ang, alpha = 1) {
      const L = R * 0.36, w = R * 0.034;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y); ctx.rotate(ang);
      ctx.lineWidth = 1.4; ctx.strokeStyle = '#231a14';
      const g = ctx.createLinearGradient(-w, 0, w, 0);
      g.addColorStop(0, '#f2f5f6'); g.addColorStop(1, '#848f93');
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(w, L * 0.12); ctx.lineTo(w * 0.9, L * 0.52); ctx.lineTo(-w * 0.9, L * 0.52); ctx.lineTo(-w, L * 0.12); ctx.closePath();
      ctx.fillStyle = g; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d8a42b';
      ctx.fillRect(-w * 2.2, L * 0.52, w * 4.4, L * 0.05); ctx.strokeRect(-w * 2.2, L * 0.52, w * 4.4, L * 0.05);
      ctx.beginPath(); ctx.roundRect(-w * 1.1, L * 0.57, w * 2.2, L * 0.43, w); ctx.fillStyle = '#4a2a17'; ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e8c674';
      [0.68, 0.88].forEach(k => { ctx.beginPath(); ctx.arc(0, L * k, w * 0.35, 0, TAU); ctx.fill(); });
      ctx.restore();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      const px = 1 / R;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(rotOut); ctx.scale(R, R);
      ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fillStyle = '#4a2f18'; ctx.fill();
      const g = ctx.createRadialGradient(-0.25, -0.3, 0.1, 0, 0, 0.95);
      g.addColorStop(0, '#a87645'); g.addColorStop(1, '#6e4724');
      ctx.beginPath(); ctx.arc(0, 0, 0.94, 0, TAU); ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(50,28,10,.3)'; ctx.lineWidth = 1.5 * px;
      for (let k = 1; k <= 12; k++) { ctx.beginPath(); ctx.arc(Math.sin(k) * 0.03, Math.cos(k * 1.7) * 0.02, k * 0.075, 0, TAU); ctx.stroke(); }
      ctx.restore();

      // inner plate: carries the girl and the knives, spins against the ring, and opens and closes
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(R, R);
      const gi = ctx.createRadialGradient(-0.2, -0.25, 0.05, 0, 0, zr);
      gi.addColorStop(0, '#d6a66b'); gi.addColorStop(1, '#9a6a3a');
      ctx.beginPath(); ctx.arc(0, 0, zr, 0, TAU); ctx.fillStyle = gi; ctx.fill();
      ctx.strokeStyle = 'rgba(70,40,15,.22)'; ctx.lineWidth = 1.5 * px;
      for (let k = 1; k * 0.075 < zr; k++) { ctx.beginPath(); ctx.arc(Math.sin(k) * 0.03, Math.cos(k * 1.7) * 0.02, k * 0.075, 0, TAU); ctx.stroke(); }
      ctx.lineWidth = 0.03; ctx.strokeStyle = 'rgba(138,37,48,.8)';
      ctx.beginPath(); ctx.arc(0, 0, zr, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(216,164,43,.7)'; ctx.lineWidth = 0.012;
      ctx.beginPath(); ctx.arc(0, 0, zr + 0.035, 0, TAU); ctx.stroke();
      const img = ow && hurtImg.complete ? hurtImg : girlImg;
      if (img.complete && img.naturalWidth) {
        ctx.save();
        ctx.shadowColor = 'rgba(30,15,5,.45)'; ctx.shadowBlur = 10 * px; ctx.shadowOffsetY = 4 * px;
        ctx.drawImage(img, GIRL.x, GIRL.y, GIRL.w, GIRL.h);
        ctx.restore();
      }
      ctx.restore();

      const c = Math.cos(rot), s = Math.sin(rot);
      const toScreen = k => [cx + (k.x * c - k.y * s) * R, cy + (k.x * s + k.y * c) * R];
      knives.forEach(k => {
        const [x, y] = toScreen(k);
        if (k.flash) {
          ctx.save();
          ctx.globalAlpha = k.flash;
          ctx.beginPath(); ctx.arc(x, y, R * 0.11, 0, TAU);
          ctx.fillStyle = 'rgba(224,64,64,.35)'; ctx.fill();
          ctx.lineWidth = 3; ctx.strokeStyle = '#e04040'; ctx.stroke();
          ctx.restore();
        }
        drawKnife(x, y, k.a + rot);
      });

      // Lights out: cover the board, leave the brass bolts glinting so the spin can still be read.
      if (dim > 0) {
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, R * 1.04, 0, TAU);
        ctx.fillStyle = `rgba(14,11,8,${dim})`; ctx.fill();
        for (let i = 0; i < 10; i++) {
          const a = rotOut + (i / 10) * TAU;
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97, R * 0.018, 0, TAU);
          ctx.fillStyle = `rgba(232,198,116,${0.75 * dim})`; ctx.fill();
        }
        for (let i = 0; i < 4; i++) {
          const a = rot + (i / 4) * TAU;
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * (zr - 0.05), cy + Math.sin(a) * R * (zr - 0.05), R * 0.014, 0, TAU);
          ctx.fillStyle = `rgba(224,120,110,${0.7 * dim})`; ctx.fill();
        }
        ctx.beginPath(); ctx.arc(cx, cy, R * zr, 0, TAU);
        ctx.setLineDash([3, 9]); ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(232,198,116,${0.35 * dim})`; ctx.stroke();
        ctx.restore();
      } else {
        ctx.fillStyle = '#e8c674';
        for (let i = 0; i < 10; i++) {
          const a = rotOut + (i / 10) * TAU;
          ctx.beginPath(); ctx.arc(cx + Math.cos(a) * R * 0.97, cy + Math.sin(a) * R * 0.97, R * 0.018, 0, TAU); ctx.fill();
        }
      }

      if (ow) {
        const hx = cx + 0.25 * s * R, hy = cy - 0.25 * c * R;
        ctx.save();
        ctx.translate(hx + R * 0.22, hy - R * 0.2);
        ctx.fillStyle = '#ece2cb'; ctx.strokeStyle = '#231a14'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(0, 0, R * 0.2, R * 0.12, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#8a2530'; ctx.font = `${Math.round(R * 0.12)}px Rye, Georgia, serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('OW!', 0, 2);
        ctx.restore();
      }

      if (phase === 'dark' && !flying) drawKnife(cx, launchY(), aim ? angleTo(aim.x, aim.y) : 0);
      if ((phase === 'peek' || phase === 'dark') && aim) {
        ctx.save();
        ctx.strokeStyle = onBoard(aim) ? 'rgba(245,240,228,.95)' : 'rgba(224,90,80,.9)'; ctx.lineWidth = 2; // red: outside the plate right now
        ctx.beginPath(); ctx.arc(aim.x, aim.y, 9, 0, TAU);
        ctx.moveTo(aim.x - 15, aim.y); ctx.lineTo(aim.x - 4, aim.y); ctx.moveTo(aim.x + 4, aim.y); ctx.lineTo(aim.x + 15, aim.y);
        ctx.moveTo(aim.x, aim.y - 15); ctx.lineTo(aim.x, aim.y - 4); ctx.moveTo(aim.x, aim.y + 4); ctx.lineTo(aim.x, aim.y + 15);
        ctx.stroke();
        ctx.restore();
      }
      if (flying) {
        const k = Math.min(1, flying.t);
        drawKnife(cx + (flying.tx - cx) * k, launchY() + (flying.ty - launchY()) * k, flying.ang);
      }
    }

    const hitsGirl = (x, y) => [[0, 0], [0.015, 0], [-0.015, 0], [0, 0.015], [0, -0.015]]
      .some(([dx, dy]) => U.maskHit(GIRL_MASK, (x + dx - GIRL.x) / GIRL.w, (y + dy - GIRL.y) / GIRL.h));

    const thrower = i => order[i % order.length];
    function paintTurn() {
      turnEl.textContent = outcomes
        ? `Knife ${thrown + 1} of ${total}. Throw blind.`
        : `${thrower(thrown)} throws. Knife ${thrown + 1} of ${total}.`;
    }

    function start(e) {
      e.preventDefault();
      total = +setup.querySelector('[name=kn-n]:checked').value;
      setup.hidden = true;
      phase = 'peek';
      turnEl.textContent = 'Watch her spin. Lights out in 3…';
      later(() => (turnEl.textContent = 'Watch her spin. Lights out in 2…'), 1000);
      later(() => (turnEl.textContent = 'Watch her spin. Lights out in 1…'), 2000);
      later(() => {
        Sound.click(); Sound.thunk();
        dimTo = 1; phase = 'dark';
        paintTurn();
      }, 3000);
    }

    // Knife art points up at angle 0; this turns it to face (x, y) from the launch spot.
    const angleTo = (x, y) => Math.atan2(x - cx, launchY() - y);
    // Only the inner plate counts, and it opens and closes, so parking knives at the edge isn't a free pass.
    const onBoard = p => p && Math.hypot(p.x - cx, p.y - cy) <= R * zr;
    const onDisc = p => p && Math.hypot(p.x - cx, p.y - cy) <= R;

    function throwKnife(at) {
      if (phase !== 'dark' || flying || !onBoard(at)) return;
      const len = Math.hypot(at.x - cx, at.y - launchY());
      flying = { tx: at.x, ty: at.y, ang: angleTo(at.x, at.y), t: 0, dur: len / (R * 9) };
      Sound.whoosh();
    }

    function land() {
      const f = flying;
      flying = null;
      // Where it struck, turned back into the board's own (spinning) frame.
      const ux = (f.tx - cx) / R, uy = (f.ty - cy) / R, c = Math.cos(-rot), s = Math.sin(-rot);
      const lx = ux * c - uy * s, ly = ux * s + uy * c;
      if (Math.hypot(lx, ly) > zr) {
        // the plate closed under it: bounce off the ring, same thrower goes again
        Sound.clang();
        turnEl.textContent = `Clang! It bounced off the ring. ${outcomes ? 'Throw' : thrower(thrown) + ' throws'} again.`;
        return;
      }
      knives.push({ x: lx, y: ly, a: f.ang - rot, hit: hitsGirl(lx, ly), by: outcomes ? null : thrower(thrown), flash: 0 });
      Sound.thunk(); // same sound hit or miss, so the dark gives nothing away
      thrown++;
      if (thrown >= total) { phase = 'wait'; turnEl.textContent = 'That was the last knife…'; return later(reveal, 900); }
      speed *= 1.04;
      if (Math.random() < 0.3) dir *= -1;
      paintTurn();
    }

    function reveal() {
      phase = 'reveal';
      app.busy(true);
      turnEl.textContent = 'Lights up.';
      Sound.click();
      dimTo = 0;
      const hits = knives.filter(k => k.hit);
      // Let the lights come up and the board slow, then show the hits one by one.
      later(() => {
        hits.forEach((k, i) => later(() => {
          k.flash = 1; ow = 1;
          Sound.thunk(); if (i === 0) Sound.buzz();
          turnEl.textContent = `${i + 1} hit${i ? 's' : ''}${k.by ? `. ${k.by} got her.` : '.'}`;
        }, i * 650));
        later(() => finish(hits), hits.length * 650 + (hits.length ? 900 : 300));
      }, 1500);
    }

    function finish(hits) {
      if (outcomes) {
        return hits.length
          ? app.result({ name: pickOf(app.bad()), line: `${hits.length} of ${total} knives hit her. You get`, safe: false })
          : app.result({ name: pickOf(app.good()), line: `All ${total} knives missed her. You get`, safe: true });
      }
      const who = [...new Set(hits.map(k => k.by))];
      if (!who.length) return app.result({ name: 'Nobody', line: `All ${total} knives missed her.`, safe: true });
      app.result({ name: who.join(', '), line: who.length > 1 ? 'They hit her' : 'Hit her' });
    }

    function step(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (phase === 'reveal') spinMul = Math.max(0, spinMul - dt * 0.8);
      // Wobble the speed so gaps never arrive on a steady beat.
      rot += dir * speed * spinMul * (1 + 0.45 * Math.sin(t * 1.7)) * dt;
      rotOut -= dir * speed * 0.8 * spinMul * (1 + 0.3 * Math.sin(t * 1.1)) * dt;
      // the plate breathes between 0.40 and 0.74 on an uneven beat; lights up = fully open so every knife shows
      const want = phase === 'reveal' ? 0.74 : 0.57 + 0.17 * Math.sin(t * 1.5 + 0.6 * Math.sin(t * 0.7));
      zr += (want - zr) * Math.min(1, dt * 8);
      dim += Math.sign(dimTo - dim) * Math.min(Math.abs(dimTo - dim), dt * (dimTo ? 2.5 : 0.8));
      if (flying) { flying.t += dt / flying.dur; if (flying.t >= 1) land(); }
      draw();
      raf = requestAnimationFrame(step);
    }

    const spot = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    cv.addEventListener('pointermove', e => {
      aim = spot(e);
      if (!onDisc(aim)) aim = null;
      cv.style.cursor = aim ? 'none' : '';
    });
    cv.addEventListener('pointerleave', () => { aim = null; cv.style.cursor = ''; });
    cv.addEventListener('pointerdown', e => { aim = spot(e); if (!onDisc(aim)) aim = null; throwKnife(aim); });
    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); throwKnife(aim); } };
    setup.addEventListener('submit', start);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', resize);
    resize();
    raf = requestAnimationFrame(step);

    this.unmount = () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', resize);
    };
  },
};
