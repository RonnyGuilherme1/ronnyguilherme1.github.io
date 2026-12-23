/*
 * Campo de partículas em WebGL puro.
 * Cada partícula conhece cinco formas (logo, fita, piso, trilhas e anel) e o
 * shader mistura a forma de origem com a de destino conforme a rolagem.
 */
(function () {
  const SHAPES = { logo: 0, ribbon: 1, floor: 2, lanes: 3, ring: 4 };

  const VERTEX = `
    attribute vec2 aLogo;
    attribute vec4 aRand;
    attribute float aLane;
    uniform float uTime, uAspect, uFrom, uTo, uMix, uIntro, uDpr, uShift, uFlow, uSmall, uMid, uKick;
    uniform vec2 uMouse;
    uniform vec3 uTint;
    uniform vec4 uRing; // raio x, raio y, centro y, inclinação
    uniform vec2 uPull; // ângulo e força do contato em destaque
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
        vec2 p = aLogo;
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

      if (id > 3.5) {
        float a = aRand.x * 6.2832 + t * (0.07 + 0.07 * aRand.z + 0.05 * aLane);
        float s = aRand.y - 0.5;
        float loose = step(0.84, aRand.w);
        float r = 1.0 + s * s * s * mix(1.5, 0.5, aLane) + aLane * 0.09;
        r += 0.02 * sin(a * 3.0 - t * 0.6 + aLane * 2.0) + 0.012 * sin(a * 9.0 + t);
        r += loose * (aRand.z * aRand.z * 0.9 - 0.1);
        // a luz se abre em volta do contato em destaque
        float gap = abs(mod(a - uPull.x + 3.1416, 6.2832) - 3.1416);
        float near = exp(-gap * gap * 16.0) * uPull.y;
        r += s * near * 0.75;
        float front = 0.5 - 0.5 * sin(a);
        vec2 q = vec2(cos(a) * uRing.x * r, sin(a) * uRing.y * r);
        q.y += uRing.z + q.x * uRing.w;
        color = mix(AI, vec3(0.22, 0.62, 1.0), smoothstep(-0.9, 0.5, cos(a + 0.7)));
        color = mix(color, ICE, max(step(0.8, aRand.z), near * 0.6));
        return vec4(q, front * 0.7, mix(0.6, 1.5, front * front) * mix(1.0, 0.5, loose) + near * 0.5);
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

  /*
   * Plano B para computadores sem aceleração gráfica: as mesmas formas do
   * shader, com menos partículas, desenhadas em um canvas comum.
   */
  function createSimpleField(canvas, logo) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const count = window.innerWidth < 900 ? 1500 : 3400;
    const dots = Array.from({ length: count }, (_, i) => {
      const [x, y] = logo[(Math.random() * logo.length) | 0];
      return { x: x + Math.random() / 52, y: y + Math.random() / 52, r: Array.from({ length: 4 }, Math.random), lane: i % 2 };
    });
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
        const z = -d.x * Math.sin(turn) + depth * Math.cos(turn);
        const fit = Math.min(1, aspect / 1.55);
        const k = (small ? 0.29 : 0.58 * fit) / (1 - z * 0.45);
        let x = (d.x * Math.cos(turn) + depth * Math.sin(turn)) * k + (small ? 0 : aspect * 0.59);
        let y = d.y * k + (small ? 0.55 : 0.18 + (1 - fit) * 0.8);
        const loose = r4 > 0.9;
        if (loose) {
          const far = 0.08 + r3 * 0.35;
          x += Math.cos(t * 0.3 + r1 * 6.28) * far;
          y += Math.sin(t * 0.4 + r2 * 6.28) * far;
        }
        const m = Math.min(1, Math.max(0, 0.5 - d.y));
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
      if (id === 4) {
        const a = r1 * 6.2832 + t * (0.07 + 0.07 * r3 + 0.05 * d.lane);
        const c = r2 - 0.5;
        const gap = Math.abs(((((a - s.pull[0] + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI);
        const near = Math.exp(-gap * gap * 16) * s.pull[1];
        const far = r4 > 0.88 ? r3 * r3 * 0.9 - 0.1 : 0;
        const r = 1 + c * c * c * (d.lane ? 0.4 : 1.1) + d.lane * 0.09 + 0.03 * Math.sin(a * 3 - t * 0.6 + d.lane * 2) + far + c * near * 0.75;
        const front = 0.5 - 0.5 * Math.sin(a);
        const x = Math.cos(a) * s.ring[0] * r;
        const y = Math.sin(a) * s.ring[1] * r + s.ring[2] + x * s.ring[3];
        const color = r3 > 0.8 ? ICE : Math.cos(a + 0.7) < -0.2 ? AI : [66, 150, 255];
        return [x, y, 0.6 + 0.9 * front * front + near * 0.5, color];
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
    const data = new Float32Array(count * 7);
    for (let i = 0; i < count; i++) {
      const [x, y] = logo[(Math.random() * logo.length) | 0];
      data.set(
        [x + Math.random() / 52, y + Math.random() / 52, Math.random(), Math.random(), Math.random(), Math.random(), i % 2],
        i * 7
      );
    }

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
    [["aLogo", 2, 0], ["aRand", 4, 2], ["aLane", 1, 6]].forEach(([name, size, offset]) => {
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, offset * 4);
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
      gl.clear(gl.COLOR_BUFFER_BIT);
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
      gl.uniform4f(uniform("uRing"), ...s.ring);
      gl.uniform2f(uniform("uPull"), ...s.pull);
      gl.uniform2f(uniform("uMouse"), s.mouse[0], s.mouse[1]);
      gl.uniform3f(uniform("uTint"), s.tint[0] / 255, s.tint[1] / 255, s.tint[2] / 255);
      gl.drawArrays(gl.POINTS, 0, count);
    };
  };
})();
