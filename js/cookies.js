// Fortune cookies. Five on the plate, each with a slip inside. Pick one and tap it until it cracks.
Modes.cookies = {
  label: 'Fortune cookie', min: 2,
  mount(el, app) {
    const items = app.items(), N = 5, TAPS = 3;
    const slips = Array.from({ length: N }, () => items[(Math.random() * items.length) | 0]);
    el.innerHTML = `
      <div class="fc">
        <div class="fc-plate">${slips.map((_, i) => `<button class="fc-cookie" style="--tilt:${[-14, 8, -4, 12, -9][i]}deg" aria-label="Cookie ${i + 1}">
          <img class="fc-half l" src="assets/fair/cookie.svg" alt=""><img class="fc-half r" src="assets/fair/cookie.svg" alt=""><span class="fc-slip"></span></button>`).join('')}</div>
        <p class="race-call" aria-live="polite"></p>
        <div class="controls"><p class="hint">Pick a cookie and tap it until it cracks.</p></div>
      </div>`;
    const cookies = [...el.querySelectorAll('.fc-cookie')], hint = el.querySelector('.hint'), call = el.querySelector('.race-call');
    let picked = -1, taps = 0, timer = 0;
    cookies.forEach((c, i) => c.addEventListener('click', () => {
      if (picked < 0) { picked = i; c.classList.add('picked'); cookies.forEach(o => o !== c && (o.disabled = true)); }
      taps++;
      c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
      if (taps < TAPS) { Sound.click(); hint.textContent = TAPS - taps === 1 ? 'One more tap.' : `Tap it ${TAPS - taps} more times.`; return; }
      c.disabled = true; c.classList.add('open'); app.busy(true);
      c.querySelector('.fc-slip').textContent = slips[i];
      Sound.thunk(); Sound.ding();
      hint.textContent = '';
      call.textContent = 'Crack!';
      timer = setTimeout(() => app.result({ name: slips[i], line: 'The slip says' }), 1500);
    }));
    this.unmount = () => clearTimeout(timer);
  },
};
