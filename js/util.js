// Pure helpers. Loaded in the browser as window.U and in node by test.js.
(function (root) {
  // Common first names (English and Filipino). Anything not here falls to the ending rules in guessGender.
  const MALE = new Set(('adam aaron al alex alfred andre andrew angelo anthony arnel arvin ben benjie bong boy brian bruce carl carlo charles chidi chris christian clark dan daniel dante darwin dave david dennis dodong dom ed eddie edgar edwin eli elijah enzo eric erwin ethan felix francis frank gabe gabriel gary george greg harry henry ian isaac jack jacob james jason jay jayson jeff jerome jerry jim jo-jo joel john johnny jojo jomar jon jonathan jose joseph josh joshua juan julius justin ken kevin kyle lance larry leo leon liam louie luis luke marc marco mark martin matt matthew max michael mico migs miguel mike nathan neil nico noel oliver omar oscar owen patrick paul pedro peter phil ralph randy ray raymond renz richard rick rico robert rodel romeo ron ronald ryan sam samuel scott sean simon steve steven ted thomas tim tom tony troy vic victor vince vincent will william zack').split(' '));
  const FEMALE = new Set(('abby ai aileen alice amy ana angel angela angelica ann anne bea beth bianca camille carmen carol cathy charlene cherry clara dani daisy diane donna ella ellen emily emma eve faith fran gail grace hannah hazel helen ivy jane janet jasmine jean jen jenny jessica jill joan joy joyce judy julie kate kathy kim kris lea liz lori lovely lucy lyn mae maggie mary may meg mia michelle mika nancy nicole nina pam pat precious princess rachel rose ruth sarah shane sharon stephanie sue tess trish yen yvonne zoe').split(' '));
  const U = {
    mod: (a, n) => ((a % n) + n) % n,

    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },

    // Segment under a pointer at angle `pointer` when a wheel whose segment 0 starts at angle 0 is rotated by `rot`.
    segmentAt(rot, n, pointer) {
      const seg = (Math.PI * 2) / n;
      return Math.floor(U.mod(pointer - rot, Math.PI * 2) / seg) % n;
    },

    // Perfect maze (recursive backtracker). Each cell holds the bits of its open sides: N=1 E=2 S=4 W=8.
    maze(w, h, rand = Math.random) {
      const open = new Array(w * h).fill(0), seen = new Array(w * h).fill(false), stack = [0];
      const dirs = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]];
      seen[0] = true;
      while (stack.length) {
        const c = stack[stack.length - 1], x = c % w, y = (c / w) | 0;
        const opts = dirs.filter(([dx, dy]) => {
          const nx = x + dx, ny = y + dy;
          return nx >= 0 && ny >= 0 && nx < w && ny < h && !seen[ny * w + nx];
        });
        if (!opts.length) { stack.pop(); continue; }
        const [dx, dy, b, ob] = opts[(rand() * opts.length) | 0];
        const nb = (y + dy) * w + x + dx;
        open[c] |= b; open[nb] |= ob; seen[nb] = true; stack.push(nb);
      }
      return open;
    },

    neighbors(i, size) {
      const x = i % size, y = (i / size) | 0, r = [];
      if (x > 0) r.push(i - 1);
      if (x < size - 1) r.push(i + 1);
      if (y > 0) r.push(i - size);
      if (y < size - 1) r.push(i + size);
      return r;
    },

    isSolved: t => t.every((v, i) => v === (i === t.length - 1 ? 0 : i + 1)),

    // Scramble by sliding the gap around from the solved state, so the result is always solvable.
    slideScramble(size, moves, rand = Math.random) {
      const t = Array.from({ length: size * size - 1 }, (_, i) => i + 1).concat(0);
      let prev = -1;
      for (let k = 0; k < moves || U.isSolved(t); k++) {
        const e = t.indexOf(0);
        const nb = U.neighbors(e, size).filter(i => i !== prev);
        const j = nb[(rand() * nb.length) | 0];
        [t[e], t[j]] = [t[j], t[e]];
        prev = e;
      }
      return t;
    },

    // u, v in 0..1 across a hex-row bitmask (see js/girl-mask.js).
    maskHit(m, u, v) {
      const x = Math.floor(u * m.w), y = Math.floor(v * m.h);
      if (x < 0 || y < 0 || x >= m.w || y >= m.h) return false;
      return ((parseInt(m.rows[y][x >> 2], 16) >> (3 - (x & 3))) & 1) === 1;
    },

    // Text box -> entries: one per line, blanks dropped, repeats kept on purpose (they add odds).
    lines: text => String(text).split('\n').map(s => s.trim().slice(0, 40)).filter(Boolean),

    // Shuffle the letters of a word, never handing back the word itself.
    scrambleWord(w, rand = Math.random) {
      if (new Set(w).size < 2) return w;
      let s = w;
      while (s === w) {
        const a = w.split('');
        for (let i = a.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
        s = a.join('');
      }
      return s;
    },

    // "Ana" -> {name:'Ana', g:'f'}. Write (boy) or (girl) after a name to override the guess. g is 'm', 'f' or '' (unsure).
    guessGender(raw) {
      const m = String(raw).match(/^(.*?)\s*\((boy|girl|m|f|male|female)\)\s*$/i);
      if (m) return { name: m[1].trim() || raw, g: /^(boy|m|male)$/i.test(m[2]) ? 'm' : 'f' };
      const name = String(raw).trim(), first = name.toLowerCase().split(/[\s.-]+/)[0].replace(/[^a-zñ]/g, '');
      if (MALE.has(first)) return { name, g: 'm' };
      if (FEMALE.has(first)) return { name, g: 'f' };
      if (first.length < 3) return { name, g: '' };
      // Spanish and Filipino endings cover most names left over; everything else stays unsure.
      if (/(a|ah|ette|otte|elle|ine|lyn|lynn|leen|ie|ey|ia|ita|een|anne|ina)$/.test(first)) return { name, g: 'f' };
      if (/(o|on|el|ito|ard|ert|uel|us|ck|nn|rt|ld)$/.test(first)) return { name, g: 'm' };
      return { name, g: '' };
    },

    // Deal shuffled entries round-robin into k groups, so sizes differ by at most one.
    // Best of 5 for outcomes: first side to 3 good or 3 bad wins (or the lead once the targets run out).
    // The result is that side's most-hit outcome; on a tie, the latest one.
    bestOf5(good) {
      const isGood = new Set(good), hits = [];
      let g = 0, b = 0;
      return {
        add(name) { hits.push(name); isGood.has(name) ? g++ : b++; return g >= 3 || b >= 3; },
        score: () => ({ g, b, n: hits.length }),
        result() {
          const safe = g !== b ? g > b : isGood.has(hits[hits.length - 1]);
          const mine = hits.filter(h => isGood.has(h) === safe), count = {};
          mine.forEach(h => (count[h] = (count[h] || 0) + 1));
          return { name: mine.reduce((a, h) => (count[h] >= count[a] ? h : a)), safe, won: safe ? g : b, of: g + b };
        },
      };
    },
    // "Good 2, bad 1 after 3 of 5." for the running tally
    tally: ({ g, b, n }) => `Good ${g}, bad ${b} after ${n} of 5.`,

    makeGroups(items, k) {
      const g = Array.from({ length: k }, () => []);
      U.shuffle(items).forEach((it, i) => g[i % k].push(it));
      return g;
    },

    normalize: s => String(s).toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\b(a|an|the|your|my|letter|it|is|s)\b/g, ' ')
      .replace(/\s+/g, ' ').trim(),

    answerMatches(input, answers) {
      const n = U.normalize(input);
      if (!n) return false;
      return answers.some(a => {
        const t = U.normalize(a);
        return n === t || n === t + 's' || (' ' + n + ' ').includes(' ' + t + ' ');
      });
    },
  };
  if (typeof module !== 'undefined') module.exports = U;
  else { root.U = U; root.Modes = {}; } // each js/<game>.js registers itself on Modes
})(this);
