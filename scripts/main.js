(async function () {
  const root = document.documentElement;
  const $ = (q) => document.querySelector(q);
  const $$ = (q) => [...document.querySelectorAll(q)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v) => v * v * (3 - 2 * v);

  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const roomy = matchMedia("(min-width: 900px) and (min-height: 640px)");

  const nav = $(".nav");
  const now = $(".now");
  const projects = $(".projects");
  const journey = $(".journey");
  const track = $(".track");
  const items = [...track.children];
  const cards = $$(".project");
  const tabs = $$(".projects-index button");
  const sections = $$("[data-shape]");
  const tints = cards.map((c) => c.dataset.tint.split(",").map(Number));
  const HOME = [77, 134, 255];

  cards.forEach((c) => c.style.setProperty("--own", c.dataset.tint));

  // Separa o texto em palavras para acender uma a uma
  const text = $("[data-words]");
  const words = text.textContent.trim().split(/\s+/).map((w) => {
    const span = document.createElement("span");
    span.className = "word";
    span.textContent = w;
    return span;
  });
  text.replaceChildren(...words.flatMap((w) => [w, " "]));

  let pinned = false;
  let travel = 0;

  function layout() {
    const motion = !calm.matches;
    pinned = motion && roomy.matches;
    root.classList.toggle("motion", motion);
    root.classList.toggle("pinned", pinned);
    root.classList.toggle("short", innerHeight < 800);
    state.mid = innerHeight < 800 ? -0.2 : 0;
    journey.classList.toggle("is-wide", pinned);
    if (pinned) {
      travel = track.scrollWidth - innerWidth;
      journey.style.height = travel + innerHeight + "px";
    } else {
      journey.style.height = "";
      track.style.transform = "";
      items.forEach((i) => i.classList.add("lit"));
      cards.forEach((c) => {
        c.style.cssText = `--own: ${c.dataset.tint}`;
        c.querySelector(".project-text").style.cssText = "";
        c.querySelector(".screen").style.cssText = "";
      });
    }
    if (!motion) words.forEach((w) => w.style.removeProperty("--lit"));
  }

  // Quanto da seção fixa já rolou, de 0 a 1
  const progress = (el) => {
    const r = el.getBoundingClientRect();
    return clamp(-r.top / Math.max(1, r.height - innerHeight));
  };

  tabs.forEach((tab, i) =>
    tab.addEventListener("click", () => {
      const top = projects.getBoundingClientRect().top + scrollY;
      const room = projects.offsetHeight - innerHeight;
      scrollTo({ top: top + (room * (i + 0.5)) / cards.length, behavior: "smooth" });
    })
  );

  const seen = new IntersectionObserver(
    (list) =>
      list.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add("seen");
        seen.unobserve(e.target);
      }),
    { rootMargin: "0px 0px -12% 0px" }
  );
  $$(".services li").forEach((li) => seen.observe(li));

  // Mapa: cada área ligada ao centro por um cabo com luz
  const map = $(".map");
  const areas = [...map.querySelectorAll("button")];
  const svg = map.querySelector("svg");
  const wires = areas.map((button, i) => {
    const x = parseFloat(button.style.getPropertyValue("--x"));
    const y = parseFloat(button.style.getPropertyValue("--y"));
    return ["", "pulse"].map((kind) => {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", `M50 50 C ${50 + (x - 50) * 0.75} 50, ${x} ${50 + (y - 50) * 0.35}, ${x} ${y}`);
      path.setAttribute("pathLength", "1");
      if (kind) path.classList.add(kind);
      path.style.setProperty("--wait", `${i * -0.7}s`);
      svg.append(path);
      return path;
    });
  });
  let area = 0;
  let chosen = false;
  let mapVisible = false;
  function showArea(n) {
    area = n;
    areas.forEach((button, i) => {
      button.setAttribute("aria-pressed", i === n);
      wires[i].forEach((w) => w.classList.toggle("is-on", i === n));
      document.getElementById(button.dataset.topic).classList.toggle("is-on", i === n);
    });
  }
  showArea(0);
  areas.forEach((button, i) =>
    button.addEventListener("click", () => {
      chosen = true;
      showArea(i);
    })
  );
  new IntersectionObserver((e) => (mapVisible = e[0].isIntersecting), { threshold: 0.4 }).observe(map);
  // passa sozinho até a pessoa escolher uma área
  setInterval(() => {
    if (!chosen && mapVisible && !calm.matches && !map.matches(":hover")) showArea((area + 1) % areas.length);
  }, 4200);

  const jobs = $(".jobs ol");
  const jobItems = [...jobs.children];
  function animateJobs() {
    const r = jobs.getBoundingClientRect();
    const line = innerHeight * 0.68;
    jobs.style.setProperty("--done", clamp((line - r.top) / r.height).toFixed(4));
    jobItems.forEach((li) => li.classList.toggle("lit", li.getBoundingClientRect().top < line));
  }

  const mouse = [0, 0];
  const eased = [0, 0];
  let pointer = 0;
  if (matchMedia("(hover: hover)").matches) {
    addEventListener("pointermove", (e) => {
      mouse[0] = (e.clientX / innerWidth) * 2 - 1;
      mouse[1] = 1 - (e.clientY / innerHeight) * 2;
      pointer = 1;
    });
    root.addEventListener("pointerleave", () => (pointer = 0));
  }

  const tint = [...HOME];
  const state = { from: "logo", to: "logo", mix: 0, intro: 0, shift: 0, alpha: 1, pointer: 0, mouse: eased, tint, time: 0, mid: 0 };
  const ALPHA = { logo: 1, ribbon: 0.6, floor: 0.75, lanes: 1 };

  function animateWords() {
    const p = progress(now) * 1.25;
    words.forEach((w, i) => {
      const at = i / words.length;
      w.style.setProperty("--lit", (0.14 + 0.86 * clamp((p - at) * 9)).toFixed(3));
    });
  }

  function animateProjects() {
    const n = cards.length;
    const raw = progress(projects) * n;
    const index = Math.min(n - 1, Math.floor(raw));
    // cada projeto fica parado na maior parte do trecho e troca no fim
    const slide = index === n - 1 ? 0 : smooth(clamp((raw - index - 0.68) / 0.32));
    const position = index + slide;
    cards.forEach((card, i) => {
      const d = i - position;
      const near = Math.abs(d) < 0.99;
      card.style.visibility = near ? "visible" : "hidden";
      if (!near) return;
      const show = clamp(1 - Math.abs(d) * 1.7);
      const copy = card.querySelector(".project-text");
      const screen = card.querySelector(".screen");
      copy.style.opacity = show;
      copy.style.transform = `translateY(${d * 160}px)`;
      screen.style.opacity = clamp(1.25 - Math.abs(d) * 1.4);
      screen.style.transform =
        `translate3d(${d * 12}%, ${d * 72}%, ${-Math.abs(d) * 500}px) ` +
        `rotateX(${d * -48 + 5 - eased[1] * 5}deg) rotateY(${-15 + eased[0] * 9}deg) rotateZ(${d * 7}deg)`;
    });
    const current = Math.round(position);
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-current", i === current);
      tab.style.setProperty("--fill", clamp(raw - i).toFixed(3));
    });
    return tints[current];
  }

  function animateCards() {
    let best = null;
    cards.forEach((card, i) => {
      const r = card.getBoundingClientRect();
      card.querySelector(".screen").style.setProperty("--in", smooth(clamp((innerHeight - r.top) / (innerHeight * 0.6))).toFixed(3));
      if (r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.3) best = tints[i];
    });
    return best;
  }

  function animateJourney() {
    const p = progress(journey);
    track.style.transform = `translate3d(${-p * travel}px, 0, 0)`;
    items.forEach((li) => li.classList.toggle("lit", li.getBoundingClientRect().left < innerWidth * 0.8));
    state.shift = (p * travel) / (innerWidth * 1.1);
  }

  // Descobre entre quais seções a tela está e quanto já passou
  function pickShape() {
    let i = 0;
    sections.forEach((s, n) => {
      if (s.getBoundingClientRect().top < innerHeight) i = n;
    });
    const name = (n) => {
      const shape = sections[n].dataset.shape;
      return shape === "lanes" && !pinned ? "ribbon" : shape;
    };
    const top = sections[i].getBoundingClientRect().top;
    state.to = name(i);
    state.from = name(Math.max(0, i - 1));
    state.mix = i === 0 ? 1 : clamp((innerHeight - top) / (innerHeight * 0.95));
    const quiet = pinned ? 1 : 0.6;
    const level = (n) => (sections[n].dataset.alpha ? +sections[n].dataset.alpha : ALPHA[name(n)]) * (n === 0 || n === sections.length - 1 ? 1 : quiet);
    state.alpha = level(Math.max(0, i - 1)) * (1 - state.mix) + level(i) * state.mix;
  }

  layout();
  addEventListener("resize", layout);
  calm.addEventListener("change", () => location.reload());
  document.fonts.ready.then(layout);

  const canvas = $("#field");
  let draw = null;
  try {
    draw = await window.createField(canvas, $('link[rel="icon"]').href);
  } catch (error) {
    console.warn("Fundo animado indisponível:", error);
  }

  if (calm.matches) {
    // Sem movimento: o logo aparece parado só no topo
    jobItems.forEach((li) => li.classList.add("lit"));
    canvas.style.position = "absolute";
    canvas.style.height = "100vh";
    state.mix = state.intro = 1;
    if (draw) draw(state);
    return;
  }

  const start = performance.now();
  function frame(t) {
    requestAnimationFrame(frame);
    state.time = (t - start) / 1000;
    state.intro = clamp(state.time / 2.4);
    eased[0] += (mouse[0] - eased[0]) * 0.07;
    eased[1] += (mouse[1] - eased[1]) * 0.07;
    state.pointer += (pointer - state.pointer) * 0.06;

    nav.classList.toggle("past-hero", scrollY > innerHeight * 0.45);
    animateWords();
    animateJobs();
    const inside = projects.getBoundingClientRect();
    let goal = pinned ? animateProjects() : animateCards();
    if (!goal || inside.top > innerHeight * 0.5 || inside.bottom < innerHeight * 0.4) goal = HOME;
    goal.forEach((v, i) => (tint[i] += (v - tint[i]) * 0.06));
    root.style.setProperty("--tint", tint.map(Math.round).join(", "));
    if (pinned) animateJourney();
    pickShape();
    if (draw) draw(state);
  }
  requestAnimationFrame(frame);
})();
