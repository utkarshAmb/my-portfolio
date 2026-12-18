(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

  /* ---------- Theme (toggle squash lives in CSS) ---------- */
  const root = document.documentElement;
  const toggle = $("#theme-toggle");
  const metaTheme = $('meta[name="theme-color"]');

  function applyTheme(theme, persist) {
    root.dataset.theme = theme;
    toggle.setAttribute("aria-checked", String(theme === "dark"));
    if (metaTheme) metaTheme.setAttribute("content", theme === "dark" ? "#0A1411" : "#EDF2EE");
    if (persist) {
      try { localStorage.setItem("theme", theme); } catch (e) { /* storage unavailable */ }
    }
  }
  applyTheme(root.dataset.theme === "dark" ? "dark" : "light", false);
  toggle.addEventListener("click", () =>
    applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true)
  );

  /* ---------- Tap pill glide ---------- */
  function glide(container, activeEl) {
    const pill = $(".pill", container);
    const items = $$(".item", container);
    let current = activeEl || items[0];

    function place() {
      if (!current || !current.offsetWidth) return;
      pill.style.setProperty("--x", current.offsetLeft + "px");
      pill.style.setProperty("--w", current.offsetWidth + "px");
    }
    function set(el) {
      current = el;
      items.forEach((i) => (i.dataset.active = String(i === el)));
      place();
    }

    set(current);
    requestAnimationFrame(() => requestAnimationFrame(() => pill.classList.add("ready")));
    if ("ResizeObserver" in window) new ResizeObserver(place).observe(container);
    addEventListener("resize", place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);

    return { set, items };
  }

  /* Nav tabs with scroll spy */
  const tabs = $("#tabs");
  const nav = glide(tabs, $(".item", tabs));
  const tabBySection = new Map(nav.items.map((a) => [a.getAttribute("href").slice(1), a]));
  let spyLock = 0;

  nav.items.forEach((a) =>
    a.addEventListener("click", () => {
      spyLock = Date.now() + 900;
      nav.set(a);
    })
  );

  /* Active tab = last section whose top has passed 45% of the viewport.
     The contact section has no tab, so it falls back to Education. */
  const sections = $$("[data-section]");
  const lastTab = tabBySection.get("education");
  let spyTab = null;
  let spyRaf = 0;

  function spyUpdate() {
    spyRaf = 0;
    if (Date.now() < spyLock) return;
    const line = innerHeight * 0.45;
    let current = sections[0];
    sections.forEach((s) => { if (s.getBoundingClientRect().top <= line) current = s; });
    const tab = tabBySection.get(current.id) || lastTab;
    if (tab !== spyTab) { spyTab = tab; nav.set(tab); }
  }
  addEventListener("scroll", () => { if (!spyRaf) spyRaf = requestAnimationFrame(spyUpdate); }, { passive: true });
  spyUpdate();

  /* Skill filter */
  const filter = $("#skill-filter");
  const chips = $$(".chip");
  const status = $("#skills-status");
  const skills = glide(filter, $('[data-filter="all"]', filter));

  skills.items.forEach((btn) =>
    btn.addEventListener("click", () => {
      const f = btn.dataset.filter;
      skills.set(btn);
      skills.items.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      let shown = 0;
      chips.forEach((chip) => {
        const match = f === "all" || chip.dataset.groups.split(" ").includes(f);
        chip.dataset.dim = String(!match);
        if (match) shown++;
      });
      status.textContent = f === "all" ? "Showing all skills" : `Highlighting ${shown} ${f} skills`;
    })
  );

  /* ---------- Origin-aware menus ---------- */
  const menus = [];

  function initMenu(wrap) {
    const trigger = $("[aria-haspopup]", wrap);
    const panel = $(".menu", wrap);
    const items = $$('[role="menuitem"]', panel);

    function setOrigin() {
      const ox = trigger.offsetLeft + trigger.offsetWidth / 2 - panel.offsetLeft;
      const oy = trigger.offsetTop + trigger.offsetHeight / 2 - panel.offsetTop;
      panel.style.setProperty("--ox", ox + "px");
      panel.style.setProperty("--oy", oy + "px");
    }
    function isOpen() { return panel.classList.contains("is-open"); }
    function open(focusFirst) {
      menus.forEach((m) => m !== api && m.close());
      setOrigin();
      panel.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      if (trigger.classList.contains("burger")) trigger.setAttribute("aria-label", "Close menu");
      if (focusFirst) items[0].focus();
    }
    function close(returnFocus) {
      if (!isOpen()) return;
      panel.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");
      if (trigger.classList.contains("burger")) trigger.setAttribute("aria-label", "Open menu");
      if (returnFocus) trigger.focus();
    }

    trigger.addEventListener("click", (e) => {
      if (isOpen()) close();
      else open(e.detail === 0); /* detail 0 means keyboard activation */
    });
    trigger.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") { e.preventDefault(); open(true); }
    });
    panel.addEventListener("keydown", (e) => {
      const i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === "Home") { e.preventDefault(); items[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); items[items.length - 1].focus(); }
      else if (e.key === "Escape") { e.preventDefault(); close(true); }
    });
    items.forEach((a) => a.addEventListener("click", () => close()));
    wrap.addEventListener("focusout", (e) => {
      if (e.relatedTarget && !wrap.contains(e.relatedTarget)) close();
    });
    addEventListener("resize", () => { if (isOpen()) setOrigin(); });

    const api = { wrap, close };
    menus.push(api);
  }

  $$(".menu-wrap").forEach(initMenu);
  document.addEventListener("pointerdown", (e) => {
    menus.forEach((m) => { if (!m.wrap.contains(e.target)) m.close(); });
  });
  addEventListener("keydown", (e) => { if (e.key === "Escape") menus.forEach((m) => m.close()); });

  /* ---------- Magnetic buttons ---------- */
  const mags = $$(".magnetic");
  if (finePointer.matches && !reduceMotion.matches && mags.length) {
    const PAD = 72;      /* pull starts this far outside the button */
    const PULL = 0.3;    /* how much of the cursor offset the button follows */
    const LIMIT = 16;    /* max px the button travels */
    let raf = 0;
    let last = null;

    const clamp = (v) => Math.max(-LIMIT, Math.min(LIMIT, v));
    const reset = (el) => {
      el.classList.remove("is-magnet");
      el.style.setProperty("--mx", "0px"); el.style.setProperty("--my", "0px");
      el.style.setProperty("--ix", "0px"); el.style.setProperty("--iy", "0px");
      el._mx = 0; el._my = 0;
    };

    function update() {
      raf = 0;
      mags.forEach((el) => {
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2 - (el._mx || 0);
        const cy = r.top + r.height / 2 - (el._my || 0);
        const dx = last.clientX - cx;
        const dy = last.clientY - cy;
        const near = Math.abs(dx) < r.width / 2 + PAD && Math.abs(dy) < r.height / 2 + PAD;
        if (near) {
          const mx = clamp(dx * PULL), my = clamp(dy * PULL);
          el._mx = mx; el._my = my;
          el.classList.add("is-magnet");
          el.style.setProperty("--mx", mx.toFixed(1) + "px");
          el.style.setProperty("--my", my.toFixed(1) + "px");
          el.style.setProperty("--ix", (mx * 0.4).toFixed(1) + "px");
          el.style.setProperty("--iy", (my * 0.4).toFixed(1) + "px");
        } else if (el.classList.contains("is-magnet")) {
          reset(el);
        }
      });
    }

    addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      last = e;
      if (!raf) raf = requestAnimationFrame(update);
    }, { passive: true });
    document.addEventListener("pointerleave", () => mags.forEach(reset));
  }

  /* ---------- Easter egg ---------- */
  const egg = $("#egg");
  const hint = $("#egg-hint");
  const portrait = $(".portrait");
  let found = false;
  try { found = localStorage.getItem("egg-found") === "1"; } catch (e) { /* storage unavailable */ }

  /* Arrived back from the space page: clean the URL. */
  if (location.search.includes("from=space")) history.replaceState(null, "", location.pathname + location.hash);

  /* Dotted arrow: draws in, the portrait squishes, it erases, repeats. */
  /* Visitors who already found it get a different nudge instead of no arrow. */
  if (found) $(".egg-label", hint).textContent = "go again?";
  if (!reduceMotion.matches) {
    let timers = [];
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const cycle = () => {
      hint.classList.remove("hide");
      hint.classList.add("show");
      timers.push(setTimeout(() => {
        portrait.classList.remove("squish"); void portrait.offsetWidth; portrait.classList.add("squish");
      }, 900));
      timers.push(setTimeout(() => { hint.classList.remove("show"); hint.classList.add("hide"); }, 3400));
      timers.push(setTimeout(() => { hint.classList.remove("hide"); }, 4100));
      timers.push(setTimeout(cycle, 7500));
    };
    timers.push(setTimeout(cycle, 2600));
    egg.addEventListener("pointerenter", () => { clear(); hint.classList.remove("show"); hint.classList.add("hide"); });
    egg.addEventListener("pointerleave", () => { timers.push(setTimeout(cycle, 2000)); });
  }

  /* Draw an image into a box like object-fit: cover with a vertical focus point. */
  function drawCover(ctx, image, w, h, focusY) {
    const ir = image.naturalWidth / image.naturalHeight;
    const br = w / h;
    let sw = image.naturalWidth, sh = image.naturalHeight, sx = 0, sy = 0;
    if (ir > br) { sw = sh * br; sx = (image.naturalWidth - sw) / 2; }
    else { sh = sw / br; sy = (image.naturalHeight - sh) * focusY; }
    ctx.drawImage(image, sx, sy, sw, sh, 0, 0, w, h);
  }

  /* Draw `image` into ctx at a pixel size of `cell` CSS px. */
  function pixelate(ctx, tiny, image, w, h, cell, focusY, dpr) {
    const tw = Math.max(1, Math.round(w / cell)), th = Math.max(1, Math.round(h / cell));
    tiny.width = tw; tiny.height = th;
    drawCover(tiny.getContext("2d"), image, tw, th, focusY);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(tiny, 0, 0, tw, th, 0, 0, w * dpr, h * dpr);
  }

  const loadImg = (src) => new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i); i.onerror = () => res(null);
    i.src = src;
  });

  let launching = false;
  async function launch(href) {
    if (launching) return;
    launching = true;
    try { localStorage.setItem("egg-found", "1"); } catch (e) { /* storage unavailable */ }
    if (reduceMotion.matches) { location.href = href; return; }

    const photo = $("img", egg);
    photo.style.transform = "none";
    const r = photo.getBoundingClientRect();
    const avatar = await loadImg("./title_icon2.png");
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const cv = document.createElement("canvas");
    cv.className = "egg-canvas";
    Object.assign(cv.style, { left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    const ctx = cv.getContext("2d");
    const tiny = document.createElement("canvas");
    document.body.appendChild(cv);
    photo.style.visibility = "hidden";

    const warp = document.createElement("div");
    warp.className = "egg-warp";
    warp.style.setProperty("--cx", r.left + r.width / 2 + "px");
    warp.style.setProperty("--cy", r.top + r.height / 2 + "px");
    document.body.appendChild(warp);

    const start = performance.now();
    const A = 520, B = 420; /* pixelate the photo, then morph into the avatar */
    /* The avatar is a ~21-pixel-tall image: match its grid so the cubes land crisp. */
    const maxCell = r.height / 21.45;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    let warped = false;

    (function frame(now) {
      const t = now - start;
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (t < A) {
        pixelate(ctx, tiny, photo, r.width, r.height, 1 + ease(t / A) * (maxCell - 1), 0.18, dpr);
      } else {
        const k = Math.min(1, (t - A) / B);
        pixelate(ctx, tiny, photo, r.width, r.height, maxCell, 0.18, dpr);
        if (avatar) {
          ctx.globalAlpha = k;
          pixelate(ctx, tiny, avatar, r.width, r.height, maxCell, 0.5, dpr);
          ctx.globalAlpha = 1;
        }
        const s = 1 + Math.sin(k * Math.PI) * 0.08;
        cv.style.transform = `scale(${s}, ${2 - s})`;
      }
      if (t > A + B - 120 && !warped) {
        warped = true;
        requestAnimationFrame(() => warp.classList.add("go"));
        setTimeout(() => { location.href = href; }, 780);
      }
      if (t < A + B + 900) requestAnimationFrame(frame);
    })(start);
  }

  egg.addEventListener("click", (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    launch(egg.href);
  });

  /* Coming back with the browser's back button restores this page from cache: clean up. */
  addEventListener("pageshow", (e) => {
    if (!e.persisted) return;
    $$(".egg-canvas, .egg-warp").forEach((n) => n.remove());
    const photo = $("img", egg);
    photo.style.visibility = ""; photo.style.transform = "";
    launching = false;
  });

  /* ---------- Coursework disclosure ---------- */
  $$(".course-btn").forEach((btn) => {
    const panel = document.getElementById(btn.getAttribute("aria-controls"));
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!open));
      panel.dataset.open = String(!open);
    });
  });
})();
