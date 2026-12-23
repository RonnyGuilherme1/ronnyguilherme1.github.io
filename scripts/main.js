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

  let pinned = false; // percurso na horizontal (telas grandes)
  let staged = false; // projetos no palco fixo
  let travel = 0;

  function layout() {
    const motion = !calm.matches;
    pinned = motion && roomy.matches;
    root.classList.toggle("motion", motion);
    staged = motion && Boolean(screens) && innerHeight >= 600;
    root.classList.toggle("staged", staged);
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
    }
    if (staged) layoutStage();
    else {
      cards.forEach((c, i) => {
        c.style.cssText = `--own: ${c.dataset.tint}`;
        [names[i], ...copies[i]].forEach((el) => (el.style.cssText = ""));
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

  // Contato: os canais ficam sobre um anel de partículas
  const contact = $(".contact");
  const ways = $$(".ways li");
  const sizes = ways.map(() => 1);
  let active = -1;
  ways.forEach((li, i) => {
    ["pointerenter", "focusin"].forEach((type) => li.addEventListener(type, () => (active = i)));
    ["pointerleave", "focusout"].forEach((type) => li.addEventListener(type, () => (active = -1)));
  });

  // Frase que troca letra por letra
  const topics = $$(".talk-words b");
  topics.forEach((b) => {
    b.replaceChildren(
      ...[...b.textContent].map((letter, i) => {
        const span = document.createElement("span");
        span.textContent = letter;
        span.style.setProperty("--n", i);
        return span;
      })
    );
  });
  let topic = 0;
  setInterval(() => {
    if (calm.matches || contact.getBoundingClientRect().top > innerHeight * 0.5) return;
    topics.forEach((b) => b.classList.remove("was-on"));
    topics[topic].classList.replace("is-on", "was-on");
    topic = (topic + 1) % topics.length;
    topics[topic].classList.add("is-on");
  }, 2800);

  const copy = $(".copy");
  const copyLabel = copy.querySelector("em");
  let copyTimer;
  copy.addEventListener("click", async () => {
    let done = true;
    try {
      await navigator.clipboard.writeText(copy.dataset.copy);
    } catch {
      done = false; // sem permissão para copiar: abre o e-mail
      location.href = `mailto:${copy.dataset.copy}`;
    }
    if (!done) return;
    copyLabel.textContent = "Copiado";
    $("#copiado").textContent = "E-mail copiado";
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => {
      copyLabel.textContent = "Copiar";
      $("#copiado").textContent = "";
    }, 2200);
  });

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
  const state = { from: "logo", to: "logo", mix: 0, intro: 0, shift: 0, alpha: 1, pointer: 0, mouse: eased, tint, time: 0, mid: 0, kick: 0, ring: [1, 0.5, 0, 0], pull: [-1.57, 0] };
  const ALPHA = { logo: 1, ribbon: 0.6, floor: 0.75, lanes: 1, ring: 1 };

  function animateWords() {
    const p = progress(now) * 1.25;
    words.forEach((w, i) => {
      const at = i / words.length;
      w.style.setProperty("--lit", (0.14 + 0.86 * clamp((p - at) * 9)).toFixed(3));
    });
  }

  // ---- Projetos: telas que se desfazem e se remontam ----
  const stage = document.createElement("canvas");
  stage.className = "stage";
  stage.setAttribute("aria-hidden", "true");
  $(".projects-stick").prepend(stage);
  const screens = calm.matches ? null : window.createScreens(stage);
  const shots = cards.map((card) => [...card.querySelectorAll(".screen img")]);
  const names = cards.map((card) => card.querySelector("h3"));
  const copies = cards.map((card) => [...card.querySelectorAll(".project-text > :not(h3)")]);
  const PHONE = 420 / 909;
  let images = cards.map(() => []);
  let imageWidth = 0;
  let frameBox = { w: 1, h: 1, y: 0 };

  function layoutStage() {
    const tall = stage.clientHeight || innerHeight;
    const text = Math.min(...cards.map((c) => c.querySelector(".project-text").offsetTop));
    const wide = innerWidth >= 900;
    const top = wide ? 84 : 78;
    // o nome fica por cima da parte de baixo da tela
    const room = (text - top) * (wide ? (tall < 760 ? 1.38 : 1.2) : 1.04);
    const h = Math.min(room, (innerWidth * (wide ? 0.66 : 0.9)) / 1.6);
    const half = tall / 2;
    const y = wide ? top + h / 2 : top + Math.max(h, room) / 2;
    frameBox = { w: (h * 1.6) / half, h: h / half, y: (half - y) / half };

    const width = Math.min(1600, h * 1.6 * Math.min(devicePixelRatio || 1, 2) * 1.1);
    if (Math.abs(width - imageWidth) < 40) return;
    imageWidth = width;
    shots.forEach((pair, i) =>
      pair.forEach(async (img, j) => {
        img.loading = "eager";
        await img.decode().catch(() => {});
        images[i][j] = screens.load(img, j ? width * 0.3 : width, j ? PHONE : 1.6);
      })
    );
  }

  let speed = 0;
  let lastScroll = scrollY;

  function animateProjects() {
    const n = cards.length;
    const box = projects.getBoundingClientRect();
    if (box.top > innerHeight || box.bottom < 0) return HOME;
    const raw = progress(projects) * n;
    const index = Math.min(n - 1, Math.floor(raw));
    const last = index === n - 1;
    const part = Math.min(1, raw - index);
    const leave = last ? 0 : clamp((part - 0.5) / 0.44);
    const arrive = last ? 1 : 1 - clamp((part - 0.56) / 0.44);

    // nomes: a própria letra estica e comprime (fonte variável)
    cards.forEach((card, i) => {
      const here = i === index ? 1 - clamp(leave / 0.62) : i === index + 1 ? clamp((1 - arrive - 0.34) / 0.6) : 0;
      card.style.visibility = here > 0.01 ? "visible" : "hidden";
      if (here <= 0.01) return;
      const k = smooth(here);
      const going = i === index;
      const name = names[i];
      name.style.fontStretch = `${62 + 63 * k}%`;
      name.style.fontWeight = Math.round(260 + 340 * k);
      name.style.opacity = clamp(k * 1.5);
      name.style.filter = k > 0.98 ? "none" : `blur(${((1 - k) * 14).toFixed(1)}px)`;
      name.style.transform = `translate3d(${(going ? -1 : 1) * (1 - k) * 9}vw, 0, 0)`;
      copies[i].forEach((el, j) => {
        const own = smooth(clamp(here * 1.6 - (j / copies[i].length) * 0.6));
        el.style.opacity = own;
        el.style.transform = `translate3d(0, ${(going ? -1 : 1) * (1 - own) * 26}px, 0)`;
      });
    });

    const enter = smooth(clamp(1.1 - box.top / innerHeight));
    const small = innerWidth < 900;
    const aspect = innerWidth / innerHeight;
    const place = (i, open, side) => {
      // a câmera não para: gira e se aproxima durante todo o projeto
      const along = i === index ? (last ? part * 0.6 : part) : part - 1;
      const sway = Math.sin(state.time * 0.5) * 0.02;
      const turn = [
        0.05 + eased[1] * -0.07 + (1 - enter) * 0.9 + Math.cos(state.time * 0.4) * 0.012,
        (along - 0.28) * (small ? 0.42 : 0.62) + eased[0] * 0.14 + sway,
      ];
      const depth = -0.16 + along * 0.42 - (1 - enter) * 1.6;
      const shared = {
        turn, open, side,
        tint: tints[i],
        time: state.time,
        bend: speed,
        hover: state.pointer,
        mouse: [eased[0] * aspect, eased[1] - frameBox.y],
      };
      const [main, phone] = images[i];
      if (main) screens.draw(main, { ...shared, size: [frameBox.w, frameBox.h], place: [0, frameBox.y, depth], round: 0.02, erode: 1 });
      if (phone) {
        const h = frameBox.h * 0.74;
        const x = frameBox.w * (small ? 0.36 : 0.46);
        const lag = [turn[0], turn[1] * 1.5 - 0.16];
        // acompanha a tela principal, um pouco à frente
        const px = x * Math.cos(turn[1]);
        const pz = -x * Math.sin(turn[1]) * -1;
        screens.draw(phone, {
          ...shared,
          turn: lag,
          mouse: [shared.mouse[0] - px, shared.mouse[1] + frameBox.h * 0.08],
          size: [h * PHONE, h],
          place: [px, frameBox.y - frameBox.h * 0.08, depth + 0.22 - pz * 0.4],
          round: 0.045,
          erode: 0.35,
        });
      }
    };
    screens.begin();
    if (arrive < 1) place(index + 1, arrive, 1);
    if (leave < 1) place(index, leave, -1);

    state.kick = Math.sin(Math.PI * leave) * 0.8;
    const current = !last && part > 0.74 ? index + 1 : index;
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-current", i === current);
      tab.style.setProperty("--fill", clamp(raw - i).toFixed(3));
    });
    return tints[current];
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

  // Desenha o anel e apoia cada contato nele, com a mesma conta do shader
  function animateContact() {
    const box = contact.getBoundingClientRect();
    if (box.top > innerHeight) return;
    const half = innerHeight / 2;
    const aspect = innerWidth / innerHeight;
    const tall = aspect < 1;
    const rx = tall ? Math.max(0.62, aspect * 1.12) : Math.min(aspect * 0.74, 1.3);
    const ry = Math.max(tall ? 0.46 : 0.56, 165 / half) + eased[1] * 0.05;
    const center = 0.06 + 1 - (box.top + box.height / 2) / half;
    const roll = -0.05 + eased[0] * 0.06 + Math.sin(state.time * 0.35) * 0.012;
    state.ring = [rx, ry, center, roll];

    const enter = smooth(clamp((state.mix - 0.45) / 0.55));
    const step = Math.min(innerWidth * 0.232, 196) / half;
    ways.forEach((li, i) => {
      const goal = active === i ? 1.28 : active >= 0 ? 0.92 : 1;
      sizes[i] += (goal - sizes[i]) * 0.14;
      const rest = -Math.acos(clamp(((i - 1.5) * step) / rx, -1, 1));
      // chegam correndo pelo anel, um atrás do outro
      const a = rest - (1 - enter) * (1.5 + i * 0.25);
      const x = Math.cos(a) * rx;
      const y = Math.sin(a) * ry + x * roll + 0.06 + Math.sin(state.time * 0.9 + i * 1.7) * 0.008;
      li.style.transform = `translate3d(${(x * half).toFixed(1)}px, ${(-y * half).toFixed(1)}px, 0) scale(${sizes[i].toFixed(3)})`;
      li.style.opacity = enter;
      if (active === i) state.pull[0] = a;
    });
    state.pull[1] += ((active >= 0 ? 1 : 0) - state.pull[1]) * 0.08;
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
    state.kick = 0;
    const inside = projects.getBoundingClientRect();
    speed += (clamp((scrollY - lastScroll) / 90, -1, 1) - speed) * 0.09;
    lastScroll = scrollY;
    let goal = staged ? animateProjects() : HOME;
    if (!goal || inside.top > innerHeight * 0.5 || inside.bottom < innerHeight * 0.4) goal = HOME;
    goal.forEach((v, i) => (tint[i] += (v - tint[i]) * 0.06));
    root.style.setProperty("--tint", tint.map(Math.round).join(", "));
    if (pinned) animateJourney();
    pickShape();
    animateContact();
    if (draw) draw(state);
  }
  requestAnimationFrame(frame);
})();
