/*
 * Campo de partículas em WebGL puro.
 * Cada partícula conhece quatro formas (logo, fita, piso e trilhas) e o
 * shader mistura a forma de origem com a de destino conforme a rolagem.
 * No contato, o próprio logo vira o símbolo de cada canal (veja createGlyphs).
 */
(function () {
  const SHAPES = { logo: 0, ribbon: 1, floor: 2, lanes: 3 };

  const VERTEX = `
    attribute vec2 aLogo, aGlyph;
    attribute vec4 aRand;
    attribute float aLane;
    uniform float uTime, uAspect, uFrom, uTo, uMix, uIntro, uDpr, uShift, uFlow, uSmall, uMid, uKick, uSwap;
    uniform vec2 uMouse;
    uniform vec3 uTint;
    varying vec3 vColor;
    varying float vAlpha;

    const vec3 BLUE = vec3(0.24, 0.48, 1.0);
    const vec3 ICE = vec3(0.90, 0.93, 1.0);
    const vec3 AI = vec3(0.62, 0.36, 1.0);

    // xyz = posição na tela, w = brilho
    vec4 shape(float id, out vec3 color) {
      float t = uTime;
      color = mix(BLUE, ICE, aLane);

      if (id < 0.5) {
        float turn = sin(t * 0.45) * 0.42 + uMouse.x * 0.35;
        float depth = (aRand.z - 0.5) * 0.22;
        float s = smoothstep(aRand.w * 0.45, aRand.w * 0.45 + 0.55, uSwap);
        vec2 p = mix(aLogo, aGlyph, s) + sin(s * 3.1416) * (aRand.yz - 0.5) * 0.9;
        float x = p.x * cos(turn) + depth * sin(turn);
        float z = -p.x * sin(turn) + depth * cos(turn);
        float k = 1.0 / (1.0 - z * 0.45);
        float fit = min(1.0, uAspect / 1.55); // janelas quadradas: letra menor
        float size = mix(0.58 * fit, 0.29, uSmall);
        vec2 at = mix(vec2(uAspect * 0.59, 0.18 + (1.0 - fit) * 0.8), vec2(0.0, 0.55), uSmall);
        vec2 q = vec2(x, p.y) * k * size + at;
        // algumas partículas orbitam soltas
        float loose = step(0.86, aRand.w);
        q += loose * vec2(cos(t * 0.3 + aRand.x * 6.28), sin(t * 0.4 + aRand.y * 6.28)) * (0.08 + aRand.z * 0.35);
        color = mix(vec3(0.22, 0.78, 1.0), vec3(0.24, 0.38, 1.0), clamp(0.5 - p.y, 0.0, 1.0));
        color = mix(color, ICE, step(0.88, aRand.x));
        return vec4(q, z + 0.35, mix(1.5, 0.6, loose));
      }

      if (id < 1.5) {
        float x = (aRand.x * 2.0 - 1.0) * (uAspect + 0.3);
        float a = x * 1.5 + t * 0.4 + aLane * 3.1416;
        float wide = 0.10 + 0.22 * pow(abs(sin(x * 0.8 + t * 0.15)), 2.0);
        float y = 0.42 * sin(a) + (aRand.y - 0.5) * wide * 2.0;
        y += 0.05 * sin(x * 6.0 + aRand.y * 9.0 + t);
        return vec4(x, y, cos(a) * 0.5, 0.35 + 0.4 * (0.5 + 0.5 * cos(a)));
      }

      if (id < 2.5) {
        float gx = (floor(aRand.x * 110.0) / 109.0 * 2.0 - 1.0) * 3.4;
        float gz = floor(aRand.y * 64.0) / 63.0;
        float move = fract(gz - t * 0.012);
        float d = 0.45 + move * 3.2;
        float h = -0.62 + 0.15 * sin(gx * 1.7 + t * 0.7) * cos(move * 9.0 - t * 0.5);
        // onda que sai do centro quando o projeto troca
        h += uKick * 0.2 * sin(length(vec2(gx - 1.0, move * 4.0 - 1.0)) * 5.0 - uKick * 5.0 - t * 5.0);
        color = mix(uTint, vec3(1.0), 0.12);
        return vec4(gx / d, h / d - 0.20, 0.0, smoothstep(1.0, 0.75, move) * (1.0 - move * 0.6) * 0.85);
      }

      float speed = 0.012 + aRand.z * 0.03;
      float x = fract(aRand.x + t * speed - uShift) * 2.0 - 1.0;
      float s = aRand.y - 0.5;
      // uma parte vira a linha da IA, que costura as duas trilhas
      if (aRand.w > 0.72) {
        float w = (x + 1.0) * uAspect + uShift * 2.0 * (uAspect + 0.1);
        float a = w * 2.6 + t * 0.25;
        color = AI;
        return vec4(x * (uAspect + 0.1), uMid + 0.20 * sin(a) + s * s * s * 0.22, cos(a) * 0.3, 1.0 - min(abs(s) * 1.6, 0.8));
      }
      float y = uMid + (0.20 - 0.40 * aLane) + s * s * s * 0.55;
      y += 0.006 * sin(x * 14.0 + t * 1.6 + aLane * 2.0);
      return vec4(x * (uAspect + 0.1), y, 0.0, 1.0 - min(abs(s) * 1.7, 0.85));
    }

    void main() {
      vec3 c1, c2;
      vec4 a = shape(uFrom, c1);
      vec4 b = shape(uTo, c2);
      float m = smoothstep(aRand.w * 0.45, aRand.w * 0.45 + 0.55, uMix);
      vec4 p = mix(a, b, m);
      vColor = mix(c1, c2, m);

      // no meio da troca as partículas se abrem
      float burst = sin(m * 3.1416);
      p.xy += burst * (aRand.yz - 0.5) * 0.55;

      // chegada: do espaço vazio até a primeira forma
      float i = smoothstep(aRand.z * 0.5, aRand.z * 0.5 + 0.5, uIntro);
      vec2 far = (aRand.xy * 2.0 - 1.0) * vec2(uAspect, 1.0) * 1.5;
      p.xy = mix(far, p.xy, i);

      // o ponteiro empurra
      vec2 mouse = vec2(uMouse.x * uAspect, uMouse.y);
      vec2 away = p.xy - mouse;
      float force = uFlow * exp(-dot(away, away) * 22.0);
      p.xy += normalize(away + 0.0001) * force * 0.13;

      gl_Position = vec4(p.x / uAspect, p.y, 0.0, 1.0);
      gl_PointSize = (1.3 + aRand.w * 1.5 + max(p.z, 0.0) * 1.6) * uDpr;
      vAlpha = p.w * i * (0.45 + 0.55 * aRand.y);
    }`;

  const FRAGMENT = `
    precision mediump float;
    varying vec3 vColor;
    varying float vAlpha;
    uniform float uAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = smoothstep(0.5, 0.12, d) * vAlpha * uAlpha;
      gl_FragColor = vec4(vColor * a, a);
    }`;

  // Lê o "R" do ícone do site e devolve pontos dentro da letra
  async function readLogo(url) {
    const img = new Image();
    img.src = url;
    await img.decode();
    const n = 192;
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, n, n);
    const px = ctx.getImageData(0, 0, n, n).data;
    const points = [];
    for (let y = 44; y < 148; y++) {
      for (let x = 40; x < 152; x++) {
        const i = (y * n + x) * 4;
        if (px[i + 2] > 175) points.push([(x - 97) / 52, (97 - y) / 52]);
      }
    }
    return points;
  }

  // Desenha um símbolo e devolve pontos dentro dele, na mesma escala do logo
  function readShape(paint) {
    const n = 192;
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    paint(ctx);
    const px = ctx.getImageData(0, 0, n, n).data;
    const found = [];
    let [left, right, top, bottom] = [n, 0, n, 0];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        if (px[(y * n + x) * 4 + 3] < 128) continue;
        found.push([x, y]);
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    const half = Math.max(right - left, bottom - top) / 2 / 0.88; // cabe na tela mesmo girando
    return found.map(([x, y]) => [(x - (left + right) / 2) / half, ((top + bottom) / 2 - y) / half]);
  }

  const GITHUB =
    "M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z";

  const PAINT = {
    mail(ctx) {
      ctx.font = '600 170px "Archivo", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("@", 96, 96);
    },
    linkedin(ctx) {
      ctx.beginPath();
      ctx.roundRect(8, 8, 176, 176, 26);
      ctx.fill();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(50, 50, 16, 0, 7);
      ctx.fill();
      ctx.fillRect(37, 76, 26, 82);
      ctx.fillRect(80, 76, 26, 82);
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(93, 118);
      ctx.arc(119, 114, 26, Math.PI, 0);
      ctx.lineTo(145, 158);
      ctx.stroke();
    },
    github(ctx) {
      ctx.translate(8, 8);
      ctx.scale(11, 11);
      ctx.fill(new Path2D(GITHUB));
    },
    file(ctx) {
      ctx.fill(new Path2D("M44 8H112L156 52V172a12 12 0 0 1-12 12H44a12 12 0 0 1-12-12V20A12 12 0 0 1 44 8Z"));
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineWidth = 9;
      ctx.stroke(new Path2D("M110 4V54H160"));
      // seta de baixar
      ctx.lineWidth = 19;
      ctx.stroke(new Path2D("M94 64V126M58 94L94 130L130 94M56 158H132"));
    },
  };

  /*
   * Guarda de onde cada partícula sai e para onde vai quando o símbolo muda.
   * "rand" devolve os quatro números sorteados da partícula.
   */
  function createGlyphs(logo, count, rand) {
    const points = { logo };
    const from = new Float32Array(count * 2);
    const to = new Float32Array(count * 2);
    const aim = (list) => {
      for (let i = 0; i < count; i++) {
        const [x, y] = list[(Math.random() * list.length) | 0];
        to[i * 2] = x + Math.random() / 52;
        to[i * 2 + 1] = y + Math.random() / 52;
      }
    };
    aim(logo);
    from.set(to);
    const at = (i, out) => {
      const r = rand(i);
      const k = Math.min(1, Math.max(0, (glyphs.swap - r[3] * 0.45) / 0.55));
      const m = k * k * (3 - 2 * k);
      const open = Math.sin(m * Math.PI) * 0.9;
      out[0] = from[i * 2] + (to[i * 2] - from[i * 2]) * m + (r[1] - 0.5) * open;
      out[1] = from[i * 2 + 1] + (to[i * 2 + 1] - from[i * 2 + 1]) * m + (r[2] - 0.5) * open;
    };
    let current = "logo";
    let since = -9;
    const glyphs = {
      from,
      to,
      at,
      swap: 1,
      // devolve true quando o símbolo mudou neste quadro
      update(name, time) {
        const changed = name !== current;
        if (changed) {
          // parte de onde as partículas estão, mesmo no meio de uma troca
          const spot = [0, 0];
          const next = new Float32Array(count * 2);
          for (let i = 0; i < count; i++) {
            at(i, spot);
            next.set(spot, i * 2);
          }
          from.set(next);
          aim((points[name] = points[name] || readShape(PAINT[name])));
          current = name;
          since = time;
        }
        glyphs.swap = Math.min(1, (time - since) / 1.3);
        return changed;
      },
    };
    return glyphs;
  }

  /*
   * Plano B para computadores sem aceleração gráfica: as mesmas formas do
   * shader, com menos partículas, desenhadas em um canvas comum.
   */
  function createSimpleField(canvas, logo) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const count = window.innerWidth < 900 ? 1500 : 3400;
    const dots = Array.from({ length: count }, (_, i) => {
      return { spot: [0, 0], r: Array.from({ length: 4 }, Math.random), lane: i % 2 };
    });
    const glyphs = createGlyphs(logo, count, (i) => dots[i].r);
    const BLUE = [77, 134, 255];
    const ICE = [230, 237, 255];
    const AI = [166, 110, 255];
    const smooth = (a, b, v) => {
      const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };

    // devolve [x, y, brilho, cor]
    function shape(id, d, s, aspect, small) {
      const [r1, r2, r3, r4] = d.r;
      const t = s.time;
      const own = d.lane ? ICE : BLUE;
      if (id === 0) {
        const turn = Math.sin(t * 0.45) * 0.42 + s.mouse[0] * 0.35;
        const depth = (r3 - 0.5) * 0.22;
        const [px, py] = d.spot;
        const z = -px * Math.sin(turn) + depth * Math.cos(turn);
        const fit = Math.min(1, aspect / 1.55);
        const k = (small ? 0.29 : 0.58 * fit) / (1 - z * 0.45);
        let x = (px * Math.cos(turn) + depth * Math.sin(turn)) * k + (small ? 0 : aspect * 0.59);
        let y = py * k + (small ? 0.55 : 0.18 + (1 - fit) * 0.8);
        const loose = r4 > 0.9;
        if (loose) {
          const far = 0.08 + r3 * 0.35;
          x += Math.cos(t * 0.3 + r1 * 6.28) * far;
          y += Math.sin(t * 0.4 + r2 * 6.28) * far;
        }
        const m = Math.min(1, Math.max(0, 0.5 - py));
        const color = r1 > 0.88 ? ICE : [56 + 5 * m, 199 - 102 * m, 255];
        return [x, y, loose ? 0.5 : 1, color];
      }
      if (id === 1) {
        const x = (r1 * 2 - 1) * (aspect + 0.3);
        const a = x * 1.5 + t * 0.4 + d.lane * Math.PI;
        const wide = 0.1 + 0.22 * Math.sin(x * 0.8 + t * 0.15) ** 2;
        const y = 0.42 * Math.sin(a) + (r2 - 0.5) * wide * 2 + 0.05 * Math.sin(x * 6 + r2 * 9 + t);
        return [x, y, 0.45 + 0.3 * Math.cos(a), own];
      }
      if (id === 2) {
        const gx = ((Math.floor(r1 * 70) / 69) * 2 - 1) * 3.4;
        const move = (((Math.floor(r2 * 40) / 39 - t * 0.012) % 1) + 1) % 1;
        const far = 0.45 + move * 3.2;
        const h = -0.62 + 0.15 * Math.sin(gx * 1.7 + t * 0.7) * Math.cos(move * 9 - t * 0.5) +
          s.kick * 0.2 * Math.sin(Math.hypot(gx - 1, move * 4 - 1) * 5 - s.kick * 5 - t * 5);
        return [gx / far, h / far - 0.2, smooth(1, 0.75, move) * (1 - move * 0.6), s.tint];
      }
      const x = ((((r1 + t * (0.012 + r3 * 0.03) - s.shift) % 1) + 1) % 1) * 2 - 1;
      const c = r2 - 0.5;
      if (r4 > 0.66) {
        const w = (x + 1) * aspect + s.shift * 2 * (aspect + 0.1);
        return [x * (aspect + 0.1), s.mid + 0.2 * Math.sin(w * 2.6 + t * 0.25) + c * c * c * 0.12, 1, AI];
      }
      const y = s.mid + 0.2 - 0.4 * d.lane + c * c * c * 0.3 + 0.006 * Math.sin(x * 14 + t * 1.6 + d.lane * 2);
      return [x * (aspect + 0.1), y, 1, own];
    }

    return function draw(s) {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      const aspect = w / h;
      const small = aspect < 1;
      const from = SHAPES[s.from];
      const to = SHAPES[s.to];
      glyphs.update(s.glyph, s.time);
      if (from === 0 || to === 0) dots.forEach((d, i) => glyphs.at(i, d.spot));
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (const d of dots) {
        const m = smooth(d.r[3] * 0.45, d.r[3] * 0.45 + 0.55, s.mix);
        let p = shape(m < 1 ? from : to, d, s, aspect, small);
        let [x, y, light, color] = p;
        if (m > 0 && m < 1) {
          const q = shape(to, d, s, aspect, small);
          const burst = Math.sin(m * Math.PI) * 0.55;
          x += (q[0] - x) * m + (d.r[1] - 0.5) * burst;
          y += (q[1] - y) * m + (d.r[2] - 0.5) * burst;
          light += (q[2] - light) * m;
          if (m > 0.5) color = q[3];
        }
        const i = smooth(d.r[2] * 0.5, d.r[2] * 0.5 + 0.5, s.intro);
        x += ((d.r[0] * 2 - 1) * aspect * 1.5 - x) * (1 - i);
        y += ((d.r[1] * 2 - 1) * 1.5 - y) * (1 - i);
        const size = 1.2 + d.r[3] * 1.4;
        ctx.globalAlpha = Math.min(1, Math.max(0, light * i * s.alpha * (0.5 + 0.5 * d.r[1])));
        ctx.fillStyle = `rgb(${color[0] | 0},${color[1] | 0},${color[2] | 0})`;
        ctx.fillRect(((x / aspect + 1) * w) / 2, ((1 - y) * h) / 2, size, size);
      }
    };
  }

  window.createField = async function (canvas, logoUrl) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
    const logo = await readLogo(logoUrl);
    if (!gl) return createSimpleField(canvas, logo);

    const count = window.innerWidth < 900 ? 11000 : 26000;
    const data = new Float32Array(count * 5);
    for (let i = 0; i < count; i++) {
      data.set([Math.random(), Math.random(), Math.random(), Math.random(), i % 2], i * 5);
    }
    const glyphs = createGlyphs(logo, count, (i) => data.subarray(i * 5, i * 5 + 4));

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [["aRand", 4, 0], ["aLane", 1, 4]].forEach(([name, size, offset]) => {
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 20, offset * 4);
    });
    const spots = [["aLogo", glyphs.from], ["aGlyph", glyphs.to]].map(([name, list]) => {
      const buffer = gl.createBuffer();
      const at = gl.getAttribLocation(program, name);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, list, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      return [buffer, list];
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    const at = {};
    const uniform = (name) => (at[name] = at[name] || gl.getUniformLocation(program, name));

    return function draw(s) {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = Math.round(canvas.clientWidth * dpr);
      const h = Math.round(canvas.clientHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
      if (glyphs.update(s.glyph, s.time)) {
        spots.forEach(([buffer, list]) => {
          gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
          gl.bufferSubData(gl.ARRAY_BUFFER, 0, list);
        });
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uniform("uSwap"), glyphs.swap);
      gl.uniform1f(uniform("uTime"), s.time);
      gl.uniform1f(uniform("uAspect"), w / h);
      gl.uniform1f(uniform("uFrom"), SHAPES[s.from]);
      gl.uniform1f(uniform("uTo"), SHAPES[s.to]);
      gl.uniform1f(uniform("uMix"), s.mix);
      gl.uniform1f(uniform("uIntro"), s.intro);
      gl.uniform1f(uniform("uDpr"), dpr);
      gl.uniform1f(uniform("uShift"), s.shift);
      gl.uniform1f(uniform("uFlow"), s.pointer);
      gl.uniform1f(uniform("uSmall"), w / h < 1 ? 1 : 0);
      gl.uniform1f(uniform("uMid"), s.mid);
      gl.uniform1f(uniform("uKick"), s.kick);
      gl.uniform1f(uniform("uAlpha"), s.alpha);
      gl.uniform2f(uniform("uMouse"), s.mouse[0], s.mouse[1]);
      gl.uniform3f(uniform("uTint"), s.tint[0] / 255, s.tint[1] / 255, s.tint[2] / 255);
      gl.drawArrays(gl.POINTS, 0, count);
    };
  };
})();
