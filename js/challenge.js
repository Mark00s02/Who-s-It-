// Draw who's up, then they race the clock through a maze, a riddle or a slide puzzle. Fail and they're it.
const RIDDLES = [
  ['What has keys but can’t open a single lock?', ['piano', 'keyboard']],
  ['What gets wetter the more it dries?', ['towel']],
  ['What has a neck but no head?', ['bottle', 'shirt']],
  ['The more you take, the more you leave behind. What are they?', ['footsteps', 'steps', 'footprints']],
  ['What has hands but can’t clap?', ['clock', 'watch']],
  ['What can you catch but not throw?', ['cold']],
  ['What goes up but never comes down?', ['age']],
  ['I’m tall when I’m young and short when I’m old. What am I?', ['candle']],
  ['What has one eye but can’t see?', ['needle', 'storm', 'hurricane']],
  ['What has lots of teeth but can’t bite?', ['comb', 'zipper', 'saw']],
  ['What runs but never walks, and has a mouth but never talks?', ['river', 'stream']],
  ['What travels around the world while staying in a corner?', ['stamp']],
  ['What has to be broken before you can use it?', ['egg']],
  ['What belongs to you, but other people use it more than you do?', ['name']],
  ['Which building has the most stories?', ['library']],
  ['What comes once in a minute, twice in a moment, and never in a thousand years?', ['m']],
  ['What has a thumb and four fingers but isn’t alive?', ['glove']],
  ['Forward I’m heavy, backward I’m not. What am I?', ['ton']],
  ['What has a head and a tail but no body?', ['coin']],
  ['Some months have 31 days. How many have 28?', ['all', '12', 'twelve', 'every']],
  ['What can fill a room but takes up no space?', ['light', 'air']],
  ['What word is spelled wrong in every dictionary?', ['wrong']],
  ['If you have me, you want to share me. If you share me, you don’t have me. What am I?', ['secret']],
  ['What has legs but doesn’t walk?', ['table', 'chair']],
];

