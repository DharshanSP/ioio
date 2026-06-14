import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SceneManager } from "./scene/SceneManager";

gsap.registerPlugin(ScrollTrigger);

const SECTION_NAMES = ["intro", "explore", "discover", "board"] as const;

function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneManager | null>(null);
  const progressRef = useRef(0);
  const targetRef = useRef(0);
  const velocityRef = useRef(0);
  const [preloaderHidden, setPreloaderHidden] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new SceneManager();
    sceneRef.current = scene;

    let preloaderInterval: ReturnType<typeof setInterval>;

    (async () => {
      await scene.init(container);

      setPreloaderHidden(true);

      // set body height for scroll
      document.body.style.height = `${window.innerHeight * 4}px`;
      document.documentElement.style.height = `${window.innerHeight * 4}px`;

      // scroll tracking
      ScrollTrigger.create({
        trigger: "body",
        start: "top top",
        end: "bottom bottom",
        scrub: 1,
        onUpdate: (self: any) => {
          targetRef.current = 1 - self.progress;
          velocityRef.current = self.velocity;
          setProgress(targetRef.current);
        },
      });

      // jump to bottom (inverted start)
      requestAnimationFrame(() => {
        const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo(0, maxScroll);
        targetRef.current = 0;
        progressRef.current = 0;
        setProgress(0);
        scene.updateCamera(0, 1);
        ScrollTrigger.refresh();
      });

      // smooth camera loop
      const LERP = 0.12;
      const VELOCITY_INFLUENCE = 0.0012;
      let lastProgress = -1;
      let lastZoom = -1;

      gsap.ticker.add(() => {
        const sp = progressRef.current;
        const tp = targetRef.current;
        const v = velocityRef.current;

        progressRef.current = sp + (tp - sp) * LERP;
        velocityRef.current = v * 0.82;

        const velocityZoom = 1 + Math.abs(velocityRef.current) * VELOCITY_INFLUENCE;
        const clampedZoom = Math.min(Math.max(velocityZoom, 0.96), 1.08);

        if (
          Math.abs(progressRef.current - lastProgress) > 0.0005 ||
          Math.abs(clampedZoom - lastZoom) > 0.002
        ) {
          scene.updateCamera(progressRef.current, clampedZoom);
          lastProgress = progressRef.current;
          lastZoom = clampedZoom;
        }
      });

      scene.startAnimationLoop();
    })();

    return () => {
      scene.destroy();
    };
  }, []);

  const sectionIndex = Math.min(
    Math.floor(progress * SECTION_NAMES.length),
    SECTION_NAMES.length - 1
  );

  const contentIndex = Math.max(
    0,
    3 - Math.floor(progress * 3)
  );

  return (
    <>
      {/* Preloader */}
      <div
        id="preloader"
        className={preloaderHidden ? "hidden" : ""}
      >
        <div className="text-center">
          <p
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(1.5rem, 4vw, 3rem)",
              color: "var(--color-teal)",
              marginBottom: "2rem",
              letterSpacing: "0.1em",
            }}
          >
            Flight Check
          </p>
          <div
            style={{
              width: 200,
              height: 2,
              background: "rgba(255,255,255,0.1)",
              margin: "0 auto",
              overflow: "hidden",
            }}
          >
            <div
              className="preloader-bar"
              style={{
                width: "100%",
                height: "100%",
                background: "linear-gradient(90deg, #49c5b6, #ecd06f)",
              }}
            />
          </div>
          <p
            style={{
              marginTop: "1rem",
              fontSize: "0.875rem",
              color: "rgba(255,255,255,0.5)",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            100%
          </p>
        </div>
      </div>

      {/* Pixi canvas */}
      <div id="canvas-container" ref={containerRef} />

      {/* UI Layer */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100%",
          height: "100%",
          zIndex: 10,
          pointerEvents: "none",
        }}
      >
        {/* Guarantee child interaction */}
        <div style={{ pointerEvents: "auto", height: "100%" }}>
          {/* Header */}
          <header
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              padding: "2rem 4rem",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              opacity: 0.7 + progress * 0.3,
            }}
          >
            <span
              style={{
                fontSize: "1rem",
                fontWeight: 700,
                letterSpacing: "0.2em",
                color: "#ecd06f",
                textShadow: "0 2px 16px rgba(0,0,0,0.35)",
              }}
            >
              SKY ASCENT
            </span>
            <nav style={{ display: "flex", gap: "2rem" }}>
              {SECTION_NAMES.map((name, i) => (
                <a
                  key={name}
                  href="#"
                  style={{
                    color: i === sectionIndex ? "#49c5b6" : "#f0f0f0",
                    opacity: i === sectionIndex ? 1 : 0.7,
                    textDecoration: "none",
                    fontSize: "0.8rem",
                    letterSpacing: "0.1em",
                    textTransform: "uppercase",
                    transition: "opacity 0.3s ease, color 0.3s ease",
                  }}
                  onClick={(e) => {
                    e.preventDefault();
                    const maxScroll =
                      document.documentElement.scrollHeight - window.innerHeight;
                    const target = i / (SECTION_NAMES.length - 1);
                    const scrollTarget = (1 - target) * maxScroll;
                    window.scrollTo({ top: scrollTarget, behavior: "smooth" });
                  }}
                >
                  {name}
                </a>
              ))}
            </nav>
          </header>

          {/* Scroll indicator */}
          <div
            className="scroll-indicator"
            style={{
              position: "absolute",
              bottom: "4rem",
              left: "50%",
              transform: "translateX(-50%)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "0.5rem",
              opacity: progress < 0.01 ? 1 : 0,
              transition: "opacity 0.5s ease",
            }}
          >
            <span
              style={{
                fontSize: "0.7rem",
                letterSpacing: "0.2em",
                textTransform: "uppercase",
                color: "rgba(255,255,255,0.5)",
              }}
            >
              Start at the bottom. Scroll up.
            </span>
            <div
              style={{
                width: 20,
                height: 20,
                borderRight: "2px solid #49c5b6",
                borderBottom: "2px solid #49c5b6",
                transform: "rotate(225deg)",
              }}
            />
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="route-progress">
        <div
          className="route-progress__bar"
          style={{ height: `${Math.round(progress * 100)}%` }}
        />
        <div className="route-progress__label">
          {String(Math.round(progress * 100)).padStart(2, "0")}%
        </div>
      </div>

      {/* Scroll content (invisible spacer sections) */}
      <div id="scroll-content">
        {[...SECTION_NAMES].reverse().map((name: typeof SECTION_NAMES[number]) => (
          <section key={name} className="scroll-section">
            <div
              className={`section-content ${3 - SECTION_NAMES.indexOf(name) === contentIndex ? "visible" : ""}`}
            >
              {name === "board" && (
                <>
                  <p className="eyebrow" style={{ color: "#ecd06f", fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.22em", marginBottom: "0.7rem", textTransform: "uppercase" }}>Apex signal</p>
                  <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(2.35rem, 6vw, 5.75rem)", lineHeight: 1.1, marginBottom: "1rem", background: "linear-gradient(135deg, #fff, #49c5b6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>Break the ceiling</h2>
                  <p style={{ fontSize: "clamp(1rem, 2vw, 1.25rem)", color: "rgba(255,255,255,0.72)", lineHeight: 1.6 }}>The plane reaches the upper layer as the interface completes its inverted climb.</p>
                </>
              )}
              {name === "discover" && (
                <>
                  <p className="eyebrow" style={{ color: "#ecd06f", fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.22em", marginBottom: "0.7rem", textTransform: "uppercase" }}>Altitude 02</p>
                  <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(2.35rem, 6vw, 5.75rem)", lineHeight: 1.1, marginBottom: "1rem", background: "linear-gradient(135deg, #fff, #49c5b6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>Drift through signal clouds</h2>
                  <p style={{ fontSize: "clamp(1rem, 2vw, 1.25rem)", color: "rgba(255,255,255,0.72)", lineHeight: 1.6 }}>Checkpoints hover in the route as the plane cuts upward through the soft air lanes.</p>
                </>
              )}
              {name === "explore" && (
                <>
                  <p className="eyebrow" style={{ color: "#ecd06f", fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.22em", marginBottom: "0.7rem", textTransform: "uppercase" }}>Altitude 01</p>
                  <h2 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(2.35rem, 6vw, 5.75rem)", lineHeight: 1.1, marginBottom: "1rem", background: "linear-gradient(135deg, #fff, #49c5b6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>Climb against the page</h2>
                  <p style={{ fontSize: "clamp(1rem, 2vw, 1.25rem)", color: "rgba(255,255,255,0.72)", lineHeight: 1.6 }}>The website scroll direction is flipped: moving upward advances the story.</p>
                </>
              )}
              {name === "intro" && (
                <>
                  <p className="eyebrow" style={{ color: "#ecd06f", fontSize: "0.72rem", fontWeight: 800, letterSpacing: "0.22em", marginBottom: "0.7rem", textTransform: "uppercase" }}>Runway start</p>
                  <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(2.35rem, 6vw, 5.75rem)", lineHeight: 1.1, marginBottom: "1rem", background: "linear-gradient(135deg, #fff, #49c5b6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>Pull the sky upward</h1>
                  <p style={{ fontSize: "clamp(1rem, 2vw, 1.25rem)", color: "rgba(255,255,255,0.72)", lineHeight: 1.6 }}>A plane launches from below the viewport. Scroll upward to make the whole site climb.</p>
                </>
              )}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

export default App;
