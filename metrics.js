(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const paused = () => reduced.matches || document.documentElement.hasAttribute('data-motion-paused');
  if (!window.IntersectionObserver || paused()) return;

  const format = new Intl.NumberFormat('en-US');
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const element = entry.target;
      observer.unobserve(element);
      if (paused()) continue;

      const original = element.textContent;
      const counters = [];
      const parts = original.split(/([0-9][0-9,]*)/).map((part, index) => {
        if (index % 2 === 0) return part;
        // Reserve the final width and keep the real value available to screen readers.
        const wrapper = document.createElement('span');
        wrapper.className = 'counter';
        const final = document.createElement('span');
        final.textContent = part;
        const current = document.createElement('span');
        current.setAttribute('aria-hidden', 'true');
        wrapper.append(final, current);
        counters.push({current, value: Number(part.replaceAll(',', ''))});
        return wrapper;
      });
      element.replaceChildren(...parts);
      const start = performance.now();
      function tick() {
        const progress = Math.min(1, (performance.now() - start) / 1100);
        if (paused() || progress === 1) {
          element.textContent = original;
          return;
        }
        for (const {current, value} of counters) {
          current.textContent = format.format(Math.floor(value * (1 - (1 - progress) ** 3)));
        }
        requestAnimationFrame(tick);
      }
      tick();
    }
  }, {threshold: 0.25});
  document.querySelectorAll('.project-metric dd, .projects strong, .timeline strong').forEach(element => {
    if (/\d/.test(element.textContent)) observer.observe(element);
  });
})();
