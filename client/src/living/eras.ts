import type { Habit } from "./cast";

type V3 = [number, number, number];
export interface Traveller { model: string; height: number; habit: Habit; calm?: number; unstick?: boolean }
export interface Layer { file: string; distance: number; order: number; warp?: string; colour?: string }
export interface Creature {
  file: string;
  height: number;
  order: number;
  /** x, height above ground, z, turn */
  at: [number, number, number, number][];
  /** Shader code that moves `spot`; see buildCreature for what it can use. */
  move: string;
  shadow?: number;
  fly?: (t: number, index: number) => [number, number, number, number];
}
export interface LivingEra {
  people: Traveller[];
  layers: Layer[];
  creatures: Creature[];
  /** horizon, low, middle, top, shaded cloud, lit cloud */
  sky: [V3, V3, V3, V3, V3, V3];
  light: { sun: string; strength: number; sky: string; ground: string; shade: string };
  haze: { colour: string; far: number; near: number };
  dust: V3;
  birds: boolean;
  volcano?: V3;
  fountain?: V3;
}

/** How the painted layers were drawn: width in metres at the platform, and the camera's place. */
export const PICTURE = { width: 17.2, distance: 16, height: 2.5, aspect: 2560 / 1177 };

/** Where a point in the set landed in its picture. */
function inPicture(x: number, y: number, back: number): [number, number] {
  const k = PICTURE.distance / (PICTURE.distance + back) / PICTURE.width;
  return [0.5 + x * k, 0.5 - (y - PICTURE.height) * k * PICTURE.aspect];
}

const f = (n: number, digits = 4) => n.toFixed(digits);

// Wind, in shader code. `u` is the place in the picture, `d` how far it's pushed, W how windy it is.
const palms = (crowns: number[][]) => crowns.map(([x, y], i) =>
  `{ vec2 e=(u-vec2(${f(x)},${f(y)}))*vec2(${f(PICTURE.aspect, 3)},1.); float r=length(e); if(r<.34){ float k=smoothstep(.02,.22,r)*(1.-smoothstep(.22,.34,r)); float w=sin(T*1.7+${f(i * 1.7, 1)}+e.x*7.)*.6+sin(T*3.1+${f(i * 2.3, 1)}+e.y*15.)*.3+n(vec2(T*.8,${i}.))*1.2; d+=vec2(.0052*w*W,.0040*sin(T*2.3+e.x*18.+${i}.)*W)*k; } }`).join("\n");
const REEDS = "if(u.y>.62&&u.x<.3){ float k=smoothstep(.93,.74,u.y)*smoothstep(.62,.74,u.y)*smoothstep(.3,.25,u.x); d+=vec2(.0045*(sin(T*2.1+u.x*46.)+.5*sin(T*3.7+u.x*90.))*W*k,0.); }";
const POND = "if(u.x<.27&&u.y>.80){ float q=smoothstep(.80,.9,u.y); d+=vec2(.0035*sin(u.y*190.+T*2.1)+.0025*sin(u.y*340.-T*2.9),.0014*sin(u.x*70.+T*1.3))*q*smoothstep(.27,.2,u.x); }";
// The same ripple, only where the picture is bluer than it is red, so the grass around the pond stays still.
const WATER_ONLY = POND.replace("d+=", "vec4 w=texture2D(m,vec2(u.x,1.-u.y)); q*=smoothstep(.0,.05,w.b-w.r); d+=");
const AWNING = "if(u.y<.47){ float k=smoothstep(.31,.44,u.y); d=vec2(.0012*sin(T*2.+u.x*50.),.0036*sin(T*2.4+u.x*38.)+.0016*sin(T*4.3+u.x*95.))*W*k; }";
const MACHINE_LIGHT = "c.rgb*=1.+G*.35*exp(-pow(length((u-vec2(.5,.80))*vec2(2.2,1.))*4.2,2.));";
const banners = (list: V3[]) => list.map(([x, back, h], i) => {
  const [l, top] = inPicture(x + 0.05, h - 0.1, back), [r, low] = inPicture(x + 0.62, h - 1.45, back);
  return `if(u.x>${f(l)}&&u.x<${f(r)}&&u.y>${f(top)}&&u.y<${f(low + 0.01)}){ float k=smoothstep(${f(l)},${f(l + 0.012)},u.x)*smoothstep(${f(top)},${f(low)},u.y); d=vec2(.0050*sin(T*2.3+${i}.*1.9+u.y*26.),.0032*sin(T*3.1+${i}.+u.x*190.))*W*k; }`;
}).join("\n");

const traveller = (model: string, height: number, idle: string, walk: string, cheer: Habit["cheer"], extra: Partial<Traveller> = {}): Traveller => ({ model, height, habit: { idle, walk, cheer }, ...extra });
const VISITORS = {
  queen: traveller("egypt1", 2.02, "lady", "walkLady", "wave", { calm: 0.8 }),
  pharaoh: traveller("egypt0", 2.14, "strong", "walk", "wave"),
  punk: traveller("cyber1", 2.08, "teen", "walkTeen", "happy", { unstick: true }),
  agent: traveller("cyber3", 2.1, "bus", "walkLady", "wave", { unstick: true }),
  hunter: traveller("dino1", 2.12, "strong", "walk", "wave"),
  elder: traveller("dino3", 2.06, "old", "walk", "happy"),
};

