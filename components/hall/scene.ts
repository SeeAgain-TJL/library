import * as THREE from "three";
import type { Atlas } from "./paint";

export type HallOptions = {
  canvas: HTMLCanvasElement;
  atlas: Atlas;
  mural?: HTMLImageElement;
  hero: (index: number) => HTMLCanvasElement;
  start: number;
  /** "full" flies the tunnel, "short" drops in from the oculus, "none" starts in place. */
  intro: "full" | "short" | "none";
  compact: boolean;
  onPick(index: number): void;
  onHover?(index: number | null): void;
  onHero(): void;
  onSettled(): void;
  onOpen?(open: boolean): void;
};

export type Hall = {
  select(index: number, dir: number): void;
  close(): void;
  skip(): void;
  setRunning(on: boolean): void;
  dispose(): void;
};

/** Dome radius; the floor is the disc y = 0 inside it. */
const R = 12;
const WALL_R = 9.5;
const WALL_Y = 4.15;
type WallSlot = { a: number; y: number; tile: number; w: number; h: number };
const CARD = 0.625;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const tunnel = new THREE.CatmullRomCurve3(
  [
    V(-40, 36, -26),
    V(-27, 30, -18),
    V(-15, 24, -10),
    V(-6, 18, -4),
    V(-1.5, 13.5, -1),
    V(0, 10.5, 0),
  ],
  false,
  "centripetal",
);
const tunnelRadius = (s: number) =>
  s < 0.45
    ? 1.8 + 5.6 * Math.pow((0.45 - s) / 0.45, 1.7)
    : 1.8 + 3.4 * Math.pow((s - 0.45) / 0.55, 2.2);

const _wx = new THREE.Vector3(),
  _wy = new THREE.Vector3(0, 1, 0),
  _wz = new THREE.Vector3(),
  _ws = new THREE.Vector3();
/** A card on the cylinder wall at angle a, facing the room's axis. */
function wallMatrix(
  m: THREE.Matrix4,
  a: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const c = Math.cos(a),
    s = Math.sin(a);
  _wz.set(-c, 0, -s);
  _wx.crossVectors(_wy, _wz);
  return m
    .makeBasis(_wx, _wy, _wz)
    .scale(_ws.set(w, h, 1))
    .setPosition(r * c, y, r * s);
}

