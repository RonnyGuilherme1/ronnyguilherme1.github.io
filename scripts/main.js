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
      layoutDeck();
      travel = track.scrollWidth - innerWidth;
      journey.style.height = travel + innerHeight + "px";
    } else {
      journey.style.height = "";
      track.style.transform = "";
      items.forEach((i) => i.classList.add("lit"));
      cards.forEach((c) => {
        c.style.cssText = `--own: ${c.dataset.tint}`;
        c.querySelectorAll(".project-text > *, .roll > span").forEach((el) => (el.style.cssText = ""));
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
  const state = { from: "logo", to: "logo", mix: 0, intro: 0, shift: 0, alpha: 1, pointer: 0, mouse: eased, tint, time: 0, mid: 0, kick: 0 };
  const ALPHA = { logo: 1, ribbon: 0.6, floor: 0.75, lanes: 1 };

  function animateWords() {
    const p = progress(now) * 1.25;
    words.forEach((w, i) => {
      const at = i / words.length;
      w.style.setProperty("--lit", (0.14 + 0.86 * clamp((p - at) * 9)).toFixed(3));
    });
  }

  // ---- Projetos: palco com a tela em lâminas de quatro faces ----
  const SLATS = 9;
  const title = cards.map((card) => {
    // cada letra do nome rola sozinha
    const h3 = card.querySelector("h3");
    const name = h3.textContent.trim();
    const letters = [];
    h3.setAttribute("aria-label", name);
    h3.replaceChildren(
      ...name.split(" ").map((word) => {
        const box = document.createElement("span");
        box.className = "roll";
        box.setAttribute("aria-hidden", "true");
        [...word].forEach((char) => {
          const letter = document.createElement("span");
          letter.textContent = char;
          letters.push(letter);
          box.append(letter);
        });
        return box;
      })
    );
    return letters;
  });
  const copies = cards.map((card) => [...card.querySelectorAll(".project-text > :not(h3)")]);
  const shots = cards.map((card) => card.querySelector(".screen img"));

  const view = document.createElement("div");
  view.className = "deck-view";
  view.setAttribute("aria-hidden", "true");
  view.innerHTML = '<div class="deck"><div class="deck-flat"></div></div>';
  const deck = view.firstChild;
  const flat = deck.firstChild;
  const slats = Array.from({ length: SLATS }, () => {
    const slat = document.createElement("div");
    slat.className = "slat";
    cards.forEach(() => slat.append(document.createElement("i")));
    deck.append(slat);
    return slat;
  });
  const phones = cards.map((card) => {
    const phone = card.querySelector(".screen-phone");
    if (!phone) return null;
    const copy = phone.cloneNode();
    copy.alt = "";
    copy.className = "deck-phone";
    deck.append(copy);
    return copy;
  });
  $(".projects-stick").insertBefore(view, $(".projects-index"));

  let slatWidth = 0;
  let shown = -1;
  const cover = (img, w, h) => {
    const ratio = img.getAttribute("width") / img.getAttribute("height");
    const width = Math.max(w, h * ratio);
    return [`url("${img.src}")`, `${width}px ${width / ratio}px`];
  };

  function layoutDeck() {
    const box = shots[0].parentElement;
    const w = Math.floor(box.offsetWidth / SLATS) * SLATS;
    const h = Math.round(w / 1.6);
    slatWidth = w / SLATS;
    shown = -1;
    deck.style.cssText = `left:${box.offsetLeft}px; top:${box.offsetTop + (box.offsetHeight - h) / 2}px; width:${w}px; height:${h}px`;
    slats.forEach((slat, i) => {
      slat.style.left = `${i * slatWidth}px`;
      slat.style.width = `${slatWidth + 0.7}px`;
      [...slat.children].forEach((face, k) => {
        const [image, size] = cover(shots[k], w, h);
        face.style.backgroundImage = image;
        face.style.backgroundSize = size;
        face.style.backgroundPosition = `${-i * slatWidth}px 0`;
        face.style.transform = `rotateY(${k * 90}deg) translateZ(${slatWidth / 2}px)`;
      });
    });
  }

  const arc = (v) => Math.sin(Math.PI * clamp(v));

  function animateProjects() {
    const n = cards.length;
    const raw = progress(projects) * n;
    const index = Math.min(n - 1, Math.floor(raw));
    // o projeto fica parado 60% do trecho e troca no restante
    const turn = index === n - 1 ? 0 : clamp((raw - index - 0.6) / 0.4);
    const enter = smooth(clamp(1.15 - projects.getBoundingClientRect().top / innerHeight));

    cards.forEach((card, i) => {
      const leaving = i === index;
      const arriving = i === index + 1;
      // 1 = no lugar; o próximo entra quando o atual está terminando de sair
      const here = leaving ? 1 - clamp(turn / 0.4) : arriving ? clamp((turn - 0.3) / 0.55) : 0;
      card.style.visibility = here > 0 ? "visible" : "hidden";
      if (!here) return;
      const way = leaving ? -1 : 1;
      title[i].forEach((letter, j) => {
        const wait = (j / title[i].length) * 0.6;
        const k = smooth(clamp(here * 1.6 - (leaving ? 0.6 - wait : wait)));
        letter.style.transform = `translateY(${way * (1 - k) * 115}%) rotate(${way * (1 - k) * 12}deg)`;
      });
      copies[i].forEach((el, j) => {
        const k = smooth(clamp(here * 1.5 - (j / copies[i].length) * 0.5));
        el.style.opacity = k;
        el.style.transform = `translateX(${way * (1 - k) * 46}px)`;
      });
    });

    // lâminas: giram 90 graus, da esquerda para a direita
    const moving = turn > 0 && turn < 1;
    deck.classList.toggle("is-turning", moving);
    if (moving) {
      slats.forEach((slat, i) => {
        const k = smooth(clamp(turn * 1.9 - (i / (SLATS - 1)) * 0.9));
        const push = arc(k) * slatWidth * 1.5 - slatWidth / 2;
        slat.style.transform = `translateZ(${push}px) rotateY(${-90 * (index + k)}deg)`;
        slat.children[index].style.setProperty("--dark", (1 - Math.cos((k * Math.PI) / 2)).toFixed(3));
        slat.children[index + 1].style.setProperty("--dark", (1 - Math.sin((k * Math.PI) / 2)).toFixed(3));
      });
    }
    const front = turn >= 1 ? index + 1 : index;
    if (front !== shown) {
      const [image, size] = cover(shots[front], deck.offsetWidth, deck.offsetHeight);
      flat.style.backgroundImage = image;
      flat.style.backgroundSize = size;
      shown = front;
    }
    const swing = arc(turn);
    deck.style.transform =
      `translate3d(0, ${(1 - enter) * 34}%, ${-swing * 240 - (1 - enter) * 500}px) ` +
      `rotateX(${5 - eased[1] * 6 + (1 - enter) * 42}deg) rotateY(${-15 + eased[0] * 10 + swing * 24}deg)`;

    phones.forEach((phone, i) => {
      if (!phone) return;
      const k = i === index ? 1 - smooth(clamp(turn / 0.4)) : i === index + 1 ? smooth(clamp((turn - 0.58) / 0.42)) : 0;
      phone.style.opacity = clamp(k * 1.6);
      phone.style.transform = `translate3d(${(1 - k) * 130}%, ${(1 - k) * 18}%, ${40 + k * 60}px) rotateY(${(1 - k) * -110}deg)`;
    });

    state.kick = swing;
    const current = turn > 0.5 ? index + 1 : index;
    tabs.forEach((tab, i) => {
      tab.setAttribute("aria-current", i === current);
      tab.style.setProperty("--fill", clamp(raw - i).toFixed(3));
    });
    return tints[current];
  }

  // Telas pequenas: a imagem se monta em lâminas ao entrar
  const strips = cards.map((card, n) => {
    const box = document.createElement("div");
    box.className = "strips";
    box.setAttribute("aria-hidden", "true");
    const parts = Array.from({ length: 6 }, (_, i) => {
      const part = document.createElement("i");
      part.style.backgroundImage = `url("${shots[n].src}")`;
      part.style.backgroundPosition = `${i * 20}% 0`;
      box.append(part);
      return part;
    });
    shots[n].after(box);
    return parts;
  });

  function animateCards() {
    let best = null;
    cards.forEach((card, i) => {
      const r = card.getBoundingClientRect();
      if (r.top > innerHeight * 1.2 || r.bottom < -100) return;
      const k = clamp((innerHeight * 0.96 - r.top) / (innerHeight * 0.62));
      const screen = card.querySelector(".screen");
      screen.style.setProperty("--in", smooth(k).toFixed(3));
      screen.classList.toggle("is-building", k < 1);
      if (k < 1) {
        strips[i].forEach((part, j) => {
          const own = smooth(clamp(k * 1.8 - (j / 5) * 0.8));
          part.style.transform = `translateY(${(1 - own) * 40}%) rotateY(${(1 - own) * -95}deg)`;
          part.style.opacity = clamp(own * 2);
        });
      }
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
    state.kick = 0;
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
