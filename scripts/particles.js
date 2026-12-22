/*
 * Campo de partículas em WebGL puro.
 * Cada partícula conhece quatro formas (logo, fita, piso e trilhas) e o
 * shader mistura a forma de origem com a de destino conforme a rolagem.
 */
(function () {
  const SHAPES = { logo: 0, ribbon: 1, floor: 2, lanes: 3 };

  const VERTEX = `
    attribute vec2 aLogo;
    attribute vec4 aRand;
    attribute float aLane;
    uniform float uTime, uAspect, uFrom, uTo, uMix, uIntro, uDpr, uShift, uFlow, uSmall, uMid;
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
        vec2 p = aLogo;
        float x = p.x * cos(turn) + depth * sin(turn);
        float z = -p.x * sin(turn) + depth * cos(turn);
        float k = 1.0 / (1.0 - z * 0.45);
        float size = mix(0.58, 0.33, uSmall);
        vec2 at = mix(vec2(uAspect * 0.59, 0.18), vec2(0.0, 0.47), uSmall);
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

  window.createField = async function (canvas, logoUrl) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: false, powerPreference: "low-power" });
    if (!gl) return null;

    const logo = await readLogo(logoUrl);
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
      gl.uniform1f(uniform("uAlpha"), s.alpha);
      gl.uniform2f(uniform("uMouse"), s.mouse[0], s.mouse[1]);
      gl.uniform3f(uniform("uTint"), s.tint[0] / 255, s.tint[1] / 255, s.tint[2] / 255);
      gl.drawArrays(gl.POINTS, 0, count);
    };
  };
})();
