const Preloader = (() => {
  let progress = 0;
  let targetProgress = 0;
  const bar = document.querySelector('.preloader-bar');
  const percentage = document.querySelector('.preloader-percentage');
  const preloaderEl = document.getElementById('preloader');

  function init() {
    const stages = [
      { target: 15, delay: 200 },
      { target: 35, delay: 500 },
      { target: 60, delay: 800 },
      { target: 80, delay: 1100 },
      { target: 95, delay: 1400 },
      { target: 100, delay: 1700 },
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
        setTimeout(hide, 500);
      }
    });
  }

  function hide() {
    if (preloaderEl) {
      preloaderEl.classList.add('hidden');
      setTimeout(() => {
        preloaderEl.style.display = 'none';
      }, 800);
    }
  }

  return { init };
})();