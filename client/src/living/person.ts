import * as THREE from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";

const { Vector3, Quaternion } = THREE;
type V3 = THREE.Vector3;
type Quat = THREE.Quaternion;

interface ClipInfo { n: number; q: number; p: number; fps: number; loop?: number; stride?: number }
export interface MoveIndex { bones: string[]; dirs: Record<string, number[]>; clips: Record<string, ClipInfo> }

const UP = new Vector3(0, 1, 0);
const q1 = new Quaternion(), q2 = new Quaternion(), q3 = new Quaternion();
const v1 = new Vector3(), v2 = new Vector3();
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Recorded human movement, shared by everyone on the platform. */
export class Moves {
  private data: Int16Array;
  constructor(readonly index: MoveIndex, buffer: ArrayBuffer) { this.data = new Int16Array(buffer); }

  length(name: string) { const c = this.index.clips[name]; return c.n / c.fps; }
  /** How far a walk travels per second, in leg lengths. */
  pace(name: string) { const c = this.index.clips[name]; return (c.stride ?? 0) / (c.n / c.fps); }

  // Standing clips play forwards then backwards, so they never jump. Walks loop.
  private frames(name: string, time: number, once: boolean): [ClipInfo, number, number, number] {
    const c = this.index.clips[name];
    let f = Math.max(0, time) * c.fps;
    if (c.loop) { f %= c.n; const a = Math.floor(f) % c.n; return [c, a, (a + 1) % c.n, f - Math.floor(f)]; }
    const last = c.n - 1.001;
    if (once) f = Math.min(f, last);
    else { f %= 2 * last; if (f > last) f = 2 * last - f; }
    const a = Math.floor(f);
    return [c, a, Math.min(a + 1, c.n - 1), f - a];
  }
  private quat(c: ClipInfo, frame: number, bone: number, out: Quat) {
    const o = c.q / 2 + (frame * this.index.bones.length + bone) * 4, d = this.data;
    return out.set(d[o] / 32767, d[o + 1] / 32767, d[o + 2] / 32767, d[o + 3] / 32767);
  }
  rotation(name: string, time: number, once: boolean, bone: number, out: Quat) {
    const [c, a, b, t] = this.frames(name, time, once);
    this.quat(c, a, bone, out);
    return out.slerp(this.quat(c, b, bone, q3), t);
  }
  hips(name: string, time: number, once: boolean, out: V3) {
    const [c, a, b, t] = this.frames(name, time, once);
    const o = c.p / 2, d = this.data, g = (k: number) => (d[o + a * 3 + k] * (1 - t) + d[o + b * 3 + k] * t) / 4000;
    return out.set(g(0), g(1), g(2));
  }
}

export interface Act { clip: string; time: number; weight: number; once?: boolean; still?: number }
interface PersonOptions { height: number; calm?: number; unstick?: boolean }
interface Joint { name: string; index: number; bone: THREE.Object3D; base: Quat; down: Quat }

const SIDES = ["Left", "Right"];
const NEXT: Record<string, string> = {};
for (const s of SIDES) Object.assign(NEXT, { [`${s}Arm`]: `${s}ForeArm`, [`${s}ForeArm`]: `${s}Hand`, [`${s}UpLeg`]: `${s}Leg`, [`${s}Leg`]: `${s}Foot` });

export class Person {
  readonly group = new THREE.Group();
  readonly bones: Record<string, THREE.Object3D> = {};
  /** 0 is solid, 1 has gone. */
  readonly fade = { value: 0 };
  readonly stepLength: number;
  private meshes: THREE.Mesh[] = [];
  private joints: Joint[];
  private world: Record<string, Quat> = {};
  private feet: { bone: THREE.Object3D; y: number }[];
  private leg: number;
  private hipHeight: number;
  private scale: number;

