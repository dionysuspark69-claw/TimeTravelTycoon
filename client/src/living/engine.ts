import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { Moves, Person, type MoveIndex } from "./person";
import { Actor, Cast, mix, smooth } from "./cast";
import { ERAS, PICTURE, type Creature, type LivingEra } from "./eras";
import { FlyingBits, Glare, makePuff, makeSoft } from "./particles";
import { GRADE, HAZE, PLAIN_VERTEX, RAYS, SKY, layerFragment } from "./shaders";
import index from "@/assets/living/shared/moves.json";

const files = import.meta.glob<string>("../assets/living/*/*.{glb,webp,bin}", { eager: true, query: "?url", import: "default" });
const url = (name: string) => files[`../assets/living/${name}`];

const { Vector3, Color } = THREE;
const FLOOR = 0.1;
const FOV = 28.5;
const TALL = 2 * Math.tan((FOV * Math.PI) / 360);
const MACHINE = new Vector3(0, 0.215, 1);
const SUN = new Vector3(-13, 7.2, -9);

const SPIN = 2.7, AWAY = 3.3, REST = 7;
type Phase = "resting" | "boarding" | "spinning" | "away";

// From best to lightest. The scene steps down by itself when a device can't keep up.
const QUALITY = [
  { pixels: 2, bloom: true, shadow: 2048, samples: 4 },
  { pixels: 1.5, bloom: true, shadow: 1024, samples: 4 },
  { pixels: 1.15, bloom: false, shadow: 1024, samples: 2 },
  { pixels: 0.8, bloom: false, shadow: 512, samples: 0 },
];

export interface LivingOptions {
  era: string;
  canvas: HTMLCanvasElement;
  /** Called when even the lightest quality is too slow. */
  onTooSlow?: () => void;
  onLost?: () => void;
  onDepart?: () => void;
}

export class LivingScene {
  private era: LivingEra;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private grade: ShaderPass;
  private sun = new THREE.DirectionalLight("#ffb36b", 6.2);
  private glow = new THREE.PointLight("#ffc36a", 0, 9, 1.6);
  private sky = new THREE.Scene();
  private skyTarget = new THREE.WebGLRenderTarget(640, 296, { type: THREE.HalfFloatType });
  private skyCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private time = { value: 20 + Math.random() * 40 };
  private wind = { value: 1 };
  private lit = { value: 0 };
  private machines: THREE.Group[] = [];
  private hands: { hour: THREE.Object3D; minute: THREE.Object3D; slow: number }[] = [];
  private dialGlow: THREE.MeshStandardMaterial[] = [];
  private rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private shock!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private beam!: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private birds: THREE.Mesh[] = [];
  private bits = {} as { smoke?: FlyingBits; water?: FlyingBits; motes: FlyingBits; dust: FlyingBits; sparks: FlyingBits; steam: FlyingBits; lights: Glare };
  private creatures: { group: THREE.Group; spec: Creature; middle: { value: THREE.Vector3 }; front: { value: THREE.Vector3 } }[] = [];
  private cast!: Cast;
  private actors: Actor[] = [];

  private phase: Phase = "resting";
  private phaseTime = 0;
  private boarding = 0;
  private sinceGo = 99;
  private sinceBack = 99;
  private hand = 0;
  private refilled = true;
  private queue = 1;
  private machineCount = 1;
  private pan = 0;
  private panTo = 0;
  private size = { w: 1, h: 1 };
  private quality = 0;
  private slowFrames = { time: 0, count: 0, skip: 12, strikes: 0 };
  private last = 0;
  private raf = 0;
  private frame = 0;
  private touched = performance.now();
  private disposed = false;
  private readonly calmDevice = matchMedia("(pointer: coarse)").matches;