const egypt: LivingEra = {
  people: [VISITORS.queen, VISITORS.pharaoh, traveller("egypt3", 2.0, "lady", "walkLady", "wave", { calm: 0.6 }), VISITORS.punk,
    traveller("egypt2", 2.0, "normal", "walk", "wave", { calm: 0.6 }), VISITORS.hunter, VISITORS.agent, VISITORS.elder],
  layers: [
    { file: "far.webp", distance: 32, order: 1 },
    { file: "mid.webp", distance: 20.5, order: 2, warp: `if(u.y<.40&&u.x>.74){ float px=u.x<.88?u.x-.777:u.x-.936; if(px>.0){ float k=smoothstep(0.,.05,px); d=vec2(.0022*sin(T*5.+px*60.),.006*sin(T*4.6-px*95.)*W)*k*step(u.y,.375); } } ${POND}` },
    { file: "boat.webp", distance: 17.6, order: 3, warp: "float bx=u.x-.03; d=vec2((u.y-.85)*.018*sin(T*.9),bx*.045*sin(T*.9)+.004*sin(T*1.15));" },
    { file: "plants.webp", distance: 18.2, order: 4, warp: palms([[-0.0862, 0.4062], [0.0355, 0.344], [0.299, 0.4126], [0.3797, 0.3512], [0.686, 0.4132], [1.0396, 0.3898], [0.1556, 0.4417]]) + REEDS },
    { file: "station.webp", distance: 15.6, order: 6, colour: `${MACHINE_LIGHT} c.rgb+=vec3(.06,.032,.02)*(1.-smoothstep(0.,.09,c.g));` },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING, colour: "c.rgb+=vec3(.10,.05,.025)*(1.-smoothstep(0.,.10,c.g));" },
  ],
  creatures: [{
    file: "camel", height: 2.55, order: 7.5, at: [[7.7, 0.02, 0.2, 0]],
    move: "float k=smoothstep(1.35,2.5,up); spot.x+=k*(.07*sin(t*.7)+.03*sin(t*1.9)); spot.y+=k*.035*sin(t*1.1)+smoothstep(2.05,2.2,up)*.012*sin(t*6.)+.012*sin(t*1.6)*smoothstep(.8,1.4,up); spot.z+=k*.08*sin(t*.45);",
  }],
  sky: [[1, 0.62, 0.3], [0.98, 0.7, 0.5], [0.55, 0.6, 0.72], [0.16, 0.3, 0.55], [0.55, 0.42, 0.5], [1.35, 0.95, 0.66]],
  light: { sun: "#ffb36b", strength: 6.2, sky: "#9fb4e0", ground: "#d98a4a", shade: "#3a1c12" },
  haze: { colour: "#ffc085", far: 0.34, near: 0.07 },
  dust: [1, 0.78, 0.52],
  birds: true,
};

