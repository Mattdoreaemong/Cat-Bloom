(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const format = value => value.toLocaleString('en-US');
  const meters = [...document.querySelectorAll('.jackpot-meter')].map(element => {
    const start = Number(element.dataset.start);
    const meter = {element, start, value: start, rate: Number(element.dataset.rate), digits: []};
    for (const char of format(start)) {
      const slot = document.createElement('span');
      if (char === ',') {
        slot.className = 'jackpot-punctuation';
        slot.textContent = char;
      } else {
        slot.className = 'jackpot-digit';
        const track = document.createElement('span');
        track.className = 'jackpot-track';
        const current = document.createElement('span');
        const next = document.createElement('span');
        current.textContent = next.textContent = char;
        track.append(current, next);
        slot.append(track);
        meter.digits.push({track, current, next});
      }
      element.append(slot);
    }
    const unit = document.createElement('span');
    unit.className = 'jackpot-unit';
    unit.textContent = 'M';
    element.append(unit);
    return meter;
  });
  // Each changed column rolls upward; carry digits roll together.
  function display(meter, value) {
    if (value === meter.value) return;
    const chars = String(value);
    if (chars.length !== meter.digits.length) return;
    meter.value = value;
    meter.digits.forEach((digit, index) => {
      if (digit.current.textContent === chars[index]) return;
      digit.next.textContent = chars[index];
      if (reduced) { digit.current.textContent = chars[index]; return; }
      digit.track.classList.add('rolling');
      setTimeout(() => {
        digit.track.style.transition = 'none';
        digit.current.textContent = chars[index];
        digit.track.classList.remove('rolling');
        void digit.track.offsetHeight;
        digit.track.style.transition = '';
      }, 560);
    });
  }
  let elapsed = 0, previous = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (!document.hidden) elapsed += Math.min(now - previous, 1000) / 1000;
    previous = now;
    meters.forEach(meter => display(meter, meter.start + Math.floor(elapsed * meter.rate)));
  }, 650);
})();
