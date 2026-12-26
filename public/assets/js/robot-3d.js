/* 小汇的实时模型。一个共享的 WebGL 画布，正交相机宽 8、高 10，+Z 朝向访客。
   切换姿态只更新各关节的矩阵，网格和材质只上传一次。 */
(() => {
  'use strict';
  const vertex = `
    attribute vec3 position, normal;
    attribute vec4 material;
    uniform mat4 joint;
    varying vec3 n, p;
    varying vec4 pigment;
    void main(){
      p = (joint * vec4(position,1.)).xyz;
      // 手臂沿骨骼方向伸缩，用逆转置修正非等比缩放下的受光。
      mat3 basis = mat3(joint);
      n = basis * (normal / vec3(dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2])));
      pigment = material;
      gl_Position = vec4(p.x*.25,p.y*.20,-p.z*.1,1.);
    }`;
  const fragment = `
    precision highp float;
    varying vec3 n, p;
    varying vec4 pigment;

    float sq(float x) { return x*x; }
    void main() {
      vec3 N = normalize(n);
      vec3 V = normalize(vec3(-p.xy*.035,1.));
      vec3 R = reflect(-V,N);
      vec3 L = normalize(vec3(-.60,.88,.62));
      vec3 base = pigment.rgb;
      float surface = pigment.w;
      float facing = clamp(dot(N,V),0.,1.);
      float sky = N.y*.5+.5;
      float diffuse = smoothstep(-.57,1.,dot(N,L));
      float fill = max(0.,dot(N,normalize(vec3(.87,.31,-.45))));
      vec3 col;
      if (surface < 0.) {
        // 发光屏上的表情不随外部灯光变暗。
        col = base*(.89+.11*facing);
      } else if (surface > 2.5) {
        // 只有深色玻璃反射清晰灯带。保留中间的黑位，提高表情对比度。
        float window = smoothstep(.31,.37,R.y-.18*R.x)*smoothstep(-.38,.56,R.z);
        float edge = pow(1.-facing,4.);
        col = base + vec3(.035,.07,.105)*sky*sky;
        col += vec3(.080,.126,.175)*window + vec3(.24,.33,.40)*edge;
        col += vec3(.135,.16,.185)*exp(-80.*sq(R.x+.77-.12*R.y))*smoothstep(.0,.36,R.y);
      } else {
        // 大面积漫射光塑造喷涂外壳，金属件单独表现环境反射。
        vec3 ambient = mix(vec3(.40,.44,.50),vec3(.59,.62,.67),sky);
        col = base * (ambient + vec3(.46,.44,.42)*diffuse);
        if (surface > 1.5) {
          float band = exp(-17.*sq(R.y-.23+.28*R.x)) + .62*exp(-10.*sq(R.x+.55));
          col = base*(.58+.40*sky+.28*diffuse+.38*band);
          col += vec3(.20,.22,.24)*band + vec3(.16,.18,.2)*fill;
        } else if (surface > .5) {
          float sheen = pow(max(0.,dot(N,normalize(L+V))),12.);
          // 柔和的顶光只勾出漆面倒角，避免把蓝漆照成白斑。
          float bevel = smoothstep(.55,.98, N.y);
          col += vec3(.060,.070,.078)*sheen + vec3(.110,.135,.148)*fill;
          col += vec3(.090,.107,.118)*bevel*(1.-base.r);
          // 左上方的柔光落在盔面上，亮度跨过平面连续变化。
          float softLight = smoothstep(1.8,4.9,p.y-.38*p.x);
          col += vec3(.042,.095,.104)*softLight*(1.-base.r);
          // 压缩浅色漆面的亮部，保留手指和鞋面的细节。
          vec3 highlight = max(col-vec3(.86),vec3(0.));
          col -= highlight*highlight/(.14+highlight);
        }
        float neck = exp(-sq((p.y+.04)*2.25))*(1.-smoothstep(.76,1.7,p.z));
        float hip = exp(-sq((p.y+2.61)*4.3))*(1.-smoothstep(.5,1.4,p.z));
        col *= 1.-.34*neck-.315*hip;
      }
      gl_FragColor = vec4(col,1.);
    }`;
  // 变换按列存储，角度使用弧度。
  const { sin, cos, PI, hypot, abs, sign, min, max } = Math;
  function place(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const a = cos(rx),
      b = sin(rx),
      c = cos(ry),
      d = sin(ry),
      e = cos(rz),
      f = sin(rz);
    return [
      c * e,
      c * f,
      -d,
      0,
      b * d * e - a * f,
      b * d * f + a * e,
      b * c,
      0,
      a * d * e + b * f,
      a * d * f - b * e,
      a * c,
      0,
      x,
      y,
      z,
      1,
    ];
  }
  function mul(a, b) {
    const out = [];
    for (let i = 0; i < 16; i += 4)
      for (let j = 0; j < 4; j++)
        out.push(a[j] * b[i] + a[4 + j] * b[i + 1] + a[8 + j] * b[i + 2] + a[12 + j] * b[i + 3]);
    return out;
  }
  const unit = (v) => {
    const l = hypot(...v) || 1;
    return v.map((x) => x / l);
  };
  const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const spin = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[i + 4] * y + m[i + 8] * z);
  const pos = (m, p) => spin(m, p).map((v, i) => v + m[i + 12]);

  // 第四分量是材质编号。发光、橡胶、哑光烤漆、金属、玻璃分别对应 -1 到 3。
  const white = [0.945, 0.955, 0.97, 1],
    silver = [0.55, 0.6, 0.65, 2],
    graphite = [0.15, 0.185, 0.235, 2],
    dark = [0.068, 0.086, 0.115, 0],
    glass = [0.018, 0.048, 0.085, 3],
    blue = [0.044, 0.383, 0.761, 1],
    cobalt = [0.065, 0.245, 0.46, 1],
    cyan = [0.024, 0.646, 0.85, 1],
    lime = [0.445, 0.807, 0.148, 1],
    led = [0.46, 0.967, 1, -1],
    mint = [0.13, 0.985, 0.736, -1];
  function geometry() {
    const vertices = [],
      indices = [],
      parts = {};
    function part(name, draw) {
      const start = indices.length;
      draw();
      parts[name] = [start * 4, indices.length - start];
    }
    function grid(cols, rows, fn) {
      const start = vertices.length / 10;
      for (let j = 0; j <= rows; j++)
        for (let i = 0; i <= cols; i++) {
          const [p, n, mat] = fn(i, j);
          vertices.push(...p, ...n, ...mat);
          if (i && j) {
            const d = start + j * (cols + 1) + i,
              a = d - 2 - cols;
            indices.push(a, a + 1, d, a, d, d - 1);
          }
        }
    }
    // 倒圆角的外壳，面中心可鼓起。边角与平面法线相切。
    function box(at, w, h, d, r, color, bulge = 0) {
      const half = [w / 2, h / 2, d / 2];
      r = min(r, ...half);
      const span = half.map((v) => v - r);
      const corners = bulge ? 8 : 4;
      const ticks = span.map((s, k) => {
        const a = [];
        for (let i = 0; i < corners; i++) a.push(-half[k] + (r * i) / corners);
        const count = bulge ? 10 : 1;
        for (let i = 0; i <= count; i++) a.push(s * ((i * 2) / count - 1));
        for (let i = 1; i <= corners; i++) a.push(s + (r * i) / corners);
        return a;
      });
      for (let axis = 0; axis < 3; axis++)
        for (const side of [-1, 1]) {
          const u = (axis + 1) % 3,
            v = (axis + 2) % 3;
          grid(ticks[u].length - 1, ticks[v].length - 1, (i, j) => {
            const pt = [];
            pt[axis] = half[axis] * side;
            pt[u] = ticks[u][i];
            pt[v] = ticks[v][j];
            const core = pt.map((x, k) => max(-span[k], min(span[k], x)));
            const n = unit(pt.map((x, k) => x - core[k]));
            const p = core.map((x, k) => x + r * n[k]);
            if (bulge) {
              p[2] -= bulge * (p[0] ** 2 + 0.68 * p[1] ** 2);
              n[0] += 2 * bulge * p[0] * n[2];
              n[1] += 1.36 * bulge * p[1] * n[2];
            }
            return [pos(at, p), spin(at, unit(n)), color];
          });
        }
    }
    function oval(at, w, h, d, color) {
      grid(20, 14, (i, j) => {
        const t = (2 * PI * i) / 20,
          lat = PI * (j / 14 - 0.5);
        const p = [cos(t) * cos(lat), sin(lat), sin(t) * cos(lat)];
        return [
          pos(at, [w * p[0], h * p[1], d * p[2]]),
          spin(at, unit([p[0] / w, p[1] / h, p[2] / d])),
          color,
        ];
      });
    }
    // 旋转体的窄倒角在转动时形成一圈连续的金属切边。
    function collar(at, radius, height, color) {
      const half = height / 2,
        bevel = min(half * 0.45, radius * 0.12);
      const profile = [
        [0, -half, 0, -1],
        [radius - bevel, -half, 0, -1],
        [radius, -half + bevel, 1, 0],
        [radius, half - bevel, 1, 0],
        [radius - bevel, half, 0, 1],
        [0, half, 0, 1],
      ];
      grid(28, profile.length - 1, (i, j) => {
        const [r, y, nx, ny] = profile[j];
        const angle = (i * PI) / 14,
          c = cos(angle),
          s = sin(angle);
        return [pos(at, [r * c, y, r * s]), spin(at, [nx * c, ny, nx * s]), color];
      });
    }
    // 管线和飘带沿样条放样，宽度、厚度和颜色沿路径连续变化。
    function rail(points, r, color, end = color, depth = 1) {
      const steps = (points.length - 1) * 8;
      function sample(t) {
        t = max(0, min(t, steps)) / 8;
        const k = Math.trunc(t),
          u = t - k,
          p = (i) => points[min(points.length - 1, max(0, k + i))];
        return p(0).map((v, i) => {
          const a = p(-1)[i],
            b = p(1)[i],
            c = p(2)[i];
          return v + 0.5 * u * (b - a + u * (2 * a - 5 * v + 4 * b - c + u * (3 * (v - b) + c - a)));
        });
      }
      const sections = [];
      for (let j = 0; j <= steps; j++) {
        const now = sample(j),
          prev = sample(j - 0.1),
          next = sample(j + 0.1);
        const t = unit([0, 1, 2].map((i) => next[i] - prev[i]));
        const u = unit(cross(t, [0, 0, 1])),
          v = cross(t, u);
        const radius = now[3] || r;
        const colorAt = mix(color, end, max(0, min(1, (j / steps) * 2.8 - 1.16)));
        if (j === 0 || j === steps)
          oval(place(...now.slice(0, 3)), radius, radius, radius * depth, colorAt);
        now.section = [u, v, radius, colorAt];
        sections.push(now);
      }
      grid(12, steps, (i, j) => {
        const p = sections[j],
          [u, v, width, mat] = p.section,
          t = (i * PI) / 6;
        const n = u.map((x, k) => x * cos(t) + (v[k] * sin(t)) / depth);
        return [u.map((x, k) => p[k] + (x * cos(t) + v[k] * sin(t) * depth) * width), unit(n), mat];
      });
    }

    part('head', () => {
      box(place(0, -0.03, -0.08), 4.6, 3.44, 3.1, 1.03, white);
      // 加厚的蓝色头盔与前额 H 形双峰。
      box(place(0, 0.65, 0.06), 4.65, 2.34, 2.84, 0.9, blue);
      for (const s of [-1, 1]) {
        box(place(s * 0.99 + 0.08, 1.59, 0.46, 0, 0, -0.29), 1.17, 1.56, 2.16, 0.16, cobalt);
        box(place(s * 0.99 + 0.12, 1.55, 0.864, 0, 0, -0.29), 1.14, 1.48, 1.86, 0.14, blue);
        // 耳侧转轴由深色密封圈、铝合金轮缘和蓝色端盖组成。
        const axle = (offset, r, height, color) =>
          collar(place(s * offset, -0.17, -0.19, 0, 0, PI / 2), r, height, color);
        axle(2.26, 0.75, 0.34, dark);
        axle(2.45, 0.676, 0.14, silver);
        axle(2.54, 0.56, 0.18, blue);
        axle(2.64, 0.31, 0.08, cobalt);
        axle(2.68, 0.21, 0.055, cyan);
      }
      box(place(0, 1.057, 1.28), 3.94, 1.14, 0.96, 0.27, blue, 0.052);
      box(place(0, -0.2, 1.109), 4.43, 2.49, 1.49, 0.65, graphite, 0.06);
      box(place(0, -0.227, 1.18), 4.27, 2.34, 1.53, 0.6, dark, 0.066);
      box(place(0, -0.24, 1.303), 4.1, 2.2, 1.58, 0.585, glass, 0.083);
      // 小汇标志里的五块蓝色像素。
      [
        [2.02, 2.04],
        [2.57, 2.17],
        [2.92, 1.69],
        [2.31, 1.51],
        [2.78, 1.15],
      ].forEach(([x, y], i) => {
        box(place(x, y, 0.55, 0, -0.31, -0.16), 0.41, 0.39, 0.39, 0.041, i === 3 ? blue : cyan);
      });
      rail(
        [
          [-2.07, 0.6, -0.88, 0.075],
          [-2.63, 0.23, 0.3, 0.13],
          [-2.69, -0.63, 1.0, 0.15],
          [-2.0, -1.1, 1.72, 0.16],
          [-0.74, -1.3, 2.14, 0.14],
          [0.45, -1.27, 2.155, 0.13],
          [1.49, -0.98, 1.97, 0.22],
          [2.12, -0.56, 1.59, 0.2],
          [2.59, 0.2, 1.21, 0.13],
          [3.03, 0.78, 0.82, 0.015],
        ],
        0.15,
        cyan,
        lime,
        0.83,
      );
      rail(
        [
          [0.54, -1.61, 1.08, 0.065],
          [1.13, -1.32, 1.43, 0.33],
          [1.76, -0.99, 1.63, 0.28],
          [2.23, -0.44, 1.38, 0.17],
          [2.59, 0.18, 1.18, 0.094],
          [3.01, 0.76, 0.82, 0.013],
        ],
        0.2,
        lime,
        lime,
        0.53,
      );
    });
    part('eye', () => {
      oval(place(0, 0, 0), 0.212, 0.408, 0.113, led);
      oval(place(-0.05, 0.18, 0.094), 0.058, 0.095, 0.014, [1, 1, 1, -1]);
    });
    part('happy-eye', () =>
      rail(
        [
          [-0.32, 0.0, 0],
          [0, 0.19, 0.02],
          [0.32, 0.0, 0],
        ],
        0.077,
        led,
      ),
    );
    part('mouth', () =>
      rail(
        [
          [-0.41, 0.09, 0],
          [0, -0.074, 0.02],
          [0.41, 0.09, 0],
        ],
        0.055,
        mint,
      ),
    );
    part('chest', () => {
      box(place(0, -0.1, -0.055), 2.43, 2.52, 1.9, 0.72, white, 0.048);
      collar(place(0, 1.35, 0), 0.63, 0.58, graphite);
      collar(place(0, 1.15, 0), 0.76, 0.125, silver);
      collar(place(0, -1.34, 0), 0.86, 0.23, dark);
      for (let slot = -1; slot <= 1; slot++) {
        box(place(slot * 0.257, -0.63, 0.878), 0.166, 0.063, 0.052, 0.022, graphite);
      }
      box(place(0, 0.14, 0.83), 2.01, 1.02, 0.53, 0.174, graphite, 0.13);
      box(place(0, 0.14, 0.91), 1.85, 0.86, 0.47, 0.137, glass, 0.12);
      for (let i = 0; i < 3; i++) {
        const x = -0.63 + 0.208 * i;
        box(
          place(x, 0.035 + i * 0.081, 1.17 - x * x * 0.1),
          0.143,
          0.17 + i * 0.159,
          0.088,
          0.043,
          i === 2 ? led : cyan,
        );
      }
      rail(
        [
          [0.07, 0.02, 1.17],
          [0.34, 0.27, 1.17],
          [0.49, 0.15, 1.16],
          [0.74, 0.4, 1.12],
        ],
        0.054,
        lime,
      );
      rail(
        [
          [0.57, 0.41, 1.12],
          [0.748, 0.42, 1.12],
          [0.75, 0.25, 1.12],
        ],
        0.045,
        lime,
      );
      for (const s of [-1, 1]) {
        oval(place(s * 1.2, 0.65, -0.09), 0.54, 0.58, 0.59, graphite);
        box(place(s * 1.32, 0.78, 0.025, 0, 0, -s * 0.24), 0.978, 0.832, 1.17, 0.225, blue);
        box(place(s * 1.34, 0.633, 0.609, 0, 0, -s * 0.24), 0.49, 0.064, 0.036, 0.016, cyan);
      }
    });
    part('boot', () => {
      box(place(0, 0.64, 0), 0.8, 1.16, 0.84, 0.25, graphite);
      collar(place(0, 0.684, 0), 0.506, 0.123, silver);
      box(place(0, -0.16, 0), 1.17, 1.3, 1.21, 0.29, white);
      box(place(0, 0.14, 0.18), 1.14, 0.77, 1.13, 0.18, blue);
      box(place(0, 0.107, 0.75), 0.62, 0.08, 0.047, 0.018, cyan);
      box(place(0, -0.855, 0.27), 1.49, 0.43, 1.97, 0.115, dark);
      box(place(0, -0.79, 0.27), 1.5, 0.205, 1.99, 0.081, blue);
      box(place(0, -0.52, 0.32), 1.46, 0.6, 1.9, 0.225, white);
      oval(place(0, -0.45, 0.42), 0.674, 0.52, 0.803, white);
      rail(
        [
          [-0.58, -0.57, 1.1],
          [0, -0.47, 1.292],
          [0.58, -0.57, 1.1],
        ],
        0.043,
        lime,
      );
    });
    part('upper', () => box(place(0, 0, 0), 0.55, 1.39, 0.58, 0.268, graphite));
    part('fore', () => {
      box(place(0, 0, 0), 0.76, 1.04, 0.75, 0.192, white);
      collar(place(0, 0.49, 0), 0.355, 0.13, silver);
      collar(place(0, -0.49, 0), 0.355, 0.1, graphite);
      box(place(0, 0.04, 0.36), 0.093, 0.58, 0.075, 0.037, lime);
    });
    part('joint', () => oval(place(0, 0, 0), 0.31, 0.32, 0.32, graphite));
    part('palm', () => oval(place(0, 0.21, 0.126), 0.48, 0.472, 0.38, white));
    part('digit', () => box(place(0, 0.21, 0), 0.255, 0.6, 0.289, 0.105, white));
    part('thumb', () => box(place(0, 0.13, 0), 0.3, 0.56, 0.327, 0.107, white));
    part('pad', () => {
      box(place(0, 0, 0), 5.7, 2.67, 0.34, 0.16, silver);
      box(place(0, 0, 0.037), 5.61, 2.59, 0.34, 0.16, dark);
      box(place(0, 0, 0.094), 5.44, 2.4, 0.27, 0.13, glass);
    });
    part('reader', () => {
      box(place(0, 0, 0), 2.42, 1.67, 0.24, 0.115, cobalt);
      box(place(0, 0, 0.06), 2.31, 1.57, 0.21, 0.1, blue);
      box(place(0, 0.03, 0.17), 0.53, 0.18, 0.086, 0.042, cyan);
    });
    part('gateway', () => {
      box(place(0, 0, 0), 4.64, 2.23, 0.6, 0.14, graphite);
      box(place(0, 0, 0.11), 4.57, 2.16, 0.55, 0.12, graphite);
    });
    return { vertices: new Float32Array(vertices), indices: new Uint32Array(indices), parts };
  }

  function create(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return null;
    const program = gl.createProgram();
    function addShader(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    addShader(gl.VERTEX_SHADER, vertex);
    addShader(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const { vertices, indices, parts } = geometry();
    const joint = gl.getUniformLocation(program, 'joint');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    for (const [name, size, offset] of [
      ['position', 3, 0],
      ['normal', 3, 12],
      ['material', 4, 24],
    ]) {
      const attr = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(attr);
      gl.vertexAttribPointer(attr, size, gl.FLOAT, false, 40, offset);
    }
    gl.enable(gl.DEPTH_TEST);
    function draw(name, matrix) {
      const [offset, count] = parts[name];
      gl.uniformMatrix4fv(joint, false, matrix);
      gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, offset);
    }
    function link(name, from, to, length) {
      const [x, y, z] = to.map((v, i) => v - from[i]);
      const m = place(...mix(from, to, 0.5), Math.atan2(z, hypot(x, y)), 0, Math.atan2(-x, y));
      for (let i = 4; i < 7; i++) m[i] *= hypot(x, y, z) / length;
      draw(name, m);
    }
    function hand(s, m, gesture) {
      draw('palm', m);
      const open = gesture === 'wave';
      const finger = gesture === 'point';
      for (let i = -1; i <= 1; i++) {
        const straight = open || (finger && i === 1);
        const t = place(
          i * s * 0.26,
          straight ? 0.49 : 0.33,
          straight ? 0.15 : 0.36,
          straight ? 0.04 : 1.12,
          0,
          -i * s * (open ? 0.23 : 0.09),
        );
        draw('digit', mul(m, t));
      }
      const up = gesture === 'good';
      draw(
        'thumb',
        mul(m, place(-s * 0.375, up ? 0.46 : 0.28, 0.32, open ? 0.41 : 0.27, 0, s * (up ? 1.36 : 1.01))),
      );
    }
    function arm(s, elbow, wrist, handAngles, gesture) {
      link('upper', [1.34 * s, -0.56, 0], elbow, 1.33);
      draw('joint', place(...elbow));
      link('fore', elbow, wrist, 1.11);
      draw('joint', place(...wrist));
      hand(s, place(...wrist, ...handAngles), gesture);
    }
    function render(pose, age = 0, time = 0, lookX = 0, lookY = 0) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const holding = pose === 'tablet' || pose === 'gateway',
        wave = pose === 'welcome';
      const thinking = pose === 'thinking',
        read = pose === 'processing',
        success = pose === 'success',
        sorry = pose === 'sorry',
        guide = pose === 'guide';
      const beat = sin(time * 1.65),
        turn = sin(time * 1.12);
      const nod = sin(min(1, age / 1.2) * PI);
      const yaw = (guide ? -0.29 : thinking ? 0.19 : -0.2) + 0.125 * turn + 0.3 * lookX;
      const tilt =
        (sorry ? 0.22 + 0.22 * nod : read ? 0.22 : thinking ? -0.2 : 0.09) + 0.036 * beat + 0.19 * lookY;
      const roll = (thinking ? 0.155 : guide ? 0.105 : success ? -0.11 : wave ? -0.07 : 0) + 0.034 * turn;
      const bounce = success ? 0.16 * nod : 0;
      const head = place(
        -0.09 + turn * 0.075,
        1.88 + beat * 0.061 + bounce + (holding ? 0.155 : 0) - (sorry ? 0.19 * nod : 0),
        0,
        tilt,
        yaw,
        roll,
      );
      draw('head', head);
      const blink = 1 - 0.95 * max(0, 1 - abs((time % 4.1) - 3.5) * 9);
      for (const s of [-1, 1]) {
        const closed = success || (guide && s > 0);
        const eye = place(
          s * 0.78 + lookX * 0.095,
          thinking ? -0.09 : -0.24,
          2.047,
          0,
          s * 0.145,
          s * (sorry ? 0.86 : 0.0),
        );
        eye[5] *= (sorry ? 0.68 : read ? 0.21 : 1) * blink;
        draw(closed ? 'happy-eye' : 'eye', mul(head, eye));
      }
      const mouth = place(0, -0.752, 2.071, 0, 0, sorry ? PI : 0);
      mouth[0] *= thinking ? 0.44 : 1;
      mouth[5] *= success ? 1.6 : 1;
      draw('mouth', mul(head, mouth));
      draw('chest', place(0, -1.29 + bounce, 0, 0.04, yaw * 0.43, roll * 0.25));
      for (const s of [-1, 1]) {
        draw('boot', place(s * 0.914, -3.53 + beat * 0.054 * s, -0.055, 0.05, 0.24 * s, 0.14 * s));
        if (holding) {
          const w = pose === 'tablet' ? 2.77 : 2.255;
          arm(
            s,
            [s * (w - 0.17), -1.31, 0.68],
            [s * (w + 0.074), -2.22, 2.13],
            [0.69, -s * 0.45, s * 0.31],
            'grip',
          );
        } else if (wave && s === 1) {
          const angle = 0.27 * sin(age * 11) * max(0, 1 - age / 2.7) + 0.064 * beat;
          const f = 0.64 + angle;
          arm(
            s,
            [2, -1.14, 0.25],
            [2 + 1.2 * sin(f), -1.14 + 1.28 * cos(f), 0.83],
            [0.1, 0.04, -0.29 - angle],
            'wave',
          );
        } else if (guide && s === -1) {
          arm(s, [-2.07, -0.83, 0.54], [-2.72, -0.62 + 0.08 * beat, 1.35], [0.04, 0.1, 1.4], 'point');
        } else if (success && s === -1) {
          arm(s, [-2, -1.36, 0.36], [-1.97, -0.72, 1.85], [0.27, -0.2, 1.07], 'good');
        } else if (thinking && s === 1) {
          arm(s, [1.44, -1.73, 0.81], [0.91, -0.49, 1.75], [0, -0.09, 0.27], 'point');
        } else if (read && s === 1) {
          arm(s, [1.78, -1.48, 0.92], [1.12, -0.68 + 0.09 * sin(time * 7), 1.93], [0, 0, 1.82], 'point');
        } else if (read) {
          arm(s, [-1.94, -1.77, 0.68], [-1.93, -1.84, 2.08], [0.35, 0.94, -0.49], 'grip');
        } else if (sorry || thinking) {
          arm(s, [s * 1.54, -1.74, 0.6], [s * 0.81, -2.07, 1.03], [0.08, -s * 0.12, s * 1.41], 'grip');
        } else if (success || guide) {
          arm(s, [s * 2.0, -1.37, 0.15], [s * 1.66, -1.86, 0.79], [0, 0, s * 1.87], 'grip');
        } else {
          arm(
            s,
            [s * 1.78, -1.6, 0.05],
            [s * (1.98 + 0.093 * beat), -2.51, 0.54],
            [0, 0, s * 2.86],
            'grip',
          );
        }
      }
      if (holding) draw(pose === 'tablet' ? 'pad' : 'gateway', place(0, -1.25, 1.84));
      if (read) draw('reader', place(-0.94, -1.38, 1.87, -0.33, 0.17, -0.067));
    }
    return render;
  }
  window.HNRobot3D = { create };
})();
