// Groupings. Everyone lines up, runs to a randomly dealt group, then each group sits for a magazine-style photo:
// a standing back row, a row sitting on the floor, and a few lounging on the floor. Each photo comes out as a card with the
// names underneath, ready to download.
// Characters are Kenney "Toon Characters" (CC0), split into base/shirt/shorts/skin layers so each person gets their
// own shirt, shorts and skin colour. Names that don't read as a boy or a girl get a robot or a zombie.
// Extra cast from Kenney "Platformer Characters" (CC0), keys starting with pc.
// Gift exchange event: one big circle, everyone's present ("From: giver") is passed out at random and then traded
// under the same timer, broadcast and background chaos. Trades never hand anyone their own present back.
Modes.groups = {
  label: 'Groups', min: 2,
  mount(el, app) {
    const P = 'assets/people/';
    const LAYERS = ['base', 'skin', 'shirt', 'shorts'];
    const STAND = ['idle', 'behindBack', 'side', 'talk', 'think', 'interact', 'wide', 'show', 'cheer0'];
    const CHARS = { f: ['femalePerson', 'femaleAdventurer', 'pcFemale'], m: ['malePerson', 'maleAdventurer', 'pcAdventurer', 'pcPlayer', 'pcSoldier'], '': ['robot', 'pcZombie'] };
    const SOLO = new Set(['robot', 'pcZombie']); // one-piece art, recoloured as a whole
    // Skin tones per base: the "person" art starts mid-brown, the "adventurer" art starts light (and greys out if only darkened).
    const BROWN = ['brightness(.62)', 'brightness(.78)', 'none', 'brightness(1.2)', 'brightness(1.35) saturate(.9)'];
    const LIGHT = ['none', 'brightness(.92) saturate(1.3)', 'brightness(.82) saturate(1.6) hue-rotate(-6deg)'];
    const SKIN = { femalePerson: BROWN, malePerson: BROWN, femaleAdventurer: LIGHT, maleAdventurer: LIGHT, pcAdventurer: LIGHT, pcFemale: LIGHT, pcPlayer: LIGHT, pcSoldier: ['none', 'brightness(.8)', 'brightness(1.25)', 'brightness(1.45) saturate(.85)'] };
    // Chest centre per pose (fraction of the 192x256 frame, measured from the shirt pixels) and sticker tilt.
    const CHEST = {
      idle: [0.5, 0.71, -3], behindBack: [0.52, 0.71, -3], side: [0.48, 0.715, -3], talk: [0.485, 0.71, -3], think: [0.47, 0.735, -3],
      interact: [0.49, 0.71, -3], wide: [0.5, 0.71, -3], show: [0.5, 0.71, -3], cheer0: [0.51, 0.695, -3],
      duck: [0.466, 0.8, -4], down: [0.5, 0.83, -12], slide: [0.545, 0.85, -10],
    };
    // gifts: trade presents. santa: names drawn from a hat, no trading. pairs: groups of two.
    const ev = app.groupEvent(), santa = ev === 'santa', gift = ev === 'gifts' || santa, pairs = ev === 'pairs', UNIT = pairs ? 'Pair' : 'Group';
    const k = gift ? 1 : app.groupCount(), PER = gift ? 10 : 6, pick = a => a[(Math.random() * a.length) | 0]; // PER: people per row in a circle
    const people = U.shuffle(app.names()).map(raw => U.guessGender(raw)); // shuffled = random spot on the start line

    el.innerHTML = `
      <div class="grp">
        <div class="grp-live">
        <div class="grp-col"><div class="grp-field"><div class="grp-clock" hidden></div></div></div>
        <section class="grp-feed">
          <div class="grp-cast" hidden aria-live="polite">
            <div class="cast-top"><span class="cast-live">LIVE</span><span class="cast-title"></span><span class="cast-clock"></span></div>
            <div class="cast-row"></div>
            <p class="cast-line"></p>
          </div>
          <h3>Live feed</h3><ol></ol>
        </section>
        </div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls">
          <button class="btn big" data-act="go">${santa ? 'Draw names' : gift ? 'Start the exchange' : pairs ? 'Make pairs' : 'Make groups'}</button>
          <button class="btn ghost" data-act="all" hidden>Download all photos</button>
          <p class="hint">${santa
            ? 'Everyone puts their name in the hat and draws someone else. The present each person holds shows who buys for them.'
            : gift
            ? 'Everyone brings a present, the presents get passed out at random, then people trade until the clock runs out. Every present keeps its From: tag.'
            : 'Everyone runs to a random group and gets until the clock runs out to swap or squabble. Then each group poses for its photo.'}</p>
        </div>
        <div class="grp-album" hidden></div>
      </div>`;
    const field = el.querySelector('.grp-field'), album = el.querySelector('.grp-album'), clock = el.querySelector('.grp-clock');
    const liveBox = el.querySelector('.grp-live'), feedBox = el.querySelector('.grp-feed'), feed = feedBox.querySelector('ol');
    const call = el.querySelector('.race-call'), go = el.querySelector('[data-act=go]'), all = el.querySelector('[data-act=all]');
    if (santa) { feedBox.hidden = true; liveBox.classList.add('recap'); } // a hat draw has no trading to report
    const timers = [], later = ms => new Promise(r => timers.push(setTimeout(r, ms)));
    let raf = 0, stepT = 0, groups = null, ch = 90, W = 0, zones = [], cards = [], alive = true;

    // A wrapped present with a "From:" tag. The wrapping colour belongs to the giver, so a present is easy to follow.
    const GIFT = '<span class="gift"><i></i><b></b></span>';
    function paintGift(el, giver) {
      el.style.setProperty('--h', giver.giftHue);
      el.querySelector('b').textContent = `From: ${giver.name}`;
    }
    function setGift(f, giver) {
      f.gift = giver;
      paintGift(f.giftEl, giver);
      if (castCards.has(f)) { paintGift(castCards.get(f).gift, giver); cgroup(f); }
    }
    // Spread hues so two shirts next to each other rarely match.
    const hueStep = 360 / Math.max(5, people.length);
    const figs = U.shuffle(people.map((p, i) => i)).map((hi, order) => {
      const p = people[order], key = pick(CHARS[p.g]), robot = SOLO.has(key);
      const look = robot ? { '': `hue-rotate(${hi * hueStep}deg)` } : {
        base: 'none',
        skin: pick(SKIN[key]),
        shirt: `hue-rotate(${hi * hueStep + Math.random() * 20}deg) saturate(1.15)`,
        shorts: `hue-rotate(${Math.random() * 360}deg) brightness(${(0.75 + Math.random() * 0.4).toFixed(2)})`,
      };
      const d = document.createElement('div');
      d.className = 'gp';
      d.innerHTML = `<div class="gp-body">${Object.keys(look).map(l => `<img alt="" data-l="${l}" style="filter:${look[l]}">`).join('')}</div><span class="gp-tag"></span><span class="gp-say" hidden></span>${gift ? GIFT : ''}`;
      d.querySelector('.gp-tag').textContent = p.name;
      field.appendChild(d);
      return { name: p.name, key, robot, look, el: d, body: d.querySelector('.gp-body'), imgs: [...d.querySelectorAll('img')], x: 0, y: 0, giftHue: (hi * 137) % 360, giftEl: d.querySelector('.gift') };
    });
    // Everyone starts out holding their own present.
    if (gift) figs.forEach(f => { f.gift = f; paintGift(f.giftEl, f); });
    const src = (f, pose) => f.imgs.forEach(im => (im.src = f.robot ? `${P}${f.key}_${pose}.png` : `${P}${f.key}_${pose}_${im.dataset.l}.png`));
    const place = f => { f.el.style.left = f.x + 'px'; f.el.style.top = f.y + 'px'; f.el.style.zIndex = Math.round(f.y); };
    figs.forEach(f => src(f, 'idle'));
    [...new Set(figs.map(f => f.key))].forEach(key => ['run0', 'run1', 'run2'].forEach(q =>
      (SOLO.has(key) ? [''] : LAYERS).forEach(l => (new Image().src = SOLO.has(key) ? `${P}${key}_${q}.png` : `${P}${key}_${q}_${l}.png`))));

    // Group zones on top, starting line along the bottom.
    function layout() {
      W = Math.max(320, el.querySelector('.grp-col').clientWidth - 4); // fill the space next to the live feed
      const cols = k <= 3 ? k : k <= 4 ? 2 : k <= 6 ? 3 : 4, rows = Math.ceil(k / cols);
      const most = Math.ceil(figs.length / k), perRow = Math.min(most, PER), backRows = Math.ceil(most / perRow);
      const zw = W / cols;
      const tall = Math.max(420, window.innerHeight - 300); // keep the whole field on screen
      ch = Math.max(52, Math.min(170, zw / (perRow * 0.62 + 0.4), tall / (rows * (backRows * 0.38 + 1.3) + 1.25)));
      const zh = ch * (backRows * 0.38 + 1.3), lineY = rows * zh + ch * 1.25;
      field.style.width = W + 'px'; field.style.height = lineY + 14 + 'px';
      field.style.setProperty('--ch', ch + 'px');
      zones = Array.from({ length: k }, (_, g) => {
        const r = (g / cols) | 0, inRow = Math.min(cols, k - r * cols), c = g % cols;
        return { x: (W - inRow * zw) / 2 + c * zw, y: r * zh, w: zw, h: zh };
      });
      field.querySelectorAll('.grp-zone').forEach(z => z.remove());
      zones.forEach((z, g) => {
        const d = document.createElement('div');
        d.className = 'grp-zone';
        Object.assign(d.style, { left: z.x + 6 + 'px', top: z.y + 4 + 'px', width: z.w - 12 + 'px', height: z.h - 8 + 'px' });
        d.innerHTML = `<span>${santa ? 'Secret Santa' : gift ? 'Gift exchange' : `${UNIT} ${g + 1}`}</span>`;
        field.prepend(d);
      });
      // Everyone squeezes onto the start line, shoulder to shoulder if there's room.
      const gap = Math.min(ch * 0.62, (W - ch) / Math.max(1, figs.length - 1));
      const x0 = (W - gap * (figs.length - 1)) / 2;
      figs.forEach((f, i) => { f.lineX = x0 + i * gap; f.lineY = lineY - (i % 2) * Math.min(10, ch * 0.08); });
      clock.style.top = lineY - ch * 0.55 + 'px';
      if (groups) groups.forEach((g, gi) => g.forEach((f, j) => { Object.assign(f, spot(gi, j, g.length)); place(f); }));
      else toLine();
    }
    const toLine = () => figs.forEach(f => { f.x = f.lineX; f.y = f.lineY; place(f); src(f, 'idle'); });
    // Feet position for member j of a group of size n: up to 6 across, back rows higher and squeezed in.
    function spot(g, j, n) {
      const z = zones[g], perRow = Math.min(n, PER), r = (j / perRow) | 0, inRow = Math.min(perRow, n - r * perRow);
      const c = j % perRow, gap = Math.min(ch * 0.62, (z.w - ch * 0.5) / Math.max(1, inRow));
      const rowsN = Math.ceil(n / perRow);
      return { x: z.x + z.w / 2 + (c - (inRow - 1) / 2) * gap + (r % 2) * gap * 0.3, y: z.y + z.h - 10 - (rowsN - 1 - r) * ch * 0.38 };
    }

    async function run() {
      go.disabled = true; all.hidden = true;
      app.busy(true);
      if (groups) { album.hidden = true; field.hidden = false; liveBox.classList.toggle('recap', santa); groups = null; toLine(); await later(450); }
      call.textContent = santa ? 'Everyone in! Names go in the hat.' : gift ? 'Bring your presents in!' : pairs ? 'Find your buddy!' : 'Find your group!';
      if (gift) figs.forEach(f => { f.gift = f; paintGift(f.giftEl, f); });
      feed.innerHTML = '';
      groups = U.makeGroups(figs, k);
      groups.forEach((g, gi) => g.forEach((f, j) => {
        f.gi = gi; f.gj = j;
        f.from = { x: f.x, y: f.y }; f.to = spot(gi, j, g.length);
        f.delay = Math.random() * 900; f.dur = 1300 + Math.random() * 900;
        f.bend = (Math.random() - 0.5) * W * 0.35; // each runner takes their own curve
        f.done = false;
      }));
      Sound.whoosh();
      let frame = 0;
      stepT = setInterval(() => { frame++; figs.forEach(f => { if (!f.done && f.moving) src(f, 'run' + (frame % 3)); }); }, 95);
      const t0 = performance.now();
      const tick = now => {
        let left = 0;
        figs.forEach(f => {
          if (f.done) return;
          const t = Math.max(0, Math.min(1, (now - t0 - f.delay) / f.dur));
          if (t <= 0) { left++; return; }
          const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          const mx = (f.from.x + f.to.x) / 2 + f.bend, my = (f.from.y + f.to.y) / 2;
          const nx = (1 - e) ** 2 * f.from.x + 2 * (1 - e) * e * mx + e * e * f.to.x;
          const ny = (1 - e) ** 2 * f.from.y + 2 * (1 - e) * e * my + e * e * f.to.y;
          if (Math.abs(nx - f.x) > 0.3) f.body.classList.toggle('flip', nx < f.x);
          f.x = nx; f.y = ny; f.moving = true; place(f);
          if (t >= 1) { f.done = true; f.moving = false; f.body.classList.remove('flip'); src(f, 'idle'); Sound.tick(); }
          else left++;
        });
        if (left) raf = requestAnimationFrame(tick);
        else { clearInterval(stepT); afterRun(); }
      };
      raf = requestAnimationFrame(tick);
    }

    // ---------- mingle time: swaps, squabbles and last-second dashes until the clock runs out ----------
    const LINES = gift ? {
      swap: [['Trade presents?', 'Deal!'], ['Mine for yours?', 'Fine, take it!'], ['What\u2019s in yours?', 'Only one way to find out!'], ['Yours looks fun.', 'All yours!']],
      argue: [['I want THAT one!', 'No way, it\u2019s mine!'], ['Yours is bigger!', 'Hands off!'], ['Swap with me!', 'Not a chance!'], ['That\u2019s MY kind of box!', 'Finders keepers!'], ['Give it!', 'Never!']],
      giveIn: ['Ugh, fine. Take it.', 'Okay, okay!', 'It\u2019s probably socks anyway.'],
      huff: ['Hmph!', 'Keep your box.', 'Unbelievable.'],
      idle: ['*shake shake*', 'It rattles!', 'Is it socks?', 'I love this one.', 'Ooh, heavy.', 'What could it be?'],
      late: ['WAIT!', 'Last-second swap!', 'Gimme that!', 'Not without a trade!'],
    } : {
      swap: [['Trade spots?', 'Deal!'], ['Can I go there?', 'Sure, go.'], ['Switch with me?', 'Fine by me.'], ['I want your group.', 'Take it!']],
      argue: [['I was here first!', 'No, I was!'], ['You go!', 'No, YOU go!'], ['Move over!', 'Make me!'], ['This is MY group!', 'Says who?'], ['You always pick me!', 'Do not!']],
      giveIn: ['Ugh, fine.', 'Okay, okay!', 'Whatever.'],
      huff: ['Hmph!', 'Fine, stay.', 'Unbelievable.'],
      idle: ['Hmm...', 'Should I move?', 'Is it time yet?', 'I like it here.', 'Psst!', 'Who picked these?', 'Ooh, that group looks fun.'],
      late: ['WAIT!', 'Last second!', 'Coming!!', 'Not without me!'],
    };
    const jobs = new Set(); // every rAF loop below stops by itself once alive is false
    const job = p => { jobs.add(p); p.finally(() => jobs.delete(p)); return p; };
    function say(f, text, ms = 1300) {
      const b = f.el.querySelector('.gp-say');
      b.textContent = text; b.hidden = false; f.el.classList.add('saying');
      clearTimeout(f.sayT);
      f.sayT = setTimeout(() => { b.hidden = true; f.el.classList.remove('saying'); }, ms);
      timers.push(f.sayT);
    }
    // One line in the log under the broadcast, newest on top, stamped with the time left on the clock.
    function news(text, kind) {
      const li = document.createElement('li');
      li.className = kind;
      const t = document.createElement('time'); t.textContent = clock.textContent;
      li.append(t, document.createTextNode(text));
      feed.prepend(li);
    }
    const G = f => `${UNIT} ${f.gi + 1}`;
    const face = (f, other) => f.body.classList.toggle('flip', other.x < f.x);
    function moveTo(f, to, dur) {
      return new Promise(done => {
        const from = { x: f.x, y: f.y }, t0 = performance.now(), hop = Math.min(60, Math.hypot(to.x - from.x, to.y - from.y) * 0.15);
        let frame = 0;
        const step = now => {
          const t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
          f.x = from.x + (to.x - from.x) * e; f.y = from.y + (to.y - from.y) * e - Math.sin(Math.PI * e) * hop * 0.3;
          f.body.classList.toggle('flip', to.x < from.x);
          if ((frame++ & 3) === 0) src(f, 'run' + ((frame >> 2) % 3));
          place(f);
          if (t < 1 && alive) requestAnimationFrame(step);
          else { f.body.classList.remove('flip'); src(f, 'idle'); done(); }
        };
        requestAnimationFrame(step);
      });
    }
    // Swap two people between groups so group sizes never change.
    function swapSpots(a, b, dur) {
      [groups[a.gi][a.gj], groups[b.gi][b.gj]] = [b, a];
      [a.gi, a.gj, b.gi, b.gj] = [b.gi, b.gj, a.gi, a.gj];
      Sound.whoosh();
      return Promise.all([moveTo(a, spot(a.gi, a.gj, groups[a.gi].length), dur), moveTo(b, spot(b.gi, b.gj, groups[b.gi].length), dur)]);
    }
    // Gift mode: the two presents fly across instead of the people moving.
    function flyGift(from, to, giver, dur) {
      const fl = document.createElement('span');
      fl.className = 'gift fly'; fl.innerHTML = '<i></i><b></b>';
      paintGift(fl, giver);
      field.append(fl);
      const at = f => [f.x, f.y - ch * 0.11], [x0, y0] = at(from), [x1, y1] = at(to), lift = ch * 0.8;
      const a = fl.animate([
        { transform: `translate(${x0}px, ${y0}px) translate(-50%, -50%) rotate(0deg)` },
        { transform: `translate(${(x0 + x1) / 2}px, ${(y0 + y1) / 2 - lift}px) translate(-50%, -50%) rotate(200deg)`, offset: 0.5 },
        { transform: `translate(${x1}px, ${y1}px) translate(-50%, -50%) rotate(360deg)` },
      ], { duration: dur, easing: 'ease-in-out' });
      return a.finished.catch(() => {}).then(() => fl.remove());
    }
    async function swapGifts(a, b, dur) {
      const ga = a.gift, gb = b.gift;
      a.giftEl.classList.add('away'); b.giftEl.classList.add('away');
      Sound.whoosh();
      await Promise.all([flyGift(a, b, ga, dur), flyGift(b, a, gb, dur)]);
      setGift(a, gb); setGift(b, ga);
      a.giftEl.classList.remove('away'); b.giftEl.classList.remove('away');
      Sound.tick();
    }
    const trade = (a, b, dur) => gift ? swapGifts(a, b, dur) : swapSpots(a, b, dur);
    // Who can trade with whom: different groups, or in gift mode anyone, as long as nobody gets their own present back.
    const canTrade = (a, b) => a !== b && (gift ? b.gift !== a && a.gift !== b : a.gi !== b.gi);
    // Everyone hands their present to someone else at random, nobody keeps their own (a derangement).
    async function passOut() {
      let order;
      do order = U.shuffle(figs); while (figs.length > 1 && order.some((g, i) => g === figs[i]));
      call.textContent = santa ? 'Drawing names from the hat\u2026' : 'Pass the presents!';
      figs.forEach(f => f.giftEl.classList.add('away'));
      Sound.whoosh();
      await Promise.all(figs.map((f, i) => flyGift(order[i], f, order[i], 900 + Math.random() * 500)));
      figs.forEach((f, i) => { setGift(f, order[i]); f.giftEl.classList.remove('away'); });
      Sound.ding();
      await later(700);
    }
    // Pick a pair from different groups, skipping whoever was just on air when there's anyone else.
    // People busy in a background bit are never pulled into a story mid-trip.
    let recent = [];
    const busyNow = new Set(), idleFigs = () => figs.filter(f => !busyNow.has(f));
    function pair() {
      const all = idleFigs(), fresh = all.filter(f => !recent.includes(f)), pool = fresh.length >= 2 ? fresh : all;
      if (!pool.length) return null;
      const a = pick(pool), others = pool.filter(f => canTrade(a, f)), any = all.filter(f => canTrade(a, f));
      const b = pick(others.length ? others : any);
      if (!b) return null;
      recent = recent.concat(a, b).slice(-4);
      return [a, b];
    }

    // ---------- the broadcast: one story at a time, like a sports commentator ----------
    const castEl = feedBox.querySelector('.grp-cast');
    const castTitle = castEl.querySelector('.cast-title'), castClock = castEl.querySelector('.cast-clock');
    const castRow = castEl.querySelector('.cast-row'), castLine = castEl.querySelector('.cast-line');
    let castCards = new Map(), badge = null;
    // A big version of a person for the broadcast, wearing the same colours as on the field.
    function portrait(f, right) {
      const d = document.createElement('div');
      d.className = 'cast-fig' + (right ? ' right' : '');
      d.innerHTML = `<div class="cast-say" hidden></div><div class="cast-pic"><div class="cast-body${right ? ' flip' : ''}">${Object.keys(f.look).map(l => `<img alt="" data-l="${l}" style="filter:${f.look[l]}">`).join('')}</div>${gift ? GIFT : ''}</div><strong></strong><small></small>`;
      d.querySelector('strong').textContent = f.name;
      const card = { el: d, imgs: [...d.querySelectorAll('img')], say: d.querySelector('.cast-say'), grp: d.querySelector('small'), gift: d.querySelector('.gift') };
      castCards.set(f, card);
      if (gift) paintGift(card.gift, f.gift);
      cpose(f, 'idle'); cgroup(f);
      return d;
    }
    const cpose = (f, pose) => castCards.get(f).imgs.forEach(im => (im.src = f.robot ? `${P}${f.key}_${pose}.png` : `${P}${f.key}_${pose}_${im.dataset.l}.png`));
    const cgroup = f => (castCards.get(f).grp.textContent = gift ? `holding ${f.gift.name}'s gift` : G(f));
    function cquote(f, text, ms = 1100) {
      const c = castCards.get(f); c.say.textContent = text; c.say.hidden = false;
      c.el.classList.remove('hit'); void c.el.offsetWidth; c.el.classList.add('hit');
      timers.push(setTimeout(() => (c.say.hidden = true), ms));
    }
    function line(text) { castLine.textContent = text; castLine.classList.remove('in'); void castLine.offsetWidth; castLine.classList.add('in'); }
    // Put a story on air: who's in it, the banner title, and the badge between them (VS, TRADE?...).
    function onAir(kind, title, people, badgeText) {
      castCards = new Map();
      castEl.className = 'grp-cast ' + kind; castEl.hidden = false;
      castTitle.textContent = title;
      castRow.innerHTML = '';
      people.forEach((f, i) => {
        if (i === 1) { badge = document.createElement('div'); badge.className = 'cast-badge'; badge.textContent = badgeText; castRow.append(badge); }
        castRow.append(portrait(f, i === 1));
      });
      field.classList.add('focus');
      figs.forEach(f => f.el.classList.toggle('star', people.includes(f)));
      people.forEach(f => busyNow.add(f)); onAirNow = people;
    }
    function setBadge(text, cls) { if (badge) { badge.textContent = text; badge.className = 'cast-badge ' + (cls || ''); } }
    let onAirNow = [];
    function offAir() { field.classList.remove('focus'); figs.forEach(f => f.el.classList.remove('star')); onAirNow.forEach(f => busyNow.delete(f)); onAirNow = []; }

    const T_ = { fight: 7000, swap: 4200, idle: 2900 }; // rough length of each story, so none runs past the clock
    async function swapEvent() {
      const p = pair(); if (!p) return;
      const [a, b] = p, l = pick(LINES.swap);
      onAir('trade', gift ? 'Gift swap' : 'Trade offer', p, 'TRADE?');
      line(gift ? pick([`${a.name} has eyes on ${b.name}'s present from ${b.gift.name}. Will ${b.name} trade?`, `${a.name} is offering ${b.name} a swap...`])
        : pick([`${a.name} wants a spot in ${G(b)}. Will ${b.name} take the deal?`, `${a.name} is making ${b.name} an offer...`]));
      news(gift ? `${a.name} offered to trade presents with ${b.name}.` : `${a.name} asked ${b.name} to trade spots.`, 'ask');
      face(a, b); face(b, a); src(a, 'talk'); cpose(a, 'talk');
      say(a, l[0]); cquote(a, l[0]); await later(1300);
      src(b, 'interact'); cpose(b, 'interact'); say(b, l[1]); cquote(b, l[1]); await later(900);
      setBadge('DEAL!', 'yes'); Sound.ding();
      await trade(a, b, 1100);
      [a, b].forEach(f => { cgroup(f); cpose(f, 'cheer0'); });
      line(gift ? `Deal! ${a.name} now has ${a.gift.name}'s present, ${b.name} has ${b.gift.name}'s.` : `Deal! ${a.name} heads to ${G(a)}, ${b.name} to ${G(b)}.`);
      news(gift ? `${a.name} and ${b.name} traded presents. ${a.name} now has the gift from ${a.gift.name}, ${b.name} has the gift from ${b.gift.name}.`
        : `${a.name} decided to swap with ${b.name}. ${a.name} is now in ${G(a)}, ${b.name} in ${G(b)}.`, 'swap');
      await later(900);
    }
    async function argueEvent() {
      const p = pair(); if (!p) return;
      const [a, b] = p, l = pick(LINES.argue);
      onAir('fight', 'Showdown', p, 'VS');
      Sound.clang();
      line(gift ? pick([`${a.name} wants ${b.name}'s present from ${b.gift.name}, and ${b.name} isn't letting go!`, `${a.name} and ${b.name} square off over a present!`])
        : pick([`${a.name} and ${b.name} square off!`, `Uh oh. ${a.name} has a problem with ${b.name}.`, `${a.name} wants ${b.name}'s spot in ${G(b)}, and ${b.name} isn't having it.`]));
      news(gift ? `${a.name} and ${b.name} are fighting over the present from ${b.gift.name}.` : `${a.name} and ${b.name} are fighting over whether to swap.`, 'fight');
      face(a, b); face(b, a);
      a.el.classList.add('argue'); b.el.classList.add('argue');
      await later(900);
      const mids = U.shuffle(['Neither one is backing down!', 'This is getting heated!', 'Ooh, the crowd is loving this.', 'Somebody has to blink first...']);
      for (let i = 0; i < 2; i++) {
        src(a, 'talk'); src(b, 'wide'); cpose(a, 'talk'); cpose(b, 'wide');
        say(a, l[0], 1000); cquote(a, l[0], 1000); Sound.tick(); await later(1000);
        src(b, 'talk'); src(a, 'wide'); cpose(b, 'talk'); cpose(a, 'wide');
        say(b, l[1], 1000); cquote(b, l[1], 1000); Sound.tick(); await later(1000);
        if (!i) line(mids[0]);
      }
      a.el.classList.remove('argue'); b.el.classList.remove('argue');
      if (Math.random() < 0.45) { // someone gives in and they trade
        const loser = pick([a, b]), winner = loser === a ? b : a;
        src(loser, 'think'); cpose(loser, 'think'); cpose(winner, 'cheer0');
        const g = pick(LINES.giveIn); say(loser, g); cquote(loser, g);
        setBadge('SWAP!', 'yes');
        line(gift ? `${loser.name} lets go! The presents change hands!` : `${loser.name} blinks first! They're swapping!`);
        news(`${loser.name} gave in.`, 'fight');
        await later(900);
        await trade(a, b, 1100);
        [a, b].forEach(cgroup);
        line(gift ? `${a.name} walks off with ${a.gift.name}'s present, ${b.name} with ${b.gift.name}'s.` : `${a.name} ends up in ${G(a)}, ${b.name} in ${G(b)}.`);
        news(gift ? `${a.name} and ${b.name} traded after all. ${a.name} now has the gift from ${a.gift.name}, ${b.name} has the gift from ${b.gift.name}.`
          : `${a.name} and ${b.name} swapped after all. ${a.name} is now in ${G(a)}, ${b.name} in ${G(b)}.`, 'swap');
        await later(700);
      } else {
        const h = pick(LINES.huff); say(a, h, 900); cquote(a, h, 900);
        src(a, 'behindBack'); src(b, 'behindBack'); cpose(a, 'behindBack'); cpose(b, 'behindBack');
        setBadge('NO DEAL', 'no'); Sound.buzz();
        line(gift ? pick(['Stalemate! Both hug their presents tight.', 'Nobody lets go. Back to their corners.']) : pick(['Stalemate! Both stay right where they are.', 'Nobody budges. Back to their corners.']));
        news(gift ? `${a.name} and ${b.name} refused to trade. Both kept their presents.` : `${a.name} and ${b.name} refused to budge. Nobody moved.`, 'fight');
        a.body.classList.toggle('flip'); b.body.classList.toggle('flip'); // backs turned on each other
        await later(1400);
        [a, b].forEach(f => { f.body.classList.remove('flip'); src(f, 'idle'); });
      }
    }
    async function idleEvent() {
      const all = idleFigs(), pool = all.filter(x => !recent.includes(x)), f = pick(pool.length ? pool : all), stay = Math.random() < 0.6;
      if (!f) return;
      recent = recent.concat(f).slice(-4);
      onAir('spot', 'Spotlight', [f]);
      src(f, 'think'); cpose(f, 'think'); f.el.classList.add('hop');
      const l = pick(LINES.idle); say(f, l); cquote(f, l, 1300);
      line(gift ? pick([`${f.name} is shaking the present from ${f.gift.name}...`, `Spotlight on ${f.name}. Happy with ${f.gift.name}'s present?`])
        : pick([`${f.name} is eyeing the other groups...`, `Spotlight on ${f.name}. Thinking about a move?`]));
      await later(1500);
      f.el.classList.remove('hop');
      src(f, stay ? 'show' : 'idle'); cpose(f, stay ? 'show' : 'idle');
      if (gift) {
        line(stay ? `${f.name} is keeping it. Hands off!` : `${f.name} might trade it away...`);
        news(stay ? `${f.name} is keeping the present from ${f.gift.name}.` : `${f.name} is thinking about trading the present from ${f.gift.name}.`, 'idle');
      } else {
        line(stay ? `Nope. ${f.name} is happy in ${G(f)}.` : `${f.name} can't decide. Staying put for now.`);
        news(stay ? `${f.name} is happy in ${G(f)}.` : `${f.name} is thinking about switching groups.`, 'idle');
      }
      await later(1200);
      src(f, 'idle');
    }

    // ---------- background action: the rest of the crowd doesn't stand still ----------
    // Cosmetic only: nobody changes group here, so the broadcast stays the place where decisions happen.
    const home = f => spot(f.gi, f.gj, groups[f.gi].length);
    // Stay on the field and out from behind the clock in the middle of the strip.
    const clampX = (x, gap = ch * 0.95) => {
      if (Math.abs(x - W / 2) < gap) x = W / 2 + (x < W / 2 ? -gap : gap);
      return Math.max(ch * 0.45, Math.min(W - ch * 0.45, x));
    };
    const openY = () => zones.reduce((m, z) => Math.max(m, z.y + z.h), 0) + ch * (0.55 + Math.random() * 0.25); // the strip between the circles and the start line
    function dust(x, y, big) {
      const d = document.createElement('div');
      d.className = 'dust' + (big ? ' big' : '');
      d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.setProperty('--s', ch * (big ? 0.9 : 0.45) + 'px');
      d.innerHTML = '<i></i><i></i><i></i>';
      field.append(d);
      timers.push(setTimeout(() => d.remove(), 900));
    }
    // Background bits are silent: only the people on air get speech bubbles.
    async function dither(f) {
      const h = home(f);
      await moveTo(f, { x: clampX(h.x + (Math.random() - 0.5) * ch * 2.4), y: openY() }, 900 + Math.random() * 400);
      src(f, 'think');
      await later(1100);
      if (Math.random() < 0.6) { f.body.classList.toggle('flip'); src(f, 'interact'); await later(600); f.body.classList.remove('flip'); }
      await later(300);
      await moveTo(f, home(f), 900);
    }
    async function trip(f) {
      const h = home(f), dir = Math.random() < 0.5 ? -1 : 1;
      await moveTo(f, { x: clampX(h.x + dir * ch * (0.9 + Math.random())), y: openY() }, 700);
      f.body.classList.toggle('flip', dir < 0);
      f.el.classList.add('trip'); f.el.classList.toggle('left', dir < 0);
      Sound.thunk(); dust(f.x + dir * ch * 0.4, f.y);
      await later(1200);
      f.el.classList.remove('trip', 'left');
      await later(600);
      await moveTo(f, home(f), 1000);
    }
    async function scuffle(a, b) {
      const mx = clampX((home(a).x + home(b).x) / 2, ch * 1.5), my = openY();
      await later(500);
      await Promise.all([moveTo(a, { x: mx - ch * 0.3, y: my }, 1000), moveTo(b, { x: mx + ch * 0.3, y: my }, 1000)]);
      // Cartoon fight cloud: both vanish into the smoke, words and stars fly out.
      const cloud = document.createElement('div');
      cloud.className = 'brawl';
      cloud.style.left = mx + 'px'; cloud.style.top = my - ch * 0.45 + 'px'; cloud.style.setProperty('--s', ch + 'px'); cloud.style.zIndex = Math.round(my) + 1;
      cloud.innerHTML = '<i></i>'.repeat(7);
      field.append(cloud);
      a.el.style.visibility = b.el.style.visibility = 'hidden';
      for (let i = 0; i < 6 && alive; i++) {
        await later(330);
        const w = document.createElement('b');
        w.className = Math.random() < 0.35 ? 'star' : 'word';
        w.textContent = w.className === 'star' ? '\u2605' : pick(['POW!', 'BAM!', 'BIFF!', 'WHAP!', 'OOF!', 'ZOK!']);
        w.style.left = 50 + (Math.random() - 0.5) * 120 + '%'; w.style.top = 30 + (Math.random() - 0.5) * 90 + '%';
        w.style.setProperty('--r', (Math.random() - 0.5) * 40 + 'deg');
        cloud.append(w);
        Sound.thunk();
      }
      cloud.classList.add('poof');
      dust(mx, my, true);
      await later(320);
      cloud.remove();
      a.el.style.visibility = b.el.style.visibility = '';
      src(a, 'think'); src(b, 'behindBack');
      news(`Meanwhile, ${a.name} and ${b.name} got into a scuffle in the background.`, 'idle');
      await later(900);
      await Promise.all([moveTo(a, home(a), 1000), moveTo(b, home(b), 1000)]);
    }
    // Keeps a few background bits going at once (more in a bigger crowd) until `until`.
    async function crowd(until) {
      let running = 0;
      const max = Math.max(1, Math.floor(figs.length / 6));
      while (alive && performance.now() < until) {
        await later(600 + Math.random() * 900);
        const free = idleFigs();
        if (running >= max || free.length < 3 || performance.now() >= until) continue;
        const r = Math.random(), a = pick(free), b = pick(free.filter(f => f !== a));
        const [who, fn] = r < 0.3 ? [[a, b], () => scuffle(a, b)] : r < 0.6 ? [[a], () => trip(a)] : [[a], () => dither(a)];
        who.forEach(f => { busyNow.add(f); f.el.classList.add('amb'); });
        running++;
        job(fn().finally(() => { who.forEach(f => { busyNow.delete(f); f.el.classList.remove('amb'); }); running--; }));
      }
    }

    async function mingle(T) {
      const end = performance.now() + T * 1000;
      clock.hidden = false; clock.classList.remove('done');
      let last = -1;
      const tickClock = () => {
        const left = Math.max(0, end - performance.now()), sec = Math.ceil(left / 1000);
        if (sec !== last) {
          last = sec;
          clock.textContent = castClock.textContent = `${(sec / 60) | 0}:${String(sec % 60).padStart(2, '0')}`;
          clock.classList.toggle('hurry', sec <= 5);
          if (sec <= 5 && sec > 0) Sound.tick();
        }
        if (left > 0 && alive) requestAnimationFrame(tickClock);
      };
      tickClock();
      call.textContent = 'Mingle time! Swap if you dare.';
      feed.innerHTML = ''; castEl.hidden = true;
      news(gift ? `The presents are out. Everyone has ${T} seconds to trade or hold on tight.` : `The clock is running. Everyone has ${T} seconds to swap or stay put.`, 'idle');
      const quietBy = end - 2600; // leave room for the last-second dash
      crowd(end - 5500); // background chaos alongside the stories; stops early so the last bit ends before the whistle
      // One story at a time, picked to fit in the time that's left.
      await later(500);
      while (alive) {
        const room = quietBy - performance.now(), fits = [];
        if (room > T_.fight) fits.push(argueEvent, argueEvent);
        if (room > T_.swap) fits.push(swapEvent, swapEvent);
        if (room > T_.idle) fits.push(idleEvent);
        if (!fits.length) break;
        await job(pick(fits)());
        offAir();
        await later(350);
      }
      // The ones who wait until the very last second.
      const lateAt = end - 2300 - performance.now();
      if (lateAt > 0) await later(lateAt);
      const p = alive && T >= 5 && pair();
      if (p) {
        const [a, b] = p;
        onAir('late', 'Last second!', p, 'GO!');
        call.textContent = 'Hold on, someone\u2019s still moving!';
        line(gift ? `WAIT! ${a.name} and ${b.name} are trading at the buzzer!` : `WAIT! ${a.name} and ${b.name} are making a last-second run for it!`);
        news(gift ? `Last second! ${a.name} and ${b.name} are swapping presents.` : `Last second! ${a.name} and ${b.name} are making a run for it.`, 'late');
        cpose(a, 'show'); cpose(b, 'show');
        say(a, pick(LINES.late), 1200); say(b, pick(LINES.late), 1200);
        await job(trade(a, b, 850));
        [a, b].forEach(cgroup);
        line(gift ? `Just in time! ${a.name} gets ${a.gift.name}'s present, ${b.name} gets ${b.gift.name}'s.` : `They made it! ${a.name} is in ${G(a)}, ${b.name} in ${G(b)}.`);
        news(gift ? `${a.name} ended up with the gift from ${a.gift.name} and ${b.name} with the gift from ${b.gift.name}, just in time.`
          : `${a.name} made it to ${G(a)} and ${b.name} to ${G(b)} just in time.`, 'late');
      }
      const rest = end - performance.now();
      if (rest > 0) await later(rest);
      await Promise.all([...jobs]);
      if (!alive) return;
      offAir();
      clock.textContent = 'Time!'; clock.classList.add('done'); clock.classList.remove('hurry');
      castTitle.textContent = 'Final whistle'; castClock.textContent = '0:00';
      castRow.innerHTML = ''; castEl.className = 'grp-cast done';
      line(gift ? 'That\u2019s time! Everyone keeps the present in their hands. Photo time!' : 'That\u2019s time! The groups are locked in. Off to the photoshoot!');
      call.textContent = 'Freeze! No more swapping.';
      news(gift ? 'Time\u2019s up. No more trading.' : 'Time\u2019s up. The groups are locked in.', 'late');
      Sound.clang();
      field.querySelectorAll('.brawl, .dust').forEach(d => d.remove());
      figs.forEach(f => { f.el.querySelector('.gp-say').hidden = true; f.el.classList.remove('saying', 'argue', 'hop', 'trip', 'amb'); f.el.style.visibility = ''; src(f, 'idle'); });
      await later(1500);
      clock.hidden = true; castEl.hidden = true;
    }

    async function afterRun() {
      const T = app.mingleTime();
      if (gift) await passOut();
      if (T > 0 && alive && !santa) await mingle(T);
      if (alive) gift ? giftList() : photoshoot();
    }

    // ---------- the photoshoot ----------
    // Poses (js/people-data.js) and real photo backdrops (js/backdrops-data.js) are data URLs:
    // images loaded from file:// would taint the canvas and block downloads.
    let imgCache = null;
    const addScript = (ok, file) => ok ? Promise.resolve() : new Promise((res, no) => {
      const s = document.createElement('script');
      s.src = file; s.onload = res; s.onerror = no;
      document.head.appendChild(s);
    });
    function loadArt() {
      if (imgCache) return imgCache;
      // Backdrops are optional: without them the painted sets are used.
      const bd = addScript(window.BACKDROPS, 'js/backdrops-data.js').catch(() => {});
      imgCache = Promise.all([addScript(window.PEOPLE_IMG, 'js/people-data.js'), bd]).then(() => {
        const out = {}, load = (key, url) => { const im = new Image(); im.src = url; out[key] = im; return im.decode().catch(() => {}); };
        out.backdrops = (window.BACKDROPS || []).map(b => ({ place: b.place }));
        return Promise.all(Object.entries(window.PEOPLE_IMG).map(([key, url]) => load(key, url))
          .concat((window.BACKDROPS || []).map((b, i) => load('bd' + i, b.url).then(() => (out.backdrops[i].img = out['bd' + i]))))).then(() => document.fonts && Promise.all(['46px Rye', '30px "Alegreya Sans"', '700 20px "Alegreya Sans"'].map(f => document.fonts.load(f).catch(() => {})))).then(() => out);
      });
      return imgCache;
    }
    loadArt().catch(() => {});

    // Gift exchange ends without a photoshoot: just who went home with whose present, under the field.
    function giftList() {
      const ol = document.createElement('ol');
      ol.className = 'gift-list';
      figs.forEach(f => {
        const li = document.createElement('li');
        li.style.setProperty('--h', f.gift.giftHue);
        li.innerHTML = `<span class="gift-chip"></span><span><strong></strong> ${santa ? 'buys for' : 'got'} <em></em></span>`;
        li.querySelector('strong').textContent = santa ? f.gift.name : f.name;
        li.querySelector('em').textContent = santa ? f.name : `${f.gift.name}\u2019s present`;
        ol.appendChild(li);
      });
      album.innerHTML = `<h3>${santa ? 'Secret Santas' : 'Who got what'}</h3>`;
      album.appendChild(ol);
      album.hidden = false;
      call.textContent = santa ? 'Shh! Keep your Secret Santa a secret.' : 'Everyone has a present. Open them up!';
      Sound.fanfare();
      finish();
    }

    async function photoshoot() {
      call.textContent = 'Off to the studio!';
      let art;
      try { art = await loadArt(); } catch (e) { art = null; }
      if (!alive) return;
      if (!art) { call.textContent = 'The photo studio files are missing (js/people-data.js).'; return finish(); }
      const sets = U.shuffle(art.backdrops); // a different real location for each group (repeats only past 13 groups)
      await later(500);
      field.hidden = true; liveBox.classList.add('recap'); // the feed stays as a recap above the photos
      album.innerHTML = '';
      cards = groups.map((g, gi) => {
        const card = document.createElement('figure');
        card.className = 'grp-card';
        card.innerHTML = `<div class="grp-shot"><canvas></canvas><div class="grp-flash"></div></div>
          <button class="btn small">Download ${UNIT} ${gi + 1}</button>`;
        const canvas = card.querySelector('canvas');
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', `${UNIT} ${gi + 1} photo: ${g.map(f => f.name).join(', ')}`);
        card.querySelector('button').addEventListener('click', () => download(canvas, `${UNIT.toLowerCase()}-${gi + 1}.png`));
        album.appendChild(card);
        return { g, gi, canvas, flash: card.querySelector('.grp-flash'), tiers: tiersFor(g), set: sets.length ? sets[gi % sets.length] : null };
      });
      album.hidden = false;
      call.textContent = 'Everybody, pose!';
      for (let shot = 0; shot < 3; shot++) {
        cards.forEach(c => { posesFor(c.tiers); drawCard(c, art); });
        await later(shot ? 900 : 600);
        if (!alive) return;
        cards.forEach(c => { c.flash.classList.remove('pop'); void c.flash.offsetWidth; c.flash.classList.add('pop'); });
        Sound.click();
        call.textContent = ['Click!', 'One more!', 'Perfect. That’s the one.'][shot];
      }
      await later(600);
      Sound.fanfare();
      finish();
    }
    function finish() {
      app.busy(false);
      go.disabled = false; go.textContent = 'Shuffle again';
      all.hidden = cards.length < 2;
    }

    // Who stands, who sits, who lounges on the floor. Decided once per group, poses change every shot.
    function tiersFor(g) {
      const n = g.length, m = U.shuffle(g);
      const floor = n >= 5 ? Math.min(4, Math.floor(n / 4)) : n >= 3 ? 1 : 0;
      const sit = n >= 2 ? Math.min(5, Math.ceil((n - floor) / 3)) : 0;
      return { floor: m.slice(0, floor), sit: m.slice(floor, floor + sit), back: m.slice(floor + sit) };
    }
    function posesFor(t) {
      t.back.forEach(f => (f.pose = pick(STAND)));
      t.sit.forEach(f => (f.pose = 'duck'));
      t.floor.forEach(f => (f.pose = pick(['down', 'slide'])));
    }

    // Seeded random so a group's backdrop stays the same between shots.
    const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

    const CW = 1000, PAD = 34, PW = CW - PAD * 2, PH = 600;
    function drawCard(c, art) {
      const names = c.g.map(f => f.name);
      const cols = names.length > 8 ? 3 : names.length > 3 ? 2 : 1;
      const rows = Math.ceil(names.length / cols), H = PAD + PH + 96 + rows * 42 + 30;
      const cv = c.canvas;
      cv.width = CW; cv.height = H;
      const x = cv.getContext('2d');
      // card stock
      x.fillStyle = '#ece2cb'; x.fillRect(0, 0, CW, H);
      x.save(); x.translate(PAD, PAD);
      x.beginPath(); x.rect(0, 0, PW, PH); x.clip();
      drawPhoto(x, c, art);
      x.restore();
      x.strokeStyle = '#231a14'; x.lineWidth = 3; x.strokeRect(PAD, PAD, PW, PH);
      // caption: group name, then the names in columns
      const top = PAD + PH;
      x.fillStyle = '#8a2530'; x.font = '46px Rye, Georgia, serif'; x.textBaseline = 'alphabetic';
      x.fillText(`${UNIT} ${c.gi + 1}`, PAD, top + 66);
      x.fillStyle = '#6d6250'; x.font = 'italic 24px "Alegreya Sans", sans-serif'; x.textAlign = 'right';
      x.fillText(`${names.length} ${names.length === 1 ? 'person' : 'people'}${c.set ? ' ' + c.set.place : ''}`, CW - PAD, top + 62);
      x.textAlign = 'left'; x.fillStyle = '#231a14'; x.font = '30px "Alegreya Sans", sans-serif';
      const colW = PW / cols;
      names.forEach((nm, i) => {
        const cx = PAD + ((i / rows) | 0) * colW, cy = top + 116 + (i % rows) * 42;
        x.fillText(fit(x, `${i + 1}. ${nm}`, colW - 16), cx, cy);
      });
    }
    function fit(x, s, w) {
      if (x.measureText(s).width <= w) return s;
      while (s.length > 1 && x.measureText(s + '…').width > w) s = s.slice(0, -1);
      return s + '…';
    }

    function drawPhoto(x, c, art) {
      const rand = seeded(c.gi * 977 + 13), style = c.gi % 4, w = PW, h = PH;
      if (c.set) x.drawImage(c.set.img, 0, 0, w, h); else backdrop(x, w, h, style, rand);
      const { back, sit, floor } = c.tiers;
      const backRows = back.length > 7 ? 2 : 1, perBack = Math.ceil(back.length / backRows);
      let s = Math.min(h * 0.42, (w * 0.92) / (Math.max(1, perBack) * 0.78 + 0.2), (w * 0.8) / (Math.max(1, sit.length) * 0.85 * 1.1 + 0.4));
      if (floor.length) s = Math.min(s, (w * 0.95) / (floor.length * 0.85 * 1.15));
      const backY = sit.length ? h * 0.7 : h * 0.86, seatY = h * 0.84; // middle row sits on the floor
      // Rows interleave like a real group photo: each row stands in the gaps of the row behind it, so no tag is hidden.
      const gapsOf = (xs, gap, count) => {
        if (!xs.length) return Array.from({ length: count }, (_, i) => w / 2 + (i - (count - 1) / 2) * gap);
        const c = xs.slice(0, -1).map((v, i) => (v + xs[i + 1]) / 2).concat(xs[0] - gap / 2, xs[xs.length - 1] + gap / 2);
        while (c.length < count) c.push(c[c.length - 1] + gap, c[c.length - 2] - gap);
        return c.sort((p, q) => Math.abs(p - w / 2) - Math.abs(q - w / 2)).slice(0, count).sort((p, q) => p - q);
      };
      let front = [];
      for (let r = backRows - 1; r >= 0; r--) {
        const row = back.slice(r * perBack, (r + 1) * perBack), sc = r ? 0.92 : 1, gap = Math.min(s * 0.8, (w * 0.92) / row.length);
        row.forEach((f, i) => {
          const fx = w / 2 + (i - (row.length - 1) / 2) * gap + (r ? gap / 2 : 0);
          if (!r) front.push(fx);
          drawFig(x, art, f, fx, backY - r * s * 0.14 + (rand() - 0.5) * s * 0.04, s * sc * (0.97 + rand() * 0.06), fx > w / 2);
        });
      }
      if (sit.length) {
        const xs = gapsOf(front, s * 0.8, sit.length);
        sit.forEach((f, i) => drawFig(x, art, f, xs[i], seatY, s * 1.08, xs[i] > w / 2));
        front = xs;
      }
      const fxs = gapsOf(front, s * 0.95, floor.length);
      floor.forEach((f, i) => drawFig(x, art, f, Math.max(s * 0.4, Math.min(w - s * 0.4, fxs[i])), h * 0.995, s * 1.15, fxs[i] > w / 2));
      // lens vignette
      const v = x.createRadialGradient(w / 2, h * 0.48, h * 0.35, w / 2, h * 0.5, w * 0.72);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)');
      x.fillStyle = v; x.fillRect(0, 0, w, h);
    }

    // One person: feet at (fx, fy), frame height sh, mirrored when flip. Sticker goes on the chest.
    function drawFig(x, art, f, fx, fy, sh, flip) {
      const sw = sh * 0.75, layers = f.robot ? [['', `${f.key}_${f.pose}`]] : LAYERS.map(l => [l, `${f.key}_${f.pose}_${l}`]);
      x.save();
      x.translate(fx, fy);
      if (flip) x.scale(-1, 1);
      { // contact shadow on the floor
        const cy = (-sh * 0.015) / 0.18; // squashed circle = ellipse on the floor
        x.save(); x.scale(1, 0.18);
        const g = x.createRadialGradient(0, cy, 0, 0, cy, sw * 0.5);
        g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g; x.beginPath(); x.arc(0, cy, sw * 0.5, 0, Math.PI * 2); x.fill(); x.restore();
      }
      x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = sh * 0.04; x.shadowOffsetY = sh * 0.02;
      layers.forEach(([l, key]) => {
        const im = art[key];
        if (!im) return;
        x.filter = f.look[l] || 'none';
        x.drawImage(im, -sw / 2, -sh, sw, sh);
      });
      x.restore();
      const [cx0, cy0, rot] = CHEST[f.pose] || [0.5, 0.65, -3], m = (window.PEOPLE_CHEST || {})[`${f.key}_${f.pose}`];
      const [cx, cy] = m && !['down', 'slide'].includes(f.pose) ? m : [cx0, cy0]; // measured spot, except lying poses where the shirt centre is off the chest
      const tx = fx + (flip ? -1 : 1) * (cx - 0.5) * sw, ty = fy - sh + cy * sh;
      x.save();
      x.translate(tx, ty); x.rotate(((flip ? -rot : rot) * Math.PI) / 180);
      // Sticker stays chest-sized: shrink long names first, cut them only past that.
      const maxW = sh * 0.46;
      let fs = Math.max(10, sh * 0.068);
      x.font = `700 ${fs}px "Alegreya Sans", sans-serif`;
      const wide = x.measureText(f.name).width;
      if (wide > maxW) { fs = Math.max(9, fs * Math.max(0.62, maxW / wide)); x.font = `700 ${fs}px "Alegreya Sans", sans-serif`; }
      const label = fit(x, f.name, maxW), tw = x.measureText(label).width + fs * 0.6, th = fs * 1.3;
      x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 3; x.shadowOffsetY = 1;
      x.fillStyle = '#fff'; x.fillRect(-tw / 2, -th / 2, tw, th);
      x.shadowColor = 'transparent';
      x.fillStyle = '#8a2530'; x.fillRect(-tw / 2, -th / 2, tw, fs * 0.22);
      x.fillStyle = '#231a14'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(label, 0, fs * 0.12);
      x.restore();
    }

    // Four studio sets: brick loft, paper backdrop with softboxes, mottled gold canvas, velvet curtain.
    function backdrop(x, w, h, style, rand) {
      const floorY = h * 0.66;
      if (style === 0) {
        x.fillStyle = '#4a3026'; x.fillRect(0, 0, w, floorY);
        const bh = h / 20, bw = bh * 2.6;
        for (let r = 0, y = 0; y < floorY; r++, y += bh)
          for (let bx = -(r % 2) * bw / 2; bx < w; bx += bw) {
            x.fillStyle = `hsl(${12 + rand() * 8}, ${30 + rand() * 12}%, ${26 + rand() * 12}%)`;
            x.fillRect(bx + 2, y + 2, bw - 4, bh - 4);
          }
        const light = x.createLinearGradient(w * 0.1, 0, w * 0.6, floorY);
        light.addColorStop(0, 'rgba(255,225,170,.35)'); light.addColorStop(1, 'rgba(255,225,170,0)');
        x.fillStyle = light; x.fillRect(0, 0, w, floorY);
        planks(x, w, h, floorY, '#6b4a2f', rand);
      } else if (style === 1) {
        const g = x.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.5, w * 0.7);
        g.addColorStop(0, '#7f9ea2'); g.addColorStop(1, '#22383c');
        x.fillStyle = g; x.fillRect(0, 0, w, h);
        const fl = x.createLinearGradient(0, floorY, 0, h);
        fl.addColorStop(0, 'rgba(0,0,0,0)'); fl.addColorStop(1, 'rgba(0,0,0,.3)');
        x.fillStyle = fl; x.fillRect(0, floorY, w, h - floorY);
        [w * 0.07, w * 0.93].forEach(lx => {
          x.strokeStyle = '#1b1b1b'; x.lineWidth = 5;
          x.beginPath(); x.moveTo(lx, h * 0.3); x.lineTo(lx, floorY + 20); x.moveTo(lx - 30, floorY + 24); x.lineTo(lx, floorY + 14); x.lineTo(lx + 30, floorY + 24); x.stroke();
          x.save(); x.shadowColor = 'rgba(255,250,230,.9)'; x.shadowBlur = 50;
          x.fillStyle = '#f6f2e6'; x.fillRect(lx - 44, h * 0.1, 88, 110);
          x.restore();
          x.strokeStyle = '#1b1b1b'; x.lineWidth = 4; x.strokeRect(lx - 44, h * 0.1, 88, 110);
        });
      } else if (style === 2) {
        x.fillStyle = '#8a6a2a'; x.fillRect(0, 0, w, floorY);
        for (let i = 0; i < 140; i++) {
          const bx = rand() * w, by = rand() * floorY, br = 30 + rand() * 120;
          const g = x.createRadialGradient(bx, by, 0, bx, by, br);
          g.addColorStop(0, rand() < 0.5 ? 'rgba(240,200,120,.22)' : 'rgba(60,40,10,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = g; x.fillRect(bx - br, by - br, br * 2, br * 2);
        }
        planks(x, w, h, floorY, '#3a2a1c', rand);
        x.fillStyle = 'rgba(138,37,48,.85)';
        x.beginPath(); x.ellipse(w / 2, h * 0.9, w * 0.42, h * 0.1, 0, 0, Math.PI * 2); x.fill();
      } else {
        for (let fx = 0; fx < w; fx += 46) {
          const g = x.createLinearGradient(fx, 0, fx + 46, 0);
          g.addColorStop(0, '#4a0f16'); g.addColorStop(0.5, '#a3303d'); g.addColorStop(1, '#4a0f16');
          x.fillStyle = g; x.fillRect(fx, 0, 46, floorY);
        }
        x.fillStyle = '#6e1620';
        for (let fx = 0; fx < w; fx += 80) { x.beginPath(); x.arc(fx + 40, 0, 46, 0, Math.PI); x.fill(); }
        x.strokeStyle = '#c79a3e'; x.lineWidth = 4;
        for (let fx = 0; fx < w; fx += 80) { x.beginPath(); x.arc(fx + 40, 0, 46, 0, Math.PI); x.stroke(); }
        const st = x.createLinearGradient(0, floorY, 0, h);
        st.addColorStop(0, '#3a2219'); st.addColorStop(1, '#1a0f0b');
        x.fillStyle = st; x.fillRect(0, floorY, w, h - floorY);
        const spot = x.createRadialGradient(w / 2, h * 0.75, 10, w / 2, h * 0.75, w * 0.4);
        spot.addColorStop(0, 'rgba(255,230,170,.3)'); spot.addColorStop(1, 'rgba(255,230,170,0)');
        x.fillStyle = spot; x.fillRect(0, 0, w, h);
      }
    }
    function planks(x, w, h, floorY, col, rand) {
      x.fillStyle = col; x.fillRect(0, floorY, w, h - floorY);
      for (let y = floorY, i = 0; y < h; i++, y += 14 + i * 4) {
        x.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.12})`; x.fillRect(0, y, w, 2);
      }
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, floorY, w, 4);
    }

    function download(canvas, name) {
      try {
        canvas.toBlob(b => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(b); a.download = name;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        }, 'image/png');
      } catch (e) { call.textContent = 'Your browser blocked saving the picture.'; }
    }
    // All cards stacked into one tall picture.
    all.addEventListener('click', () => {
      const gap = 40, cvs = cards.map(c => c.canvas), H = cvs.reduce((a, c) => a + c.height + gap, gap);
      const out = document.createElement('canvas');
      out.width = CW + gap * 2; out.height = H;
      const x = out.getContext('2d');
      x.fillStyle = '#1d4a3a'; x.fillRect(0, 0, out.width, H);
      let y = gap;
      cvs.forEach(c => { x.drawImage(c, gap, y); y += c.height + gap; });
      download(out, 'groups.png');
    });

    go.addEventListener('click', run);
    const onResize = () => layout();
    window.addEventListener('resize', onResize);
    layout();

    this.unmount = () => {
      alive = false;
      cancelAnimationFrame(raf); clearInterval(stepT); timers.forEach(clearTimeout);
      window.removeEventListener('resize', onResize);
    };
  },
};
