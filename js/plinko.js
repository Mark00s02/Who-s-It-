// Plinko. Pick where to drop the puck along the top; it bounces down the pegs into a slot.
// Slots stay face-down (?) until the puck lands, so nobody can aim for one.
// Note: like a real board, middle slots catch more pucks than the edges, and where you drop matters.
Modes.plinko = {
  label: 'Plinko', min: 2,
  mount(el, app) {
    const TAU = Math.PI * 2;
    const slots = U.shuffle(app.items()), n = slots.length;
    const outcomes = app.pool() === 'outcomes', bad = new Set(outcomes ? app.bad() : []);
    el.innerHTML = `
      <div class="plk">
        <canvas aria-label="Plinko board. Click along the top to drop the puck."></canvas>
        <p class="hint" aria-live="polite">The slots are hidden until the puck lands. Click anywhere along the top to drop it.</p>
      </div>`;
    const cv = el.querySelector('canvas'), ctx = cv.getContext('2d'), hint = el.querySelector('.hint');
    let W = 0, H = 0, pegs = [], pr = 0, br = 0, slotTop = 0, slotW = 0, DROP = 46;
    let ball = null, aimX = null, raf = 0, last = 0, landed = -1, lastTick = 0, alive = true;
    const timers = [];

    function resize() {
      W = Math.max(280, Math.min(el.clientWidth - 44, 560));
      H = Math.round(W * 1.18);
      const d = window.devicePixelRatio || 1;
      cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
      ctx.setTransform(d, 0, 0, d, 0, 0);
      // one peg gap per slot (9 to 30), so more options means a denser board, not wider gaps
      const cols = Math.max(9, Math.min(30, n)), dx = W / cols, rows = Math.max(10, Math.min(18, Math.round(cols * 0.8))), top = DROP + 34;
      slotW = W / n;
      slotTop = H - Math.max(90, Math.min(130, H * 0.2));
      const dy = (slotTop - 26 - top) / (rows - 1);
      pr = Math.max(3, dx * 0.12); br = Math.min(dx * 0.22, slotW * 0.38);
      pegs = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c <= cols; c++) {
          const x = (c + (r % 2 ? 0.5 : 0)) * dx;
          if (x > 2 && x < W - 2) pegs.push([x, top + r * dy]);
        }
      }
      draw();
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      // board
      ctx.fillStyle = '#163b2e'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(199,154,62,.35)'; ctx.lineWidth = 2; ctx.strokeRect(1, 1, W - 2, H - 2);
      ctx.setLineDash([3, 6]); ctx.strokeStyle = 'rgba(236,226,203,.25)';
      ctx.beginPath(); ctx.moveTo(10, DROP + 14); ctx.lineTo(W - 10, DROP + 14); ctx.stroke(); ctx.setLineDash([]);
      // slots
      for (let i = 0; i < n; i++) {
        const x = i * slotW, isBad = bad.has(slots[i]), shown = landed >= 0;
        ctx.fillStyle = i === landed ? (isBad ? '#b33a45' : '#e8c674')
          : outcomes && shown ? (isBad ? 'rgba(138,37,48,.75)' : 'rgba(47,111,124,.75)')
          : (i % 2 ? 'rgba(236,226,203,.14)' : 'rgba(236,226,203,.06)');
        ctx.fillRect(x, slotTop, slotW, H - slotTop);
        ctx.save();
        ctx.fillStyle = i === landed ? '#231a14' : '#ece2cb';
        const px = Math.max(10, Math.min(17, slotW * 0.5));
        ctx.font = `${px}px Rye, Georgia, serif`;
        ctx.textBaseline = 'middle';
        const room = H - slotTop - 14;
        const full = shown ? slots[i] : '?';
        let label = full;
        if (slotW < 70 && shown) {
          // narrow slots: write the label upwards
          ctx.translate(x + slotW / 2, H - 8); ctx.rotate(-Math.PI / 2); ctx.textAlign = 'left';
          while (ctx.measureText(label).width > room && label.length > 1) label = label.slice(0, -1);
          ctx.fillText(label === full ? label : label.slice(0, -1) + '…', 0, 1);
        } else {
          ctx.textAlign = 'center';
          while (ctx.measureText(label).width > slotW - 8 && label.length > 1) label = label.slice(0, -1);
          ctx.fillText(label === full ? label : label.slice(0, -1) + '…', x + slotW / 2, slotTop + (H - slotTop) / 2);
        }
        ctx.restore();
      }
      ctx.fillStyle = '#c79a3e';
      for (let i = 1; i < n; i++) ctx.fillRect(i * slotW - 1.5, slotTop - 8, 3, H - slotTop + 8);
      // pegs
      pegs.forEach(([x, y]) => {
        const g = ctx.createRadialGradient(x - pr * 0.4, y - pr * 0.4, 0.5, x, y, pr * 1.2);
        g.addColorStop(0, '#fff0b8'); g.addColorStop(1, '#a67a2c');
        ctx.beginPath(); ctx.arc(x, y, pr, 0, TAU); ctx.fillStyle = g; ctx.fill();
      });
      // aim ghost or puck
      const puck = (x, y, a) => {
        ctx.save(); ctx.globalAlpha = a;
        ctx.beginPath(); ctx.arc(x, y, br, 0, TAU); ctx.fillStyle = '#8a2530'; ctx.fill();
        ctx.lineWidth = 2; ctx.strokeStyle = '#231a14'; ctx.stroke();
        ctx.beginPath(); ctx.arc(x, y, br * 0.6, 0, TAU); ctx.strokeStyle = '#ece2cb'; ctx.setLineDash([2, 3]); ctx.stroke();
        ctx.restore();
      };
      if (ball) puck(ball.x, ball.y, 1);
      else if (aimX !== null && landed < 0) puck(aimX, DROP, 0.55);
    }

    function drop(x) {
      if (ball || landed >= 0) return;
      ball = { x: Math.max(br, Math.min(W - br, x)), y: DROP, vx: (Math.random() - 0.5) * 20, vy: 0, slot: -1, rest: 0 };
      app.busy(true);
      hint.textContent = 'Here it goes…';
      Sound.whoosh();
      last = performance.now();
      raf = requestAnimationFrame(step);
    }

    function physics(dt) {
      const g = H * 2.2, e = 0.45;
      ball.vy += g * dt;
      ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      if (ball.x < br) { ball.x = br; ball.vx = Math.abs(ball.vx) * 0.5; }
      if (ball.x > W - br) { ball.x = W - br; ball.vx = -Math.abs(ball.vx) * 0.5; }
      for (const [px, py] of pegs) {
        const dx = ball.x - px, dy = ball.y - py, d = Math.hypot(dx, dy), min = br + pr;
        if (d >= min || d === 0) continue;
        const nx = dx / d, ny = dy / d;
        ball.x = px + nx * min; ball.y = py + ny * min;
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
          ball.vx -= (1 + e) * vn * nx; ball.vy -= (1 + e) * vn * ny;
          ball.vx += (Math.random() - 0.5) * 40; // a little chaos, like a real board
          const now = performance.now();
          if (-vn > 40 && now - lastTick > 45) { lastTick = now; Sound.tick(); }
        }
      }
      // inside the slots: walls on both sides of whichever slot it dropped into
      if (ball.y > slotTop - 8) {
        if (ball.slot < 0) ball.slot = Math.max(0, Math.min(n - 1, Math.floor(ball.x / slotW)));
        const lo = ball.slot * slotW + br, hi = (ball.slot + 1) * slotW - br;
        if (lo > hi) ball.x = (ball.slot + 0.5) * slotW;
        else if (ball.x < lo) { ball.x = lo; ball.vx = Math.abs(ball.vx) * 0.4; }
        else if (ball.x > hi) { ball.x = hi; ball.vx = -Math.abs(ball.vx) * 0.4; }
      }
      if (ball.y > H - br - 4) {
        ball.y = H - br - 4;
        if (ball.vy > 60) Sound.thunk();
        ball.vy = -ball.vy * 0.3; ball.vx *= 0.6;
        if (Math.abs(ball.vy) < 30) ball.rest += dt;
      }
    }

    function step(now) {
      const dt = Math.min(0.033, (now - last) / 1000); last = now;
      for (let k = 0; k < 6; k++) physics(dt / 6);
      draw();
      if (ball.rest > 0.25) {
        landed = ball.slot;
        draw();
        hint.textContent = `It landed on ${slots[landed]}`;
        timers.push(setTimeout(() => alive && app.result({ name: slots[landed], line: 'The puck landed on' }), 900));
        return;
      }
      raf = requestAnimationFrame(step);
    }

    const xOf = e => e.clientX - cv.getBoundingClientRect().left;
    cv.addEventListener('pointermove', e => { aimX = Math.max(br, Math.min(W - br, xOf(e))); if (!ball) draw(); });
    cv.addEventListener('pointerleave', () => { aimX = null; if (!ball) draw(); });
    cv.addEventListener('pointerdown', e => drop(xOf(e)));
    const onKey = e => { if (e.code === 'Space' && app.keyOK(e)) { e.preventDefault(); drop(aimX ?? W * (0.2 + Math.random() * 0.6)); } };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', resize);
    resize();
    if (document.fonts) document.fonts.ready.then(() => alive && draw());

    this.unmount = () => {
      alive = false;
      cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      window.removeEventListener('keydown', onKey); window.removeEventListener('resize', resize);
    };
  },
};
