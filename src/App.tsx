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
  [0.10, 0.06, 0.12],
  [0.12, 0.30, 0.60],
  [0.35, 0.72, 0.84],
  [0.90, 0.78, 0.50],
];

function getBgGradient(progress: number) {
  const raw = progress * (BG_STOPS.length - 1);
  const i = Math.min(Math.floor(raw), BG_STOPS.length - 2);
  const t = raw - i;
  const top = lerpColor(BG_STOPS[i], BG_STOPS[Math.min(i + 1, BG_STOPS.length - 1)], t);
  return `radial-gradient(circle at 50% 14%, rgba(236,208,111,${0.08 + progress * 0.2}), transparent 18rem), linear-gradient(180deg, ${top} 0%, #1c6fa8 42%, #07121f 100%)`;
}

function scrollToSection(i: number) {
  const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
  window.scrollTo({ top: (1 - i / (SECTIONS.length - 1)) * maxScroll, behavior: "smooth" });
}

/* ─── Scramble text ─── */
const chars = "!<>-_\\/[]{}—=+*^?#________";
function scrambleText(text: string, progress: number, final: boolean) {
  if (final) return text;
  const len = text.length;
  const reveal = Math.floor(progress * len);
  return text
    .split("")
    .map((ch, i) => (i < reveal ? ch : chars[Math.floor(Math.random() * chars.length)]))
    .join("");
}

function ScrambleHeading({ text, active }: { text: string; active: boolean }) {
  const [display, setDisplay] = useState(text);
  const frameRef = useRef(0);
  const startRef = useRef(0);

  useEffect(() => {
    if (!active) return;
    startRef.current = performance.now();
    const dur = 800;
    let running = true;

    function tick() {
      const elapsed = performance.now() - startRef.current;
      const p = Math.min(1, elapsed / dur);
      setDisplay(scrambleText(text, p, p >= 1));
      if (p < 1) frameRef.current = requestAnimationFrame(tick);
    }
    frameRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameRef.current);
  }, [active, text]);

  if (!active) return <>{text}</>;
  return <>{display}</>;
}

/* ─── Cursor ring ─── */
function CursorRing() {
  const ringRef = useRef<HTMLDivElement>(null);
  const pos = useRef({ x: -100, y: -100 });
  const target = useRef({ x: -100, y: -100 });

  useEffect(() => {
    const el = ringRef.current;
    if (!el) return;

    function onMouse(e: MouseEvent) {
      target.current = { x: e.clientX, y: e.clientY };
    }

    let raf: number;
    function tick() {
      pos.current.x += (target.current.x - pos.current.x) * 0.12;
      pos.current.y += (target.current.y - pos.current.y) * 0.12;
      (el as HTMLDivElement).style.translate = `${pos.current.x - 20}px ${pos.current.y - 20}px`;
      raf = requestAnimationFrame(tick);
    }
    raf = requestAnimationFrame(tick);

    window.addEventListener("mousemove", onMouse);

    // Hover effect on interactive elements
    const interactive = document.querySelectorAll("a, button, .poi-tooltip");
    const onHover = () => el.classList.add("scale-150");
    const offHover = () => el.classList.remove("scale-150");
    interactive.forEach((el) => {
      el.addEventListener("mouseenter", onHover);
      el.addEventListener("mouseleave", offHover);
    });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", onMouse);
      interactive.forEach((el) => {
        el.removeEventListener("mouseenter", onHover);
        el.removeEventListener("mouseleave", offHover);
      });
    };
  }, []);

  return (
    <div
      ref={ringRef}
      className="cursor-ring"
      style={{
        position: "fixed", top: 0, left: 0, width: 40, height: 40,
        borderRadius: "50%", border: "1.5px solid rgba(73,197,182,0.5)",
        pointerEvents: "none", zIndex: 9999, transition: "transform 0.3s ease, border-color 0.3s ease",
      }}
    />
  );
}

/* ─── Nav dots ─── */
function NavDots({ index }: { index: number }) {
  return (
    <div
      style={{
        position: "fixed", right: "3.2rem", top: "50%", transform: "translateY(-50%)",
        zIndex: 20, display: "flex", flexDirection: "column", gap: "1rem",
      }}
    >
      {SECTIONS.map((name, i) => (
        <button
          key={name}
          onClick={() => scrollToSection(i)}
          aria-label={`Go to ${name}`}
          style={{
            width: i === index ? 10 : 6,
            height: i === index ? 10 : 6,
            borderRadius: "50%",
            border: "none",
            background: i === index ? "#49c5b6" : "rgba(255,255,255,0.25)",
            cursor: "pointer",
            transition: "all 0.3s ease",
            boxShadow: i === index ? "0 0 8px rgba(73,197,182,0.6)" : "none",
          }}
        />
      ))}
    </div>
  );
}

