import * as THREE from 'three';
import * as S from './shaders';

export const QUALITY = {
  low:    { size: 72,  dpr: 1.0,  bloom: 3 },
  medium: { size: 144, dpr: 1.25, bloom: 4 },
  high:   { size: 224, dpr: 1.5,  bloom: 5 },
  ultra:  { size: 320, dpr: 2.0,  bloom: 6 },
} as const;
export type QName = keyof typeof QUALITY;

const mat = (vs: string, fs: string, uniforms: Record<string, { value: unknown }>, extra: Partial<THREE.ShaderMaterialParameters> = {}) =>
  new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms, glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, ...extra });
/** premultiplied: rgb adds light, alpha occludes what is behind */
const PREMUL = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;

export class Gfx {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(50, 1, 0.5, 600);
  private quadScene = new THREE.Scene();
  private quadCam = new THREE.Camera();
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  // particles
  quality: QName = 'high';
  size = 0;
  activeRows = 0;
  private rtA!: THREE.WebGLRenderTarget;
  private rtB!: THREE.WebGLRenderTarget;
  private seedTex!: THREE.DataTexture;
  textTex!: THREE.DataTexture;
  private points?: THREE.Points;
  private trails?: THREE.LineSegments;
  sim: THREE.ShaderMaterial;
  pUni: Record<string, { value: any }>;
  // bodies
  private maxBodies = 1400;
  private bPos = new Float32Array(this.maxBodies * 4);
  private bCol = new Float32Array(this.maxBodies * 4);
  private bMisc = new Float32Array(this.maxBodies * 4);
  private bodyGeo = new THREE.InstancedBufferGeometry();
  private bodyN = 0;
  private top = { n: 0, max: 200, pos: new Float32Array(800), col: new Float32Array(800), misc: new Float32Array(800), geo: new THREE.InstancedBufferGeometry() };
  // sparks
  private maxSparks = 4000;
  private sPos = new Float32Array(this.maxSparks * 3);
  private sVel = new Float32Array(this.maxSparks * 3);
  private sCol = new Float32Array(this.maxSparks * 3);
  private sBase = new Float32Array(this.maxSparks * 3);
  private sSize = new Float32Array(this.maxSparks);
  private sLife = new Float32Array(this.maxSparks);
  private sMax = new Float32Array(this.maxSparks);
  private sHead = 0;
  private sparkGeo = new THREE.BufferGeometry();
  // bg + post
  private bg: THREE.ShaderMaterial;
  private stars: THREE.ShaderMaterial;
  private hdr: THREE.WebGLRenderTarget;
  private mips: THREE.WebGLRenderTarget[] = [];
  private down = mat(S.QUAD_VS, S.DOWN_FS, { tex: { value: null }, texel: { value: new THREE.Vector2() }, uThresh: { value: 0 } });
  private up = mat(S.QUAD_VS, S.UP_FS, { tex: { value: null }, texel: { value: new THREE.Vector2() } },
    { transparent: true, blending: THREE.AdditiveBlending });
  final: THREE.ShaderMaterial;
  dprScale = 1;
  w = 1; h = 1;
  bodyUni = { uTime: { value: 0 } };

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.quad.frustumCulled = false;
    this.quadScene.add(this.quad);

    const wells = Array.from({ length: 10 }, () => new THREE.Vector4());
    const shocks = Array.from({ length: 6 }, () => new THREE.Vector4());
    this.sim = mat(S.QUAD_VS, S.SIM_FS, {
      uPos: { value: null }, uVel: { value: null }, uSeed: { value: null }, uText: { value: null },
      uDt: { value: 1 / 60 }, uTime: { value: 0 }, uRadius: { value: 1 }, uMix: { value: 1 }, uSpring: { value: 14 }, uDamp: { value: 4.2 },
      uFollow: { value: 0.7 }, uNoise: { value: 0.6 }, uSwirl: { value: 0 }, uCollapse: { value: 0 }, uFree: { value: 0 }, uFreeFrac: { value: 0.14 },
      uSpin: { value: 1 }, uShieldAng: { value: 0 }, uMoveAng: { value: 0 }, uInit: { value: 1 }, uFormA: { value: 0 }, uFormB: { value: 0 },
      uCenter: { value: new THREE.Vector3() }, uCenterVel: { value: new THREE.Vector3() }, uWells: { value: wells },
      uWellSwirl: { value: new Array(10).fill(0) }, uPointer: { value: new THREE.Vector2(999, 999) }, uPointerVel: { value: new THREE.Vector2() },
      uShock: { value: shocks },
    });
    this.pUni = {
      uPos: { value: null }, uVel: { value: null }, uSeed: { value: null }, uColA: { value: new THREE.Color(0x4eeaff) },
      uColB: { value: new THREE.Color(0x3c5bd8) }, uColC: { value: new THREE.Color(0xffd494) }, uCenter: this.sim.uniforms.uCenter,
      uCenterVel: this.sim.uniforms.uCenterVel, uRadius: this.sim.uniforms.uRadius, uIntensity: { value: 0.6 }, uFlash: { value: 0 },
      uDark: { value: 0 }, uSize: { value: 90 }, uPx: { value: 1 }, uTrail: { value: 0.07 },
    };

