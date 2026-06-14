const Interactions = (() => {
  let hoveredPOI = null;
  let tooltip = null;

  function init() {
    createTooltip();
    setupPOIInteractions();
    setupNavInteractions();
  }

  function createTooltip() {
    tooltip = document.createElement('div');
    tooltip.className = 'poi-tooltip';
    tooltip.innerHTML = `
      <div class="tooltip-title"></div>
      <div class="tooltip-desc"></div>
    `;
    tooltip.style.cssText = `
      position: fixed;
      z-index: 100;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.3s ease;
      background: rgba(15, 15, 26, 0.9);
      border: 1px solid var(--color-teal);
      padding: 12px 16px;
      border-radius: 4px;
      max-width: 250px;
      backdrop-filter: blur(10px);
    `;
    document.body.appendChild(tooltip);
  }

  function setupPOIInteractions() {
    const pois = Scene.getPOIs();
    const app = Scene.getApp();

    const canvas = app.canvas || app.view;
    canvas.style.pointerEvents = 'auto';

    pois.forEach((poi) => {
      poi.eventMode = 'static';
      poi.cursor = 'pointer';

      poi.on('pointerover', () => {
        hoveredPOI = poi;
        showTooltip(poi);
        animatePOIHover(poi, true);
      });

      poi.on('pointerout', () => {
        hoveredPOI = null;
        hideTooltip();
        animatePOIHover(poi, false);
      });

      poi.on('pointermove', (event) => {
        updateTooltipPosition(event.global.x, event.global.y);
      });

      poi.on('pointertap', () => {
        onPOIClick(poi);
      });
    });
  }

  function showTooltip(poi) {
    const title = tooltip.querySelector('.tooltip-title');
    const desc = tooltip.querySelector('.tooltip-desc');
    title.textContent = poi.userData.title;
    desc.textContent = poi.userData.description;
    title.style.cssText = 'color: var(--color-teal); font-weight: 700; font-size: 0.9rem; margin-bottom: 4px;';
    desc.style.cssText = 'color: rgba(255,255,255,0.6); font-size: 0.8rem;';
    tooltip.style.opacity = '1';
  }

  function hideTooltip() {
    tooltip.style.opacity = '0';
  }

  function updateTooltipPosition(x, y) {
    tooltip.style.left = `${x + 15}px`;
    tooltip.style.top = `${y + 15}px`;
  }

  function animatePOIHover(poi, isHovering) {
    const targetScale = isHovering ? 1.5 : 1;
    const targetAlpha = isHovering ? 1 : 0.6;

    gsap.to(poi.scale, {
      x: targetScale,
      y: targetScale,
      duration: 0.3,
      ease: 'back.out(1.7)',
    });

    gsap.to(poi, {
      alpha: targetAlpha,
      duration: 0.3,
    });
  }

  function onPOIClick(poi) {
    console.log('POI clicked:', poi.userData.title);

    gsap.to(poi.scale, {
      x: 2,
      y: 2,
      duration: 0.15,
      yoyo: true,
      repeat: 1,
      ease: 'power2.inOut',
    });
  }

  function setupNavInteractions() {
    document.querySelectorAll('.main-nav a').forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const section = link.dataset.nav;
        const sections = ['intro', 'explore', 'discover', 'board'];
        const index = sections.indexOf(section);

        if (index !== -1) {
          const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
          const targetProgress = index / (sections.length - 1);
          const targetScroll = (1 - targetProgress) * maxScroll;
          window.scrollTo({ top: targetScroll, behavior: 'smooth' });
        }
      });
    });
  }

  return { init };
})();
