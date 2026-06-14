import * as PIXI from "pixi.js";
import type { PathPoint, POIData } from "../types";

const CONFIG = {
  pathHeight: 3200,
  pathWidth: 760,
  pointCount: 120,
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

let instanceCounter = 0;

export class SceneManager {
  private app!: PIXI.Application;
  private world!: PIXI.Container;
  private skyLayer!: PIXI.Container;
  private routeLayer!: PIXI.Container;
  private cloudLayer!: PIXI.Container;
  private poiLayer!: PIXI.Container;
  private plane!: PIXI.Container;
  private contrail!: PIXI.Graphics;
  private pathPoints: PathPoint[] = [];
  private pois: PIXI.Container[] = [];
  private screenW = window.innerWidth;
  private screenH = window.innerHeight;
  private cameraProgress = 0;
  private currentZoom = 1;
  private animating = false;
  private destroyed = false;
  private id = ++instanceCounter;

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
    this.skyLayer = new PIXI.Container();
    this.routeLayer = new PIXI.Container();
    this.cloudLayer = new PIXI.Container();
    this.poiLayer = new PIXI.Container();

    this.world.addChild(this.skyLayer, this.routeLayer, this.cloudLayer, this.poiLayer);
    this.app.stage.addChild(this.world);

    this.generateFlightPath();
    this.drawSkySignals();
    this.drawFlightPath();
    this.drawClouds();
    this.generatePOIs();
    this.createPlane();
    this.updateCamera(0, 1);

    window.addEventListener("resize", this.onResize);
  }

  private seededRandom(seed: number) {
    const x = Math.sin(seed * 928.37) * 10000;
    return x - Math.floor(x);
  }

  private generateFlightPath() {
    this.pathPoints = [];
    for (let i = 0; i <= CONFIG.pointCount; i++) {
      this.pathPoints.push(this.getPointOnPath(i / CONFIG.pointCount));
    }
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

  private drawSkySignals() {
    const g = new PIXI.Graphics();
    for (let i = 0; i < 12; i++) {
      const t = this.seededRandom(i + 11);
      const pt = this.getPointOnPath(t);
      const x = pt.x + (this.seededRandom(i + 23) - 0.5) * CONFIG.pathWidth;
      const y = pt.y + (this.seededRandom(i + 37) - 0.5) * 220;
      g.lineStyle(1, C.white, 0.09).moveTo(x - 30, y).lineTo(x + 30, y);
      if (i % 3 === 0) {
        g.lineStyle(1, C.teal, 0.12).drawCircle(x, y, 38 + this.seededRandom(i + 7) * 62);
      }
    }
    this.skyLayer.addChild(g);
  }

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
    for (let i = 0; i < this.pathPoints.length - 8; i += 14) {
      dash.moveTo(this.pathPoints[i].x, this.pathPoints[i].y)
          .lineTo(this.pathPoints[i + 6].x, this.pathPoints[i + 6].y);
    }
    this.routeLayer.addChild(glow, route, dash);
  }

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
    for (let i = 0; i < 18; i++) {
      const cloud = this.createCloud(0.55 + this.seededRandom(i + 3) * 1.1, i);
      const t = this.seededRandom(i + 50);
      const pt = this.getPointOnPath(t);
      cloud.position.set(
        pt.x + (this.seededRandom(i + 62) - 0.5) * 920,
        pt.y + (this.seededRandom(i + 81) - 0.5) * 360
      );
      cloud.alpha = 0.24 + this.seededRandom(i + 12) * 0.36;
      this.cloudLayer.addChild(cloud);
    }
  }

  private generatePOIs() {
    const data: POIData[] = [
      { t: 0.18, title: "Cloud Gate", description: "First upward checkpoint" },
      { t: 0.43, title: "Signal Drift", description: "Mid-air orientation point" },
      { t: 0.68, title: "Thin Air", description: "High-altitude turn" },
      { t: 0.9, title: "Apex Beacon", description: "Final sky marker" },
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
    this.contrail.clear();
    this.contrail.lineStyle(3, C.white, 0.28).moveTo(-10, 32).lineTo(-26, 110).moveTo(10, 32).lineTo(26, 110);
    this.contrail.lineStyle(1, C.teal, 0.24).moveTo(0, 28).lineTo(0, 150);
  }

  updateCamera(progress: number, zoom = 1) {
    if (this.destroyed) return;
    this.cameraProgress = Math.max(0, Math.min(1, progress));
    this.currentZoom = zoom;
    const pt = this.getPointOnPath(this.cameraProgress);
    const baseZoom = Math.min(this.screenW, this.screenH) < 700 ? 0.58 : 0.72;
    const finalZoom = baseZoom * zoom;
    const vb = this.screenH * (0.18 - this.cameraProgress * 0.12);
    this.updatePlane(this.cameraProgress);
    this.world.scale.set(finalZoom);
    this.world.position.set(this.screenW / 2 - pt.x * finalZoom, this.screenH / 2 + vb - pt.y * finalZoom);
  }

  private onResize = () => {
    if (this.destroyed) return;
    this.screenW = window.innerWidth;
    this.screenH = window.innerHeight;
    this.app.renderer.resize(this.screenW, this.screenH);
    this.updateCamera(this.cameraProgress, this.currentZoom);
  };

  startAnimationLoop(onTick?: (time: number) => void) {
    if (this.animating) return;
    this.animating = true;
    this.app.ticker.add(() => {
      if (this.destroyed) return;
      const time = this.app.ticker.lastTime * 0.001;
      this.pois.forEach((poi) => {
        const ud = (poi as any).userData;
        poi.scale.set(1 + Math.sin(time * 2.5 + ud.pulsePhase) * 0.16);
      });
      this.contrail.alpha = 0.42 + Math.sin(time * 7) * 0.16;
      onTick?.(time);
    });
  }

  destroy() {
    this.destroyed = true;
    window.removeEventListener("resize", this.onResize);
    this.app.destroy(true, { children: true, texture: true });
    this.animating = false;
  }
}
