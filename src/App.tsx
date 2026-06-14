import { useEffect, useRef, useState, useCallback } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SceneManager } from "./scene/SceneManager";

gsap.registerPlugin(ScrollTrigger);

const SECTIONS = ["intro", "explore", "discover", "board"] as const;
const SCROLL_HEIGHT_MULT = 4;

function lerpColor(a: number[], b: number[], t: number): string {
  const r = Math.round(a[0] + (b[0] - a[0]) * t);
  const g = Math.round(a[1] + (b[1] - a[1]) * t);
  const b2 = Math.round(a[2] + (b[2] - a[2]) * t);
  return `rgb(${r},${g},${b2})`;
}

const BG_STOPS = [
  [0.10, 0.06, 0.12],  // intro  - deep night
  [0.12, 0.30, 0.60],  // explore - blue
  [0.35, 0.72, 0.84],  // discover - sky
  [0.90, 0.78, 0.50],  // board - gold
];

function getBgGradient(progress: number) {
  const raw = progress * (BG_STOPS.length - 1);
  const i = Math.min(Math.floor(raw), BG_STOPS.length - 2);
  const t = raw - i;
  const top = lerpColor(BG_STOPS[i], BG_STOPS[Math.min(i + 1, BG_STOPS.length - 1)], t);
  return `radial-gradient(circle at 50% 14%, rgba(236,208,111,${0.08 + progress * 0.2}), transparent 18rem), linear-gradient(180deg, ${top} 0%, #1c6fa8 42%, #07121f 100%)`;
}

