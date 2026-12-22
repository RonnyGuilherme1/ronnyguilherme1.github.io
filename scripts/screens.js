/*
 * Telas dos projetos em WebGL.
 * Cada tela é uma malha de milhares de pedaços. Juntos, formam a imagem;
 * soltos, voam pela câmera. "open" vai de 0 (inteira) a 1 (desfeita).
 */
(function () {
  const VERTEX = `
    precision highp float;
    attribute vec2 aCell;
    attribute vec2 aCorner;
    attribute vec3 aRand;
    uniform vec2 uGrid, uSize, uTurn, uMouse;
    uniform vec3 uPlace;
    uniform float uOpen, uSide, uTime, uAspect, uBend, uHover, uErode;
    varying vec2 vUv;
    varying float vLoose, vLift, vFade;

    mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }

    void main() {
      // cada pedaço sai na sua vez, numa frente que atravessa a tela
      float wait = aCell.x * 0.45 + aCell.y * 0.2 + aRand.x * 0.35;
      if (uSide > 0.0) wait = 1.0 - wait;
      float k = smoothstep(wait * 0.55, wait * 0.55 + 0.45, uOpen);

      // a borda de baixo está sempre se soltando em direção ao chão
      float edge = smoothstep(0.88, 1.10, 1.0 - aCell.y + aRand.y * 0.17) * uErode;
      float drip = edge * (0.6 + 0.4 * sin(uTime * 0.7 + aRand.z * 6.28));

      vec3 p = vec3((aCell - 0.5) * uSize, 0.0);
      p.z -= p.x * p.x * 0.20;
      p.z += uBend * sin((aCell.y - 0.5) * 3.1416) * 0.7;
      p.y += uBend * cos(aCell.x * 6.28) * 0.10;

      // voo: quem sai passa pela câmera, quem chega vem do fundo
      vec3 r = aRand - 0.5;
      float swirl = k * (2.2 + r.x * 2.0);
      vec3 away = uSide < 0.0
        ? vec3(-1.5 + r.x * 1.6, 0.35 + r.y * 2.0, 0.6 + aRand.z * 1.9)
        : vec3(1.3 + r.x * 2.4, -0.5 + r.y * 2.4, -1.4 - aRand.z * 3.2);
      p += away * k * k;
      p.xy += k * (1.0 - k) * 0.9 * vec2(sin(p.y * 4.0 + uTime + aRand.x * 6.0), cos(p.x * 4.0 + uTime * 0.8 + aRand.y * 6.0));
      p += vec3(r.x * 0.12, -0.20 * aRand.z, r.z * 0.3) * drip;

      // o ponteiro levanta os pedaços
      vec2 to = p.xy - uMouse;
      float lift = uHover * exp(-dot(to, to) * 14.0) * (1.0 - k);
      p.z += lift * (0.10 + aRand.z * 0.22);

      float size = 1.012 * (1.0 - 0.62 * k) * (1.0 - 0.45 * drip) * (1.0 - lift * 0.35);
      vec3 corner = vec3(aCorner * uSize / uGrid * size, 0.0);
      corner.xy = spin(swirl * r.y * 3.0) * corner.xy;
      corner.xz = spin(swirl * r.z * 5.0 + lift * r.x * 2.0) * corner.xz;
      p += corner;

      p.xz = spin(uTurn.y) * p.xz;
      p.yz = spin(uTurn.x) * p.yz;
      p += uPlace;

      const float CAMERA = 2.7;
      float w = CAMERA - p.z;
      gl_Position = vec4(p.x * CAMERA / uAspect, p.y * CAMERA, 0.0, w);
      vUv = aCell + aCorner / uGrid * 1.012;
      vLoose = k;
      vLift = lift;
      vFade = (1.0 - smoothstep(0.55, 1.0, k)) * (1.0 - drip * 0.85) * smoothstep(0.12, 0.7, w);
    }`;

  const FRAGMENT = `
    precision highp float;
    uniform sampler2D uImage;
    uniform vec3 uTint;
    uniform float uRatio, uRound, uBend;
    varying vec2 vUv;
    varying float vLoose, vLift, vFade;
    void main() {
      vec2 uv = vec2(vUv.x, 1.0 - vUv.y);
      float split = vLift * 0.010 + abs(uBend) * 0.012 + vLoose * 0.012;
      vec3 c = vec3(
        texture2D(uImage, uv + vec2(split, 0.0)).r,
        texture2D(uImage, uv).g,
        texture2D(uImage, uv - vec2(split, 0.0)).b);
      c = c * 0.95 + uTint * (vLoose * 0.75 + vLift * 0.28);
      // cantos arredondados
      vec2 q = abs(vUv - 0.5) * vec2(uRatio, 1.0) - vec2(uRatio, 1.0) * 0.5 + uRound;
      float d = length(max(q, 0.0)) - uRound;
      float a = vFade * (1.0 - smoothstep(-0.002, 0.002, d));
      // filete de luz na borda
      c += (uTint * 0.5 + 0.25) * smoothstep(-0.007, -0.002, d) * (1.0 - vLoose);
      gl_FragColor = vec4(c * a, a);
    }`;

  // Reduz a imagem para o tamanho em que ela aparece, sem serrilhado
  function fit(img, width, ratio) {
    const c = document.createElement("canvas");
    c.width = Math.round(width);
    c.height = Math.round(width / ratio);
    const ctx = c.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    const scale = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
    ctx.drawImage(img, 0, 0, img.naturalWidth * scale, img.naturalHeight * scale);
    return c;
  }

  // Sem aceleração gráfica: menos pedaços, em um canvas comum
  function simple(canvas) {
    const ctx = canvas.getContext("2d");
    const COLS = 30;
    const ROWS = 18;
    const bits = Array.from({ length: COLS * ROWS }, (_, i) => [i % COLS, (i / COLS) | 0, Math.random(), Math.random(), Math.random()]);
    const smooth = (v) => v * v * (3 - 2 * v);
    return {
      load: (img, width, ratio) => fit(img, width, ratio),
      begin() {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
      },
      draw(image, o) {
        const half = canvas.height / 2;
        const zoom = 2.7 / (2.7 - o.place[2]);
        const w = o.size[0] * half * zoom;
        const h = o.size[1] * half * zoom;
        const left = canvas.width / 2 + o.place[0] * half * zoom - w / 2;
        const top = half - o.place[1] * half * zoom - h / 2;
        if (o.open <= 0) {
          ctx.globalAlpha = 1;
          ctx.drawImage(image, left, top, w, h);
          // some embaixo, onde fica o nome do projeto
          const fade = ctx.createLinearGradient(0, top + h * 0.62, 0, top + h);
          fade.addColorStop(0, "rgba(0,0,0,0)");
          fade.addColorStop(1, "rgba(0,0,0,1)");
          ctx.globalCompositeOperation = "destination-out";
          ctx.fillStyle = fade;
          ctx.fillRect(left - 1, top + h * 0.62, w + 2, h * 0.38 + 2);
          ctx.globalCompositeOperation = "source-over";
          return;
        }
        for (const [x, y, a, b, c] of bits) {
          let wait = (x / COLS) * 0.45 + (1 - y / ROWS) * 0.2 + a * 0.35;
          if (o.side > 0) wait = 1 - wait;
          const k = smooth(Math.min(1, Math.max(0, (o.open - wait * 0.55) / 0.45)));
          if (k >= 1) continue;
          const s = 1 - k * 0.6;
          ctx.globalAlpha = 1 - k;
          ctx.drawImage(
            image,
            (x * image.width) / COLS, (y * image.height) / ROWS, image.width / COLS, image.height / ROWS,
            left + (x * w) / COLS + o.side * k * k * (0.5 + b) * w, top + (y * h) / ROWS + k * k * (c - 0.6) * h * 1.4,
            (w / COLS) * s + 0.6, (h / ROWS) * s + 0.6
          );
        }
        ctx.globalAlpha = 1;
      },
    };
  }

  window.createScreens = function (canvas) {
    const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return simple(canvas);

    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);

    const [cols, rows] = window.innerWidth < 900 ? [80, 50] : [128, 80];
    const data = new Float32Array(cols * rows * 6 * 7);
    const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
    let n = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const rand = [Math.random(), Math.random(), Math.random()];
        for (const corner of corners) {
          data.set([(x + 0.5) / cols, (y + 0.5) / rows, ...corner, ...rand], n);
          n += 7;
        }
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    [["aCell", 2, 0], ["aCorner", 2, 2], ["aRand", 3, 4]].forEach(([name, size, offset]) => {
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, 28, offset * 4);
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const at = {};
    const u = (name) => (at[name] = at[name] || gl.getUniformLocation(program, name));
    gl.uniform2f(u("uGrid"), cols, rows);

    return {
      load(img, width, ratio) {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fit(img, width, ratio));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        return texture;
      },
      begin() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = Math.round(canvas.clientWidth * dpr);
        const h = Math.round(canvas.clientHeight * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(u("uAspect"), w / h);
      },
      draw(texture, o) {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform2f(u("uSize"), ...o.size);
        gl.uniform2f(u("uTurn"), ...o.turn);
        gl.uniform3f(u("uPlace"), ...o.place);
        gl.uniform2f(u("uMouse"), ...o.mouse);
        gl.uniform3f(u("uTint"), o.tint[0] / 255, o.tint[1] / 255, o.tint[2] / 255);
        gl.uniform1f(u("uOpen"), o.open);
        gl.uniform1f(u("uSide"), o.side);
        gl.uniform1f(u("uTime"), o.time);
        gl.uniform1f(u("uBend"), o.bend);
        gl.uniform1f(u("uHover"), o.hover);
        gl.uniform1f(u("uErode"), o.erode);
        gl.uniform1f(u("uRatio"), o.size[0] / o.size[1]);
        gl.uniform1f(u("uRound"), o.round);
        gl.drawArrays(gl.TRIANGLES, 0, cols * rows * 6);
      },
    };
  };
})();
