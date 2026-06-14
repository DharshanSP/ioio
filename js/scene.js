const Scene = (() => {
  let app;
  let world;
  let skyLayer;
  let routeLayer;
  let cloudLayer;
  let poiLayer;
  let plane;
  let contrail;

  const CONFIG = {
    pathHeight: 3200,
    pathWidth: 760,
    pointCount: 220,
  };

  const colors = {
    night: 0x08121f,
    blue: 0x1e7fbf,
    sky: 0x59c8d8,
    teal: 0x49c5b6,
    coral: 0xdf6c4f,
    gold: 0xecd06f,
    white: 0xffffff,
  };

  let screenW = window.innerWidth;
  let screenH = window.innerHeight;
  let pathPoints = [];
  let pois = [];
  let cameraProgress = 0;
  let currentZoom = 1;

  async function init() {
    app = new PIXI.Application({
      width: screenW,
      height: screenH,
      backgroundColor: colors.night,
      antialias: false,
      resolution: 1,
      autoDensity: true,
    });

    app.ticker.maxFPS = 45;
    document.getElementById('canvas-container').appendChild(app.view);

    world = new PIXI.Container();
    skyLayer = new PIXI.Container();
    routeLayer = new PIXI.Container();
    cloudLayer = new PIXI.Container();
    poiLayer = new PIXI.Container();

    world.addChild(skyLayer, routeLayer, cloudLayer, poiLayer);
    app.stage.addChild(world);

    generateFlightPath();
    drawSkySignals();
    drawFlightPath();
    drawClouds();
    generatePOIs();
    createPlane();
    cacheStaticLayers();
    updateCamera(0, 1);

    window.addEventListener('resize', onResize);
  }

  function seededRandom(seed) {
    const x = Math.sin(seed * 928.37) * 10000;
    return x - Math.floor(x);
  }

  function generateFlightPath() {
    pathPoints = [];
    for (let i = 0; i <= CONFIG.pointCount; i++) {
      const t = i / CONFIG.pointCount;
      pathPoints.push(getPointOnPath(t));
    }
  }

  function getPointOnPath(t) {
    const y = 980 - t * CONFIG.pathHeight;
    const x = Math.sin(t * Math.PI * 3.15) * 210 + Math.sin(t * Math.PI * 8) * 34;
    return { x, y, t };
  }

  function getTangentOnPath(t) {
    const a = getPointOnPath(Math.max(0, t - 0.006));
    const b = getPointOnPath(Math.min(1, t + 0.006));
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  function drawSkySignals() {
    const graphics = new PIXI.Graphics();

    for (let i = 0; i < 24; i++) {
      const t = seededRandom(i + 11);
      const point = getPointOnPath(t);
      const x = point.x + (seededRandom(i + 23) - 0.5) * CONFIG.pathWidth;
      const y = point.y + (seededRandom(i + 37) - 0.5) * 220;

      graphics.lineStyle(1, colors.white, 0.09);
      graphics.moveTo(x - 30, y);
      graphics.lineTo(x + 30, y);

      if (i % 3 === 0) {
        graphics.lineStyle(1, colors.teal, 0.12);
        graphics.drawCircle(x, y, 38 + seededRandom(i + 7) * 62);
      }
    }

    skyLayer.addChild(graphics);
  }

  function drawFlightPath() {
    const glow = new PIXI.Graphics();
    const route = new PIXI.Graphics();
    const dash = new PIXI.Graphics();

    drawPolyline(glow, pathPoints, 42, colors.teal, 0.13);
    drawPolyline(route, pathPoints, 5, colors.gold, 0.75);

    dash.lineStyle(2, colors.white, 0.34);
    for (let i = 0; i < pathPoints.length - 8; i += 14) {
      dash.moveTo(pathPoints[i].x, pathPoints[i].y);
      dash.lineTo(pathPoints[i + 6].x, pathPoints[i + 6].y);
    }

    routeLayer.addChild(glow, route, dash);
  }

  function drawPolyline(graphics, points, width, color, alpha) {
    graphics.lineStyle(width, color, alpha, 0.5);
    graphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      graphics.lineTo(points[i].x, points[i].y);
    }
  }

  function drawClouds() {
    for (let i = 0; i < 34; i++) {
      const cloud = createCloud(0.55 + seededRandom(i + 3) * 1.1, i);
      const t = seededRandom(i + 50);
      const path = getPointOnPath(t);
      cloud.position.set(
        path.x + (seededRandom(i + 62) - 0.5) * 920,
        path.y + (seededRandom(i + 81) - 0.5) * 360
      );
      cloud.alpha = 0.24 + seededRandom(i + 12) * 0.36;
      cloudLayer.addChild(cloud);
    }
  }

  function createCloud(scale, seed) {
    const cloud = new PIXI.Container();
    const g = new PIXI.Graphics();
    const tint = seed % 2 === 0 ? colors.white : colors.sky;

    g.beginFill(tint, 1);
    g.drawEllipse(-46, 7, 56, 22);
    g.drawEllipse(0, 0, 72, 30);
    g.drawEllipse(48, 8, 50, 20);
    g.drawEllipse(-10, -18, 42, 26);
    g.drawEllipse(34, -13, 34, 22);
    g.endFill();

    cloud.addChild(g);
    cloud.scale.set(scale);
    return cloud;
  }

  function generatePOIs() {
    const poiData = [
      { t: 0.18, title: 'Cloud Gate', description: 'First upward checkpoint' },
      { t: 0.43, title: 'Signal Drift', description: 'Mid-air orientation point' },
      { t: 0.68, title: 'Thin Air', description: 'High-altitude turn' },
      { t: 0.9, title: 'Apex Beacon', description: 'Final sky marker' },
    ];

    poiData.forEach((item, i) => {
      const point = getPointOnPath(item.t);
      const poi = new PIXI.Container();
      const marker = new PIXI.Graphics();

      poi.position.set(point.x + 70 * (i % 2 === 0 ? 1 : -1), point.y);
      marker.lineStyle(2, colors.teal, 0.86);
      marker.drawCircle(0, 0, 14);
      marker.beginFill(i === poiData.length - 1 ? colors.gold : colors.teal, 1);
      marker.drawCircle(0, 0, 4);
      marker.endFill();
      marker.lineStyle(1, colors.white, 0.24);
      marker.moveTo(0, 0);
      marker.lineTo((i % 2 === 0 ? -1 : 1) * 70, 0);

      poi.addChild(marker);
      poi.userData = {
        pulsePhase: i * Math.PI * 0.55,
        title: item.title,
        description: item.description,
      };

      poiLayer.addChild(poi);
      pois.push(poi);
    });
  }

  function createPlane() {
    plane = new PIXI.Container();
    contrail = new PIXI.Graphics();

    const body = new PIXI.Graphics();
    body.beginFill(colors.white, 1);
    body.drawPolygon([0, -42, 13, 5, 0, 22, -13, 5]);
    body.endFill();

    body.beginFill(colors.coral, 1);
    body.drawPolygon([0, -42, 8, -16, 0, -8, -8, -16]);
    body.endFill();

    body.beginFill(colors.teal, 0.96);
    body.drawPolygon([-12, -3, -72, 20, -17, 15]);
    body.drawPolygon([12, -3, 72, 20, 17, 15]);
    body.endFill();

    body.beginFill(colors.gold, 0.96);
    body.drawPolygon([-8, 15, -34, 38, -4, 26]);
    body.drawPolygon([8, 15, 34, 38, 4, 26]);
    body.endFill();

    plane.addChild(contrail, body);
    poiLayer.addChild(plane);
  }

  function updatePlane(progress) {
    const point = getPointOnPath(progress);
    const tangent = getTangentOnPath(progress);
    const angle = Math.atan2(tangent.y, tangent.x) + Math.PI / 2;

    plane.position.set(point.x, point.y);
    plane.rotation = angle;

    contrail.clear();
    contrail.lineStyle(3, colors.white, 0.28);
    contrail.moveTo(-10, 32);
    contrail.lineTo(-26, 110);
    contrail.moveTo(10, 32);
    contrail.lineTo(26, 110);
    contrail.lineStyle(1, colors.teal, 0.24);
    contrail.moveTo(0, 28);
    contrail.lineTo(0, 150);
  }

  function cacheStaticLayers() {
    skyLayer.cacheAsBitmap = true;
    routeLayer.cacheAsBitmap = true;
    cloudLayer.cacheAsBitmap = true;
  }

  function updateCamera(progress, zoom = 1) {
    cameraProgress = Math.max(0, Math.min(1, progress));
    currentZoom = zoom;

    const point = getPointOnPath(cameraProgress);
    const baseZoom = Math.min(screenW, screenH) < 700 ? 0.58 : 0.72;
    const finalZoom = baseZoom * zoom;
    const verticalBias = screenH * (0.18 - cameraProgress * 0.12);

    updatePlane(cameraProgress);
    world.scale.set(finalZoom);
    world.position.set(
      screenW / 2 - point.x * finalZoom,
      screenH / 2 + verticalBias - point.y * finalZoom
    );
  }

  function onResize() {
    screenW = window.innerWidth;
    screenH = window.innerHeight;
    app.renderer.resize(screenW, screenH);
    updateCamera(cameraProgress, currentZoom);
  }

  function startAnimationLoop() {
    app.ticker.add(() => {
      const time = app.ticker.lastTime * 0.001;

      pois.forEach((poi) => {
        const pulse = 1 + Math.sin(time * 2.5 + poi.userData.pulsePhase) * 0.16;
        poi.scale.set(pulse);
      });

      contrail.alpha = 0.42 + Math.sin(time * 7) * 0.16;
    });
  }

  return {
    init,
    updateCamera,
    startAnimationLoop,
    getBuildings: () => [],
    getPOIs: () => pois,
    getSpiralPoints: () => pathPoints,
    getApp: () => app,
    CONFIG,
  };
})();
