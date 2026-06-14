import * as PIXI from "pixi.js";
import { BlurFilter } from "pixi.js";
import type { PathPoint } from "../types";

const CONFIG = {
  pathHeight: 3200,
  pathWidth: 760,
  pointCount: 120,
  starCount: 120,
  cloudCount: 18,
  airCurrentCount: 8,
  speedLineCount: 30,
  trailParticleCount: 25,
  fogBankCount: 14,
  sunRayCount: 10,
  birdCount: 16,
  pulseCount: 4,
  burstParticleCount: 40,
  constellationPairs: 55,
};

const C = {
  night: 0x08121f,
  blue: 0x1e7fbf,
  sky: 0x59c8d8,
  teal: 0x49c5b6,
  coral: 0xdf6c4f,
  gold: 0xecd06f,
  white: 0xffffff,
};

interface Star {
  g: PIXI.Graphics;
  x: number;
  y: number;
  size: number;
  speed: number;
  phase: number;
}

interface CloudData {
  container: PIXI.Container;
  baseY: number;
  phase: number;
}

interface AirCurrent {
  g: PIXI.Graphics;
  pts: { x: number; y: number }[];
  phase: number;
}

interface TrailParticle {
  g: PIXI.Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

interface FogBank {
  container: PIXI.Container;
  g: PIXI.Graphics;
  baseX: number;
  baseY: number;
  phase: number;
  driftSpeed: number;
  altitudeRange: { start: number; end: number };
}

interface BirdData {
  g: PIXI.Graphics;
  baseX: number;
  baseY: number;
  speed: number;
  dir: number;
  wingPhase: number;
  progressStart: number;
  progressEnd: number;
}

interface RadarPulse {
  g: PIXI.Graphics;
  x: number;
  y: number;
  radius: number;
  life: number;
  active: boolean;
  timer: number;
}

interface BurstParticle {
  g: PIXI.Graphics;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
}

interface ShootingStar {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  timer: number;
  g: PIXI.Graphics;
}

export class SceneManager {
  private app!: PIXI.Application;
  private world!: PIXI.Container;
  private starLayer!: PIXI.Container;
  private fogLayer!: PIXI.Container;
  private skyLayer!: PIXI.Container;
  private routeLayer!: PIXI.Container;
  private cloudLayer!: PIXI.Container;
  private speedLineLayer!: PIXI.Container;
  private particleLayer!: PIXI.Container;
  private poiLayer!: PIXI.Container;
  private plane!: PIXI.Container;
  private contrail!: PIXI.Graphics;
  private lightLayer!: PIXI.Container;
  private birdLayer!: PIXI.Container;
  private sunContainer!: PIXI.Container;
  private pathPoints: PathPoint[] = [];
  private pois: PIXI.Container[] = [];
  private stars: Star[] = [];
  private clouds: CloudData[] = [];
  private airCurrents: AirCurrent[] = [];
  private speedLines: PIXI.Graphics[] = [];
  private trailParticles: TrailParticle[] = [];
  private fogBanks: FogBank[] = [];
  private birds: BirdData[] = [];
  private radarPulses: RadarPulse[] = [];
  private burstLayer!: PIXI.Container;
  private burstParticles: BurstParticle[] = [];
  private constellationLines!: PIXI.Graphics;
  private shootingStar: ShootingStar;
  private screenW = window.innerWidth;
  private screenH = window.innerHeight;
  private cameraProgress = 0;
  private currentZoom = 1;
  private animating = false;
  private destroyed = false;
  private mouseNX = 0;
  private mouseNY = 0;
  private lastPlanePos = { x: 0, y: 0 };
  private glitchActive = false;
  private glitchTimer = 4 + Math.random() * 3;
  private glitchDuration = 0;
  private glitchIntensity = 1;
  private glitchOffset = { x: 0, y: 0 };
  private glitchOverlay!: PIXI.Graphics;

  constructor() {
    this.shootingStar = {
      active: false, x: 0, y: 0, vx: 0, vy: 0,
      life: 0, maxLife: 1, timer: 3 + Math.random() * 5,
      g: new PIXI.Graphics(),
    };
  }

