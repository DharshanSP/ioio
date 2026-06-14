import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SceneManager } from "./scene/SceneManager";

gsap.registerPlugin(ScrollTrigger);

const SECTIONS = ["intro", "explore", "discover", "board"] as const;
const SCROLL_HEIGHT_MULT = 4;

function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [preloaded, setPreloaded] = useState(false);
  const [preloaderText, setPreloaderText] = useState("0%");

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let destroyed = false;
    let tickerFn: gsap.TickerCallback | null = null;
    let st1: ScrollTrigger;
    let st2: ScrollTrigger;

    const scene = new SceneManager();

    (async () => {
      await scene.init(el);

      // Preloader fake progress
      const preloaderTargets = [
        { target: 35, delay: 40 },
        { target: 70, delay: 120 },
        { target: 92, delay: 220 },
      ];
      let preloadProgress = 0;
      let preloadTarget = 0;
      preloaderTargets.forEach(({ target, delay }) =>
        setTimeout(() => { preloadTarget = target; }, delay)
      );
      const preloadInterval = setInterval(() => {
        if (preloadProgress < preloadTarget) {
          preloadProgress += (preloadTarget - preloadProgress) * 0.05;
          if (Math.abs(preloadProgress - preloadTarget) < 0.5) preloadProgress = preloadTarget;
          setPreloaderText(`${Math.round(preloadProgress)}%`);
        }
        if (preloadProgress >= 100) {
          clearInterval(preloadInterval);
          setPreloaded(true);
        }
      }, 16);
      // Force complete after scene is ready
      setTimeout(() => {
        preloadProgress = 100;
        preloadTarget = 100;
        setPreloaderText("100%");
        clearInterval(preloadInterval);
        setPreloaded(true);
      }, 800);

      if (destroyed) return;

      // Set scroll height
      document.body.style.height = `${window.innerHeight * SCROLL_HEIGHT_MULT}px`;

      // Scroll tracking (inverted)
      st1 = ScrollTrigger.create({
        trigger: "body",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self: any) => {
          const p = 1 - self.progress;
          window.__scrollTarget = p;
          if (!destroyed) setProgress(p);
        },
      });

      // Jump to bottom (inverted start)
      requestAnimationFrame(() => {
        if (destroyed) return;
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, maxScroll);
        window.__scrollTarget = 0;
        scene.updateCamera(0, 1);
        ScrollTrigger.refresh();
      });

      // Smooth camera via Pixi ticker (no gsap.ticker)
      let lastProgress = -1;
      let lastZoom = -1;
      scene.startAnimationLoop(() => {
        if (destroyed) return;
        const st = window.__scrollTarget || 0;
        const sp = window.__scrollProgress || 0;
        const sv = window.__scrollVelocity || 0;

        window.__scrollProgress = sp + (st - sp) * 0.12;
        window.__scrollVelocity = sv * 0.82;

        const vz = 1 + Math.abs(window.__scrollVelocity) * 0.0012;
        const cz = Math.min(Math.max(vz, 0.96), 1.08);

        if (Math.abs(window.__scrollProgress - lastProgress) > 0.0005 || Math.abs(cz - lastZoom) > 0.002) {
          scene.updateCamera(window.__scrollProgress, cz);
          lastProgress = window.__scrollProgress;
          lastZoom = cz;
        }
      });

      // Scroll indicator hide
      st2 = ScrollTrigger.create({
        trigger: "body",
        start: "bottom-=100 bottom",
        onEnter: () => { document.querySelector(".scroll-indicator")?.classList.add("hidden"); },
        onLeaveBack: () => { document.querySelector(".scroll-indicator")?.classList.remove("hidden"); },
      });
    })();

    return () => {
      destroyed = true;
      if (tickerFn) gsap.ticker.remove(tickerFn);
      st1?.kill();
      st2?.kill();
      ScrollTrigger.refresh();
      scene.destroy();
    };
  }, []);

  const sectionIndex = Math.min(Math.floor(progress * SECTIONS.length), SECTIONS.length - 1);
  const contentIndex = Math.max(0, SECTIONS.length - 1 - Math.floor(progress * (SECTIONS.length - 1)));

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

      {/* Spacer sections (invisible, for scroll height) */}
      <div id="scroll-content">
        {[...SECTIONS].reverse().map((name) => {
          const idx = SECTIONS.length - 1 - SECTIONS.indexOf(name);
          return (
            <section key={name} className="scroll-section">
              <div className={`section-content ${idx === contentIndex ? "visible" : ""}`}>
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
