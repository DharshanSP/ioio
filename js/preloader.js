const Preloader = (() => {
  let progress = 0;
  let targetProgress = 0;
  const bar = document.querySelector('.preloader-bar');
  const percentage = document.querySelector('.preloader-percentage');
  const preloaderEl = document.getElementById('preloader');

  function init() {
    const stages = [
      { target: 35, delay: 40 },
      { target: 70, delay: 120 },
      { target: 92, delay: 220 },
    ];

    stages.forEach(({ target, delay }) => {
      setTimeout(() => {
        targetProgress = target;
      }, delay);
    });

    gsap.ticker.add(() => {
      if (progress < targetProgress) {
        progress += (targetProgress - progress) * 0.05;
        if (Math.abs(progress - targetProgress) < 0.5) {
          progress = targetProgress;
        }

        if (bar) bar.style.width = `${progress}%`;
        if (percentage) percentage.textContent = `${Math.round(progress)}%`;
      }

      if (progress >= 100) {
        hide();
      }
    });
  }

  function complete() {
    targetProgress = 100;
    progress = 100;
    if (bar) bar.style.width = '100%';
    if (percentage) percentage.textContent = '100%';
    setTimeout(hide, 120);
  }

  function hide() {
    if (preloaderEl) {
      preloaderEl.classList.add('hidden');
      setTimeout(() => {
        preloaderEl.style.display = 'none';
      }, 800);
    }
  }

  return { init, complete };
})();