function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const prevSectionRef = useRef(-1);
  const [progress, setProgress] = useState(0);
  const [preloaded, setPreloaded] = useState(false);
  const [preloaderText, setPreloaderText] = useState("0%");

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let destroyed = false;
    let st1: ScrollTrigger;
    let st2: ScrollTrigger;

    const scene = new SceneManager();

    (async () => {
      await scene.init(el);

      // Preloader
      const pts = [
        { target: 35, delay: 40 },
        { target: 70, delay: 120 },
        { target: 92, delay: 220 },
      ];
      let pp = 0;
      let pt = 0;
      pts.forEach(({ target, delay }) => setTimeout(() => { pt = target; }, delay));
      const pi = setInterval(() => {
        if (pp < pt) { pp += (pt - pp) * 0.05; if (Math.abs(pp - pt) < 0.5) pp = pt; setPreloaderText(`${Math.round(pp)}%`); }
        if (pp >= 100) { clearInterval(pi); setPreloaded(true); }
      }, 16);
      setTimeout(() => { pp = 100; pt = 100; setPreloaderText("100%"); clearInterval(pi); setPreloaded(true); }, 800);

      if (destroyed) return;

      document.body.style.height = `${window.innerHeight * SCROLL_HEIGHT_MULT}px`;

      // Apply initial background
      el.style.background = getBgGradient(0);

      st1 = ScrollTrigger.create({
        trigger: "body",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self: any) => {
          const p = 1 - self.progress;
          window.__scrollTarget = p;
          if (!destroyed) {
            setProgress(p);
            el.style.background = getBgGradient(p);
          }
        },
      });

      requestAnimationFrame(() => {
        if (destroyed) return;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, maxScroll);
        window.__scrollTarget = 0;
        scene.updateCamera(0, 1);
        ScrollTrigger.refresh();
        el.style.background = getBgGradient(0);
      });

      let lastP = -1;
      let lastZ = -1;
      scene.startAnimationLoop((_time, velocity, _progress) => {
        if (destroyed) return;
        const st = window.__scrollTarget || 0;
        const sp = window.__scrollProgress || 0;
        const sv = window.__scrollVelocity || 0;

        window.__scrollProgress = sp + (st - sp) * 0.12;
        window.__scrollVelocity = sv * 0.82;

        const vz = 1 + Math.abs(window.__scrollVelocity) * 0.0012;
        const cz = Math.min(Math.max(vz, 0.96), 1.08);

        if (Math.abs(window.__scrollProgress - lastP) > 0.0005 || Math.abs(cz - lastZ) > 0.002) {
          scene.updateCamera(window.__scrollProgress, cz);
          lastP = window.__scrollProgress;
          lastZ = cz;
        }
      });

      st2 = ScrollTrigger.create({
        trigger: "body",
        start: "bottom-=100 bottom",
        onEnter: () => document.querySelector(".scroll-indicator")?.classList.add("hidden"),
        onLeaveBack: () => document.querySelector(".scroll-indicator")?.classList.remove("hidden"),
      });
    })();

    return () => {
      destroyed = true;
      st1?.kill();
      st2?.kill();
      ScrollTrigger.refresh();
      scene.destroy();
    };
  }, []);

  const sectionIndex = Math.min(Math.floor(progress * SECTIONS.length), SECTIONS.length - 1);
  const contentIndex = Math.max(0, SECTIONS.length - 1 - Math.floor(progress * (SECTIONS.length - 1)));

  const setContentRef = useCallback((name: string, el: HTMLDivElement | null) => {
    if (el) contentRefs.current.set(name, el);
    else contentRefs.current.delete(name);
  }, []);

  // GSAP text entrance when section changes
  useEffect(() => {
    if (contentIndex === prevSectionRef.current) return;
    prevSectionRef.current = contentIndex;
    const name = [...SECTIONS].reverse()[contentIndex];
    const el = contentRefs.current.get(name);
    if (!el) return;
    const els: (Element | null)[] = [
      el.querySelector(".eyebrow"),
      el.querySelector("h1, h2"),
      el.querySelector("p:not(.eyebrow)"),
    ];
    gsap.fromTo(
      els.filter(Boolean),
      { y: 30, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.7, stagger: 0.15, ease: "power3.out" }
    );
  }, [contentIndex]);

  return (
    <>
      {/* Preloader */}
      <div id="preloader" className={preloaded ? "hidden" : ""}>
        <div className="text-center">
          <p style={{ fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem,4vw,3rem)", color: "var(--color-teal)", marginBottom: "2rem", letterSpacing: "0.1em" }}>
            Flight Check
          </p>
          <div style={{ width: 200, height: 2, background: "rgba(255,255,255,0.1)", margin: "0 auto", overflow: "hidden" }}>
            <div style={{ width: "100%", height: "100%", background: "linear-gradient(90deg,#49c5b6,#ecd06f)" }} />
          </div>
          <p style={{ marginTop: "1rem", fontSize: "0.875rem", color: "rgba(255,255,255,0.5)", fontVariantNumeric: "tabular-nums" }}>
            {preloaderText}
          </p>
        </div>
      </div>

      {/* Pixi canvas */}
      <div id="canvas-container" ref={containerRef} />

      {/* UI Layer */}
      <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: 10, pointerEvents: "none" }}>
        <div style={{ pointerEvents: "auto", height: "100%" }}>
          <header style={{ position: "absolute", top: 0, left: 0, width: "100%", padding: "2rem 4rem", display: "flex", justifyContent: "space-between", alignItems: "center", opacity: 0.7 + progress * 0.3 }}>
            <span style={{ fontSize: "1rem", fontWeight: 700, letterSpacing: "0.2em", color: "#ecd06f", textShadow: "0 2px 16px rgba(0,0,0,0.35)" }}>
              SKY ASCENT
            </span>
            <nav style={{ display: "flex", gap: "2rem" }}>
              {SECTIONS.map((name, i) => (
                <a
                  key={name}
                  href="#"
                  style={{ color: i === sectionIndex ? "#49c5b6" : "#f0f0f0", opacity: i === sectionIndex ? 1 : 0.7, textDecoration: "none", fontSize: "0.8rem", letterSpacing: "0.1em", textTransform: "uppercase", transition: "opacity 0.3s ease, color 0.3s ease" }}
                  onClick={(e) => {
                    e.preventDefault();
                    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
                    window.scrollTo({ top: (1 - i / (SECTIONS.length - 1)) * maxScroll, behavior: "smooth" });
                  }}
                >
                  {name}
                </a>
              ))}
            </nav>
          </header>

          <div
            className="scroll-indicator"
            style={{ position: "absolute", bottom: "4rem", left: "50%", transform: "translateX(-50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem", opacity: progress < 0.01 ? 1 : 0, transition: "opacity 0.5s ease" }}
          >
            <span style={{ fontSize: "0.7rem", letterSpacing: "0.2em", textTransform: "uppercase", color: "rgba(255,255,255,0.5)" }}>
              Start at the bottom. Scroll up.
            </span>
            <div style={{ width: 20, height: 20, borderRight: "2px solid #49c5b6", borderBottom: "2px solid #49c5b6", transform: "rotate(225deg)" }} />
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="route-progress">
        <div className="route-progress__bar" style={{ height: `${Math.round(progress * 100)}%` }} />
        <div className="route-progress__label">{String(Math.round(progress * 100)).padStart(2, "0")}%</div>
      </div>

      {/* Spacer sections */}
      <div id="scroll-content">
        {[...SECTIONS].reverse().map((name) => {
          const idx = SECTIONS.length - 1 - SECTIONS.indexOf(name);
          return (
            <section key={name} className="scroll-section">
              <div ref={(el) => setContentRef(name, el)} className={`section-content ${idx === contentIndex ? "visible" : ""}`}>
                {name === "board" && (
                  <><p className="eyebrow">Apex signal</p><h2>Break the ceiling</h2><p>The plane reaches the upper layer as the interface completes its inverted climb.</p></>
                )}
                {name === "discover" && (
                  <><p className="eyebrow">Altitude 02</p><h2>Drift through signal clouds</h2><p>Checkpoints hover in the route as the plane cuts upward through the soft air lanes.</p></>
                )}
                {name === "explore" && (
                  <><p className="eyebrow">Altitude 01</p><h2>Climb against the page</h2><p>The website scroll direction is flipped: moving upward advances the story.</p></>
                )}
                {name === "intro" && (
                  <><p className="eyebrow">Runway start</p><h1>Pull the sky upward</h1><p>A plane launches from below the viewport. Scroll upward to make the whole site climb.</p></>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

export default App;