  async init(container: HTMLElement) {
    this.app = new PIXI.Application({
      width: this.screenW,
      height: this.screenH,
      backgroundColor: C.night,
      antialias: false,
      resolution: window.devicePixelRatio || 1,
      autoDensity: true,
    });
    this.app.ticker.maxFPS = 36;
    container.appendChild(this.app.view as HTMLCanvasElement);

    this.world = new PIXI.Container();
    this.starLayer = new PIXI.Container();
    this.fogLayer = new PIXI.Container();
    this.skyLayer = new PIXI.Container();
    this.routeLayer = new PIXI.Container();
    this.cloudLayer = new PIXI.Container();
    this.lightLayer = new PIXI.Container();
    this.birdLayer = new PIXI.Container();
    this.speedLineLayer = new PIXI.Container();
    this.particleLayer = new PIXI.Container();
    this.poiLayer = new PIXI.Container();

    this.world.addChild(this.starLayer, this.fogLayer, this.skyLayer, this.routeLayer, this.cloudLayer, this.lightLayer, this.birdLayer, this.speedLineLayer, this.particleLayer, this.poiLayer);
    this.app.stage.addChild(this.world);

    this.generateFlightPath();
    this.drawStarfield();
    this.drawSkySignals();
    this.drawFlightPath();
    this.drawAirCurrents();
    this.drawClouds();
    this.drawFogBanks();
    this.drawSun();
    this.drawBirds();
    this.createSpeedLines();
    this.generatePOIs();
    this.initRadarPulses();
    this.createPlane();
    this.createTrailParticles();
    this.particleLayer.addChild(this.shootingStar.g);
    this.updateCamera(0, 1);

    // Screen-space burst layer (on top of world)
    this.burstLayer = new PIXI.Container();
    this.app.stage.addChild(this.burstLayer);
    this.glitchOverlay = new PIXI.Graphics();
    this.app.stage.addChild(this.glitchOverlay);
    this.initBurstParticles();
    this.drawConstellations();

    const canvas = this.app.view as HTMLCanvasElement;
    canvas.style.cursor = "none";
    canvas.addEventListener("click", this.onCanvasClick);

    window.addEventListener("resize", this.onResize);
  }

  setMouse(nx: number, ny: number) {
    this.mouseNX = nx;
    this.mouseNY = ny;
  }

  private seededRandom(seed: number) {
    const x = Math.sin(seed * 928.37) * 10000;
    return x - Math.floor(x);
  }

  private generateFlightPath() {
    this.pathPoints = [];
    for (let i = 0; i <= CONFIG.pointCount; i++)
      this.pathPoints.push(this.getPointOnPath(i / CONFIG.pointCount));
  }

  private getPointOnPath(t: number): PathPoint {
    return {
      y: 980 - t * CONFIG.pathHeight,
      x: Math.sin(t * Math.PI * 3.15) * 210 + Math.sin(t * Math.PI * 8) * 34,
      t,
    };
  }