  constructor(gltf: GLTF, private moves: Moves, private options: PersonOptions, private floor: number) {
    const root = gltf.scene;
    this.group.add(root);
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if ((o as THREE.Bone).isBone) this.bones[o.name] = o;
      if ((o as THREE.Mesh).isMesh) this.meshes.push(o as THREE.Mesh);
    });
    if (options.unstick) this.meshes.forEach((m) => unstick(m as THREE.SkinnedMesh, this.bones));
    for (const m of this.meshes) {
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      m.renderOrder = 8;
      const material = m.material as THREE.MeshStandardMaterial;
      material.onBeforeCompile = (s) => {
        s.uniforms.uFade = this.fade;
        s.vertexShader = s.vertexShader.replace("void main() {", "varying vec3 vSpot;\nvoid main() {").replace("#include <project_vertex>", "#include <project_vertex>\nvSpot = mvPosition.xyz;");
        s.fragmentShader = s.fragmentShader
          .replace("void main() {", `uniform float uFade; varying vec3 vSpot;
            float grain(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 a=vec4(0.,57.,113.,170.)+dot(i,vec3(1.,57.,113.)); vec4 n0=fract(sin(a)*43758.5453),n1=fract(sin(a+1.)*43758.5453); vec4 m=mix(n0,n1,f.x); return mix(mix(m.x,m.y,f.y),mix(m.z,m.w,f.y),f.z); }
            void main() { float left = uFade > .001 ? grain(vSpot * 13.) * .92 + .06 - uFade : 1.; if (left < 0.) discard;`)
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(3.2, 1.9, .8) * (1. - smoothstep(0., .16, left)) + vec3(.9, .5, .2) * uFade;");
      };
    }
    const at = (name: string) => this.bones[name].getWorldPosition(new Vector3());
    this.joints = moves.index.bones.map((name, index) => {
      const bone = this.bones[name], rest = bone.getWorldQuaternion(new Quaternion()), turn = new Quaternion();
      const to = new Vector3(...(moves.index.dirs[name] as [number, number, number])).normalize();
      if (NEXT[name]) turn.setFromUnitVectors(at(NEXT[name]).sub(at(name)).normalize(), to);
      else if (name.endsWith("Hand")) turn.setFromUnitVectors(at(name).sub(at(name.replace("Hand", "ForeArm"))).normalize(), to);
      const base = turn.multiply(rest);
      return { name, index, bone, base, down: rest.clone().multiply(base.clone().invert()) };
    });
    this.leg = at("LeftUpLeg").distanceTo(at("LeftLeg")) + at("LeftLeg").distanceTo(at("LeftFoot"));
    this.hipHeight = at("Hips").y;
    this.feet = ["LeftToeBase", "RightToeBase", "LeftFoot", "RightFoot"].map((n) => ({ bone: this.bones[n], y: at(n).y }));
    this.scale = options.height / at("head_end").y;
    this.group.scale.setScalar(this.scale);
    this.stepLength = this.leg * this.scale;
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
    for (const m of this.meshes) m.castShadow = this.fade.value < 0.5;
  }

  /** Blends the acts, turns the head towards `look`, and stands the result on the floor. */
  pose(acts: Act[], x: number, z: number, facing: number, look: V3 | null, attention: number, lean: number) {
    const { moves, world, bones, scale } = this;
    this.group.position.set(x, this.floor, z);
    this.group.rotation.y = facing;
    const used = acts.filter((a) => a.weight > 0.001);
    const hips = new Vector3();
    let sum = 0;
    for (const a of used) {
      moves.hips(a.clip, a.time, !!a.once, v1);
      if (a.still) { v1.x *= 1 - a.still; v1.z *= 1 - a.still; }
      sum += a.weight;
      hips.lerp(v1, a.weight / sum);
    }
    for (const j of this.joints) {
      const out = (world[j.name] ??= new Quaternion());
      let w = 0;
      for (const a of used) {
        moves.rotation(a.clip, a.time, !!a.once, j.index, q1);
        w += a.weight;
        if (w === a.weight) out.copy(q1); else out.slerp(q1, a.weight / w);
      }
    }
    const { calm } = this.options;
    if (calm) { // long robes: keep the arms close to the body
      v1.set(0, 0, 1).applyQuaternion(world.Spine01);
      q1.setFromAxisAngle(UP, Math.atan2(v1.x, v1.z));
      for (const j of this.joints) if (/Shoulder|Arm|Hand/.test(j.name)) world[j.name].slerp(q2.copy(q1).multiply(j.down), calm);
    }
    const upper = (q: Quat, withHead: boolean) => {
      for (const j of this.joints) if (/Shoulder|Arm|Hand/.test(j.name) || (withHead && /Spine01|Spine$|neck|Head/.test(j.name))) world[j.name].premultiply(q);
    };
    if (lean > 0.001) upper(q1.setFromAxisAngle(v1.set(1, 0, 0), -lean).clone(), true);
    if (look && attention > 0.001) {
      v1.copy(look).sub(v2.set(x, 1.8, z));
      const yaw = clamp(wrap(Math.atan2(v1.x, v1.z) - facing), -1.25, 1.25);
      const pitch = clamp(Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), -0.5, 0.6);
      v2.set(0, 0, 1).applyQuaternion(world.Head);
      const turn = wrap(yaw - Math.atan2(v2.x, v2.z)) * attention;
      const nod = (pitch - Math.asin(clamp(v2.y, -1, 1))) * attention * 0.8;
      const chest = new Quaternion().setFromAxisAngle(UP, turn * 0.22);
      world.Spine.premultiply(chest);
      upper(chest, false);
      world.neck.premultiply(q1.setFromAxisAngle(UP, turn * 0.55));
      world.Head.premultiply(q1.setFromAxisAngle(UP, turn));
      v2.set(1, 0, 0).applyQuaternion(world.Head).setY(0).normalize();
      world.Head.premultiply(q1.setFromAxisAngle(v2, -nod));
    }
    const heading = new Quaternion().setFromAxisAngle(UP, facing), hip = bones.Hips;
    hip.parent!.updateWorldMatrix(true, false);
    v1.set(hips.x, 0, hips.z).multiplyScalar(this.leg * scale).applyQuaternion(heading);
    v1.add(v2.set(x, this.floor + (this.hipHeight + (hips.y - 1.16) * this.leg) * scale, z));
    hip.position.copy(hip.parent!.worldToLocal(v1));
    for (const j of this.joints) {
      j.bone.parent!.getWorldQuaternion(q2).invert();
      j.bone.quaternion.copy(q2.multiply(q1.copy(heading).multiply(world[j.name]).multiply(j.base)));
      j.bone.updateWorldMatrix(false, false);
    }
    let low = Infinity;
    for (const f of this.feet) low = Math.min(low, f.bone.getWorldPosition(v1).y - this.floor - f.y * scale);
    hip.getWorldPosition(v2).y -= low;
    hip.position.copy(hip.parent!.worldToLocal(v2));
  }
}