    // nebula generated once, then only sampled
    const neb = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    const gen = mat(S.QUAD_VS, S.NEB_GEN_FS, {});
    this.pass(gen, neb);
    gen.dispose();
    this.bg = mat(S.QUAD_VS, S.BG_FS, { uNeb: { value: neb.texture }, uCam: { value: new THREE.Vector2() }, uTime: { value: 0 }, uAspect: { value: 1 },
      uTint1: { value: new THREE.Color(0x2b4a8c) }, uTint2: { value: new THREE.Color(0x6a4aa8) } });
    const bgMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.bg);
    bgMesh.frustumCulled = false; bgMesh.renderOrder = -10; this.scene.add(bgMesh);

    const starN = 2600, sd = new Float32Array(starN * 4);
    for (let i = 0; i < starN; i++) { sd[i * 4] = Math.random(); sd[i * 4 + 1] = Math.random(); sd[i * 4 + 2] = Math.pow(Math.random(), 2.2); sd[i * 4 + 3] = Math.random(); }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(starN * 3), 3));
    sg.setAttribute('star', new THREE.BufferAttribute(sd, 4));
    this.stars = mat(S.STAR_VS, S.STAR_FS, { uCam: this.bg.uniforms.uCam, uTime: this.bg.uniforms.uTime, uPx: this.pUni.uPx, uAspect: this.bg.uniforms.uAspect, uZoom: { value: 0 } }, PREMUL);
    const st = new THREE.Points(sg, this.stars); st.frustumCulled = false; st.renderOrder = -9; this.scene.add(st);

    // bodies
    const base = new THREE.PlaneGeometry(2, 2);
    this.bodyGeo.index = base.index;
    this.bodyGeo.setAttribute('position', base.attributes.position);
    for (const [n, a] of [['iPos', this.bPos], ['iCol', this.bCol], ['iMisc', this.bMisc]] as const)
      this.bodyGeo.setAttribute(n, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage));
    const bm = new THREE.Mesh(this.bodyGeo, mat(S.BODY_VS, S.BODY_FS, this.bodyUni, { ...PREMUL, side: THREE.DoubleSide }));
    bm.frustumCulled = false; bm.renderOrder = 1; this.scene.add(bm);

    const tg2 = this.top.geo; tg2.index = base.index; tg2.setAttribute('position', base.attributes.position);
    for (const [n, a] of [['iPos', this.top.pos], ['iCol', this.top.col], ['iMisc', this.top.misc]] as const) tg2.setAttribute(n, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage));
    const om = new THREE.Mesh(tg2, bm.material); om.frustumCulled = false; om.renderOrder = 4; this.scene.add(om);

    // sparks
    this.sparkGeo.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkGeo.setAttribute('col', new THREE.BufferAttribute(this.sCol, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparkGeo.setAttribute('size', new THREE.BufferAttribute(this.sSize, 1).setUsage(THREE.DynamicDrawUsage));
    const sp = new THREE.Points(this.sparkGeo, mat(S.SPARK_VS, S.POINT_FS.replace('vCol', 'vC').replace(/vCol/g, 'vC'), { uPx: this.pUni.uPx }, PREMUL));
    sp.frustumCulled = false; sp.renderOrder = 3; this.scene.add(sp);

    this.hdr = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    this.final = mat(S.QUAD_VS, S.FINAL_FS, { tScene: { value: this.hdr.texture }, tBloom: { value: null }, uBloom: { value: 0.75 }, uTime: { value: 0 },
      uHurt: { value: 0 }, uWarp: { value: 0 }, uFlash: { value: 0 }, uAspect: { value: 1 }, uFade: { value: 1 }, uDistort: { value: 0 },
      uLens: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) } });
  }

  private pass(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    this.quad.material = m;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCam);
  }

  setQuality(q: QName) {
    this.quality = q;
    const size = QUALITY[q].size;
    if (size !== this.size) this.initParticles(size);
    this.activeRows = size;
    this.applyRows();
    this.resize();
  }

  private initParticles(size: number) {
    this.rtA?.dispose(); this.rtB?.dispose(); this.seedTex?.dispose(); this.textTex?.dispose();
    for (const o of [this.points, this.trails]) if (o) { this.scene.remove(o); o.geometry.dispose(); (o.material as THREE.Material).dispose(); }
    this.size = size;
    const opts = { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, count: 2 } as const;
    this.rtA = new THREE.WebGLRenderTarget(size, size, opts);
    this.rtB = new THREE.WebGLRenderTarget(size, size, opts);
    const seed = new Float32Array(size * size * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    this.seedTex = new THREE.DataTexture(seed, size, size, THREE.RGBAFormat, THREE.FloatType);
    this.seedTex.needsUpdate = true;
    this.textTex = new THREE.DataTexture(new Float32Array(size * size * 4), size, size, THREE.RGBAFormat, THREE.FloatType);
    this.textTex.needsUpdate = true;
    this.sim.uniforms.uSeed.value = this.seedTex;
    this.sim.uniforms.uText.value = this.textTex;
    this.pUni.uSeed.value = this.seedTex;
    this.sim.uniforms.uInit.value = 1;

    const n = size * size;
    const ref = new Float32Array(n * 2), tref = new Float32Array(n * 4), end = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const u = (i % size + 0.5) / size, v = (Math.floor(i / size) + 0.5) / size;
      ref[i * 2] = u; ref[i * 2 + 1] = v;
      tref.set([u, v, u, v], i * 4); end[i * 2 + 1] = 1;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    pg.setAttribute('ref', new THREE.BufferAttribute(ref, 2));
    this.points = new THREE.Points(pg, mat(S.POINT_VS, S.POINT_FS, this.pUni, PREMUL));
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    tg.setAttribute('ref', new THREE.BufferAttribute(tref, 2));
    tg.setAttribute('end', new THREE.BufferAttribute(end, 1));
    this.trails = new THREE.LineSegments(tg, mat(S.TRAIL_VS, S.TRAIL_FS, this.pUni, PREMUL));
    this.points.frustumCulled = this.trails.frustumCulled = false;
    this.trails.renderOrder = 2; this.points.renderOrder = 2;
    this.scene.add(this.trails, this.points);
  }

  /** dynamic resolution of the simulation: any row prefix is a uniform random subset */
  applyRows() {
    const n = this.activeRows * this.size;
    this.points!.geometry.setDrawRange(0, n);
    this.trails!.geometry.setDrawRange(0, n * 2);
  }
  get particleCount() { return this.activeRows * this.size; }
  setTrails(on: boolean) { this.trails!.visible = on; }

  simulate(dt: number, time: number) {
    const u = this.sim.uniforms;
    u.uDt.value = dt; u.uTime.value = time;
    u.uPos.value = this.rtA.textures[0]; u.uVel.value = this.rtA.textures[1];
    this.rtB.scissorTest = !u.uInit.value;
    this.rtB.scissor.set(0, 0, this.size, this.activeRows);
    this.pass(this.sim, this.rtB);
    [this.rtA, this.rtB] = [this.rtB, this.rtA];
    u.uInit.value = 0;
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, QUALITY[this.quality].dpr) * this.dprScale;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.w = w; this.h = h;
    const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    this.hdr.setSize(W, H);
    this.mips.forEach((m) => m.dispose());
    this.mips = [];
    let mw = W, mh = H;
    for (let i = 0; i < QUALITY[this.quality].bloom; i++) {
      mw = Math.max(2, mw >> 1); mh = Math.max(2, mh >> 1);
      this.mips.push(new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, depthBuffer: false }));
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.bg.uniforms.uAspect.value = w / h;
    this.final.uniforms.uAspect.value = w / h;
    this.pUni.uPx.value = pr * h / 900;
  }

  // ---- per-frame entity submission ----
  begin() { this.bodyN = 0; this.top.n = 0; }
  over(x: number, y: number, r: number, type: number, color: THREE.Color, alpha = 1, seed = 0, rot = 0, aspect = 1) {
    const t = this.top; if (t.n >= t.max) return; const i = t.n++ * 4;
    t.pos.set([x, y, 0, r], i); t.col.set([color.r, color.g, color.b, alpha], i); t.misc.set([type, seed, rot, aspect], i);
  }
  body(x: number, y: number, z: number, r: number, type: number, color: THREE.Color, alpha = 1, seed = 0, rot = 0, aspect = 1) {
    if (this.bodyN >= this.maxBodies) return;
    const i = this.bodyN++ * 4;
    this.bPos[i] = x; this.bPos[i + 1] = y; this.bPos[i + 2] = z; this.bPos[i + 3] = r;
    this.bCol[i] = color.r; this.bCol[i + 1] = color.g; this.bCol[i + 2] = color.b; this.bCol[i + 3] = alpha;
    this.bMisc[i] = type; this.bMisc[i + 1] = seed; this.bMisc[i + 2] = rot; this.bMisc[i + 3] = aspect;
  }
  burst(x: number, y: number, color: THREE.Color, n: number, speed: number, life = 1, size = 0.5) {
    for (let k = 0; k < n; k++) {
      const i = this.sHead; this.sHead = (this.sHead + 1) % this.maxSparks;
      const a = Math.random() * Math.PI * 2, s = speed * (0.2 + Math.random());
      this.sPos.set([x, y, 0], i * 3);
      this.sVel.set([Math.cos(a) * s, Math.sin(a) * s, (Math.random() - 0.5) * s * 0.7], i * 3);
      this.sBase.set([color.r, color.g, color.b], i * 3);
      this.sMax[i] = this.sLife[i] = life * (0.5 + Math.random());
      this.sSize[i] = size * (0.4 + Math.random() * 1.2);
    }
  }
  updateSparks(dt: number, ax: number, ay: number, pull: number) {
    const drag = Math.exp(-1.6 * dt);
    for (let i = 0; i < this.maxSparks; i++) {
      if (this.sLife[i] <= 0) continue;
      const j = i * 3;
      this.sLife[i] -= dt;
      const dx = ax - this.sPos[j], dy = ay - this.sPos[j + 1], f = pull * dt / (dx * dx + dy * dy + 4);
      this.sVel[j] = this.sVel[j] * drag + dx * f; this.sVel[j + 1] = this.sVel[j + 1] * drag + dy * f; this.sVel[j + 2] *= drag;
      this.sPos[j] += this.sVel[j] * dt; this.sPos[j + 1] += this.sVel[j + 1] * dt; this.sPos[j + 2] += this.sVel[j + 2] * dt;
      const a = Math.max(0, this.sLife[i] / this.sMax[i]);
      this.sCol[j] = this.sBase[j] * a * 1.3; this.sCol[j + 1] = this.sBase[j + 1] * a * 1.3; this.sCol[j + 2] = this.sBase[j + 2] * a * 1.3;
      if (this.sLife[i] <= 0) this.sSize[i] = 0;
    }
  }
  clearSparks() { this.sLife.fill(0); this.sSize.fill(0); }

  render(time: number, camX: number, camY: number) {
    const r = this.renderer;
    this.bg.uniforms.uTime.value = time;
    (this.bg.uniforms.uCam.value as THREE.Vector2).set(camX, camY);
    this.bodyUni.uTime.value = time;
    this.final.uniforms.uTime.value = time;
    this.pUni.uPos.value = this.rtA.textures[0];
    this.pUni.uVel.value = this.rtA.textures[1];
    this.bodyGeo.instanceCount = this.bodyN;
    for (const n of ['iPos', 'iCol', 'iMisc']) {
      const a = this.bodyGeo.attributes[n] as THREE.InstancedBufferAttribute;
      a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(4, this.bodyN * 4)); a.needsUpdate = true;
    }
    this.top.geo.instanceCount = this.top.n;
    for (const n of ['iPos', 'iCol', 'iMisc']) this.top.geo.attributes[n].needsUpdate = true;
    for (const n of ['position', 'col', 'size']) this.sparkGeo.attributes[n].needsUpdate = true;
    r.setRenderTarget(this.hdr); r.clear(); r.render(this.scene, this.camera);
    let src = this.hdr;
    this.mips.forEach((m, i) => {
      this.down.uniforms.tex.value = src.texture;
      (this.down.uniforms.texel.value as THREE.Vector2).set(1 / src.width, 1 / src.height);
      this.down.uniforms.uThresh.value = i === 0 ? 0.68 : 0;
      this.pass(this.down, m); src = m;
    });
    for (let i = this.mips.length - 1; i > 0; i--) {
      this.up.uniforms.tex.value = this.mips[i].texture;
      (this.up.uniforms.texel.value as THREE.Vector2).set(0.5 / this.mips[i].width, 0.5 / this.mips[i].height);
      this.pass(this.up, this.mips[i - 1]);
    }
    this.final.uniforms.tBloom.value = this.mips[0].texture;
    this.pass(this.final, null);
  }
}
