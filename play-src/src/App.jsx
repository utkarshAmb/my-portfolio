import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import World, { CameraRig } from "./three/World.jsx";
import Astronaut from "./three/Astronaut.jsx";
import { state, STOPS } from "./state.js";
import { hero, missions, projects, skills, quips, links } from "./content.js";
import { soundOn, soundOff, blip } from "./sound.js";

gsap.registerPlugin(ScrollTrigger);

const SECTIONS = ["Launch", "Mission log", "Planet 1", "Planet 2", "Planet 3", "Skills", "Ground control"];
const reduce = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function Split({ text, className }) {
  // Words stay unbreakable; letters inside are animated one by one.
  let n = 0;
  return (
    <span className={className} aria-label={text}>
      {text.split(" ").map((word, w, all) => (
        <span key={w} className="word" aria-hidden="true">
          {word.split("").map((ch) => (
            <span key={n} className="ch" style={{ "--i": n++ }}>{ch}</span>
          ))}
          {w < all.length - 1 ? "\u00a0" : ""}
        </span>
      ))}
    </span>
  );
}

export default function App() {
  const [paused, setPaused] = useState(reduce);
  const [sound, setSound] = useState(false);
  const [active, setActive] = useState(0);
  const [quip, setQuip] = useState(null);
  const bubble = useRef();
  const quipIndex = useRef(0);

  state.mobile = typeof window !== "undefined" && window.innerWidth < 760;
  state.paused = paused;

  /* Smooth scroll, progress and section reveals */
  useEffect(() => {
    const lenis = new Lenis({ lerp: reduce ? 1 : 0.085, wheelMultiplier: 0.9 });
    lenis.on("scroll", (l) => {
      state.progress = l.limit ? l.scroll / l.limit : 0;
      state.velocity = l.velocity;
      setActive(Math.round(state.progress * (STOPS.length - 1)));
      ScrollTrigger.update();
    });
    const tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    window.__lenis = lenis;

    const ctx = gsap.context(() => {
      if (reduce) return;
      gsap.utils.toArray(".panel").forEach((el) => {
        gsap.fromTo(el.querySelectorAll(".reveal"),
          { y: 70, opacity: 0, rotate: 2 },
          { y: 0, opacity: 1, rotate: 0, stagger: 0.08, ease: "back.out(1.6)", duration: 0.9,
            scrollTrigger: { trigger: el, start: "top 75%", toggleActions: "play none none reverse" } });
        gsap.fromTo(el.querySelectorAll(".title .ch"),
          { yPercent: 120, rotate: () => gsap.utils.random(-25, 25) },
          { yPercent: 0, rotate: 0, stagger: 0.025, ease: "elastic.out(1, 0.5)", duration: 1.2,
            scrollTrigger: { trigger: el, start: "top 80%", toggleActions: "play none none reverse" } });
      });
      gsap.utils.toArray(".skill").forEach((el, i) => {
        gsap.fromTo(el, { scale: 0, rotate: gsap.utils.random(-90, 90) },
          { scale: 1, rotate: gsap.utils.random(-6, 6), ease: "back.out(2.2)", duration: 0.7, delay: i * 0.03,
            scrollTrigger: { trigger: ".skills-cloud", start: "top 80%", toggleActions: "play none none reverse" } });
      });
      // Hero wordmark drifts apart as you leave.
      gsap.to(".wordmark .ch", {
        yPercent: (i) => (i % 2 ? -80 : 80), xPercent: (i) => (i - 3) * 30, rotate: (i) => (i - 3) * 12, opacity: 0,
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true },
      });
    });

    const onMove = (e) => {
      state.pointer.x = (e.clientX / innerWidth) * 2 - 1;
      state.pointer.y = -((e.clientY / innerHeight) * 2 - 1);
    };
    addEventListener("pointermove", onMove, { passive: true });

    return () => { ctx.revert(); lenis.destroy(); gsap.ticker.remove(tick); removeEventListener("pointermove", onMove); };
  }, []);

  /* Speech bubble follows the astronaut */
  useEffect(() => {
    let raf;
    const loop = () => {
      const b = bubble.current;
      if (b) {
        b.style.transform = `translate(${state.astroScreen.x}px, ${state.astroScreen.y}px)`;
      }
      raf = requestAnimationFrame(loop);
    };
    loop();
    const onPoke = () => {
      setQuip(quips[quipIndex.current++ % quips.length]);
      blip(660 + Math.random() * 440);
      clearTimeout(window.__quipT);
      window.__quipT = setTimeout(() => setQuip(null), 2600);
    };
    addEventListener("astro-poke", onPoke);
    const first = setTimeout(() => { setQuip(quips[0]); quipIndex.current = 1; window.__quipT = setTimeout(() => setQuip(null), 3200); }, 1800);
    return () => { cancelAnimationFrame(raf); removeEventListener("astro-poke", onPoke); clearTimeout(first); };
  }, []);

  const toggleSound = () => {
    if (sound) soundOff(); else soundOn();
    setSound(!sound);
  };
  const jump = (i) => {
    const target = (i / (STOPS.length - 1)) * window.__lenis.limit;
    window.__lenis.scrollTo(target, { duration: reduce ? 0 : 1.8 });
    blip(520 + i * 80);
  };

  return (
    <>
      <div className="wordmark" aria-hidden="true"><Split text="UTKARSH" /></div>

      <Canvas className="gl" dpr={[1, 1.75]} camera={{ fov: 45, near: 0.1, far: 300, position: STOPS[0].pos }}
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
        frameloop={paused ? "demand" : "always"}>
        <CameraRig />
        <World />
        <Astronaut />
      </Canvas>

      <div className={"bubble" + (quip ? " show" : "")} ref={bubble} aria-live="polite">
        <div className="bubble-inner">{quip}</div>
      </div>

      <header className="hud">
        <a className="hud-btn back" href={links.home} onClick={(e) => {
          e.preventDefault();
          let dark = false;
          try { dark = localStorage.getItem("theme") === "dark"; } catch (err) { /* storage unavailable */ }
          document.body.style.setProperty("--earth", dark ? "#0a1411" : "#edf2ee");
          document.body.classList.add("leaving");
          setTimeout(() => (location.href = links.home + "?from=space"), reduce ? 0 : 650);
        }}>
          <span aria-hidden="true">←</span> Back to Earth
        </a>
        <div className="hud-right">
          <button className="hud-btn" type="button" onClick={() => setPaused(!paused)} aria-pressed={paused}>
            {paused ? "Resume motion" : "Hold still"}
          </button>
          <button className="hud-btn" type="button" onClick={toggleSound} aria-pressed={sound}>
            {sound ? "Sound on" : "Sound off"}
          </button>
        </div>
      </header>

      <nav className="orbit" aria-label="Sections">
        {SECTIONS.map((s, i) => (
          <button key={s} type="button" className={"orbit-dot" + (i === active ? " on" : "")} onClick={() => jump(i)}
            aria-label={`Go to ${s}`} aria-current={i === active}>
            <span className="orbit-label">{s}</span>
          </button>
        ))}
      </nav>

      <main className="track">
        <section className="panel hero">
          <div className="hero-copy">
            <p className="kicker reveal">{hero.kicker}</p>
            <h1 className="title"><Split text={hero.title} /></h1>
            <p className="lede reveal">{hero.lede}</p>
            <p className="hint reveal">Click the astronaut. Then scroll to launch.</p>
          </div>
          <div className="scroll-cue" aria-hidden="true"><span /></div>
        </section>

        <section className="panel left">
          <div className="card">
            <p className="kicker reveal">Mission log</p>
            <h2 className="title"><Split text="Where I've been" /></h2>
            {missions.map((m) => (
              <article className="mission reveal" key={m.role}>
                <p className="when">{m.when}</p>
                <h3>{m.role}</h3>
                <p className="org">{m.url ? <a href={m.url} target="_blank" rel="noopener">{m.org}</a> : m.org}</p>
                <ul>{m.notes.map((n) => <li key={n}>{n}</li>)}</ul>
              </article>
            ))}
          </div>
        </section>

        {projects.map((p, i) => (
          <section className={"panel " + (i % 2 ? "right" : "left")} key={p.name}>
            <div className="card">
              <p className="kicker reveal">Planet {i + 1} · {p.year}</p>
              <h2 className="title big"><Split text={p.name} /></h2>
              <p className="sub reveal">{p.sub}</p>
              <p className="reveal">{p.text}</p>
              <ul className="tags reveal">{p.tags.map((t) => <li key={t}>{t}</li>)}</ul>
              <a className="cta reveal" href={p.link.href} target="_blank" rel="noopener">{p.link.label} ↗</a>
            </div>
          </section>
        ))}

        <section className="panel center">
          <div className="card wide">
            <p className="kicker reveal">Asteroid belt</p>
            <h2 className="title"><Split text="Stuff I work with" /></h2>
            <ul className="skills-cloud">
              {skills.map((s, i) => (
                <li className="skill" key={s} style={{ "--h": (i * 37) % 360 }}
                  onPointerEnter={() => blip(400 + i * 40)}>{s}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="panel center contact">
          <div className="card wide">
            <p className="kicker reveal">Ground control</p>
            <h2 className="title big"><Split text="Let's build something" /></h2>
            <p className="reveal">Open to entry-level software engineering roles. Email is the fastest way to reach me.</p>
            <div className="cta-row reveal">
              <a className="cta solid" href={links.email}>Email me</a>
              <a className="cta" href={links.linkedin} target="_blank" rel="noopener">LinkedIn</a>
              <a className="cta" href={links.github} target="_blank" rel="noopener">GitHub</a>
              <a className="cta" href={links.resume} target="_blank" rel="noopener">Resume</a>
            </div>
          </div>
        </section>
      </main>
      <div className="warp" aria-hidden="true" />
    </>
  );
}
