import * as THREE from "three";

const random = (i: number) => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

function draw(size: number, paint: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d")!);
  return new THREE.CanvasTexture(c);
}
export const makeSoft = () => draw(64, (g) => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "#fff"); r.addColorStop(0.35, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
export const makePuff = () => draw(128, (g) => {
  g.scale(0.5, 0.5);
  for (let i = 0; i < 90; i++) {
    const a = random(i) * 6.28, d = Math.sqrt(random(i + 99)) * 72, r = 18 + 34 * random(i + 7), x = 128 + d * Math.cos(a), y = 128 + d * Math.sin(a);
    const q = g.createRadialGradient(x, y, 0, x, y, r), l = Math.round(200 + 55 * (1 - y / 256));
    q.addColorStop(0, `rgba(${l},${l},${l},.16)`); q.addColorStop(1, `rgba(${l},${l},${l},0)`);
    g.fillStyle = q; g.fillRect(0, 0, 256, 256);
  }
});

export type Put = (x: number, y: number, z: number, size: number, r: number, g: number, b: number, alpha: number, turn?: number, squash?: number) => void;

/** A cloud of flat specks that always face the camera, drawn in one go. */
export class FlyingBits {
  private spot: THREE.InstancedBufferAttribute;
  private tint: THREE.InstancedBufferAttribute;
  private turn: THREE.InstancedBufferAttribute;
  private chance: Float32Array;
  constructor(scene: THREE.Scene, private count: number, map: THREE.Texture, additive: boolean, order: number) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const attribute = (name: string, n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.spot = attribute("spot", 4); this.tint = attribute("tint", 4); this.turn = attribute("turn", 2);
    g.instanceCount = count;
    this.chance = Float32Array.from({ length: count * 4 }, (_, i) => random(i + order * 1000));
    const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { m: { value: map } },
      vertexShader: "attribute vec4 spot,tint; attribute vec2 turn; varying vec2 v; varying vec4 c; void main(){ v=position.xy*.5+.5; c=tint; vec2 q=position.xy*vec2(1.,turn.y); q=vec2(q.x*cos(turn.x)-q.y*sin(turn.x),q.x*sin(turn.x)+q.y*cos(turn.x)); vec4 e=modelViewMatrix*vec4(spot.xyz,1.); e.xy+=q*spot.w; gl_Position=projectionMatrix*e; }",
      fragmentShader: "uniform sampler2D m; varying vec2 v; varying vec4 c; void main(){ gl_FragColor=texture2D(m,v)*c; if(gl_FragColor.a<.003) discard; }",
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
  }
  each(update: (i: number, chance: (k: number) => number, set: Put) => void) {
    let i = 0;
    const chance = (k: number) => this.chance[i * 4 + k];
    const set: Put = (x, y, z, size, r, g, b, alpha, turn = 0, squash = 1) => {
      this.spot.setXYZW(i, x, y, z, alpha > 0.002 ? size : 0);
      this.tint.setXYZW(i, r, g, b, alpha);
      this.turn.setXY(i, turn, squash);
    };
    for (; i < this.count; i++) update(i, chance, set);
    this.spot.needsUpdate = this.tint.needsUpdate = this.turn.needsUpdate = true;
  }
}

/** The warm glow around lamps, the machine and its door. */
export class Glare {
  private bits: FlyingBits;
  constructor(scene: THREE.Scene, map: THREE.Texture, private lamp: number[]) { this.bits = new FlyingBits(scene, 7, map, true, 10); }
  /** The first two are the station lamps. */
  set(lights: number[][]) { this.bits.each((i, _, set) => { const [x, y, z, size, a] = lights[i], [r, g, b] = i < 2 ? this.lamp : [1.35, 0.82, 0.38]; set(x, y, z, size, r, g, b, a); }); }
}