function mulberry(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Card transforms: a horn-shaped tunnel that narrows to a throat, then a domed room of cards. */
function layout(compact: boolean, covers: Atlas["wallTiles"]) {
  const out: THREE.Matrix4[] = [];
  const perRing = compact ? 16 : 22;
  const L = tunnel.getLength();
  const steps = 600;
  const frames = tunnel.computeFrenetFrames(steps, false);
  const X = new THREE.Vector3(),
    Z = new THREE.Vector3(),
    d = new THREE.Vector3(),
    p = new THREE.Vector3();
  let s = 0,
    ring = 0;
  while (s < 0.965) {
    const r = tunnelRadius(s);
    const cw = ((2 * Math.PI * r) / perRing) * 0.9;
    const ch = cw * CARD;
    const i = Math.round(s * steps);
    const T = frames.tangents[i],
      N = frames.normals[i],
      B = frames.binormals[i];
    const C = tunnel.getPointAt(s);
    for (let j = 0; j < perRing; j++) {
      const a = ((j + (ring % 2) * 0.5) / perRing) * Math.PI * 2;
      d.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      X.copy(N).multiplyScalar(Math.sin(a)).addScaledVector(B, -Math.cos(a));
      Z.copy(d).negate();
      p.copy(C).addScaledVector(d, r);
      out.push(
        new THREE.Matrix4()
          .makeBasis(X, T, Z)
          .scale(V(cw, ch, 1))
          .setPosition(p),
      );
    }
    s += (ch * 1.12) / L;
    ring++;
  }
  const tunnelCount = out.length;
  // Fit each row around the circumference while preserving the cover proportions.
  const rows = compact ? 3 : 2;
  const h = compact ? 1.77 : 2.44;
  const pitch = h * 1.24;
  const y0 = WALL_Y - ((rows - 1) * pitch) / 2;
  const circumference = 2 * Math.PI * WALL_R;
  const meanWidth =
    covers.reduce((sum, cover) => sum + cover.ratio * h, 0) / covers.length;
  const gap = h * 0.23;
  const columns = Math.round(circumference / (meanWidth + gap));
  const wall: WallSlot[] = [];
  for (let row = 0; row < rows; row++) {
    const sequence = Array.from(
      { length: columns },
      (_, col) =>
        covers[
          (col + row * 4 + Math.floor(col / covers.length)) % covers.length
        ],
    );
    // Absorb the cylinder's rounding remainder in the gaps, not in the jacket artwork.
    const spacing =
      (circumference -
        sequence.reduce((sum, cover) => sum + cover.ratio * h, 0)) /
      columns;
    let along = (row % 2) * meanWidth * 0.45;
    for (const cover of sequence) {
      const w = cover.ratio * h;
      const a = (along + w / 2) / WALL_R,
        y = y0 + row * pitch;
      wall.push({ a, y, tile: cover.tile, w, h });
      out.push(wallMatrix(new THREE.Matrix4(), a, y, w, h, WALL_R));
      along += w + spacing;
    }
  }
  return {
    matrices: out,
    tunnelCount,
    wall,
    shelf: { rows, columns, width: meanWidth, h, pitch, y0 },
  };
}

const cardVertex = /* glsl */ `
attribute vec4 aTile;
attribute float aEx;
attribute float aShade;
attribute float aId;
uniform float uTunnelCount;
varying float vRoom;
uniform float uSel;
uniform vec4 uHover;
uniform float uLiftMotion;
uniform bool uWallOnly;
varying vec2 vUv;
varying vec2 vLocal;
varying float vShade;
varying float vHit;
varying float vDepth;
varying float vY;
varying float vLift;
void main() {
  vRoom = step(uTunnelCount, aId);
  if (uWallOnly && vRoom < 0.5) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vLocal = uv;
  vUv = aTile.xy + uv * aTile.zw;
  vShade = aShade;
  vHit = step(abs(aEx - uSel), 0.1) * step(0.0, aEx);
  // uHover = (current id, its weight, previous id, its weight)
  vLift = step(abs(aId - uHover.x), 0.1) * uHover.y + step(abs(aId - uHover.z), 0.1) * uHover.w;
  vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vec3 inward = normalize((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
  // As the top edge leans out, the bottom stays close to the shelf.
  wp.xyz += inward * vLift * uLiftMotion * (0.17 + uv.y * 0.34);
  wp.y += vLift * uLiftMotion * 0.09;
  vY = wp.y;
  vec4 mv = viewMatrix * wp;
  vDepth = -mv.z;
  gl_Position = projectionMatrix * mv;
}`;

const cardFragment = /* glsl */ `
varying float vRoom;
uniform sampler2D uAtlas;
uniform float uDim;
uniform float uHit;
uniform float uWarm;
uniform float uFar;
uniform float uTime;
uniform float uFrame;
varying float vLift;
varying vec2 vUv;
varying vec2 vLocal;
varying float vShade;
varying float vHit;
varying float vDepth;
varying float vY;
void main() {
  vec3 c = texture2D(uAtlas, vUv).rgb;
  vec2 e = min(vLocal, 1.0 - vLocal);
  float m = min(e.x * 0.625, e.y);
  float hair = 1.0 - smoothstep(0.005, 0.01, m);
  float inner = smoothstep(0.0, 0.08, m);
  float pulse = 0.94 + 0.06 * sin(uTime * 1.6);
  c *= mix(uDim, pulse, vHit * uHit) * vShade * mix(0.8, 1.0, inner);
  // lacquer sheen: a faint diagonal band, like light across a glazed print
  c += 0.023 * (1.0 - smoothstep(0.0, 0.22, abs(vLocal.x * 0.8 + vLocal.y - 1.15)));
  // a book is open: the rest of the wall recedes
  float rest = uFrame;
  c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))) * 0.4, rest * 0.87);
  c *= 1.0 + vLift * 0.14;
  float on = max(vLift, vHit * uFrame);
  vec3 line = mix(vec3(0.68, 0.74, 0.70), vec3(0.72, 0.89, 1.0), on);
  c = mix(c, line, hair * (0.5 + 0.5 * on));
  c += vec3(1.0, 0.78, 0.5) * uWarm * 0.07 * exp(-vY * 0.5);
  c *= 1.0 - smoothstep(uFar * 0.4, uFar, vDepth);
  // In the corridor, soften distance and catch the edges in warm lamplight.
  float corridor = 1.0 - vRoom;
  c = mix(c, mix(vec3(dot(c, vec3(0.24, 0.60, 0.16))), c, 0.80) * vec3(1.02,0.94,0.83), corridor * 0.67);
  c = mix(c, vec3(0.078,0.15,0.215), corridor * smoothstep(4.0,36.0,vDepth)*0.66);
  // Let pools of lamplight separate successive rings instead of lighting every print equally.
  float lamp = 0.5 + 0.5 * cos(vY * 0.52 + vDepth * 0.18);
  c *= mix(vec3(1.0), mix(vec3(0.59,0.65,0.63), vec3(1.00,0.96,0.85), lamp), corridor * 0.88);
  c += vec3(0.17,0.11,0.048) * hair * corridor;
  if (!gl_FrontFacing) c *= 0.15;
  gl_FragColor = vec4(c, 1.0);
}`;

const floorVertex = /* glsl */ `
varying vec2 vXZ;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vXZ = wp.xz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// Both surfaces meet at this tone so the photographic path does not end in a cut-out arc.
const paving = "vec3(0.68,0.78,0.84)";
const floorFragment = /* glsl */ `
uniform vec2 uCat;
uniform vec3 uHero;
uniform float uGlow;
varying vec2 vXZ;
void main() {
  float d = length(vXZ - vec2(0.0, -1.5));
  float pool = exp(-d * d / 34.0);
  vec3 c = mix(vec3(0.62, 0.75, 0.84), vec3(0.85, 0.92, 0.96), pool * uGlow);
  vec2 q = vXZ - uCat;
  c *= 1.0 - 0.62 * exp(-dot(q, q) / 0.16);
  vec2 hq = (vXZ - uHero.xy) * vec2(0.42, 1.6);
  c *= 1.0 - 0.35 * uHero.z * exp(-dot(hq, hq));
  c = mix(c, ${paving}, smoothstep(4.0, ${(WALL_R - 0.4).toFixed(1)}, length(vXZ)));
  gl_FragColor = vec4(c, 1.0);
}`;

const shelfVertex = /* glsl */ `
varying vec3 vP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

/** Sea-glass plaster, pale maple shelves and a broad wash of daylight. */
const shelfFragment = /* glsl */ `
uniform float uRows;
uniform sampler2D uMural;
uniform float uPhoto;
uniform float uColumns;
uniform float uWidth;
uniform float uH;
uniform float uPitch;
uniform float uY0;
uniform float uFrame;
uniform float uWarm;
varying vec3 vP;
void main() {
  float th = atan(vP.z, vP.x);
  float row = clamp(floor((vP.y - uY0) / uPitch + 0.5), 0.0, uRows - 1.0);
  float base = uY0 + row * uPitch - uH * 0.5 - 0.025;
  float above = vP.y - base;
  float top = uY0 + (uRows - 1.0) * uPitch + uH * 0.5;
  float band = smoothstep(-0.6, 0.12, above) * (1.0 - smoothstep(top, top + 1.4, vP.y));
  float grain = sin(th * 920.0 + 2.2 * sin(vP.y * 1.8 + th * 50.0));
  float bay = pow(0.5 + 0.5 * cos(th * 12.0), 1.8);
  float daylight = smoothstep(0.4, 8.6, vP.y);
  vec3 c = mix(vec3(0.55, 0.72, 0.84), vec3(0.73, 0.84, 0.93), daylight);
  float windowLight = 0.5 + 0.5 * cos(th * 3.0 + vP.y * 0.27);
  c = mix(c, vec3(0.87, 0.92, 0.96), windowLight * 0.26);
  c += band * (grain * 0.004 + bay * 0.012);
  // A mirrored photographic mural: each sector spans the field of view, not a single book.
  vec2 muralUV = vec2((th / 6.2831853 + 0.25) * 3.0 + 0.55,
    clamp(vP.y * 0.081 + 0.128, 0.02, 0.98));
  vec3 mural = texture2D(uMural, muralUV).rgb;
  float lum = dot(mural, vec3(0.2126, 0.7152, 0.0722));
  mural = mix(vec3(lum), mural, 0.92);
  mural = mix(mural, vec3(0.83, 0.90, 0.96), 0.08);
  float photograph = mix(0.80, 0.97, smoothstep(top - 0.7, top + 0.8, vP.y));
  c = mix(c, mural, uPhoto * photograph * (1.0 - uFrame * 0.40));
  c += vec3(0.048, 0.036, 0.012) * smoothstep(0.42, 0.9, lum) * (0.5 + 0.5 * sin(th * 5.0 + vP.y * 0.78));
  // Each jacket casts a small offset shadow. Use the same row stagger as layout().
  float pitchX = 6.2831853 * ${WALL_R.toFixed(1)} / uColumns;
  float shift = mod(row, 2.0) * uWidth * 0.45;
  float localX = mod(th * ${WALL_R.toFixed(1)} - shift - uWidth * 0.5 + pitchX * 0.5, pitchX) - pitchX * 0.5;
  vec2 outside = abs(vec2(localX - 0.045, above - uH * 0.5 + 0.035)) - vec2(uWidth, uH) * 0.5;
  float shadowDist = length(max(outside, vec2(0.0)));
  c *= 1.0 - 0.24 * exp(-shadowDist * 17.0);
  // Shelf top, pale wooden fascia, then its diffuse contact shadow on the plaster.
  float topFace = smoothstep(-0.025, -0.006, above) * (1.0 - smoothstep(0.015, 0.045, above));
  float lip = smoothstep(-0.12, -0.10, above) * (1.0 - smoothstep(-0.015, 0.0, above));
  c *= 1.0 - 0.17 * exp(-abs(above + 0.16) * 7.0);
  c = mix(c, vec3(0.77, 0.63, 0.46) + vec3(grain * 0.012), lip);
  c = mix(c, vec3(0.98, 0.93, 0.77), topFace * 0.90);
  float lowestShelf = uY0 - uH * 0.5 - 0.025;
  c = mix(${paving}, c, smoothstep(0.02, max(0.32, lowestShelf - 0.18), vP.y));
  c = mix(c, c * vec3(0.45, 0.53, 0.53), uFrame * smoothstep(0.0, 0.8, vP.y));
  gl_FragColor = vec4(c, 1.0);
}`;

const sat = (t: number) => Math.min(1, Math.max(0, t));
const sine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;
const smooth = (a: number, b: number, t: number) => {
  const x = sat((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

type Pose = {
  cam: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  hero: THREE.Vector3;
  heroYaw: number;
  heroW: number;
};

const WALL_DRAG = {
  mouse: 0.00135,
  touch: 0.00165, // radians per CSS pixel
  follow: 11,
  maxSpeed: 0.85, // response per second, radians per second
  releaseSpeed: 0.32,
  friction: 12,
  releaseGap: 0.035,
} as const;

// Reading transitions are independent of direct wall manipulation.
const READING = { open: 1.2, close: 1.05, swap: 1.2, dolly: 0.55 } as const;

function galleryPose(aspect: number, compact: boolean): Pose {
  // Resting view: the whole bookcase at eye level, nothing opened.
  // Opened book: the camera eases in slightly; the book takes the left half so the
  // caption on the right has room, scaled to the screen's aspect.
  const tan = (deg: number) => Math.tan((deg * Math.PI) / 360);
  if (compact) {
    const fov = 52,
      d = 0.8 - READING.dolly + 2.4,
      vw = 2 * d * tan(fov) * aspect;
    return {
      cam: V(0, WALL_Y, 0.8),
      look: V(0, WALL_Y - 0.1, -WALL_R),
      fov,
      hero: V(0, WALL_Y + d * tan(fov) * 0.2, -2.4),
      heroYaw: 0,
      heroW: Math.min(vw * 0.86, d * tan(fov) * 0.91),
    };
  }
  const fov = 42,
    d = 3.4 - READING.dolly + 2.3,
    vw = 2 * d * tan(fov) * aspect;
  return {
    cam: V(0, WALL_Y, 3.4),
    look: V(0, WALL_Y - 0.15, -WALL_R),
    fov,
    hero: V(-vw * 0.2, WALL_Y + 0.02, -2.3),
    heroYaw: 0,
    heroW: Math.min(3.2, vw * 0.49),
  };
}

// Land during the last part of the flight, not on a second clock after it.
const FLIGHT = 4.95;
const HANDOFF = 3.48;
const SKIP_BLEND = 0.42;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(128, 128, 10, 128, 128, 128);
  g.addColorStop(0, "rgba(255,226,170,.55)");
  g.addColorStop(0.5, "rgba(255,200,130,.16)");
  g.addColorStop(1, "rgba(255,200,130,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

export function createHall(o: HallOptions): Hall {
  const renderer = new THREE.WebGLRenderer({
    canvas: o.canvas,
    antialias: !o.compact,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio, o.compact ? 1.5 : 1.75),
  );
  const inkSky = new THREE.Color(0x142b40),
    daylightSky = new THREE.Color(0xbed6e8),
    inkTarget = inkSky.clone().convertLinearToSRGB();
  renderer.setClearColor(o.intro === "none" ? daylightSky : inkSky, 1);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 160);
  const corridorCamera = new THREE.PerspectiveCamera(72, 1, 0.05, 160);
  // The corridor and the wall use different viewpoints during the handoff.
  // Keep the outgoing image over the wall; the opening never exposes a clear frame.
  const transition = new THREE.Scene();
  const screen = new THREE.Camera();
  const screenGeo = new THREE.PlaneGeometry(2, 2);
  const screenMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    uniforms: {
      uPrints: { value: null },
      uProgress: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uPrints;
      uniform float uProgress;
      varying vec2 vUv;
      void main() {
        // Open from the end of the corridor, with a feathered edge instead of a hard cut.
        float radius = mix(-0.2, 1.27, uProgress);
        float dist = length((vUv - vec2(0.5, 0.45)) * 1.4);
        float alpha = smoothstep(radius - 0.2, radius + 0.2, dist);
        gl_FragColor = vec4(texture2D(uPrints, vUv).rgb, alpha);
      }
    `,
  });
  const screenQuad = new THREE.Mesh(screenGeo, screenMat);
  screenQuad.frustumCulled = false;
  transition.add(screenQuad);
  const bufferSize = new THREE.Vector2();
  let corridorFrame: THREE.WebGLRenderTarget | null = null;
  function sizeCorridorFrame() {
    if (!corridorFrame) return;
    renderer.getDrawingBufferSize(bufferSize);
    const scale = Math.min(
      1,
      (o.compact ? 960 : 1920) / Math.max(bufferSize.x, bufferSize.y),
    );
    corridorFrame.setSize(
      Math.max(1, Math.round(bufferSize.x * scale)),
      Math.max(1, Math.round(bufferSize.y * scale)),
    );
  }
  function releaseCorridorFrame() {
    corridorFrame?.dispose();
    corridorFrame = null;
    screenMat.uniforms.uPrints.value = null;
  }

  // Wall of cards: one instanced draw for the tunnel and the dome.
  const { matrices, tunnelCount, wall, shelf } = layout(
    o.compact,
    o.atlas.wallTiles,
  );
  const count = matrices.length;
  const muralTex = o.mural ? new THREE.Texture(o.mural) : null;
  if (muralTex) {
    muralTex.wrapS = THREE.MirroredRepeatWrapping;
    muralTex.anisotropy = aniso;
    muralTex.needsUpdate = true;
  }
  // Beyond the printed rings, frame the same mountain that appears on the gallery wall.
  // Draw behind the geometry in both the direct and offscreen corridor passes.
  const horizonMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      uLandscape: { value: muralTex },
      uHasPhoto: { value: Boolean(muralTex) },
      uAspect: { value: 1 },
      uFlight: { value: 0 },
    },
    vertexShader: screenMat.vertexShader,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform sampler2D uLandscape;
      uniform bool uHasPhoto;
      uniform float uAspect, uFlight;
      void main() {
        vec2 point = (vUv - vec2(0.5, 0.44)) * vec2(uAspect, 1.0);
        float scale = mix(0.56, 1.25, uFlight);
        vec2 uv = point / (scale * vec2(1.7778, 1.0)) + vec2(0.50, 0.63);
        vec3 ink = vec3(0.10, 0.125, 0.13);
        vec3 sky = mix(vec3(0.63, 0.76, 0.80), vec3(0.99, 0.83, 0.62), exp(-5.0 * abs(uv.y - 0.55)));
        vec3 view = uHasPhoto ? texture2D(uLandscape, clamp(uv, 0.001, 0.999)).rgb : sky;
        float edge = max(abs(uv.x - 0.5), abs(uv.y - 0.5));
        view = mix(view * vec3(1.02, 0.98, 0.92), ink, smoothstep(0.32, 0.64, edge));
        gl_FragColor = vec4(view, 1.0);
      }
    `,
  });
  const horizon = new THREE.Mesh(screenGeo, horizonMat);
  horizon.frustumCulled = false;
  horizon.renderOrder = -1;
  scene.add(horizon);
  // An unbroken lining catches the light between prints; the lake is seen through
  // the mouth, not repeated in the gaps between the pages.
  const liningGeo = new THREE.TubeGeometry(tunnel, 112, 1, 48, false);
  const liningPositions = liningGeo.attributes.position;
  const point = new THREE.Vector3();
  for (let ring = 0; ring <= 112; ring++) {
    const s = ring / 112;
    const center = tunnel.getPointAt(s);
    for (let side = 0; side <= 48; side++) {
      const i = ring * 49 + side;
      point
        .fromBufferAttribute(liningPositions, i)
        .sub(center)
        .multiplyScalar(tunnelRadius(s) * 1.13)
        .add(center);
      liningPositions.setXYZ(i, point.x, point.y, point.z);
    }
  }
  const liningMat = new THREE.MeshBasicMaterial({
    color: 0x31342f,
    side: THREE.BackSide,
  });
  const lining = new THREE.Mesh(liningGeo, liningMat);
  scene.add(lining);
  const atlasTex = new THREE.CanvasTexture(o.atlas.canvas);
  atlasTex.anisotropy = aniso;
  atlasTex.minFilter = THREE.LinearMipmapLinearFilter;
  const cardMat = new THREE.ShaderMaterial({
    vertexShader: cardVertex,
    fragmentShader: cardFragment,
    side: THREE.DoubleSide,
    uniforms: {
      uAtlas: { value: atlasTex },
      uTunnelCount: { value: tunnelCount },
      uWallOnly: { value: false },
      uDim: { value: 1 },
      uHit: { value: 0 },
      uWarm: { value: 0 },
      uFar: { value: 70 },
      uTime: { value: 0 },
      uSel: { value: o.start },
      uLiftMotion: {
        value: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1,
      },
      uHover: { value: new THREE.Vector4(-1, 0, -1, 0) },
      uFrame: { value: 0 },
    },
  });
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  const tile = new Float32Array(count * 4),
    exOf = new Float32Array(count),
    shadeOf = new Float32Array(count),
    idOf = new Float32Array(count).map((_, i) => i);
  const { cols, rows, tiles } = o.atlas;
  const padU = 1.5 / o.atlas.canvas.width,
    padV = 1.5 / o.atlas.canvas.height;
  const rnd = mulberry(42);
  for (let i = 0; i < count; i++) {
    const slot = i >= tunnelCount ? wall[i - tunnelCount] : null;
    const r0 = rnd();
    const n = slot ? slot.tile : Math.floor(r0 * o.atlas.wallTiles[0].tile);
    const cx = n % cols,
      cy = Math.floor(n / cols);
    tile.set(
      [
        cx / cols + padU,
        1 - (cy + 1) / rows + padV,
        1 / cols - 2 * padU,
        1 / rows - 2 * padV,
      ],
      i * 4,
    );
    exOf[i] = tiles[n];
    shadeOf[i] = i < tunnelCount ? 0.82 + rnd() * 0.18 : 0.9 + rnd() * 0.1;
  }
  cardGeo.setAttribute("aTile", new THREE.InstancedBufferAttribute(tile, 4));
  cardGeo.setAttribute("aEx", new THREE.InstancedBufferAttribute(exOf, 1));
  cardGeo.setAttribute("aId", new THREE.InstancedBufferAttribute(idOf, 1));
  cardGeo.setAttribute(
    "aShade",
    new THREE.InstancedBufferAttribute(shadeOf, 1),
  );
  const cards = new THREE.InstancedMesh(cardGeo, cardMat, count);
  matrices.forEach((m, i) => cards.setMatrixAt(i, m));
  cards.instanceMatrix.needsUpdate = true;
  cards.computeBoundingSphere();
  cards.frustumCulled = false;
  scene.add(cards);

  const shelfH = 10.2;
  const shelfGeo = new THREE.CylinderGeometry(
    WALL_R + 0.1,
    WALL_R + 0.1,
    shelfH,
    160,
    1,
    true,
  );
  shelfGeo.translate(0, shelfH / 2, 0);
  const shelfMat = new THREE.ShaderMaterial({
    vertexShader: shelfVertex,
    fragmentShader: shelfFragment,
    side: THREE.BackSide,
    uniforms: {
      uRows: { value: shelf.rows },
      uMural: { value: muralTex ?? atlasTex },
      uPhoto: { value: muralTex ? 1 : 0 },
      uColumns: { value: shelf.columns },
      uWidth: { value: shelf.width },
      uH: { value: shelf.h },
      uPitch: { value: shelf.pitch },
      uY0: { value: shelf.y0 },
      uFrame: { value: 0 },
      uWarm: { value: 0 },
    },
  });
  const shelves = new THREE.Mesh(shelfGeo, shelfMat);
  scene.add(shelves);

  const floorMat = new THREE.ShaderMaterial({
    vertexShader: floorVertex,
    fragmentShader: floorFragment,
    uniforms: {
      uCat: { value: new THREE.Vector2(0, -99) },
      uHero: { value: new THREE.Vector3() },
      uGlow: { value: 1 },
    },
  });
  const floorGeo = new THREE.CircleGeometry(R, 96);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  // The featured card and the warm light it throws on the wall.
  const heroGeo = new THREE.PlaneGeometry(1, CARD, 36, 1);
  const surface = heroGeo.attributes.position;
  for (let vertex = 0; vertex < surface.count; vertex++) {
    const u = surface.getX(vertex) + 0.5;
    const leaf = u < 0.42 ? u / 0.42 : (u - 0.42) / 0.58;
    surface.setZ(vertex, Math.sin(Math.PI * leaf) * 0.013);
  }
  const heroMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    toneMapped: false,
  });
  const hero = new THREE.Mesh(heroGeo, heroMat);
  const glowTex = glowTexture();
  const glowGeo = new THREE.PlaneGeometry(1.9, CARD * 2.1);
  const glowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.z = -0.08;
  hero.add(glow);
  scene.add(hero);
  const heroTex = new Map<number, THREE.CanvasTexture>();
  const textureFor = (i: number) => {
    let t = heroTex.get(i);
    if (!t) {
      t = new THREE.CanvasTexture(o.hero(i));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = aniso;
      heroTex.set(i, t);
    }
    return t;
  };

  // Camera route for the opening flight.
  const P = (s: number) => tunnel.getPointAt(s);
  const flyStart = P(0.12);
  const throat = P(0.42);
  const ahead = new THREE.Vector3();
  const route = new THREE.CatmullRomCurve3(
    [
      flyStart,
      P(0.17),
      P(0.22),
      P(0.37),
      P(0.52),
      P(0.67),
      P(0.8),
      P(0.92),
      P(0.97),
    ],
    false,
    "centripetal",
  );

  let pose = galleryPose(1.6, o.compact);
  let mode: "intro" | "settle" | "hall" = o.intro === "none" ? "hall" : "intro";
  let clock = o.intro === "short" ? FLIGHT - 0.78 : 0;
  let flightClock = clock;
  let blend = 0;
  let skipFrom = 0;
  let time = 0;
  const pos = new THREE.Vector3(),
    look = new THREE.Vector3();
  let fov = 72;
  let swap: { t: number; dir: number; next: number; done: boolean } | null =
    null;
  let queuedTurn: { next: number; dir: number } | null = null;
  let heroBase = 0;
  // Wall spin (radians around the room axis), its target and release velocity.
  let spin = 0,
    spinGoal = 0,
    spinVel = 0;
  // Open-book state: 0 = closed wall view, 1 = book fully in front.
  let open = false,
    openTime = 0,
    openK = 0,
    focusInst = -1;
  const hov = { id: -1, k: 0, prev: -1, pk: 0 };
  const Y = V(0, 1, 0);
  const tmp = new THREE.Vector3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
  /** Spin that puts wall card i dead centre. */
  const spinFor = (i: number) =>
    spin + wrap(-Math.PI / 2 - wall[i - tunnelCount].a - spin);
  let parX = 0,
    parY = 0;
  let dragTime = 0;
  const pointer = {
    x: 0,
    y: 0,
    ndc: new THREE.Vector2(),
    down: false,
    sx: 0,
    sy: 0,
    moved: false,
    hover: false,
  };
  const ray = new THREE.Raycaster();

  function resize() {
    const w = o.canvas.clientWidth || 1,
      h = o.canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    horizonMat.uniforms.uAspect.value = camera.aspect;
    camera.updateProjectionMatrix();
    corridorCamera.aspect = camera.aspect;
    corridorCamera.updateProjectionMatrix();
    sizeCorridorFrame();
    pose = galleryPose(w / h, w <= 720);
  }
  resize();
  if (mode === "hall") o.onSettled();

  function skipFlight() {
    skipFrom = blend;
    mode = "settle";
    clock = 0;
  }

  function stepCamera(dt: number) {
    const u = cardMat.uniforms;
    if (mode !== "hall") {
      clock += dt;
      if (mode === "intro") {
        flightClock = Math.min(clock, FLIGHT);
        blend = smooth(HANDOFF, FLIGHT, clock);
      } else {
        // Skip from the frame already visible, even during the handoff.
        blend = THREE.MathUtils.lerp(skipFrom, 1, smooth(0, SKIP_BLEND, clock));
      }
      const p = sine(sat(flightClock / FLIGHT));
      horizonMat.uniforms.uFlight.value = p;
      corridorCamera.position.copy(route.getPointAt(p * 0.86));
      ahead
        .copy(route.getPointAt(Math.min(1, p * 0.86 + 0.06)))
        .lerp(throat, 1 - smooth(0, 0.18, p));
      corridorCamera.lookAt(ahead);

      // The incoming view is already inside the room, and glides to the resting pose.
      pos.copy(pose.cam);
      pos.y += (1 - blend) * 0.65;
      pos.z -= (1 - blend) * 0.9;
      look.copy(pose.look);
      fov = pose.fov + (1 - blend) * 3;
      if (blend >= 1) {
        mode = "hall";
        releaseCorridorFrame();
        o.onSettled();
      }
    } else {
      // Calm horizontal spin only: no pitch flips, damped, with inertia.
      if (!pointer.down) {
        const decay = Math.exp(-WALL_DRAG.friction * dt);
        spinGoal += (spinVel * (1 - decay)) / WALL_DRAG.friction;
        spinVel *= decay;
      }
      if (reduced) spin = spinGoal;
      else {
        const step = (spinGoal - spin) * (1 - Math.exp(-WALL_DRAG.follow * dt));
        const limit = WALL_DRAG.maxSpeed * Math.min(dt, 0.06);
        spin += THREE.MathUtils.clamp(step, -limit, limit);
      }
      // A reversible timeline avoids stacking two front-loaded eases on the first frames.
      openTime = reduced
        ? Number(open)
        : sat(openTime + (open ? dt / READING.open : -dt / READING.close));
      openK = sine(openTime);
      pos.copy(pose.cam);
      pos.z -= READING.dolly * openK;
      pos.applyAxisAngle(Y, spin);
      look.copy(pose.look).applyAxisAngle(Y, spin);
      fov = pose.fov;
      u.uHit.value = 0;
      u.uFrame.value = openK;
      heroBase = openK;
    }
    camera.position.copy(pos);
    camera.lookAt(look);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }

  function stepHero(dt: number) {
    let dx = 0,
      dz = 0,
      dyaw = 0,
      alpha = 1;
    if (swap) {
      swap.t += dt;
      const k = sat(swap.t / READING.swap);
      const outgoing = k < 0.5;
      if (!outgoing && !swap.done) {
        heroMat.map = textureFor(swap.next);
        heroMat.needsUpdate = true;
        swap.done = true;
      }
      // Turn in place: a little sideways travel, scaled to the actual page width.
      const envelope = sine(outgoing ? 2 * k : 2 * (1 - k));
      const side = outgoing ? -swap.dir : swap.dir;
      dx = side * pose.heroW * 0.13 * envelope;
      dz = -0.2 * envelope;
      dyaw = side * 0.11 * envelope;
      alpha = 1 - envelope;
      if (k >= 1) {
        swap =
          queuedTurn && queuedTurn.next !== swap.next
            ? { ...queuedTurn, t: 0, done: false }
            : null;
        queuedTurn = null;
      }
    }
    const k = heroBase;
    tmp
      .copy(pose.hero)
      .add(V(dx, 0, dz))
      .applyAxisAngle(Y, spin);
    let w0 = pose.heroW,
      facing = spin + pose.heroYaw;
    if (focusInst >= tunnelCount) {
      const c = wall[focusInst - tunnelCount];
      const from = V(
        WALL_R * 0.97 * Math.cos(c.a),
        c.y,
        WALL_R * 0.97 * Math.sin(c.a),
      );
      tmp.lerpVectors(from, tmp, k);
      w0 = c.w;
      facing += wrap(-Math.PI / 2 - c.a - facing) * (1 - k);
    }
    hero.position.copy(tmp);
    hero.rotation.y = facing + dyaw + (open && fine ? parX * 0.025 : 0);
    hero.rotation.x = open && fine ? -parY * 0.018 : 0;
    const fromHeight =
      focusInst >= tunnelCount ? wall[focusInst - tunnelCount].h : w0 * CARD;
    hero.scale.set(
      THREE.MathUtils.lerp(w0, pose.heroW, k),
      THREE.MathUtils.lerp(fromHeight / CARD, pose.heroW, k),
      1,
    );
    const opacity = Math.min(1, heroBase * 1.8) * alpha;
    heroMat.opacity = opacity;
    hero.visible = opacity > 0.01;
    glowMat.opacity = opacity * 0.9;
    floorMat.uniforms.uHero.value.set(
      hero.position.x,
      hero.position.z + 0.3,
      opacity,
    );
    return alpha;
  }

  function pick(): { hero: boolean; ex: number; inst: number } {
    ray.setFromCamera(pointer.ndc, camera);
    if (open && hero.visible && ray.intersectObject(hero, false).length)
      return { hero: true, ex: -1, inst: -1 };
    const hit = ray
      .intersectObject(cards, false)
      .find((entry) => (entry.instanceId ?? -1) >= tunnelCount);
    const inst = hit?.instanceId ?? -1;
    return { hero: false, ex: inst >= 0 ? exOf[inst] : -1, inst };
  }

  function openCard(inst: number, dir = 1) {
    const ex = exOf[inst];
    if (ex < 0) return;
    const previous = cardMat.uniforms.uSel.value;
    // Take a book off the wall; don't rotate the whole room towards each selection.
    if (!open) spinGoal = spin;
    focusInst = inst;
    spinVel = 0;
    if (open && openK > 0.7 && previous !== ex && !reduced) {
      if (swap && !swap.done) {
        // Rapid clicks before the midpoint change the destination without restarting the fade.
        swap.next = ex;
      } else if (swap) {
        queuedTurn = { next: ex, dir };
      } else {
        swap = { t: 0, dir, next: ex, done: false };
      }
    } else {
      swap = queuedTurn = null;
      heroMat.map = textureFor(ex);
      heroMat.needsUpdate = true;
    }
    cardMat.uniforms.uSel.value = ex;
    open = true;
    o.onPick(ex);
    o.onOpen?.(true);
  }
  function closeBook() {
    if (!open) return;
    open = false;
    spinVel = 0;
    swap = queuedTurn = null;
    o.onOpen?.(false);
  }
  function nearestCardOf(ex: number) {
    let best = -1,
      bd = Infinity;
    for (let i = tunnelCount; i < count; i++) {
      if (exOf[i] !== ex) continue;
      const d = Math.abs(spinFor(i) - spin);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    return best;
  }

  function highlight(id: number) {
    if (hov.id === id) return;
    Object.assign(hov, { prev: hov.id, pk: hov.k, id, k: 0 });
    o.onHover?.(id < 0 ? null : exOf[id]);
  }

  const fine = matchMedia("(pointer: fine)").matches;
  function onMove(e: PointerEvent) {
    if (!e.isPrimary) return;
    const r = o.canvas.getBoundingClientRect();
    pointer.ndc.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
    if (fine && !reduced) {
      parX = pointer.ndc.x;
      parY = pointer.ndc.y;
    }
    if (pointer.down) {
      const dx = e.clientX - pointer.x;
      pointer.x = e.clientX;
      if (Math.hypot(e.clientX - pointer.sx, e.clientY - pointer.sy) > 6)
        pointer.moved = true;
      if (mode === "hall" && !open && pointer.moved) {
        highlight(-1);
        const d =
          dx * (e.pointerType === "touch" ? WALL_DRAG.touch : WALL_DRAG.mouse);
        spinGoal += d;
        const seconds = Math.max(0.004, (e.timeStamp - dragTime) / 1000);
        const sample = THREE.MathUtils.clamp(
          d / seconds,
          -WALL_DRAG.releaseSpeed,
          WALL_DRAG.releaseSpeed,
        );
        spinVel = reduced
          ? 0
          : THREE.MathUtils.lerp(spinVel, sample, 1 - Math.exp(-18 * seconds));
        dragTime = e.timeStamp;
      }
    }
    pointer.hover = true;
  }
  function onDown(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) return;
    if (mode === "hall" && !open) spinGoal = spin;
    if (mode === "hall" && !open) {
      if (e.pointerType === "touch") {
        const box = o.canvas.getBoundingClientRect();
        pointer.ndc.set(
          (2 * (e.clientX - box.left)) / box.width - 1,
          1 - (2 * (e.clientY - box.top)) / box.height,
        );
        const hit = pick();
        highlight(hit.inst >= tunnelCount && hit.ex >= 0 ? hit.inst : -1);
      } else highlight(-1);
      o.canvas.style.cursor = "grabbing";
    }
    dragTime = e.timeStamp;
    pointer.down = true;
    pointer.moved = false;
    pointer.x = pointer.sx = e.clientX;
    pointer.sy = e.clientY;
    spinVel = 0;
    if (e.pointerType === "mouse") o.canvas.setPointerCapture(e.pointerId);
  }
  function onUp(e: PointerEvent) {
    if (!e.isPrimary || !pointer.down) return;
    pointer.down = false;
    if (e.pointerType === "touch") highlight(-1);
    if (pointer.moved) {
      // A fast swipe can leave a large unrendered target. Don't chase it after release.
      if (!reduced)
        spinGoal =
          spin +
          THREE.MathUtils.clamp(
            spinGoal - spin,
            -WALL_DRAG.releaseGap,
            WALL_DRAG.releaseGap,
          );
      if (e.timeStamp - dragTime > 80) spinVel = 0;
      return;
    }
    onMove(e);
    if (mode !== "hall") return;
    const hit = pick();
    if (open && hit.hero) o.onHero();
    else if (
      hit.inst >= tunnelCount &&
      hit.ex >= 0 &&
      (!open || hit.inst !== focusInst)
    )
      openCard(hit.inst);
    else closeBook();
  }
  function onLeave(e: PointerEvent) {
    if (!e.isPrimary) return;
    if (pointer.down) {
      spinGoal = spin;
      spinVel = 0;
    }
    parX = parY = 0;
    highlight(-1);
    pointer.hover = false;
    pointer.down = false;
  }
  o.canvas.addEventListener("pointermove", onMove);
  o.canvas.addEventListener("pointerdown", onDown);
  o.canvas.addEventListener("pointerup", onUp);
  o.canvas.addEventListener("pointerleave", onLeave);
  o.canvas.addEventListener("pointercancel", onLeave);
  const ro = new ResizeObserver(resize);
  ro.observe(o.canvas);

  let last = performance.now();
  let frame = 0;
  function loop(now: number) {
    const elapsed = Math.max(0, (now - last) / 1000);
    const dt = Math.min(0.05, elapsed);
    last = now;
    time += dt;
    cardMat.uniforms.uTime.value = time;
    stepCamera(elapsed);
    stepHero(elapsed);
    if (
      fine &&
      pointer.hover &&
      !pointer.down &&
      mode === "hall" &&
      frame++ % 3 === 0
    ) {
      const hit = pick();
      const id =
        !open && hit.inst >= tunnelCount && hit.ex >= 0 ? hit.inst : -1;
      highlight(id);
      o.canvas.style.cursor =
        hit.hero || id >= 0 ? "pointer" : open ? "zoom-out" : "grab";
    }
    const f = 1 - Math.pow(0.0005, dt);
    hov.k += ((hov.id >= 0 ? 1 : 0) - hov.k) * f;
    hov.pk -= hov.pk * f;
    cardMat.uniforms.uHover.value.set(hov.id, hov.k, hov.prev, hov.pk);
    if (mode !== "hall") {
      horizon.visible = lining.visible = true;
      cards.count = tunnelCount;
      cardMat.uniforms.uWallOnly.value = false;
      shelves.visible = floor.visible = false;
      cardMat.uniforms.uDim.value = 0.92;
      cardMat.uniforms.uWarm.value = 0;
      if (blend > 0) {
        if (!corridorFrame) {
          corridorFrame = new THREE.WebGLRenderTarget(1, 1);
          corridorFrame.samples = o.compact
            ? 0
            : Math.min(2, renderer.capabilities.maxSamples);
          sizeCorridorFrame();
        }
        renderer.setRenderTarget(corridorFrame);
        // These custom materials output display-space RGB, including in the target.
        renderer.setClearColor(inkTarget, 1);
      } else {
        renderer.setClearColor(inkSky, 1);
      }
      renderer.render(scene, corridorCamera);
      if (blend === 0) return;
      renderer.setRenderTarget(null);
    }

    horizon.visible = lining.visible = false;
    cards.count = count;
    cardMat.uniforms.uWallOnly.value = true;
    shelves.visible = floor.visible = true;
    cardMat.uniforms.uDim.value = cardMat.uniforms.uWarm.value = 1;
    floorMat.uniforms.uGlow.value = 0.58 - 0.2 * openK;
    shelfMat.uniforms.uFrame.value = cardMat.uniforms.uFrame.value;
    shelfMat.uniforms.uWarm.value = cardMat.uniforms.uWarm.value;
    renderer.setClearColor(daylightSky, 1);
    renderer.render(scene, camera);
    if (corridorFrame) {
      screenMat.uniforms.uPrints.value = corridorFrame.texture;
      screenMat.uniforms.uProgress.value = blend;
      renderer.autoClear = false;
      renderer.render(transition, screen);
      renderer.autoClear = true;
    }
  }
  loop(last);

  const api: Hall = {
    select(index, dir) {
      if (mode !== "hall") return;
      const inst = nearestCardOf(index);
      if (inst >= 0) openCard(inst, dir);
    },
    close() {
      closeBook();
    },
    skip() {
      if (mode === "intro") skipFlight();
    },
    setRunning(on) {
      if (on) {
        last = performance.now();
        renderer.setAnimationLoop(loop);
      } else renderer.setAnimationLoop(null);
    },
    dispose() {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      o.canvas.removeEventListener("pointermove", onMove);
      o.canvas.removeEventListener("pointerdown", onDown);
      o.canvas.removeEventListener("pointerup", onUp);
      o.canvas.removeEventListener("pointerleave", onLeave);
      o.canvas.removeEventListener("pointercancel", onLeave);
      releaseCorridorFrame();
      [
        cardGeo,
        floorGeo,
        heroGeo,
        glowGeo,
        shelfGeo,
        screenGeo,
        liningGeo,
      ].forEach((g) => g.dispose());
      [
        cardMat,
        floorMat,
        heroMat,
        glowMat,
        shelfMat,
        screenMat,
        horizonMat,
        liningMat,
      ].forEach((m) => m.dispose());
      [atlasTex, glowTex, ...heroTex.values()].forEach((t) => t.dispose());
      muralTex?.dispose();
      cards.dispose();
      renderer.dispose();
    },
  };
  return api;
}
