import * as PIXI from "pixi.js";
import type { PathPoint, POIData } from "../types";

const CONFIG = {
  pathHeight: 3200,
  pathWidth: 760,
  pointCount: 120,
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

  async init(container: HTMLElement) {
    this.app = new PIXI.Application({
      width: this.screenW,
      height: this.screenH,
      backgroundColor: colors.night,
      antialias: false,
      resolution: 1,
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
      const t = i / CONFIG.pointCount;
      this.pathPoints.push(this.getPointOnPath(t));
    }
  }

  private getPointOnPath(t: number): PathPoint {
    const y = 980 - t * CONFIG.pathHeight;
    const x = Math.sin(t * Math.PI * 3.15) * 210 + Math.sin(t * Math.PI * 8) * 34;
    return { x, y, t };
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
    const graphics = new PIXI.Graphics();

    for (let i = 0; i < 12; i++) {
      const t = this.seededRandom(i + 11);
      const point = this.getPointOnPath(t);
      const x = point.x + (this.seededRandom(i + 23) - 0.5) * CONFIG.pathWidth;
      const y = point.y + (this.seededRandom(i + 37) - 0.5) * 220;

      graphics.lineStyle(1, colors.white, 0.09);
      graphics.moveTo(x - 30, y);
      graphics.lineTo(x + 30, y);

      if (i % 3 === 0) {
        graphics.lineStyle(1, colors.teal, 0.12);
        graphics.drawCircle(x, y, 38 + this.seededRandom(i + 7) * 62);
      }
    }
    this.skyLayer.addChild(graphics);
  }

  private drawPolyline(
    graphics: PIXI.Graphics,
    points: PathPoint[],
    width: number,
    color: number,
    alpha: number
  ) {
    graphics.lineStyle(width, color, alpha, 0.5);
    graphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      graphics.lineTo(points[i].x, points[i].y);
    }
  }

  private drawFlightPath() {
    const glow = new PIXI.Graphics();
    const route = new PIXI.Graphics();
    const dash = new PIXI.Graphics();

    this.drawPolyline(glow, this.pathPoints, 34, colors.teal, 0.11);
    this.drawPolyline(route, this.pathPoints, 5, colors.gold, 0.75);

    dash.lineStyle(2, colors.white, 0.34);
    for (let i = 0; i < this.pathPoints.length - 8; i += 14) {
      dash.moveTo(this.pathPoints[i].x, this.pathPoints[i].y);
      dash.lineTo(this.pathPoints[i + 6].x, this.pathPoints[i + 6].y);
    }
    this.routeLayer.addChild(glow, route, dash);
  }

  private createCloud(scale: number, seed: number) {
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

  private drawClouds() {
    for (let i = 0; i < 18; i++) {
      const cloud = this.createCloud(0.55 + this.seededRandom(i + 3) * 1.1, i);
      const t = this.seededRandom(i + 50);
      const path = this.getPointOnPath(t);
      cloud.position.set(
        path.x + (this.seededRandom(i + 62) - 0.5) * 920,
        path.y + (this.seededRandom(i + 81) - 0.5) * 360
      );
      cloud.alpha = 0.24 + this.seededRandom(i + 12) * 0.36;
      this.cloudLayer.addChild(cloud);
    }
  }

  private generatePOIs() {
    const poiData: POIData[] = [
      { t: 0.18, title: "Cloud Gate", description: "First upward checkpoint" },
      { t: 0.43, title: "Signal Drift", description: "Mid-air orientation point" },
      { t: 0.68, title: "Thin Air", description: "High-altitude turn" },
      { t: 0.9, title: "Apex Beacon", description: "Final sky marker" },
    ];

    poiData.forEach((item, i) => {
      const point = this.getPointOnPath(item.t);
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
      (poi as any).userData = {
        pulsePhase: i * Math.PI * 0.55,
        title: item.title,
        description: item.description,
      };

      this.poiLayer.addChild(poi);
      this.pois.push(poi);
    });
  }

  private createPlane() {
    this.plane = new PIXI.Container();
    this.contrail = new PIXI.Graphics();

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

    this.plane.addChild(this.contrail, body);
    this.poiLayer.addChild(this.plane);
  }

  private updatePlane(progress: number) {
    const point = this.getPointOnPath(progress);
    const tangent = this.getTangentOnPath(progress);
    const angle = Math.atan2(tangent.y, tangent.x) + Math.PI / 2;

    this.plane.position.set(point.x, point.y);
    this.plane.rotation = angle;

    this.contrail.clear();
    this.contrail.lineStyle(3, colors.white, 0.28);
    this.contrail.moveTo(-10, 32);
    this.contrail.lineTo(-26, 110);
    this.contrail.moveTo(10, 32);
    this.contrail.lineTo(26, 110);
    this.contrail.lineStyle(1, colors.teal, 0.24);
    this.contrail.moveTo(0, 28);
    this.contrail.lineTo(0, 150);
  }

  updateCamera(progress: number, zoom = 1) {
    this.cameraProgress = Math.max(0, Math.min(1, progress));
    this.currentZoom = zoom;

    const point = this.getPointOnPath(this.cameraProgress);
    const baseZoom = Math.min(this.screenW, this.screenH) < 700 ? 0.58 : 0.72;
    const finalZoom = baseZoom * zoom;
    const verticalBias = this.screenH * (0.18 - this.cameraProgress * 0.12);

    this.updatePlane(this.cameraProgress);
    this.world.scale.set(finalZoom);
    this.world.position.set(
      this.screenW / 2 - point.x * finalZoom,
      this.screenH / 2 + verticalBias - point.y * finalZoom
    );
  }

  private onResize = () => {
    this.screenW = window.innerWidth;
    this.screenH = window.innerHeight;
    this.app.renderer.resize(this.screenW, this.screenH);
    this.updateCamera(this.cameraProgress, this.currentZoom);
  };

  startAnimationLoop() {
    if (this.animating) return;
    this.animating = true;
    this.app.ticker.add(() => {
      const time = this.app.ticker.lastTime * 0.001;
      this.pois.forEach((poi) => {
        const ud = (poi as any).userData;
        const pulse = 1 + Math.sin(time * 2.5 + ud.pulsePhase) * 0.16;
        poi.scale.set(pulse);
      });
      this.contrail.alpha = 0.42 + Math.sin(time * 7) * 0.16;
    });
  }

  getPOIs() {
    return this.pois;
  }

  getApp() {
    return this.app;
  }

  destroy() {
    window.removeEventListener("resize", this.onResize);
    this.app.destroy(true);
    this.animating = false;
  }

  getPathPoints() {
    return this.pathPoints;
  }
}