  private getTangentOnPath(t: number) {
    const a = this.getPointOnPath(Math.max(0, t - 0.006));
    const b = this.getPointOnPath(Math.min(1, t + 0.006));
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  /* ─── Starfield ─── */
  private drawStarfield() {
    for (let i = 0; i < CONFIG.starCount; i++) {
      const t = this.seededRandom(i * 7 + 1);
      const pt = this.getPointOnPath(t);
      const x = pt.x + (this.seededRandom(i * 11 + 3) - 0.5) * CONFIG.pathWidth * 2.2;
      const y = pt.y + (this.seededRandom(i * 13 + 5) - 0.5) * (CONFIG.pathHeight + 400);
      const size = 0.5 + this.seededRandom(i * 17 + 7) * 1.5;
      const g = new PIXI.Graphics();
      g.beginFill(C.white, 0.3 + this.seededRandom(i * 19 + 9) * 0.5).drawCircle(0, 0, size).endFill();
      g.position.set(x, y);
      this.starLayer.addChild(g);
      this.stars.push({ g, x, y, size, speed: 0.5 + this.seededRandom(i * 23 + 11) * 2, phase: this.seededRandom(i * 29 + 13) * Math.PI * 2 });
    }
  }

  /* ─── Sky signals ─── */
  private drawSkySignals() {
    const g = new PIXI.Graphics();
    for (let i = 0; i < 12; i++) {
      const t = this.seededRandom(i + 11);
      const pt = this.getPointOnPath(t);
      const x = pt.x + (this.seededRandom(i + 23) - 0.5) * CONFIG.pathWidth;
      const y = pt.y + (this.seededRandom(i + 37) - 0.5) * 220;
      g.lineStyle(1, C.white, 0.09).moveTo(x - 30, y).lineTo(x + 30, y);
      if (i % 3 === 0)
        g.lineStyle(1, C.teal, 0.12).drawCircle(x, y, 38 + this.seededRandom(i + 7) * 62);
    }
    this.skyLayer.addChild(g);
  }

  /* ─── Flight path ─── */
  private drawPolyline(g: PIXI.Graphics, pts: PathPoint[], w: number, c: number, a: number) {
    g.lineStyle(w, c, a, 0.5).moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  }

  private drawFlightPath() {
    const glow = new PIXI.Graphics();
    const route = new PIXI.Graphics();
    const dash = new PIXI.Graphics();
    this.drawPolyline(glow, this.pathPoints, 34, C.teal, 0.11);
    this.drawPolyline(route, this.pathPoints, 5, C.gold, 0.75);
    dash.lineStyle(2, C.white, 0.34);
    for (let i = 0; i < this.pathPoints.length - 8; i += 14)
      dash.moveTo(this.pathPoints[i].x, this.pathPoints[i].y).lineTo(this.pathPoints[i + 6].x, this.pathPoints[i + 6].y);
    this.routeLayer.addChild(glow, route, dash);
  }

  /* ─── Air currents ─── */
  private drawAirCurrents() {
    for (let i = 0; i < CONFIG.airCurrentCount; i++) {
      const t = this.seededRandom(i * 31 + 17);
      const span = 0.06 + this.seededRandom(i * 37 + 19) * 0.1;
      const pts: { x: number; y: number }[] = [];
      const steps = 14;
      for (let j = 0; j <= steps; j++) {
        const tt = t + (j / steps) * span;
        const pt = this.getPointOnPath(Math.min(1, tt));
        const tangent = this.getTangentOnPath(Math.min(1, tt));
        const offset = (this.seededRandom(i * 41 + j * 3 + 23) - 0.5) * 60;
        pts.push({ x: pt.x + tangent.y * offset, y: pt.y - tangent.x * offset });
      }
      const g = new PIXI.Graphics();
      this.routeLayer.addChild(g);
      this.airCurrents.push({ g, pts, phase: this.seededRandom(i * 43 + 29) * Math.PI * 2 });
    }
  }

  /* ─── Speed lines ─── */
  private createSpeedLines() {
    for (let i = 0; i < CONFIG.speedLineCount; i++) {
      const g = new PIXI.Graphics();
      g.position.set((this.seededRandom(i * 47 + 31) - 0.5) * 2, (this.seededRandom(i * 53 + 37) - 0.5) * 2);
      g.alpha = 0;
      this.speedLineLayer.addChild(g);
      this.speedLines.push(g);
    }
  }

  /* ─── Clouds ─── */
  private createCloud(scale: number, seed: number) {
    const cloud = new PIXI.Container();
    const g = new PIXI.Graphics();
    const tint = seed % 2 === 0 ? C.white : C.sky;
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

  private drawClouds() {
    for (let i = 0; i < CONFIG.cloudCount; i++) {
      const cloud = this.createCloud(0.55 + this.seededRandom(i + 3) * 1.1, i);
      const t = this.seededRandom(i + 50);
      const pt = this.getPointOnPath(t);
      const baseY = pt.y + (this.seededRandom(i + 81) - 0.5) * 360;
      cloud.position.set(pt.x + (this.seededRandom(i + 62) - 0.5) * 920, baseY);
      cloud.alpha = 0.24 + this.seededRandom(i + 12) * 0.36;
      this.cloudLayer.addChild(cloud);
      this.clouds.push({ container: cloud, baseY, phase: this.seededRandom(i * 59 + 41) * Math.PI * 2 });
    }
  }

  /* ─── Fog banks ─── */
  private drawFogBanks() {
    for (let i = 0; i < CONFIG.fogBankCount; i++) {
      const t = this.seededRandom(i * 97 + 71);
      const pt = this.getPointOnPath(t);
      const w = 160 + this.seededRandom(i * 101 + 73) * 440;
      const h = 30 + this.seededRandom(i * 103 + 79) * 90;
      const g = new PIXI.Graphics();
      g.beginFill(C.white, 1);
      g.drawEllipse(0, 0, w / 2, h / 2);
      g.endFill();
      const blur = new BlurFilter(14 + this.seededRandom(i * 127 + 101) * 24);
      g.filters = [blur];
      const container = new PIXI.Container();
      container.addChild(g);
      const offX = (this.seededRandom(i * 107 + 83) - 0.5) * 700;
      const offY = (this.seededRandom(i * 109 + 89) - 0.5) * 600;
      container.position.set(pt.x + offX, pt.y + offY);
      container.alpha = 0.02 + this.seededRandom(i * 113 + 97) * 0.06;
      const baseAlpha = container.alpha;
      // Some fog banks are teal-tinted for variety
      if (i % 4 === 0) { g.tint = C.teal; container.alpha = baseAlpha * 0.5; }
      if (i % 5 === 0) { g.tint = C.gold; container.alpha = baseAlpha * 0.3; }
      // Define altitude visibility range (in progress 0-1)
      const aStart = this.seededRandom(i * 139 + 109) * 0.75;
      const aEnd = aStart + 0.15 + this.seededRandom(i * 149 + 113) * 0.3;
      this.fogLayer.addChild(container);
      this.fogBanks.push({
        container, g,
        baseX: container.position.x,
        baseY: container.position.y,
        phase: this.seededRandom(i * 131 + 103) * Math.PI * 2,
        driftSpeed: 0.12 + this.seededRandom(i * 137 + 107) * 0.28,
        altitudeRange: { start: aStart, end: aEnd },
      });
    }
  }

  /* ─── Sun with rays ─── */
  private drawSun() {
    this.sunContainer = new PIXI.Container();
    const pt = this.getPointOnPath(0.92);
    this.sunContainer.position.set(pt.x + 280, pt.y - 420);
    // Outer glow
    const glow = new PIXI.Graphics();
    glow.beginFill(C.gold, 1);
    glow.drawCircle(0, 0, 90);
    glow.endFill();
    glow.filters = [new BlurFilter(50)];
    // Core
    const core = new PIXI.Graphics();
    core.beginFill(C.white, 1);
    core.drawCircle(0, 0, 22);
    core.endFill();
    core.filters = [new BlurFilter(6)];
    // Rays
    for (let i = 0; i < CONFIG.sunRayCount; i++) {
      const angle = (i / CONFIG.sunRayCount) * Math.PI * 2;
      const spread = 0.25;
      const rayLen = 260 + (i % 3) * 80;
      const ray = new PIXI.Graphics();
      ray.beginFill(C.gold, 0.07);
      ray.moveTo(0, 0);
      ray.lineTo(Math.cos(angle - spread) * rayLen, Math.sin(angle - spread) * rayLen);
      ray.lineTo(Math.cos(angle + spread) * rayLen, Math.sin(angle + spread) * rayLen);
      ray.closePath();
      ray.endFill();
      this.sunContainer.addChild(ray);
    }
    this.sunContainer.addChild(glow, core);
    this.sunContainer.alpha = 0;
    this.lightLayer.addChild(this.sunContainer);
  }

  /* ─── Birds ─── */
  private drawBirds() {
    const flocks = [
      { yOff: -100, dir: 1, start: 0.15, end: 0.4, count: 5 },
      { yOff: -220, dir: -1, start: 0.35, end: 0.65, count: 6 },
      { yOff: -60, dir: 1, start: 0.55, end: 0.8, count: 5 },
    ];
    for (const flock of flocks) {
      const pt = this.getPointOnPath(flock.start);
      for (let i = 0; i < flock.count; i++) {
        const g = new PIXI.Graphics();
        const scale = 0.4 + this.seededRandom(i * 151 + 113) * 0.4;
        g.lineStyle(1.5 * scale, C.white, 0.55);
        g.moveTo(-7 * scale, 3 * scale);
        g.lineTo(0, -4 * scale);
        g.lineTo(7 * scale, 3 * scale);
        const x = -300 + i * 80 + this.seededRandom(i * 157 + 127) * 40;
        const y = flock.yOff + (this.seededRandom(i * 163 + 131) - 0.5) * 50;
        g.position.set(x, y);
        g.alpha = 0;
        this.birdLayer.addChild(g);
        this.birds.push({
          g,
          baseX: x,
          baseY: y,
          speed: 0.8 + this.seededRandom(i * 167 + 137) * 0.6,
          dir: flock.dir,
          wingPhase: this.seededRandom(i * 173 + 139) * Math.PI * 2,
          progressStart: flock.start,
          progressEnd: flock.end,
        });
      }
    }
  }

  /* ─── Radar pulses ─── */
  private initRadarPulses() {
    for (let i = 0; i < CONFIG.pulseCount; i++) {
      const g = new PIXI.Graphics();
      g.alpha = 0;
      this.poiLayer.addChild(g);
      this.radarPulses.push({ g, x: 0, y: 0, radius: 0, life: 0, active: false, timer: 2 + i * 1.5 });
    }
  }

  /* ─── Click burst particles ─── */
  private initBurstParticles() {
    const colors = [C.white, C.teal, C.gold, C.coral];
    for (let i = 0; i < CONFIG.burstParticleCount; i++) {
      const g = new PIXI.Graphics();
      const size = 1 + (i % 3) * 0.8;
      g.beginFill(colors[i % colors.length], 1);
      g.drawCircle(0, 0, size);
      g.endFill();
      g.alpha = 0;
      this.burstLayer.addChild(g);
      this.burstParticles.push({ g, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size, color: colors[i % colors.length] });
    }
  }

  private emitBurst(x: number, y: number) {
    const count = 18 + Math.floor(Math.random() * 12);
    for (let i = 0; i < Math.min(count, this.burstParticles.length); i++) {
      const p = this.burstParticles[i];
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 4;
      p.x = x + (Math.random() - 0.5) * 6;
      p.y = y + (Math.random() - 0.5) * 6;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.life = 1;
      p.maxLife = 0.6 + Math.random() * 0.8;
      p.g.position.set(p.x, p.y);
      p.g.alpha = 1;
      p.g.scale.set(1);
    }
  }

  private onCanvasClick = (e: MouseEvent) => {
    if (this.destroyed) return;
    const rect = (this.app.view as HTMLCanvasElement).getBoundingClientRect();
    this.emitBurst(e.clientX - rect.left, e.clientY - rect.top);
  };

  /* ─── Constellation lines ─── */
  private drawConstellations() {
    this.constellationLines = new PIXI.Graphics();
    this.starLayer.addChild(this.constellationLines);
    // Find nearby star pairs
    const pairs: { a: Star; b: number }[] = [];
    for (let i = 0; i < this.stars.length && pairs.length < CONFIG.constellationPairs; i++) {
      for (let j = i + 1; j < this.stars.length && pairs.length < CONFIG.constellationPairs; j++) {
        const dx = this.stars[i].x - this.stars[j].x;
        const dy = this.stars[i].y - this.stars[j].y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 160) {
          pairs.push({ a: this.stars[i], b: j });
        }
      }
    }
    this._constellationPairs = pairs;
  }

  private _constellationPairs: { a: Star; b: number }[] = [];

  /* ─── POIs ─── */
  private generatePOIs() {
    const data = [
      { t: 0.18, title: "FusionX", description: "Serverless Multimodal AI Assistant" },
      { t: 0.43, title: "AI Cloud Sentinel", description: "Intelligent AIOps Monitoring" },
      { t: 0.68, title: "ChatSphere", description: "Real-Time Communication Platform" },
      { t: 0.9, title: "NeuroAdapt", description: "AI-Integrated Learning App" },
    ];
    data.forEach((item, i) => {
      const pt = this.getPointOnPath(item.t);
      const poi = new PIXI.Container();
      const m = new PIXI.Graphics();
      poi.position.set(pt.x + 70 * (i % 2 === 0 ? 1 : -1), pt.y);
      m.lineStyle(2, C.teal, 0.86).drawCircle(0, 0, 14);
      m.beginFill(i === data.length - 1 ? C.gold : C.teal, 1).drawCircle(0, 0, 4).endFill();
      m.lineStyle(1, C.white, 0.24).moveTo(0, 0).lineTo((i % 2 === 0 ? -1 : 1) * 70, 0);
      poi.addChild(m);
      (poi as any).userData = { pulsePhase: i * Math.PI * 0.55, title: item.title, description: item.description };
      this.poiLayer.addChild(poi);
      this.pois.push(poi);
    });
  }

  /* ─── Plane ─── */
  private createPlane() {
    this.plane = new PIXI.Container();
    this.contrail = new PIXI.Graphics();
    const body = new PIXI.Graphics();
    body.beginFill(C.white, 1).drawPolygon([0, -42, 13, 5, 0, 22, -13, 5]).endFill();
    body.beginFill(C.coral, 1).drawPolygon([0, -42, 8, -16, 0, -8, -8, -16]).endFill();
    body.beginFill(C.teal, 0.96).drawPolygon([-12, -3, -72, 20, -17, 15]).drawPolygon([12, -3, 72, 20, 17, 15]).endFill();
    body.beginFill(C.gold, 0.96).drawPolygon([-8, 15, -34, 38, -4, 26]).drawPolygon([8, 15, 34, 38, 4, 26]).endFill();
    this.plane.addChild(this.contrail, body);
    this.poiLayer.addChild(this.plane);
  }

  private updatePlane(progress: number) {
    if (this.destroyed) return;
    const pt = this.getPointOnPath(progress);
    const tangent = this.getTangentOnPath(progress);
    this.plane.position.set(pt.x, pt.y);
    this.plane.rotation = Math.atan2(tangent.y, tangent.x) + Math.PI / 2;
    const vel = Math.abs(window.__scrollVelocity || 0);
    const velFactor = Math.min(1, vel * 0.004);
    // Map velocity to color: slow=teal, fast=gold
    const r = Math.round(73 + (236 - 73) * velFactor);
    const g = Math.round(197 + (208 - 197) * velFactor);
    const b = Math.round(182 + (111 - 182) * velFactor);
    const velColor = (r << 16) | (g << 8) | b;
    this.contrail.clear();
    this.contrail.lineStyle(3, C.white, 0.28).moveTo(-10, 32).lineTo(-26, 110).moveTo(10, 32).lineTo(26, 110);
    this.contrail.lineStyle(1.5, velColor, 0.25).moveTo(0, 28).lineTo(0, 150);
    this.contrail.lineStyle(1, C.white, 0.08).moveTo(-5, 26).lineTo(-14, 90).moveTo(5, 26).lineTo(14, 90);
    this.lastPlanePos = { x: pt.x, y: pt.y };
  }

  /* ─── Trail particles ─── */
  private createTrailParticles() {
    const colors = [C.white, C.teal, C.gold];
    for (let i = 0; i < CONFIG.trailParticleCount; i++) {
      const g = new PIXI.Graphics();
      const size = 0.8 + this.seededRandom(i * 73 + 59) * 1.2;
      g.beginFill(colors[i % 3], 1).drawCircle(0, 0, size).endFill();
      g.alpha = 0;
      this.particleLayer.addChild(g);
      this.trailParticles.push({ g, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1 + this.seededRandom(i * 79 + 61) * 0.5, size, color: colors[i % 3] });
    }
  }

  /* ─── Camera ─── */
  updateCamera(progress: number, zoom = 1) {
    if (this.destroyed) return;
    this.cameraProgress = Math.max(0, Math.min(1, progress));
    this.currentZoom = zoom;
    const pt = this.getPointOnPath(this.cameraProgress);
    const baseZoom = Math.min(this.screenW, this.screenH) < 700 ? 0.58 : 0.72;
    const finalZoom = baseZoom * zoom;
    const vb = this.screenH * (0.18 - this.cameraProgress * 0.12);
    this.updatePlane(this.cameraProgress);
    // Mouse parallax offset (subtle)
    const px = this.mouseNX * 20 * zoom;
    const py = this.mouseNY * 12 * zoom;
    this.world.scale.set(finalZoom);
    this.world.position.set(
      this.screenW / 2 - pt.x * finalZoom + px + this.glitchOffset.x,
      this.screenH / 2 + vb - pt.y * finalZoom + py + this.glitchOffset.y
    );
  }

  private onResize = () => {
    if (this.destroyed) return;
    this.screenW = window.innerWidth;
    this.screenH = window.innerHeight;
    this.app.renderer.resize(this.screenW, this.screenH);
    this.updateCamera(this.cameraProgress, this.currentZoom);
  };

  /* ─── Main ticker ─── */
  startAnimationLoop(onTick?: (time: number, velocity: number, progress: number) => void) {
    if (this.animating) return;
    this.animating = true;
    this.app.ticker.add(() => {
      if (this.destroyed) return;
      const time = this.app.ticker.lastTime * 0.001;
      const progress = this.cameraProgress;
      const velocity = window.__scrollVelocity || 0;

      // Stars twinkle
      for (const star of this.stars)
        star.g.alpha = 0.15 + Math.sin(time * star.speed + star.phase) * 0.35 + 0.35;

      // Clouds float
      for (const c of this.clouds)
        c.container.position.y = c.baseY + Math.sin(time * 0.3 + c.phase) * 18;

      // Fog banks drift
      for (const fb of this.fogBanks) {
        const driftX = Math.sin(time * fb.driftSpeed + fb.phase) * 30;
        const driftY = Math.sin(time * fb.driftSpeed * 0.5 + fb.phase * 1.3) * 8;
        fb.container.position.x = fb.baseX + driftX;
        fb.container.position.y = fb.baseY + driftY;
        // Fade in/out based on altitude visibility range
        const inRange = progress >= fb.altitudeRange.start && progress <= fb.altitudeRange.end;
        const distToEdge = inRange
          ? Math.min(progress - fb.altitudeRange.start, fb.altitudeRange.end - progress) / 0.04
          : 0;
        const fade = Math.min(1, distToEdge);
        fb.container.alpha = fb.container.alpha * 0.95 + (fade * 0.08) * 0.05;
        // Very gentle scale pulse for mist feel
        const sp = 1 + Math.sin(time * fb.driftSpeed * 0.7 + fb.phase) * 0.04;
        fb.container.scale.set(sp);
      }

      // POIs pulse
      for (const poi of this.pois) {
        const ud = (poi as any).userData;
        poi.scale.set(1 + Math.sin(time * 2.5 + ud.pulsePhase) * 0.16);
      }

      // Sun rotation + altitude fade
      if (this.sunContainer) {
        this.sunContainer.rotation = time * 0.04;
        const sunFade = Math.max(0, Math.min(1, (progress - 0.45) / 0.25));
        this.sunContainer.alpha = this.sunContainer.alpha * 0.93 + (sunFade * 0.35) * 0.07;
        this.sunContainer.scale.set(1 + Math.sin(time * 0.3) * 0.04);
      }

      // Contrail shimmer
      this.contrail.alpha = 0.42 + Math.sin(time * 7 + progress * 10) * 0.16;

      // Air currents animate
      for (const ac of this.airCurrents) {
        ac.g.clear();
        const alpha = 0.06 + Math.sin(time * 0.8 + ac.phase) * 0.04;
        ac.g.lineStyle(1, C.teal, Math.max(0, alpha));
        const offset = Math.sin(time * 0.5 + ac.phase) * 20;
        for (let i = 0; i < ac.pts.length - 1; i += 2) {
          const p1 = ac.pts[i];
          const p2 = ac.pts[Math.min(i + 1, ac.pts.length - 1)];
          ac.g.moveTo(p1.x + offset * 0.5, p1.y).lineTo(p2.x + offset * 0.5, p2.y);
        }
      }

      // Speed lines
      const absVel = Math.abs(velocity);
      const speedAlpha = Math.min(1, absVel * 0.008);
      for (let i = 0; i < this.speedLines.length; i++) {
        const g = this.speedLines[i];
        if (speedAlpha > 0.01) {
          const age = (time * 2 + i * 0.7) % 1;
          const len = 40 + this.seededRandom(i * 61 + 43) * 120;
          g.clear();
          g.lineStyle(1 + this.seededRandom(i * 67 + 47) * 0.8, C.white, speedAlpha * (1 - age));
          const yOff = (this.seededRandom(i * 71 + 53) - 0.5) * this.screenH / this.currentZoom / 1.5;
          const xOff = (i / this.speedLines.length) * 600 - 300 + age * 200;
          g.moveTo(xOff, yOff).lineTo(xOff - len * (1 - age), yOff);
          g.alpha = speedAlpha * (1 - age);
        } else {
          g.clear(); g.alpha = 0;
        }
      }

      // Birds fly
      for (const b of this.birds) {
        const inRange = progress >= b.progressStart && progress <= b.progressEnd;
        const distToEdge = inRange
          ? Math.min(progress - b.progressStart, b.progressEnd - progress) / 0.04
          : 0;
        const fade = Math.min(1, distToEdge);
        b.g.alpha = b.g.alpha * 0.92 + (fade * 0.55) * 0.08;
        // Fly horizontally
        const dx = time * b.speed * b.dir * 60;
        b.g.position.x = b.baseX + dx;
        // Wing flap
        const flap = 0.7 + Math.sin(time * 5 + b.wingPhase) * 0.3;
        b.g.scale.y = flap;
      }

      // Trail particles
      const pp = this.lastPlanePos;
      for (const p of this.trailParticles) {
        if (p.life <= 0) {
          // Respawn near plane
          const angle = this.plane.rotation + Math.PI / 2;
          const behind = 40 + Math.random() * 80;
          p.x = pp.x - Math.sin(angle) * behind + (Math.random() - 0.5) * 30;
          p.y = pp.y + Math.cos(angle) * behind + (Math.random() - 0.5) * 30;
          p.vx = (Math.random() - 0.5) * 0.5;
          p.vy = (Math.random() - 0.5) * 0.5 - 0.2;
          p.life = p.maxLife;
        }
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.016;
        const alpha = Math.max(0, p.life / p.maxLife);
        p.g.position.set(p.x, p.y);
        p.g.alpha = alpha * 0.6;
        p.g.scale.set(0.5 + alpha * 0.5);
      }

      // Shooting star
      const ss = this.shootingStar;
      ss.timer -= 0.016;
      if (!ss.active && ss.timer <= 0) {
        ss.active = true;
        ss.life = 0;
        ss.maxLife = 0.6 + Math.random() * 0.6;
        const startX = (Math.random() - 0.2) * this.screenW / (this.currentZoom || 0.7);
        const startY = (Math.random() * 0.3) * this.screenH / (this.currentZoom || 0.7);
        ss.x = startX;
        ss.y = startY;
        const angle = Math.PI / 4 + Math.random() * 0.3;
        const speed = 6 + Math.random() * 4;
        ss.vx = Math.cos(angle) * speed;
        ss.vy = Math.sin(angle) * speed;
      }
      if (ss.active) {
        ss.life += 0.016;
        ss.x += ss.vx;
        ss.y += ss.vy;
        const p = ss.life / ss.maxLife;
        if (p >= 1) { ss.active = false; ss.timer = 2 + Math.random() * 6; ss.g.clear(); }
        else {
          const tailLen = 40 + (1 - p) * 60;
          ss.g.clear();
          ss.g.lineStyle(2, C.white, (1 - p) * 0.8);
          ss.g.moveTo(ss.x, ss.y);
          ss.g.lineTo(ss.x - ss.vx * tailLen, ss.y - ss.vy * tailLen);
          ss.g.lineStyle(1, C.gold, (1 - p) * 0.4);
          ss.g.moveTo(ss.x - ss.vx * 3, ss.y - ss.vy * 3);
          ss.g.lineTo(ss.x - ss.vx * tailLen * 1.3, ss.y - ss.vy * tailLen * 1.3);
        }
      }

      // Radar pulses from POIs
      for (let pi = 0; pi < this.radarPulses.length; pi++) {
        const rp = this.radarPulses[pi];
        rp.timer -= 0.016;
        if (!rp.active && rp.timer <= 0 && pi < this.pois.length) {
          rp.active = true;
          rp.life = 0;
          rp.radius = 0;
          rp.x = this.pois[pi].position.x;
          rp.y = this.pois[pi].position.y;
        }
        if (rp.active) {
          rp.life += 0.016;
          rp.radius += 1.8;
          const p = rp.life / 1.8;
          if (p >= 1) { rp.active = false; rp.timer = 3 + Math.random() * 4; rp.g.clear(); rp.g.alpha = 0; }
          else {
            rp.g.clear();
            rp.g.lineStyle(1.5, C.teal, (1 - p) * 0.5);
            rp.g.drawCircle(rp.x, rp.y, rp.radius);
            rp.g.lineStyle(0.5, C.white, (1 - p) * 0.2);
            rp.g.drawCircle(rp.x, rp.y, rp.radius + 6);
            rp.g.alpha = 1 - p;
          }
        }
      }

      // Glitch effect
      if (!this.glitchActive) {
        this.glitchTimer -= 0.016;
        if (this.glitchTimer <= 0) {
          this.glitchActive = true;
          this.glitchDuration = 0.08 + Math.random() * 0.15;
          this.glitchIntensity = 0.5 + Math.random() * 0.8;
          this.glitchTimer = 4 + Math.random() * 5;
        }
      } else {
        this.glitchDuration -= 0.016;
        if (this.glitchDuration <= 0) {
          this.glitchActive = false;
          this.glitchOverlay.clear();
          this.glitchOffset.x = 0;
          this.glitchOffset.y = 0;
        } else {
          const gi = this.glitchIntensity;
          // Random horizontal tear bars
          this.glitchOverlay.clear();
          const barCount = 2 + Math.floor(Math.random() * 5);
          for (let i = 0; i < barCount; i++) {
            const y = Math.random() * this.screenH;
            const h = 1 + Math.random() * 5;
            const alpha = (0.08 + Math.random() * 0.2) * gi;
            const colors = [C.white, C.teal, C.gold];
            const color = colors[Math.floor(Math.random() * colors.length)];
            this.glitchOverlay.beginFill(color, alpha);
            this.glitchOverlay.drawRect(0, y, this.screenW, h);
            this.glitchOverlay.endFill();
          }
          // World displacement jitter
          this.glitchOffset.x = (Math.random() - 0.5) * 10 * gi;
          this.glitchOffset.y = (Math.random() - 0.5) * 4 * gi;
          // Brief full-screen flash (subtle)
          if (Math.random() < 0.3) {
            this.glitchOverlay.beginFill(C.white, 0.03 * gi);
            this.glitchOverlay.drawRect(0, 0, this.screenW, this.screenH);
            this.glitchOverlay.endFill();
          }
        }
      }

      // Burst particles
      for (const p of this.burstParticles) {
        if (p.life <= 0) continue;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.04;
        p.vx *= 0.97;
        p.vy *= 0.97;
        p.life -= 0.016;
        const alpha = Math.max(0, p.life / p.maxLife);
        p.g.position.set(p.x, p.y);
        p.g.alpha = alpha;
        p.g.scale.set(0.3 + alpha * 0.7);
      }

      // Constellation lines
      this.constellationLines.clear();
      const conAlpha = 0.08 + Math.sin(time * 0.3) * 0.06;
      for (const pair of this._constellationPairs) {
        const s1 = pair.a;
        const s2 = this.stars[pair.b];
        if (!s2) continue;
        this.constellationLines.lineStyle(0.5, C.teal, conAlpha * s1.g.alpha * s2.g.alpha);
        this.constellationLines.moveTo(s1.x, s1.y);
        this.constellationLines.lineTo(s2.x, s2.y);
      }

      onTick?.(time, velocity, progress);
    });
  }

  getPOIs() { return this.pois; }
  getApp() { return this.app; }

  triggerGlitch(intensity = 1) {
    if (this.destroyed) return;
    this.glitchActive = true;
    this.glitchDuration = 0.1 + Math.random() * 0.12 * intensity;
    this.glitchIntensity = Math.min(intensity, 2);
  }

  destroy() {
    this.destroyed = true;
    window.removeEventListener("resize", this.onResize);
    this.app.destroy(true, { children: true, texture: true });
    this.animating = false;
  }
}