const dinosaur: LivingEra = {
  people: [VISITORS.hunter, traveller("dino0", 2.06, "normal", "walk", "wave", { unstick: true }), traveller("dino2", 2.0, "lady", "walkLady", "happy", { unstick: true }), VISITORS.elder,
    VISITORS.punk, VISITORS.queen, VISITORS.agent, VISITORS.pharaoh],
  layers: [
    // Lava runs down the slopes and glows brighter in waves.
    { file: "far.webp", distance: 32, order: 1, colour: "{ float l=smoothstep(.16,.34,c.r-c.b)*smoothstep(.42,.6,c.r)*step(abs(u.x-.285),.13)*step(u.y,.62); c.rgb=mix(c.rgb,mix(vec3(1.5,.22,.02),vec3(3.2,1.25,.22),n(vec2(u.x*110.,u.y*34.-T*.55))*.75+.25*sin(T*.8)*.5+.1),l); }" },
    { file: "mid.webp", distance: 20.5, order: 2, warp: `{ float k=smoothstep(.68,.78,u.y); d+=vec2(.0016*sin(T*1.7+u.x*34.+u.y*22.)+.0009*sin(T*3.3+u.x*95.),0.)*W*k*step(.2,u.x); } ${WATER_ONLY}` },
    { file: "plants.webp", distance: 18.2, order: 4, warp: palms([[-0.0862, 0.3821], [0.0456, 0.2937], [0.148, 0.4139], [0.3951, 0.3074], [0.6371, 0.3127], [0.6377, 0.4009]]) + REEDS },
    { file: "station.webp", distance: 15.6, order: 6, colour: MACHINE_LIGHT },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING },
  ],
  creatures: [
    // Its long neck swings slowly, a little behind the breath.
    { file: "brachio", height: 5.7, order: 3, at: [[7.6, -0.05, -3.8, -1.1]], move: "float k=smoothstep(2.2,5.7,up); k*=k; spot.x+=k*(.42*sin(t*.42-up*.25)+.1*sin(t*1.1)); spot.y+=k*.14*sin(t*.31)+.03*sin(t*.9)*smoothstep(.9,2.,up); spot.z+=k*.3*sin(t*.27);" },
    { file: "trice", height: 1.95, order: 7.5, shadow: 3, at: [[6.55, 0.04, 0.35, -0.5]], move: "float k=smoothstep(.15,1.1,ahead)*smoothstep(.2,.7,up); spot.y+=k*(.075*sin(t*.9)+.03*sin(t*2.3))+.02*sin(t*1.5)*smoothstep(.5,1.2,up); spot.x+=k*.1*sin(t*.55); spot.z-=k*.06*sin(t*.55); spot.x+=smoothstep(-.5,-1.6,ahead)*.12*sin(t*1.3);" },
    {
      file: "ptero", height: 1.1, order: 1.4, at: [[0, 9, -14, 1.57], [4, 10, -17, 1.57], [-8, 8, -20, -1.57]],
      move: "float w=abs(side); float flap=sin(t*(4.2)-w*.9); spot.y+=pow(w,1.25)*.42*flap-.12*flap;",
      fly: (t, i) => {
        const back = i % 3 === 1, u = (t * (0.017 + i * 0.002) + i * 0.37) % 1, x = back ? 26 - 52 * u : -26 + 52 * u;
        return [x, 8.6 + i * 0.5 + 0.8 * Math.sin(t * 0.5 + i * 2), -13 - i * 1.1, (back ? -1 : 1) * 1.15];
      },
    },
  ],
  sky: [[1, 0.8, 0.5], [0.95, 0.84, 0.62], [0.42, 0.68, 0.76], [0.09, 0.32, 0.52], [0.5, 0.56, 0.6], [1.3, 1.08, 0.82]],
  light: { sun: "#ffc27a", strength: 5.6, sky: "#a9d4d6", ground: "#8a8a4a", shade: "#241c14" },
  haze: { colour: "#ffe2a4", far: 0.3, near: 0.1 },
  dust: [0.95, 0.86, 0.62],
  birds: false,
  volcano: [-7, 8.05, -17],
};

const FLAGS: V3[] = [[-6.9, 1.9, 3.5], [-3.1, 2.6, 3.6], [2.65, 2.3, 3.4], [6.05, 1.7, 3.3], [10.2, 1.7, 3.5]];
const rome: LivingEra = {
  people: [traveller("rome1", 2.1, "strong", "walk", "wave"), traveller("rome0", 2.06, "normal", "walk", "wave", { calm: 0.6 }), traveller("rome2", 2.0, "lady", "walkLady", "wave", { calm: 0.7 }), VISITORS.punk,
    traveller("rome3", 2.02, "bus", "walk", "happy", { calm: 0.6 }), VISITORS.queen, VISITORS.elder, VISITORS.agent],
  layers: [
    { file: "far.webp", distance: 32, order: 1 },
    { file: "mid.webp", distance: 20.5, order: 2 },
    { file: "boat.webp", distance: 17.6, order: 3, warp: banners(FLAGS) },
    // Cypresses bend from the trunk up.
    { file: "plants.webp", distance: 19.5, order: 2.5, warp: "{ float k=smoothstep(.74,.22,u.y); d+=vec2((.0042*sin(T*1.1+u.x*17.)+.0016*sin(T*2.7+u.x*60.+u.y*20.))*W*k,.0012*sin(T*2.1+u.x*90.+u.y*50.)*k*W); }" },
    { file: "station.webp", distance: 15.6, order: 6, colour: MACHINE_LIGHT },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING, colour: "c.rgb+=vec3(.05,.012,.012)*(1.-smoothstep(0.,.08,c.r));" },
  ],
  creatures: [{
    file: "chariot", height: 2.5, order: 7.5, at: [[7.75, 0, 0.1, -0.7]], shadow: 3.4,
    move: "float k=smoothstep(.35,1.,ahead)*smoothstep(.9,1.7,up); spot.y+=k*(.05*sin(t*1.1)+.02*sin(t*2.7)); spot.x+=k*.05*sin(t*.6); spot.y+=.01*sin(t*1.6)*smoothstep(.7,1.3,up);",
  }],
  sky: [[1, 0.76, 0.48], [0.98, 0.84, 0.66], [0.46, 0.64, 0.84], [0.1, 0.27, 0.58], [0.6, 0.56, 0.64], [1.35, 1.1, 0.86]],
  light: { sun: "#ffbe82", strength: 6, sky: "#a9c4ec", ground: "#d2a878", shade: "#33201a" },
  haze: { colour: "#ffd9a6", far: 0.24, near: 0.04 },
  dust: [1, 0.88, 0.7],
  birds: true,
  fountain: [-8.4, 0.75, 0.7],
};

export const ERAS: Record<string, LivingEra> = { egypt, dinosaur, rome };
