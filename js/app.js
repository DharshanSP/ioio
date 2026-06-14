(async function () {
  Preloader.init();

  await Scene.init();

  document.body.style.height = `${window.innerHeight * 4}px`;

  ScrollController.init();

  Interactions.init();

  Scene.startAnimationLoop();

  window.addEventListener('resize', () => {
    document.body.style.height = `${window.innerHeight * 4}px`;
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  });

  console.log('Inverted Sky Ascent initialized');
})();
