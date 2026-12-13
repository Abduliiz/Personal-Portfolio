(() => {
  const tour = document.querySelector('#tour');
  if (!tour.showModal) return;
  const root = document.documentElement;
  const start = document.querySelector('#start-tour');
  const score = tour.querySelector('#score');
  const playback = tour.querySelector('#playback');
  const sound = tour.querySelector('#sound');
  const previous = tour.querySelector('#previous');
  const next = tour.querySelector('#next');
  const slider = tour.querySelector('#seek');
  const elapsed = tour.querySelector('#elapsed');
  const chapter = tour.querySelector('#chapter');
  const cinema = tour.querySelector('.cinema');
  const scenes = Array.from(tour.querySelectorAll('.scene'));
  const starts = scenes.map(scene => Number(scene.dataset.at));
  const duration = Number(slider.max);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;
  let position = 0;
  let playing = false;
  let frame, anchor, lastTick;
  let silent = false;

  function label(button, text) {
    button.title = text;
    button.setAttribute('aria-label', text);
  }

  function transport() {
    const ended = position >= duration;
    label(playback, ended ? 'Replay tour' : playing ? 'Pause tour' : 'Play tour');
    tour.querySelector('#play-symbol').setAttribute('d', ended
      ? 'M4 10a8 8 0 1 1 1 7M4 4v6h6'
      : playing ? 'M8 5v14M16 5v14' : 'M6 4v16l13-8z');
  }

  const ramp = n => Math.max(0, Math.min(1, n));
  function render(t) {
    position = Math.min(t, duration);
    let index = 0;
    while (position >= starts[index + 1]) index++;
    const scene = scenes[index];
    const changed = current !== index;
    if (changed) {
      if (current !== -1 && scenes[current].contains(document.activeElement)) playback.focus();
      scenes.forEach(item => item.hidden = item !== scene);
      cinema.scrollTop = 0;
      chapter.textContent = scene.dataset.label;
      previous.disabled = index === 0;
      next.disabled = index === scenes.length - 1;
      current = index;
    }
    const still = reduced.matches || root.hasAttribute('data-motion-paused');
    const readable = still || !playing;
    const age = position - starts[index];
    const length = (starts[index + 1] ?? duration) - starts[index];
    // Leave the last two seconds of the prologue clear for the dive.
    const exit = index === 1 && !still ? 1.9 : length;
    const enter = ramp(age / (length < 4 ? .5 : .84));
    const fade = index === scenes.length - 1 ? 1 : ramp((exit - age) / .5);
    scene.style.opacity = readable ? 1 : Math.min(.14 + enter, fade);
    const delay = index === 0 ? 2.2 : .3;
    scene.style.setProperty('--reveal', readable ? 1 : ramp((age - delay) / .85));
    scene.style.setProperty('--lift', readable ? '0px' : (1 - enter) ** 3 * 24 + 'px');
    scene.style.setProperty('--zoom', still ? 1 : .96 + .1 * age / length);
    scene.style.setProperty('--fill', readable ? 1 : 1 - (1 - ramp((age - .3) / 2)) ** 3);
    slider.value = position;
    slider.style.setProperty('--played', position / duration * 100 + '%');
    const stamp = Math.floor(position / 60) + ':' + String(Math.floor(position % 60)).padStart(2, '0');
    if (changed || elapsed.textContent !== stamp) {
      elapsed.textContent = stamp;
      slider.setAttribute('aria-valuetext', stamp + ' of 1:04, ' + scene.dataset.label);
    }
    if (!still || changed || !playing) window.portfolioSky?.cue(position);
  }

  function pause() {
    playing = false;
    cancelAnimationFrame(frame);
    score.pause();
    if (tour.open) render(position);
    transport();
  }

  // Let audio drive the edit. If loading stalls or playback is denied,
  // keep the experience usable on a monotonic clock without sound.
  function withoutAudio() {
    if (silent || !tour.open) return;
    silent = true;
    score.pause();
    sound.disabled = true;
    sound.setAttribute('aria-pressed', 'true');
    label(sound, 'Music unavailable');
    anchor = performance.now() - position * 1000;
  }

  function tick(now) {
    if (!playing) return;
    if (score.ended && !silent) {
      render(duration);
    } else {
      if (score.currentTime !== position) lastTick = now;
      if (!silent && now - lastTick > 2500) withoutAudio();
      render(silent ? Math.max(0, (now - anchor) / 1000) : score.currentTime);
    }
    if (position >= duration) pause();
    else frame = requestAnimationFrame(tick);
  }

  function seek(t) {
    if (!silent) score.currentTime = t;
    lastTick = performance.now();
    anchor = lastTick - t * 1000;
    render(t);
    if (t >= duration) pause();
    else transport();
  }

  function play() {
    if (position >= duration) seek(0);
    playing = true;
    lastTick = performance.now();
    anchor = lastTick - position * 1000;
    if (!silent) score.play().catch(error => {
      if (playing && error.name !== 'AbortError') withoutAudio();
    });
    transport();
    frame = requestAnimationFrame(tick);
  }

  function jump(direction) {
    const index = Math.max(0, Math.min(scenes.length - 1, current + direction));
    // While paused, land on the fully revealed text, ahead of the fade.
    const preview = Math.min(2.1, ((starts[index + 1] ?? duration) - starts[index]) / 2);
    seek(starts[index] + (playing ? .05 : preview));
  }

  function syncSound() {
    label(sound, score.muted ? 'Unmute music' : 'Mute music');
    sound.setAttribute('aria-pressed', String(score.muted));
  }

  function close() {
    pause();
    root.removeAttribute('data-touring');
    tour.close();
    start.focus({preventScroll: true});
    window.portfolioSky?.release();
  }

  start.addEventListener('click', () => {
    root.setAttribute('data-touring', '');
    tour.showModal();
    current = -1;
    seek(0);
    play();
  });
  score.volume = .58;
  score.addEventListener('error', withoutAudio);
  tour.addEventListener('cancel', event => {
    event.preventDefault();
    close();
  });
  tour.querySelector('#leave').addEventListener('click', close);
  tour.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', event => {
      event.preventDefault();
      const target = document.querySelector(link.hash);
      close();
      location.hash = link.hash;
      const fits = target.offsetHeight < window.innerHeight;
      target.scrollIntoView({block: fits && target.matches('.timeline article') ? 'center' : 'start'});
      target.focus({preventScroll: true});
    });
  });
  playback.addEventListener('click', () => playing ? pause() : play());
  previous.addEventListener('click', () => jump(-1));
  next.addEventListener('click', () => jump(1));
  sound.addEventListener('click', () => {
    score.muted = !score.muted;
    syncSound();
  });
  slider.addEventListener('input', () => seek(slider.valueAsNumber));
  tour.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === ' ' && !event.target.closest('a,button')) playback.click();
    else if (event.target !== slider && event.key === 'ArrowRight') next.click();
    else if (event.target !== slider && event.key === 'ArrowLeft') previous.click();
    else return;
    event.preventDefault();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && tour.open) pause();
  });
  window.addEventListener('pagehide', () => { if (tour.open) close(); });
  syncSound();
  start.hidden = false;
})();