// Some models have hands joined to their clothes. Give that cloth back to the
// legs, then cut the join, so sleeves and trousers don't stretch.
function unstick(mesh: THREE.SkinnedMesh, bones: Record<string, THREE.Object3D>) {
  if (!mesh.isSkinnedMesh) return;
  const at = (n: string) => bones[n].getWorldPosition(new Vector3());
  const line = new THREE.Line3(), near = new Vector3();
  const distance = (p: V3, a: V3, b: V3) => line.set(a, b).closestPointToPoint(p, true, near).distanceTo(p);
  const id = (n: string) => mesh.skeleton.bones.indexOf(bones[n] as THREE.Bone);
  const arms = new Map<number, { elbow: V3; wrist: V3; tip: V3; hip: V3; knee: V3; upper: number; lower: number }>();
  for (const s of SIDES) {
    const elbow = at(`${s}ForeArm`), wrist = at(`${s}Hand`);
    const tip = wrist.clone().add(wrist.clone().sub(elbow).setLength(0.17));
    const arm = { elbow, wrist, tip, hip: at(`${s}UpLeg`), knee: at(`${s}Leg`), upper: id(`${s}UpLeg`), lower: id(`${s}Leg`) };
    arms.set(id(`${s}ForeArm`), arm).set(id(`${s}Hand`), arm);
  }
  const pelvis = id("Hips");
  const legs = new Set([pelvis, ...SIDES.flatMap((s) => [id(`${s}UpLeg`), id(`${s}Leg`), id(`${s}Foot`)])]);
  const { skinIndex, skinWeight } = mesh.geometry.attributes, count = skinIndex.count;
  const onArm = new Float32Array(count), onLeg = new Float32Array(count), p = new Vector3();
  for (let i = 0; i < count; i++) {
    mesh.getVertexPosition(i, p).applyMatrix4(mesh.matrixWorld);
    for (let k = 0; k < 4; k++) {
      const weight = skinWeight.getComponent(i, k), arm = arms.get(skinIndex.getComponent(i, k));
      if (arm && weight && p.y < arm.elbow.y && distance(p, arm.elbow, arm.wrist) > 0.085 && distance(p, arm.wrist, arm.tip) > 0.068)
        skinIndex.setComponent(i, k, p.y > arm.hip.y ? pelvis : p.y > arm.knee.y ? arm.upper : arm.lower);
      const bone = skinIndex.getComponent(i, k);
      if (arms.has(bone)) onArm[i] += weight;
      if (legs.has(bone)) onLeg[i] += weight;
    }
  }
  const old = mesh.geometry.index!.array, kept: number[] = [];
  for (let i = 0; i < old.length; i += 3) {
    const t = [old[i], old[i + 1], old[i + 2]];
    if (!(t.some((v) => onArm[v] > 0.35) && t.some((v) => onLeg[v] > 0.5 && onArm[v] < 0.3))) kept.push(...t);
  }
  mesh.geometry.setIndex(kept);
  skinIndex.needsUpdate = true;
  (mesh.material as THREE.Material).side = THREE.DoubleSide;
}