/* ─── App ─── */
function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<SceneManager | null>(null);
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
    sceneRef.current = scene;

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
      el.style.background = getBgGradient(0);

      st1 = ScrollTrigger.create({
        trigger: "body",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self: any) => {
          const p = 1 - self.progress;
          window.__scrollTarget = p;
          if (!destroyed) { setProgress(p); el.style.background = getBgGradient(p); }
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

      // Mouse → parallax
      const onMouse = (e: MouseEvent) => {
        scene.setMouse((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
      };
      window.addEventListener("mousemove", onMouse);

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

      // Keyboard navigation
      const onKey = (e: KeyboardEvent) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          const cur = Math.min(Math.floor(progress * SECTIONS.length), SECTIONS.length - 1);
          const dir = e.key === "ArrowDown" ? -1 : 1; // inverted: down = prev section
          const next = Math.max(0, Math.min(SECTIONS.length - 1, cur + dir));
          if (next !== cur) scrollToSection(next);
        }
      };
      window.addEventListener("keydown", onKey);

      return () => {
        window.removeEventListener("mousemove", onMouse);
        window.removeEventListener("keydown", onKey);
      };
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
    // Trigger scene glitch on section change
    sceneRef.current?.triggerGlitch(0.7);
    if (!el) return;
    const els: (Element | null)[] = [
      el.querySelector(".eyebrow"),
      el.querySelector("h1, h2"),
      el.querySelector("p:not(.eyebrow)"),
    ];
    gsap.fromTo(
      els.filter(Boolean),
      { y: 25, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.7, stagger: 0.13, ease: "power3.out" }
    );
  }, [contentIndex]);

  return (
    <>
      {/* Preloader */}
      <div id="preloader" className={preloaded ? "hidden" : ""}>
        <div className="text-center">
          <p style={{ fontFamily: "var(--font-display)", fontSize: "clamp(1.5rem,4vw,3rem)", color: "var(--color-teal)", marginBottom: "2rem", letterSpacing: "0.1em" }}>
            Loading Portfolio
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

      {/* Cursor ring */}
      <CursorRing />

      {/* UI Layer */}
      <div style={{ position: "fixed", top: 0, left: 0, width: "100%", height: "100%", zIndex: 10, pointerEvents: "none" }}>
        <div style={{ pointerEvents: "auto", height: "100%" }}>
          <header style={{ position: "absolute", top: 0, left: 0, width: "100%", padding: "2rem 4rem", display: "flex", justifyContent: "space-between", alignItems: "center", opacity: 0.7 + progress * 0.3 }}>
            <span style={{ fontSize: "1rem", fontWeight: 700, letterSpacing: "0.2em", color: "#ecd06f", textShadow: "0 2px 16px rgba(0,0,0,0.35)" }}>
              DHARSHAN S P
            </span>
            <nav style={{ display: "flex", gap: "2rem" }}>
              {(["hero", "skills", "projects", "contact"] as const).map((label, i) => (
                <a
                  key={label}
                  href="#"
                  style={{ color: i === sectionIndex ? "#49c5b6" : "#f0f0f0", opacity: i === sectionIndex ? 1 : 0.7, textDecoration: "none", fontSize: "0.8rem", letterSpacing: "0.1em", textTransform: "uppercase", transition: "opacity 0.3s ease, color 0.3s ease" }}
                  onClick={(e) => { e.preventDefault(); scrollToSection(i); }}
                >
                  {label}
                </a>
              ))}
            </nav>
          </header>

          <div
            className="scroll-indicator"
            style={{ position: "absolute", bottom: "4rem", left: "50%", transform: "translateX(-50%)", display: "flex", flexDirection: "column", alignItems: "center", gap: "0.5rem", opacity: progress < 0.01 ? 1 : 0, transition: "opacity 0.5s ease" }}
          >
            <span style={{ fontSize: "0.7rem", letterSpacing: "0.2em", textTransform: "uppercase", color: "rgba(255,255,255,0.5)" }}>
              Scroll up to explore
            </span>
            <div style={{ width: 20, height: 20, borderRight: "2px solid #49c5b6", borderBottom: "2px solid #49c5b6", transform: "rotate(225deg)" }} />
          </div>
        </div>
      </div>

      {/* Progress bar + Nav dots */}
      <div className="route-progress">
        <div className="route-progress__bar" style={{ height: `${Math.round(progress * 100)}%` }} />
        <div className="route-progress__label">{String(Math.round(progress * 100)).padStart(2, "0")}%</div>
      </div>
      <NavDots index={sectionIndex} />

      {/* Spacer sections */}
      <div id="scroll-content">
        {[...SECTIONS].reverse().map((name) => {
          const idx = SECTIONS.length - 1 - SECTIONS.indexOf(name);
          const isVisible = idx === contentIndex;
          return (
            <section key={name} className="scroll-section">
              <div ref={(el) => setContentRef(name, el)} className={`section-content ${isVisible ? "visible" : ""}`}>
                {name === "board" && (
                  <>
                    <p className="eyebrow">Get in Touch</p>
                    <h2><ScrambleHeading text={"Let's Connect"} active={isVisible} /></h2>
                    <p>Dayananda Sagar University · B.Tech CSE · 2023–2027</p>
                    <div className="contact-links">
                      <a href="mailto:eng23cs0061@dsu.edu.in" className="contact-link">eng23cs0061@dsu.edu.in</a>
                      <a href="tel:+9199752885826" className="contact-link">+91 9972885826</a>
                      <a href="/resume1.pdf" download className="contact-link resume-download">Download Resume</a>
                    </div>
                    <div className="social-links">
                      <a href="https://github.com/DharshanSP" target="_blank" rel="noopener noreferrer">GitHub</a>
                      <a href="#" target="_blank" rel="noopener noreferrer">Portfolio</a>
                      <a href="https://linkedin.com/in/dharshan-sp" target="_blank" rel="noopener noreferrer">LinkedIn</a>
                    </div>
                  </>
                )}
                {name === "discover" && (
                  <>
                    <p className="eyebrow">Featured Work</p>
                    <h2><ScrambleHeading text="Core Projects" active={isVisible} /></h2>
                    <div className="project-grid">
                      <div className="project-card">
                        <h3>FusionX</h3>
                        <span className="project-tag">AWS · React · Serverless</span>
                        <p>Serverless multimodal AI assistant using AWS Bedrock, Lambda, S3, Rekognition. Ingests PDFs, images, text through secure S3 workflows with Nova Lite for parsing.</p>
                      </div>
                      <div className="project-card">
                        <h3>AI Cloud Sentinel</h3>
                        <span className="project-tag">Python · Isolation Forest · Gemini</span>
                        <p>Intelligent AIOps monitoring with real-time WebSocket streaming, Isolation Forest anomaly detection, and Gemini-powered root-cause analysis with remediation playbooks.</p>
                      </div>
                      <div className="project-card">
                        <h3>ChatSphere</h3>
                        <span className="project-tag">Socket.io · React · MongoDB · Express</span>
                        <p>High-concurrency real-time chat with room segmentation, private routing, typing indicators, and dark/light mode. Backed by MongoDB persistence.</p>
                      </div>
                      <div className="project-card">
                        <h3>NeuroAdapt</h3>
                        <span className="project-tag">Next.js · Gemini · MySQL · Speech</span>
                        <p>AI-integrated learning app with speech recognition, adaptive tutoring via Gemini API, and secure RESTful backend with normalized MySQL schema.</p>
                      </div>
                    </div>
                  </>
                )}
                {name === "explore" && (
                  <>
                    <p className="eyebrow">Technical Arsenal</p>
                    <h2><ScrambleHeading text="Skills &amp; Technologies" active={isVisible} /></h2>
                    <div className="skills-grid">
                      <div className="skill-category">
                        <h4>Languages</h4>
                        <div className="skill-tags">Python Java JavaScript TypeScript SQL C HTML/CSS</div>
                      </div>
                      <div className="skill-category">
                        <h4>Cloud & DevOps</h4>
                        <div className="skill-tags">AWS Lambda AWS Bedrock API Gateway S3 Rekognition Serverless Git GitHub Linux</div>
                      </div>
                      <div className="skill-category">
                        <h4>Web Development</h4>
                        <div className="skill-tags">React Next.js Node.js Express.js Django DRF TailwindCSS Bootstrap</div>
                      </div>
                      <div className="skill-category">
                        <h4>Databases</h4>
                        <div className="skill-tags">MongoDB MySQL SQLite DynamoDB</div>
                      </div>
                      <div className="skill-category">
                        <h4>ML & AI</h4>
                        <div className="skill-tags">Isolation Forest YOLO OpenCV Scikit-learn Pandas NumPy</div>
                      </div>
                      <div className="skill-category">
                        <h4>Core</h4>
                        <div className="skill-tags">DSA REST APIs WebSockets OOP</div>
                      </div>
                    </div>
                  </>
                )}
                {name === "intro" && (
                  <>
                    <p className="eyebrow">Welcome</p>
                    <h1><ScrambleHeading text="Dharshan S P" active={isVisible} /></h1>
                    <p>Full-Stack Developer · AI & Cloud · Computer Science</p>
                    <p style={{ fontSize: "0.9rem", color: "rgba(255,255,255,0.55)", marginTop: "0.5rem" }}>Scroll up to explore my work</p>
                  </>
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