  constructor(private options: LivingOptions) {
    const { canvas } = options;
    this.era = ERAS[options.era];
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.32, 0.75, 0.92);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GRADE);
    this.composer.addPass(this.grade);
    canvas.addEventListener("webglcontextlost", this.lost);
  }

  private lost = (e: Event) => { e.preventDefault(); if (!this.disposed) this.options.onLost?.(); };

  async load() {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const textures = new THREE.TextureLoader();
    const picture = async (name: string) => {
      const t = await textures.loadAsync(url(`${name}.webp`));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    const { era } = this, folder = this.options.era;
    const [moves, machine, pictures, creatures, people] = await Promise.all([
      fetch(url("shared/moves.bin")).then((r) => { if (!r.ok) throw new Error("moves"); return r.arrayBuffer(); }).then((b) => new Moves(index as unknown as MoveIndex, b)),
      loader.loadAsync(url("shared/machine.glb")),
      Promise.all(era.layers.map((l) => picture(`${folder}/${l.file}`))),
      Promise.all(era.creatures.map((c) => loader.loadAsync(url(`${folder}/${c.file}.glb`)))),
      Promise.all(era.people.map((p) => loader.loadAsync(url(`people/${p.model}.glb`)))),
    ]);
    if (this.disposed) return;
    this.buildLight();
    this.buildSet(pictures);
    this.buildMachines(machine);
    creatures.forEach((c, i) => this.buildCreature(c, era.creatures[i]));
    this.buildAir();
    this.actors = era.people.map(({ height, habit, calm, unstick }, i) => {
      const person = new Person(people[i], moves, { height, calm, unstick }, FLOOR);
      this.scene.add(person.group);
      return new Actor(person, habit, moves);
    });
    this.cast = new Cast(this.actors);
    this.cast.fill(this.queue, true);
    this.applyQuality();
    this.step(0.016);
    // Have everything ready on the graphics chip before it's shown.
    this.actors.forEach((a) => { a.person.group.visible = true; });
    await this.renderer.compileAsync(this.scene, this.camera);
  }

  // ---- building the place

  private buildLight() {
    const { scene, sun, era } = this;
    sun.color.set(era.light.sun);
    sun.intensity = era.light.strength;
    sun.position.copy(SUN).multiplyScalar(1.5);
    sun.castShadow = true;
    sun.shadow.radius = 4;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 8, bottom: -7, near: 1, far: 60 });
    const key = new THREE.DirectionalLight("#ffd3a6", 1.05);
    key.position.set(-3, 5, 12);
    this.glow.position.set(0, 1.9, 2.5);
    scene.add(sun, sun.target, new THREE.HemisphereLight(era.light.sky, era.light.ground, 1.5), key, this.glow);
    // Reflections: the same golden sky, seen from the machine.
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: "varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: "varying vec3 p; void main(){ vec3 c=mix(vec3(.85,.5,.26),vec3(1.,.66,.42),smoothstep(-.4,.05,p.y)); c=mix(c,vec3(.32,.42,.62),smoothstep(.05,.7,p.y)); c+=vec3(9.,5.4,2.6)*smoothstep(.93,.99,dot(p,normalize(vec3(-13.,7.2,-9.)))); c+=vec3(1.6,1.2,.9)*smoothstep(.8,1.,dot(p,normalize(vec3(-.3,.5,1.)))); gl_FragColor=vec4(c,1.); }",
    })));
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    scene.environment = pmrem.fromScene(room, 0.02).texture;
    scene.environmentIntensity = 0.55;
    pmrem.dispose();
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(13, 2.75), new THREE.ShadowMaterial({ color: era.light.shade, opacity: 0.5, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2;
    shade.position.set(0.9, FLOOR, 0.62);
    shade.receiveShadow = true;
    shade.renderOrder = 6.5;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.9, 0.05, 1.6), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    roof.position.set(-4.3, 3.5, -0.3);
    roof.castShadow = true;
    scene.add(shade, roof);
  }

  private flat(w: number, h: number, fragmentShader: string, order: number, extra: Partial<THREE.ShaderMaterialParameters> = {}, uniforms: Record<string, THREE.IUniform> = {}) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexShader: PLAIN_VERTEX, fragmentShader, uniforms: { T: this.time, ...uniforms }, ...extra,
    }));
    mesh.renderOrder = order;
    this.scene.add(mesh);
    return mesh;
  }

  private buildSet(pictures: THREE.Texture[]) {
    const { era } = this;
    // The clouds are costly, so they're drawn small and only now and then.
    this.sky.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, uniforms: { T: this.time, sky: { value: era.sky.map((c) => new Vector3(...c)) } }, vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }", fragmentShader: SKY })));
    const sky = this.flat(260, 120, "uniform sampler2D m; varying vec2 v; void main(){ gl_FragColor=vec4(texture2D(m,v).rgb,1.); }", 0, { transparent: false }, { m: { value: this.skyTarget.texture } });
    sky.position.set(0, 6, -75);
    const layer = (map: THREE.Texture, distance: number, order: number, warp = "", colour = "") => {
      const w = (PICTURE.width * distance) / PICTURE.distance, h = w / PICTURE.aspect;
      const mesh = this.flat(w * 1.3, h * 1.3, layerFragment(warp, colour), order, {}, { m: { value: map }, W: this.wind, G: this.lit });
      mesh.position.set(0, PICTURE.height - h * 0.15, PICTURE.distance - distance);
    };
    era.layers.forEach((l, i) => layer(pictures[i], l.distance, l.order, l.warp, l.colour));
    const haze = (z: number, strength: number, colour: string, order: number) =>
      this.flat(90, 14, HAZE, order, {}, { a: { value: strength }, c: { value: new Color(colour) } }).position.set(0, 1, z);
    haze(-13, era.haze.far, era.haze.colour, 1.5);
    haze(-6, era.haze.near, era.haze.colour, 2.5);
    haze(-1.6, 0.05, era.haze.colour, 5.4);
    this.flat(44, 26, RAYS, 5.5, { blending: THREE.AdditiveBlending }).position.set(0, 3.5, -2.5);
    // The station clock runs too.
    const clock = [0.3, 0.42].map((l, i) => {
      const hand = new THREE.Mesh(new THREE.PlaneGeometry(i ? 0.035 : 0.055, l), new THREE.MeshBasicMaterial({ color: "#1d1512", transparent: true, depthWrite: false }));
      hand.geometry.translate(0, l * 0.4, 0);
      hand.position.set(0, 4.167, 0.42);
      hand.renderOrder = 6.6;
      this.scene.add(hand);
      return hand;
    });
    this.hands.push({ hour: clock[0], minute: clock[1], slow: 12 });
    for (let i = 0; i < (era.birds ? 7 : 0); i++) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(18), 3));
      const bird = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: "#4a2f3a", side: THREE.DoubleSide, transparent: true, opacity: 0.8 }));
      bird.renderOrder = 1.2;
      bird.frustumCulled = false;
      this.birds.push(bird);
      this.scene.add(bird);
    }
  }

  private buildMachines(gltf: GLTF) {
    const model = gltf.scene, box = new THREE.Box3().setFromObject(model), size = box.getSize(new Vector3()), k = 3.25 / size.y;
    model.scale.multiplyScalar(k);
    model.position.set((-(box.min.x + box.max.x) / 2) * k, -box.min.y * k, (-(box.min.z + box.max.z) / 2) * k);
    model.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.renderOrder = 8;
      const material = mesh.material as THREE.MeshStandardMaterial;
      material.envMapIntensity = 1.5;
      material.onBeforeCompile = (s) => {
        s.uniforms.G = this.lit;
        s.fragmentShader = s.fragmentShader.replace("void main() {", "uniform float G; void main() {").replace("#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\nfloat bright=dot(diffuseColor.rgb,vec3(.3,.59,.11)); float pane=smoothstep(.36,.6,bright)*smoothstep(-.1,.12,diffuseColor.r-diffuseColor.b); totalEmissiveRadiance+=vec3(1.,.62,.26)*pane*(.35+G*1.7);");
      };
    });
    const first = new THREE.Group();
    first.add(model);
    first.updateMatrixWorld(true);
    const front = new THREE.Raycaster(new Vector3(0, 0.98, 6), new Vector3(0, 0, -1)).intersectObject(model, true)[0];
    for (const main of [true, false]) {
      const group = main ? first : new THREE.Group();
      if (!main) group.add(model.clone());
      const face = new THREE.MeshStandardMaterial({ map: dial(), roughness: 0.5, emissive: "#ffcf8a", emissiveIntensity: 0.12 });
      const clock = new THREE.Group();
      clock.add(new THREE.Mesh(new THREE.CircleGeometry(0.325, 48), face));
      const [hour, minute] = [0.2, 0.27].map((l, i) => {
        const hand = new THREE.Mesh(new THREE.PlaneGeometry(i ? 0.018 : 0.03, l), new THREE.MeshBasicMaterial({ color: "#23150b" }));
        hand.geometry.translate(0, l * 0.42, 0);
        hand.position.z = 0.006 + i * 0.004;
        clock.add(hand);
        return hand;
      });
      clock.traverse((o) => { o.renderOrder = 9; });
      clock.position.set(0, 0.98, (front ? front.point.z : 1.1) + 0.03);
      group.add(clock);
      this.hands.push({ hour, minute, slow: 6 });
      this.dialGlow.push(face);
      this.machines.push(group);
      this.scene.add(group);
    }
  }

  private buildCreature(gltf: GLTF, spec: Creature) {
    const original = gltf.scene, box = new THREE.Box3().setFromObject(original), size = box.getSize(new Vector3()), k = spec.height / size.y;
    original.scale.multiplyScalar(k);
    original.position.set((-(box.min.x + box.max.x) / 2) * k, -box.min.y * k, (-(box.min.z + box.max.z) / 2) * k);
    spec.at.forEach(([x, y, z, turn], i) => {
      const group = new THREE.Group(), model = original.clone();
      const middle = { value: new Vector3(x, y, z) }, front = { value: new Vector3(Math.sin(turn), 0, Math.cos(turn)) };
      group.add(model);
      group.position.set(x, y, z);
      group.rotation.y = turn;
      model.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.renderOrder = spec.order;
        mesh.frustumCulled = false;
        const material = (mesh.material = (mesh.material as THREE.MeshStandardMaterial).clone());
        const phase = (i * 2.7).toFixed(1);
        // It breathes, looks about and shifts its weight: `ahead` is how far forward a point is, `up` how high.
        material.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, { T: this.time, C: middle, A: front });
          s.vertexShader = s.vertexShader.replace("void main() {", "uniform float T; uniform vec3 C,A;\nvoid main() {").replace("#include <project_vertex>",
            `vec4 spot=modelMatrix*vec4(transformed,1.); { float t=T+${phase}, up=spot.y-C.y, ahead=dot(spot.xyz-C,A), side=dot(spot.xyz-C,vec3(A.z,0.,-A.x)); ${spec.move} }
             vec4 mvPosition=viewMatrix*spot; gl_Position=projectionMatrix*mvPosition;`);
        };
        material.customProgramCacheKey = () => `${spec.file}${i}`;
      });
      this.scene.add(group);
      this.creatures.push({ group, spec, middle, front });
      if (spec.shadow) {
        const blob = this.flat(spec.shadow, spec.shadow * 0.42, "varying vec2 v; void main(){ float d=length(v-.5)*2.; gl_FragColor=vec4(.12,.07,.05,.55*pow(max(0.,1.-d),1.3)); }", spec.order - 0.1);
        blob.rotation.x = -Math.PI / 2;
        blob.position.set(x + 0.25, 0.02, z);
      }
    });
  }

  private buildAir() {
    const { scene, era } = this, soft = makeSoft(), puff = makePuff();
    this.bits = {
      motes: new FlyingBits(scene, 110, soft, true, 12), dust: new FlyingBits(scene, 190, puff, false, 9.2), sparks: new FlyingBits(scene, 280, soft, true, 13),
      steam: new FlyingBits(scene, 50, puff, false, 11), lights: new Glare(scene, soft),
    };
    if (era.volcano) this.bits.smoke = new FlyingBits(scene, 90, puff, false, 1.3);
    if (era.fountain) this.bits.water = new FlyingBits(scene, 120, soft, true, 7.6);
    const bright = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new Color(r, g, b), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.rings = [0, 1, 2].map((i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42 + i * 0.14, 0.016, 6, 120), bright(3.2, 1.9, 0.75));
      ring.position.set(0, 1.85, 1);
      ring.renderOrder = 11;
      scene.add(ring);
      return ring;
    });
    this.shock = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 96), bright(2.4, 1.6, 0.9));
    this.shock.rotation.x = -Math.PI / 2;
    this.shock.position.set(0, 0.24, 1);
    this.shock.renderOrder = 10;
    scene.add(this.shock);
    this.beam = this.flat(1, 14, "uniform float a; varying vec2 v; void main(){ float x=abs(v.x-.5)*2.; float g=exp(-x*x*9.)+2.*exp(-x*x*160.); gl_FragColor=vec4(vec3(1.7,1.15,.6)*g*a*(1.-smoothstep(.55,1.,v.y)),1.); }", 9.5, { blending: THREE.AdditiveBlending }, { a: { value: 0 } });
    this.beam.position.set(0, 7.1, 1);
  }

  // ---- what the game tells the scene

  setQueue(count: number) { this.queue = Math.min(5, Math.max(1, count)); }
  setMachines(count: number) { this.machineCount = count; }

  /** A trip has started. Busy stations make many a second; only some are acted out. */
  trip() {
    if (this.phase !== "resting" || this.phaseTime < REST || !this.cast) return;
    this.boarding = Math.max(1.5, this.cast.board(Math.min(3, Math.max(1, this.queue - 1))));
    this.enter("boarding");
  }

  /** Drag to look along the platform. */
  drag(pixels: number) {
    this.touched = performance.now();
    const metres = (pixels / this.size.w) * this.viewWidth();
    this.panTo -= metres;
    this.keepInside();
  }
  // Stops where the painted ground does.
  private keepInside() {
    const half = this.viewWidth() / 2, focus = this.focus();
    this.panTo = Math.max(Math.min(0, -8.4 + half - focus), Math.min(Math.max(0, 8.9 - half - focus), this.panTo));
  }
  // Narrow screens look at the queue and the machine; wide ones at the whole platform.
  private focus() { return mix(-1.85, 0, smooth(0.9, 1.7, this.size.w / this.size.h)); }
  touch() { this.touched = performance.now(); }

  resize(w: number, h: number) {
    if (!w || !h) return;
    this.size = { w, h };
    this.keepInside();
    this.applyQuality();
  }

  private applyQuality() {
    const q = QUALITY[this.quality], { w, h } = this.size;
    const pixels = Math.min(q.pixels, window.devicePixelRatio || 1, Math.sqrt(3_200_000 / (w * h)));
    for (const target of [this.composer.renderTarget1, this.composer.renderTarget2]) if (target.samples !== q.samples) { target.samples = q.samples; target.dispose(); }
    this.composer.setPixelRatio(pixels);
    this.composer.setSize(w, h);
    this.renderer.setPixelRatio(pixels);
    this.renderer.setSize(w, h, false);
    this.bloom.enabled = q.bloom;
    this.bloom.setSize((w * pixels) / 2, (h * pixels) / 2);
    if (this.sun.shadow.mapSize.x !== q.shadow) {
      this.sun.shadow.mapSize.set(q.shadow, q.shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.camera.aspect = w / h;
    this.slowFrames = { ...this.slowFrames, time: 0, count: 0, skip: 6 };
  }

  private distance() {
    const aspect = this.size.w / this.size.h;
    return Math.min(21, Math.max(13.6, 6.5 / (TALL * aspect)), 15.2 / (TALL * aspect) + 0.6);
  }
  private viewWidth() { return this.distance() * TALL * (this.size.w / this.size.h); }

  // ---- running

  start() {
    if (this.raf || this.disposed) return;
    this.last = performance.now();
    const loop = (now: number) => {
      this.raf = requestAnimationFrame(loop);
      const gap = now - this.last;
      // Nobody has touched it for a while: half the frames, half the battery.
      if (this.calmDevice && now - this.touched > 25_000 && gap < 30) return;
      this.last = now;
      this.step(Math.min(0.1, gap / 1000));
      this.render();
      this.watchSpeed(gap);
    };
    this.raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.slowFrames.skip = 6; }

  private watchSpeed(gap: number) {
    const s = this.slowFrames;
    if (s.skip-- > 0 || gap > 5000 || (this.calmDevice && performance.now() - this.touched > 24_000)) return;
    s.time += gap;
    if (++s.count < 45 && s.time < 2500) return;
    const average = s.time / s.count, last = QUALITY.length - 1;
    s.time = s.count = 0;
    if (average < 27) { s.strikes = 0; return; }
    if (this.quality < last) { this.quality = average > 120 ? last : this.quality + 1; this.applyQuality(); }
    else if (average > 60 && ++s.strikes >= 3) this.options.onTooSlow?.();
  }

  private enter(phase: Phase) { this.phase = phase; this.phaseTime = 0; }

  step(dt: number) {
    this.time.value += dt;
    this.phaseTime += dt;
    this.sinceGo += dt;
    this.sinceBack += dt;
    const t = this.time.value, p = this.phaseTime;
    if (this.phase === "boarding" && p >= this.boarding) this.enter("spinning");
    else if (this.phase === "spinning" && p >= SPIN) {
      this.enter("away");
      this.sinceGo = 0;
      this.refilled = false;
      this.cast.cheer();
      this.options.onDepart?.();
    } else if (this.phase === "away") {
      if (!this.refilled && p > 1.7) { this.refilled = true; this.cast.closeRanks(); this.cast.fill(this.queue); }
      if (p >= AWAY) { this.enter("resting"); this.sinceBack = 0; this.cast.later(0.7, () => this.cast.arrive()); }
    } else if (this.phase === "resting" && p > 4) this.cast.fill(this.queue);

    const spinning = this.phase === "spinning", away = this.phase === "away";
    const spin = spinning ? smooth(0, SPIN, p) : 0;
    const after = Math.exp(-this.sinceGo * 0.9), near = away ? smooth(AWAY - 1.1, AWAY, p) : 0, land = Math.exp(-this.sinceBack * 1.3);
    const board = this.phase === "boarding" ? smooth(0, 1, p) : spinning ? 1 - smooth(0, 1, p) : 0;
    const glow = Math.max(board * 0.4, spin, near * 0.5, land * 0.8);
    this.wind.value = 1 + 0.25 * Math.sin(t * 0.21) + spin * 1.1 + after * 1.2 + near * 0.5 + land * 0.6;
    this.lit.value = glow + (away ? 0 : 0.12);

    const lean = smooth(0.3, 1, spin) * 0.3 + 0.16 * Math.exp(-this.sinceBack * 3) * smooth(0, 0.15, this.sinceBack);
    const watch = spinning || away || this.sinceBack < 1.5 ? new Vector3(0, away && this.sinceGo < 2.6 ? mix(2, 5.5, smooth(0, 0.5, this.sinceGo) * (1 - smooth(1.8, 2.6, this.sinceGo))) : 2, 1) : null;
    this.cast.tick(dt);
    for (const a of this.actors) a.update(dt, lean, a.role === "boarding" ? null : watch, this.actors, this.camera.position);

    this.hand += dt * (0.12 + spin * spin * 24 + land * 9);
    for (const h of this.hands) { h.minute.rotation.z = -this.hand; h.hour.rotation.z = -this.hand / h.slow - 1.9; }
    for (const m of this.dialGlow) m.emissiveIntensity = 0.1 + glow * 0.5;
    this.glow.intensity = 13 * glow + 260 * Math.exp(-this.sinceGo * 7) + 60 * Math.exp(-this.sinceBack * 6);

    this.moveCamera(dt, spin, after, land);
    this.moveMachines(t, spin, p);
    this.moveAir(t, { spin, near, land, board, glow, away });

    const lens = this.grade.uniforms, wave = Math.min(this.sinceGo, this.sinceBack), centre = new Vector3(0, 1.6, 1).project(this.camera);
    lens.F.value = 0.7 * Math.exp(-this.sinceGo * 6.5) + 0.22 * Math.exp(-this.sinceBack * 7);
    lens.C.value.set(centre.x * 0.5 + 0.5, centre.y * 0.5 + 0.5);
    lens.A.value = wave * 1.25;
    lens.S.value = Math.exp(-wave * 2.6);
    this.bloom.strength = 0.3 + spin * 0.1 + 0.2 * after;
  }

  private moveCamera(dt: number, spin: number, after: number, land: number) {
    const t = this.time.value, distance = this.distance(), tall = distance * TALL;
    this.pan += (this.panTo - this.pan) * (1 - Math.exp(-dt * 7));
    const focus = this.focus() + this.pan + 0.35 * Math.sin(t * 0.13);
    const y = Math.max(5.05 - tall * 0.5, tall * 0.31) + 0.06 * Math.sin(t * 0.17);
    const back = distance * (1 - 0.055 * spin * (1 - smooth(1.5, 3, Math.abs(this.pan)))) + 0.4 * after;
    const shake = spin * spin * 0.026 + after * 0.09 * Math.exp(-this.sinceGo * 2.5) + land * 0.04;
    const sx = Math.sin(t * 47) * Math.sin(t * 31) * shake, sy = Math.sin(t * 53 + 1) * Math.sin(t * 37) * shake;
    this.camera.position.set(focus * 1.08 + 0.4 * Math.sin(t * 0.19) + sx, y + 0.12 + sy, back + 1);
    this.camera.lookAt(focus + sx * 0.5, y, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  private moveMachines(t: number, spin: number, p: number) {
    const shake = spin * spin, here = this.phase !== "away";
    this.machines.forEach((m, i) => {
      m.visible = here && i < this.machineCount;
      const size = i ? 0.74 : 1;
      let tall = 1, wide = 1, lift = 0;
      if (this.phase === "spinning") {
        lift = shake * 0.28 * smooth(1.5, SPIN, p);
        const go = smooth(SPIN - 0.16, SPIN, p);
        tall = 1 + go * 0.5; wide = 1 - go * 0.4;
      } else if (this.sinceBack < 2) {
        const e = Math.exp(-this.sinceBack * 5.5), c = Math.cos(this.sinceBack * 15);
        tall = 1 - 0.13 * e * c; wide = 1 + 0.08 * e * c;
      }
      const u = t + i * 3;
      m.position.set((i ? 3.7 : MACHINE.x) + Math.sin(u * 61) * 0.017 * shake, MACHINE.y + lift * size + Math.abs(Math.sin(u * 43)) * 0.02 * shake, i ? 0.8 : MACHINE.z);
      m.rotation.set(Math.sin(u * 39) * 0.009 * shake, i ? -0.12 : 0, Math.sin(u * 51) * 0.012 * shake);
      m.scale.set(wide * size, tall * size, wide * size);
    });
    this.rings.forEach((r, i) => {
      const a = spin * smooth(0.2 + i * 0.4, 1.4 + i * 0.4, p);
      r.visible = this.phase === "spinning" && a > 0.01;
      const s = (1.5 + 7 * spin) * 0.4;
      r.scale.setScalar(1 + 0.28 * (1 - a) + 0.06 * Math.sin(t * 9 + i));
      r.rotation.set(1.2 + 0.5 * Math.sin(i * 2) + p * (0.5 + i * 0.23) * s * 2.5, p * (0.7 - i * 0.3) * s * 2.5, i * 1.1);
      r.material.opacity = a * 0.9;
    });
    const wave = Math.min(this.sinceGo, this.sinceBack);
    this.shock.visible = wave < 1.4;
    this.shock.scale.setScalar(0.6 + 9 * (1 - Math.exp(-wave * 2.6)));
    this.shock.material.opacity = 0.75 * Math.exp(-wave * 3.4);
  }

  private moveAir(t: number, s: { spin: number; near: number; land: number; board: number; glow: number; away: boolean }) {
    const { bits, era } = this, [dr, dg, db] = era.dust, { spin, land } = s, go = this.sinceGo, back = this.sinceBack;
    const strong = Math.max(Math.exp(-go * 3) * 1.6, s.near * s.near * 0.55, Math.exp(-back * 5) * 0.55);
    this.beam.material.uniforms.a.value = Math.max(strong, spin * spin * 0.14);
    this.beam.visible = this.beam.material.uniforms.a.value > 0.004;
    this.beam.scale.x = 1 + 1.6 * strong;
    const across = this.camera.position.x;
    bits.motes.each((i, r, set) => {
      const x = ((((r(0) * 22 + t * (0.22 + 0.3 * r(1)) - across) % 22) + 22) % 22) - 11 + across, z = -3 + 13 * r(2);
      set(x, 0.3 + 5.5 * r(1) + 0.25 * Math.sin(t * 0.7 + i), z, (0.012 + 0.035 * r(3)) * (z > 5 ? 1.8 : 1), 1.2, 0.8, 0.45, 0.55 * (0.5 + 0.5 * Math.sin(t * (1 + r(0)) + i * 3)));
    });
    const blast = back < go ? back : go, blown = 1 - Math.exp(-blast * 1.7);
    bits.dust.each((i, r, set) => {
      if (i < 55) { // sand drifting along the ground
        const ph = (t / 7 + r(0)) % 1, z = -5 + 10 * r(1);
        set(-12 + 24 * ((r(2) + ph * 0.42) % 1), 0.1 + 0.5 * r(3) * ph + (z < -1 ? 0.1 : 0), z, 0.7 + 1.3 * ph, dr, dg, db, 0.06 * Math.sin(ph * 3.14), r(0) * 6, 0.45);
      } else if (i < 110) { // drawn in while the machine spins up
        const ph = (t * 0.75 + r(0)) % 1, a = r(1) * 6.28 + t * (2 + 3 * spin), d = 2.5 - 1.1 * ph;
        set(Math.cos(a) * d, 0.2 + ph * 1.3 * spin, 1 + Math.sin(a) * d * 0.55, 0.28 + 0.55 * ph, dr * 1.13, dg * 1.1, db * 1.08, 0.2 * spin * Math.sin(ph * 3.14), a, 0.8);
      } else { // blown out when it leaves or lands
        const a = r(1) * 6.28, d = (1.6 + 4.4 * r(2)) * blown;
        set(Math.cos(a) * (0.9 + d), 0.22 + (1 - Math.exp(-blast)) * r(3), 1 + Math.sin(a) * (0.6 + d * 0.55), 0.35 + (1 - Math.exp(-blast * 1.2)), dr * 1.16, dg * 1.14, db * 1.14, blast < 5 ? 0.38 * Math.exp(-blast * 1.05) * smooth(0, 0.08, blast) : 0, a * 3, 0.75);
      }
    });
    bits.sparks.each((i, r, set) => {
      const a = r(0) * 6.28;
      if (i < 100) {
        const ph = (t * (0.5 + 0.8 * r(2)) + r(1)) % 1, b = a + t * 2.5, d = 1.75 - 0.7 * ph;
        set(Math.cos(b) * d, 0.3 + ph * 3.8, 1 + Math.sin(b) * d, 0.03 + 0.03 * r(3), 2.6, 1.6, 0.7, spin * Math.sin(ph * 3.14));
      } else {
        const u = r(1), d = ((1.5 + 5 * r(2)) * (1 - Math.exp(-blast * 1.8))) / 1.8;
        const y = 1.7 + (u * 5.2 * (1 - Math.exp(-blast * 1.6))) / 1.2 - 0.42 * blast * blast * (0.4 + u * 0.4);
        set(Math.cos(a) * d, Math.max(0.24, y), 1 + Math.sin(a) * d * 0.6, 0.028 + 0.035 * r(3), 2.7, 1.7, 0.75, blast < 5 ? Math.exp(-blast * 0.75) * (0.55 + 0.45 * Math.sin(t * 17 + i * 2)) : 0);
      }
    });
    bits.steam.each((i, r, set) => {
      const ph = (t * 0.8 + r(0)) % 1;
      set((i % 2 ? 1 : -1) * (0.62 + ph * (0.35 + 0.9 * spin)), 3 + ph * (0.7 + 0.7 * spin), 1.05, 0.1 + 0.42 * ph, 1.2, 1.08, 0.95, s.away ? 0 : (0.05 + spin * 0.42 + land * 0.45) * Math.sin(Math.min(1, ph * 1.6) * 3.14), i);
    });
    if (era.volcano) {
      const [cx, cy, cz] = era.volcano;
      bits.smoke!.each((i, r, set) => {
        if (i < 62) { // the plume leans with the wind and cools as it climbs
          const ph = (t / 26 + i / 62) % 1, hot = Math.exp(-ph * 11), l = 0.5 + 0.32 * ph + 0.12 * r(2);
          set(cx + 13 * Math.pow(ph, 1.35) + (0.35 + 2.2 * ph) * (r(0) - 0.5) * 2, cy + 7.2 * Math.pow(ph, 0.8) + (0.2 + 1.5 * ph) * (r(1) - 0.5) * 2, cz + 0.2, 0.75 + 2.7 * ph,
            l + hot * 1.3, l * 0.92 + hot * 0.42, l * 0.88 + hot * 0.05, 0.62 * smooth(0, 0.03, ph) * (1 - smooth(0.55, 1, ph)), r(3) * 6 + t * 0.05 * (r(0) - 0.5));
        } else {
          const ph = (t * (0.22 + 0.2 * r(2)) + r(0)) % 1;
          set(cx + (r(1) - 0.5) * (0.8 + 3.6 * ph), cy + 4.4 * ph * (1.1 - ph) * (0.5 + r(3)), cz + 0.3, 0.09, 4.5, 1.7, 0.4, Math.sin(ph * 3.14));
        }
      });
    }
    if (era.fountain) {
      const [fx, fy, fz] = era.fountain;
      bits.water!.each((i, r, set) => {
        const ph = (t * (0.95 + 0.2 * r(1)) + r(0)) % 1, a = (i % 8) * 0.785 + (r(2) - 0.5) * 0.12, d = 1.35 - 0.95 * ph;
        set(fx + Math.cos(a) * d, fy + 1.5 * ph * (1.15 - ph) * 1.7, fz + Math.sin(a) * d * 0.7, 0.035 + 0.03 * r(3), 0.9, 1.05, 1.15, 0.55);
      });
    }
    for (const c of this.creatures) if (c.spec.fly) {
      const [x, y, z, turn] = c.spec.fly(t, this.creatures.indexOf(c));
      c.group.position.set(x, y, z);
      c.group.rotation.y = turn;
      c.middle.value.copy(c.group.position);
      c.front.value.set(Math.sin(turn), 0, Math.cos(turn));
    }
    const flicker = 1 + 0.05 * Math.sin(t * 9) + 0.03 * Math.sin(t * 23);
    bits.lights.set([
      [-5.3, 2.72, -0.4, 0.75 * flicker, 0.55], [5.6, 2.72, -0.4, 0.75 * flicker, 0.55],
      [-0.85, 1.1, 2.05, 1.1, s.board * 0.42 * flicker], [1.05, 1.1, 2.05, 1.1, Math.exp(-Math.pow((back - 1.3) * 1.1, 2)) * 0.45],
      [0, 1.9, 2.3, 2.9, spin * 0.16 + land * 0.2 + s.near * 0.15], [0, 3.35, 1.3, 0.8, s.glow * 0.7], [0, 0.3, 1.4, 1.7, s.away ? 0.35 : spin * 0.4],
    ]);
    this.birds.forEach((b, i) => {
      const u = (t * 0.021 + 0.12 + i * 0.013) % 1, x = -34 + 75 * u, y = 12.4 + 0.9 * Math.sin(i * 2.3) + 0.5 * Math.sin(t * 0.5 + i) - Math.abs(i - 3) * 0.35, f = Math.sin(t * 6.5 + i * 1.3) * 0.32, s_ = 0.42;
      const a = b.geometry.attributes.position as THREE.BufferAttribute;
      [[x, y], [x - s_ * 0.3, y + 0.06], [x - s_, y + f], [x, y], [x + s_ * 0.3, y + 0.06], [x + s_, y + f]].forEach(([px, py], k) => a.setXYZ(k, px, py, -28));
      a.needsUpdate = true;
    });
  }

  render() {
    if (this.frame++ % 6 === 0) {
      this.renderer.setRenderTarget(this.skyTarget);
      this.renderer.render(this.sky, this.skyCamera);
      this.renderer.setRenderTarget(null);
    }
    this.composer.render();
  }

  dispose() {
    this.disposed = true;
    this.stop();
    this.options.canvas.removeEventListener("webglcontextlost", this.lost);
    this.scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      for (const m of [mesh.material].flat()) if (m) {
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) value.dispose();
        for (const u of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) if (u.value instanceof THREE.Texture) u.value.dispose();
        m.dispose();
      }
    });
    this.scene.environment?.dispose();
    this.skyTarget.dispose();
    this.bloom.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

function dial() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.scale(0.5, 0.5);
  g.translate(256, 256);
  g.fillStyle = "#f3e3bd"; g.beginPath(); g.arc(0, 0, 250, 0, 7); g.fill();
  g.strokeStyle = "#6b4a22"; g.lineWidth = 12; g.beginPath(); g.arc(0, 0, 238, 0, 7); g.stroke();
  g.fillStyle = "#2b1c10"; g.font = "600 58px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
  ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => { g.save(); g.rotate((i * Math.PI) / 6); g.fillText(n, 0, -190); g.restore(); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
