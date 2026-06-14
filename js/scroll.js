const ScrollController = (() => {
  let scrollProgress = 0;
  let targetProgress = 0;
  let scrollVelocity = 0;
  let lastCameraProgress = -1;
  let lastCameraZoom = -1;
  let progressBar;
  let progressLabel;
  let header;
  let lastProgressPercent = -1;

  const LERP_FACTOR = 0.12;
  const VELOCITY_INFLUENCE = 0.0012;

  function init() {
    gsap.registerPlugin(ScrollTrigger);
    createProgressUI();
    cacheUIElements();

    ScrollTrigger.create({
      trigger: 'body',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 1,
      onUpdate: (self) => {
        targetProgress = 1 - self.progress;
        updateVelocity(self.velocity);
        updateSectionVisibility(targetProgress);
      },
    });

    setupSectionAnimations();
    jumpToInvertedStart();

    gsap.ticker.add(() => {
      scrollProgress += (targetProgress - scrollProgress) * LERP_FACTOR;
      scrollVelocity *= 0.82;

      const velocityZoom = 1 + Math.abs(scrollVelocity) * VELOCITY_INFLUENCE;
      const clampedZoom = Math.min(Math.max(velocityZoom, 0.96), 1.08);

      if (
        Math.abs(scrollProgress - lastCameraProgress) > 0.0005 ||
        Math.abs(clampedZoom - lastCameraZoom) > 0.002
      ) {
        Scene.updateCamera(scrollProgress, clampedZoom);
        lastCameraProgress = scrollProgress;
        lastCameraZoom = clampedZoom;
        updateUI(scrollProgress);
      }
    });

    let indicatorHidden = false;
    ScrollTrigger.create({
      trigger: 'body',
      start: 'bottom-=100 bottom',
      onEnter: () => {
        if (!indicatorHidden) {
          document.querySelector('.scroll-indicator').classList.add('hidden');
          indicatorHidden = true;
        }
      },
      onLeaveBack: () => {
        document.querySelector('.scroll-indicator').classList.remove('hidden');
        indicatorHidden = false;
      },
    });
  }

  function updateVelocity(rawVelocity) {
    scrollVelocity = rawVelocity;
  }

  function setupSectionAnimations() {
    const sections = document.querySelectorAll('.scroll-section');

    sections.forEach((section, index) => {
      const content = section.querySelector('.section-content');
      ScrollTrigger.create({
        trigger: section,
        start: 'top center',
        end: 'bottom center',
        onEnter: () => content.classList.add('visible'),
        onLeave: () => content.classList.remove('visible'),
        onEnterBack: () => content.classList.add('visible'),
        onLeaveBack: () => content.classList.remove('visible'),
      });
    });

    const firstContent = document.querySelector('.scroll-section .section-content');
    const lastContent = document.querySelector('.scroll-section:last-child .section-content');
    if (firstContent) firstContent.classList.remove('visible');
    if (lastContent) lastContent.classList.add('visible');
  }

  function updateSectionVisibility(progress) {
    const sections = ['intro', 'explore', 'discover', 'board'];
    const sectionIndex = Math.min(
      Math.floor(progress * sections.length),
      sections.length - 1
    );

    document.querySelectorAll('.main-nav a').forEach((link, i) => {
      link.style.color = i === sectionIndex ? 'var(--color-teal)' : '';
      link.style.opacity = i === sectionIndex ? '1' : '0.7';
    });
  }

  function updateUI(progress) {
    if (header) {
      header.style.opacity = 0.7 + progress * 0.3;
    }

    const percent = Math.round(progress * 100);
    if (percent === lastProgressPercent) return;

    lastProgressPercent = percent;
    if (progressBar) progressBar.style.height = `${percent}%`;
    if (progressLabel) progressLabel.textContent = `${String(percent).padStart(2, '0')}%`;
  }

  function jumpToInvertedStart() {
    requestAnimationFrame(() => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, maxScroll);
      targetProgress = 0;
      scrollProgress = 0;
      Scene.updateCamera(0, 1);
      updateUI(0);
      ScrollTrigger.refresh();
    });
  }

  function createProgressUI() {
    if (document.querySelector('.route-progress')) return;

    const progress = document.createElement('div');
    progress.className = 'route-progress';
    progress.innerHTML = `
      <div class="route-progress__bar"></div>
      <div class="route-progress__label">00%</div>
    `;
    document.body.appendChild(progress);
  }

  function cacheUIElements() {
    header = document.querySelector('.site-header');
    progressBar = document.querySelector('.route-progress__bar');
    progressLabel = document.querySelector('.route-progress__label');
  }

  function getProgress() {
    return scrollProgress;
  }

  function getVelocity() {
    return scrollVelocity;
  }

  return { init, getProgress, getVelocity };
})();