Modes.challenge = {
  label: 'Beat the clock', min: 1, usesNames: true,
  mount(el, app) {
    const names = app.names();
    el.innerHTML = `
      <div class="ch">
        <section class="ch-setup">
          <div class="ch-who">
            <p class="ch-name" aria-live="polite">Who's up?</p>
            <button class="btn" data-act="draw">Draw a name</button>
          </div>
          <fieldset class="pills"><legend>Challenge</legend>
            <label><input type="radio" name="ch-kind" value="maze" checked><span>Maze</span></label>
            <label><input type="radio" name="ch-kind" value="riddle"><span>Riddle</span></label>
            <label><input type="radio" name="ch-kind" value="slide"><span>Slide puzzle</span></label>
            <label><input type="radio" name="ch-kind" value="memory"><span>Memory match</span></label>
            <label><input type="radio" name="ch-kind" value="scramble"><span>Word scramble</span></label>
            <label><input type="radio" name="ch-kind" value="maths"><span>Quick maths</span></label>
          </fieldset>
          <fieldset class="pills"><legend>Time limit</legend>
            <label><input type="radio" name="ch-time" value="30"><span>30 s</span></label>
            <label><input type="radio" name="ch-time" value="60" checked><span>60 s</span></label>
            <label><input type="radio" name="ch-time" value="90"><span>90 s</span></label>
          </fieldset>
          <button class="btn big" data-act="start" disabled>Start the clock</button>
        </section>
        <section class="ch-play" hidden>
          <div class="ch-bar">
            <p class="ch-player"></p>
            <div class="clock"><svg viewBox="0 0 64 64" aria-hidden="true"><circle class="clock-bg" cx="32" cy="32" r="28"/><circle class="clock-fg" cx="32" cy="32" r="28"/></svg><span class="clock-num" aria-live="off"></span></div>
            <button class="btn ghost small" data-act="quit">Give up</button>
          </div>
          <div class="ch-board"></div>
        </section>
      </div>`;
    const $ = s => el.querySelector(s);
    const drawBtn = $('[data-act=draw]'), startBtn = $('[data-act=start]'), nameEl = $('.ch-name');
    const clock = $('.clock'), fg = $('.clock-fg'), num = $('.clock-num'), board = $('.ch-board');
    const CIRC = 2 * Math.PI * 28;
    fg.style.strokeDasharray = CIRC;
    let who = null, raf = 0, rollT = 0, endAt = 0, startAt = 0, limit = 60, lastS = -1, done = false, stopGame = null;

    function drawName() {
      drawBtn.disabled = startBtn.disabled = true; app.busy(true);
      const pick = names[(Math.random() * names.length) | 0];
      let delay = 40;
      const roll = () => {
        nameEl.textContent = names[(Math.random() * names.length) | 0];
        Sound.tick();
        delay *= 1.14;
        if (delay < 320) rollT = setTimeout(roll, delay);
        else {
          who = pick; nameEl.textContent = `${pick} is up`;
          drawBtn.disabled = startBtn.disabled = false; drawBtn.textContent = 'Draw again';
          app.busy(false); Sound.click();
        }
      };
      roll();
    }

    function start() {
      const kind = $('[name=ch-kind]:checked').value;
      limit = +$('[name=ch-time]:checked').value;
      $('.ch-setup').hidden = true; $('.ch-play').hidden = false;
      $('.ch-player').textContent = `${who} is on the clock`;
      const games = { maze: mazeGame, riddle: riddleGame, slide: slideGame, memory: memoryGame, scramble: scrambleGame, maths: mathsGame };
      stopGame = games[kind](board, () => finish(true));
      startAt = performance.now(); endAt = startAt + limit * 1000;
      raf = requestAnimationFrame(tickClock);
    }

    function tickClock(now) {
      const left = Math.max(0, endAt - now);
      fg.style.strokeDashoffset = CIRC * (1 - left / (limit * 1000));
      const s = Math.ceil(left / 1000);
      if (s !== lastS) {
        lastS = s; num.textContent = s;
        if (s <= 10 && s > 0) { clock.classList.add('late'); Sound.tick(); }
      }
      if (left <= 0) return finish(false, "Time's up for");
      raf = requestAnimationFrame(tickClock);
    }

    function finish(won, line) {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      if (stopGame) stopGame();
      if (won) {
        const left = Math.max(0, (endAt - performance.now()) / 1000).toFixed(1);
        app.result({ name: who, line: `Solved it with ${left} s to spare`, safe: true });
      } else {
        Sound.buzz();
        app.result({ name: who, line });
      }
    }

    // --- Maze ---
    function mazeGame(board, win) {
      const N = 11, open = U.maze(N, N), DIRS = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];
      board.innerHTML = `
        <div class="maze">
          <canvas aria-label="Maze. Use arrow keys to move from the top left to the star."></canvas>
          <div class="dpad">
            <button data-d="0" aria-label="Up">▲</button><button data-d="3" aria-label="Left">◀</button>
            <button data-d="1" aria-label="Right">▶</button><button data-d="2" aria-label="Down">▼</button>
          </div>
          <p class="hint">Arrow keys, WASD, swipe or the pad. Get to the star.</p>
        </div>`;
      const cv = board.querySelector('canvas'), ctx = cv.getContext('2d');
      const S = Math.max(240, Math.min(board.clientWidth - 10, 440)), d = window.devicePixelRatio || 1, cell = (S - 8) / N;
      cv.width = cv.height = Math.round(S * d); cv.style.width = cv.style.height = S + 'px';
      ctx.setTransform(d, 0, 0, d, 4 * d, 4 * d); // 4px margin so outer walls aren't clipped
      let pos = 0;
      const trail = [0];
      const centre = i => [(i % N + 0.5) * cell, (((i / N) | 0) + 0.5) * cell];

      function star(x, y, r) {
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
          ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        ctx.closePath(); ctx.fillStyle = '#d8a42b'; ctx.fill(); ctx.strokeStyle = '#231a14'; ctx.lineWidth = 1.5; ctx.stroke();
      }
      function draw() {
        ctx.fillStyle = '#ece2cb'; ctx.fillRect(-4, -4, S, S);
        ctx.strokeStyle = 'rgba(47,111,124,.55)'; ctx.lineWidth = cell * 0.18; ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath(); trail.forEach(i => ctx.lineTo(...centre(i))); ctx.stroke();
        ctx.strokeStyle = '#231a14'; ctx.lineWidth = 3; ctx.beginPath();
        for (let i = 0; i < N * N; i++) {
          const x = (i % N) * cell, y = ((i / N) | 0) * cell;
          if (!(open[i] & 1)) { ctx.moveTo(x, y); ctx.lineTo(x + cell, y); }
          if (!(open[i] & 8)) { ctx.moveTo(x, y); ctx.lineTo(x, y + cell); }
          if (i % N === N - 1) { ctx.moveTo(x + cell, y); ctx.lineTo(x + cell, y + cell); }
          if (((i / N) | 0) === N - 1) { ctx.moveTo(x, y + cell); ctx.lineTo(x + cell, y + cell); }
        }
        ctx.stroke();
        star(...centre(N * N - 1), cell * 0.36);
        const [px, py] = centre(pos);
        ctx.beginPath(); ctx.arc(px, py, cell * 0.28, 0, Math.PI * 2); ctx.fillStyle = '#8a2530'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
      }
      function move(dirIdx) {
        const [dx, dy, bit] = DIRS[dirIdx];
        if (!(open[pos] & bit)) return;
        pos += dy * N + dx;
        if (trail[trail.length - 2] === pos) trail.pop(); else trail.push(pos);
        Sound.tick(); draw();
        if (pos === N * N - 1) win();
      }
      const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
      const onKey = e => { if (e.code in KEYS && app.keyOK(e)) { e.preventDefault(); move(KEYS[e.code]); } };
      let sx = 0, sy = 0;
      cv.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
      cv.addEventListener('pointerup', e => {
        const dx = e.clientX - sx, dy = e.clientY - sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
        move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
      });
      board.querySelector('.dpad').addEventListener('click', e => { const b = e.target.closest('button'); if (b) move(+b.dataset.d); });
      window.addEventListener('keydown', onKey);
      draw();
      return () => window.removeEventListener('keydown', onKey);
    }

    // --- Riddle ---
    function riddleGame(board, win) {
      const pool = U.shuffle(RIDDLES);
      let i = 0;
      board.innerHTML = `
        <div class="riddle">
          <blockquote class="riddle-q"></blockquote>
          <form class="riddle-f">
            <label for="ch-answer" class="sr">Your answer</label>
            <input id="ch-answer" autocomplete="off" placeholder="Your answer">
            <button class="btn">Check</button>
          </form>
          <p class="riddle-msg" aria-live="polite"></p>
          <button class="btn ghost small" data-skip>Swap riddle (costs 10 s)</button>
        </div>`;
      const q = board.querySelector('.riddle-q'), input = board.querySelector('input'), msg = board.querySelector('.riddle-msg');
      const show = () => { q.textContent = pool[i][0]; input.value = ''; msg.textContent = ''; input.focus(); };
      board.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        if (U.answerMatches(input.value, pool[i][1])) return win();
        msg.textContent = input.value.trim() ? `Not "${input.value.trim()}". Try again.` : 'Type an answer first.';
        input.classList.remove('nope'); void input.offsetWidth; input.classList.add('nope');
        Sound.buzz(); input.select();
      });
      board.querySelector('[data-skip]').addEventListener('click', () => { endAt -= 10000; i = (i + 1) % pool.length; show(); });
      show();
      return null;
    }

    // --- Slide puzzle ---
    function slideGame(board, win) {
      const SZ = 3;
      let tiles = U.slideScramble(SZ, 160);
      board.innerHTML = `<div class="slide"></div><p class="hint">Click a tile next to the gap to slide it. Put 1 to 8 in order, gap last.</p>`;
      const grid = board.querySelector('.slide'), btns = {};
      for (let v = 1; v < SZ * SZ; v++) {
        const b = document.createElement('button');
        b.className = 'tile'; b.textContent = v;
        b.addEventListener('click', () => {
          const idx = tiles.indexOf(v), gap = tiles.indexOf(0);
          if (!U.neighbors(gap, SZ).includes(idx)) return;
          [tiles[idx], tiles[gap]] = [tiles[gap], tiles[idx]];
          Sound.tick(); render();
          if (U.isSolved(tiles)) win();
        });
        grid.appendChild(b); btns[v] = b;
      }
      function render() {
        tiles.forEach((v, idx) => {
          if (!v) return;
          btns[v].style.setProperty('--x', idx % SZ);
          btns[v].style.setProperty('--y', (idx / SZ) | 0);
          btns[v].classList.toggle('home', idx === v - 1);
        });
      }
      render();
      return null;
    }

    // --- Memory match: find all six pairs ---
    function memoryGame(board, win) {
      const SYMBOLS = ['★', '♠', '♥', '♦', '♣', '☂', '♞', '⚓', '☀', '♪'];
      const deck = U.shuffle(U.shuffle(SYMBOLS).slice(0, 6).flatMap(s => [s, s]));
      board.innerHTML = `<div class="mem"></div><p class="hint">Flip two cards at a time. Find all six pairs.</p>`;
      const grid = board.querySelector('.mem');
      let open = [], matched = 0, lock = false;
      deck.forEach(sym => {
        const b = document.createElement('button');
        b.className = 'mem-card';
        b.setAttribute('aria-label', 'Face-down card');
        b.innerHTML = `<span class="mem-inner"><span class="mem-back"></span><span class="mem-face"></span></span>`;
        b.querySelector('.mem-face').textContent = sym;
        if (sym === '♥' || sym === '♦') b.querySelector('.mem-face').style.color = 'var(--oxblood)';
        b.addEventListener('click', () => {
          if (lock || b.classList.contains('up')) return;
          b.classList.add('up'); b.setAttribute('aria-label', sym); Sound.flip();
          open.push(b);
          if (open.length < 2) return;
          const [a, c] = open; open = [];
          if (a.querySelector('.mem-face').textContent === c.querySelector('.mem-face').textContent) {
            a.classList.add('matched'); c.classList.add('matched'); Sound.tick();
            if (++matched === 6) setTimeout(win, 350);
          } else {
            lock = true;
            setTimeout(() => { [a, c].forEach(k => { k.classList.remove('up'); k.setAttribute('aria-label', 'Face-down card'); }); lock = false; }, 750);
          }
        });
        grid.appendChild(b);
      });
      return null;
    }

    // --- Word scramble: unjumble a fairground word ---
    function scrambleGame(board, win) {
      const WORDS = ['TICKET', 'CARNIVAL', 'POPCORN', 'JUGGLER', 'CAROUSEL', 'MAGICIAN', 'BALLOON', 'LANTERN', 'ACROBAT', 'TRAPEZE',
        'CANDYFLOSS', 'FORTUNE', 'PRIZE', 'MARQUEE', 'GOLDFISH', 'COCONUT', 'TIGHTROPE', 'SIDESHOW', 'CYMBAL', 'PRETZEL'];
      const pool = U.shuffle(WORDS);
      let i = 0;
      board.innerHTML = `
        <div class="scr">
          <div class="scr-tiles" aria-live="polite"></div>
          <form class="riddle-f">
            <label for="ch-word" class="sr">The word</label>
            <input id="ch-word" autocomplete="off" autocapitalize="characters" placeholder="Unscramble it">
            <button class="btn">Check</button>
          </form>
          <p class="riddle-msg" aria-live="polite"></p>
          <button class="btn ghost small" data-skip>New word (costs 10 s)</button>
        </div>`;
      const tiles = board.querySelector('.scr-tiles'), input = board.querySelector('input'), msg = board.querySelector('.riddle-msg');
      const show = () => {
        tiles.innerHTML = '';
        U.scrambleWord(pool[i]).split('').forEach((ch, k) => {
          const t = document.createElement('span');
          t.className = 'scr-tile'; t.textContent = ch; t.style.setProperty('--tilt', ((k * 37) % 9 - 4) + 'deg');
          tiles.appendChild(t);
        });
        tiles.setAttribute('aria-label', 'Letters: ' + tiles.textContent.split('').join(' '));
        input.value = ''; msg.textContent = `${pool[i].length} letters`; input.focus();
      };
      board.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        if (input.value.trim().toUpperCase().replace(/\s+/g, '') === pool[i]) return win();
        msg.textContent = 'Not it. Try again.';
        input.classList.remove('nope'); void input.offsetWidth; input.classList.add('nope');
        Sound.buzz(); input.select();
      });
      board.querySelector('[data-skip]').addEventListener('click', () => { endAt -= 10000; i = (i + 1) % pool.length; show(); });
      show();
      return null;
    }

    // --- Quick maths: six sums in a row ---
    function mathsGame(board, win) {
      const r = (a, b) => a + ((Math.random() * (b - a + 1)) | 0);
      const make = () => {
        const k = r(0, 2);
        if (k === 0) { const a = r(12, 79), b = r(7, 48); return [`${a} + ${b}`, a + b]; }
        if (k === 1) { const a = r(30, 99), b = r(6, a - 5); return [`${a} − ${b}`, a - b]; }
        const a = r(3, 12), b = r(3, 12); return [`${a} × ${b}`, a * b];
      };
      const TOTAL = 6;
      let done = 0, cur = make();
      board.innerHTML = `
        <div class="maths">
          <p class="maths-count"></p>
          <p class="maths-q"></p>
          <form class="riddle-f">
            <label for="ch-sum" class="sr">Answer</label>
            <input id="ch-sum" inputmode="numeric" autocomplete="off" placeholder="Answer">
            <button class="btn">Enter</button>
          </form>
          <p class="riddle-msg" aria-live="polite"></p>
        </div>`;
      const count = board.querySelector('.maths-count'), q = board.querySelector('.maths-q'), input = board.querySelector('input'), msg = board.querySelector('.riddle-msg');
      const show = () => { count.textContent = `Sum ${done + 1} of ${TOTAL}`; q.textContent = `${cur[0]} =`; input.value = ''; input.focus(); };
      board.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        if (+input.value.trim() === cur[1] && input.value.trim() !== '') {
          Sound.tick(); msg.textContent = '';
          if (++done === TOTAL) return win();
          cur = make(); show();
        } else {
          msg.textContent = 'Wrong. Try again.';
          input.classList.remove('nope'); void input.offsetWidth; input.classList.add('nope');
          Sound.buzz(); input.select();
        }
      });
      show();
      return null;
    }

    drawBtn.addEventListener('click', drawName);
    startBtn.addEventListener('click', start);
    $('[data-act=quit]').addEventListener('click', () => finish(false, 'Gave up. It goes to'));
    if (names.length === 1) { who = names[0]; nameEl.textContent = `${who} is up`; startBtn.disabled = false; }

    this.unmount = () => {
      done = true;
      cancelAnimationFrame(raf);
      clearTimeout(rollT);
      if (stopGame) stopGame();
    };
  },
};
