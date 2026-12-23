import { type Air, chimneys, engineSmoke, fires, fountain, rain, snow, volcano } from "./air";
import { type Habit, smooth } from "./cast";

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
  /** Lit from within, for the night. */
  glow?: number;
  /** Kept in the shared folder. */
  shared?: boolean;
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
  air: Air[];
  /** Tints the sun and its beams. */
  sun?: V3;
  /** Colour of the glow around the station lamps. */
  lamp?: V3;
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

const WOODS = "{ float k=smoothstep(.72,.34,u.y); d+=vec2((.0036*sin(T*1.1+u.x*17.)+.0016*sin(T*2.7+u.x*60.+u.y*20.))*W*k,.0012*sin(T*2.1+u.x*90.+u.y*50.)*k*W); }";
const FRONT_GRASS = "{ float k=smoothstep(.80,.88,u.y); d+=vec2(.0017*sin(T*1.7+u.x*34.+u.y*22.)+.0009*sin(T*3.3+u.x*95.),0.)*W*k; }";
// Windows and signs in the city: the brightest colours pulse, each patch in its own time.
const NEON = "{ float l=smoothstep(.55,.9,max(c.r,max(c.g,c.b))); float p=n(floor(u*vec2(26.,15.))+floor(T*.7)*.37); c.rgb*=1.+l*(.35+.5*sin(T*1.3+floor(u.x*13.)*2.1)*.5-.55*step(.86,p)*step(.5,n(vec2(T*9.,p*40.)))); }";

const traveller = (model: string, height: number, idle: string, walk: string, cheer: Habit["cheer"], extra: Partial<Traveller> = {}): Traveller => ({ model, height, habit: { idle, walk, cheer }, ...extra });
const VISITORS = {
  queen: traveller("egypt1", 2.02, "lady", "walkLady", "wave", { calm: 0.8 }),
  pharaoh: traveller("egypt0", 2.14, "strong", "walk", "wave"),
  punk: traveller("cyber1", 2.08, "teen", "walkTeen", "happy", { unstick: true }),
  agent: traveller("cyber3", 2.1, "bus", "walkLady", "wave", { unstick: true }),
  hunter: traveller("dino1", 2.12, "strong", "walk", "wave"),
  elder: traveller("dino3", 2.06, "old", "walk", "happy"),
};

// Trains and cars, seen from the side, drive to the left: they start right of the picture and leave a pause after.
const passing = (t: number, speed: number, pause: number, from = 24) => { const trip = (from * 2) / speed; return from - speed * (((t + trip * 0.62) % (trip + pause))); };
/** A point that was `back` metres behind the platform when drawn, moved onto the layer it was drawn in. */
const onLayer = (layer: number, back: number, y: number) => {
  const k = layer / (PICTURE.distance + back);
  return { k, y: PICTURE.height - (PICTURE.height - y) * k, z: PICTURE.distance - layer };
};
const train = (layer: number, back: number, speed: number, pause: number, order: number): { creature: Creature; smoke: Air } => {
  const { k, y, z } = onLayer(layer, back, 0.16), height = 2.7 * k, long = 6.4 * k;
  return {
    creature: { file: "loco", shared: true, height, order, at: [[0, y, z, 0]], move: "spot.y+=.012*sin(t*13.+side*2.)+.008*sin(t*21.);", fly: (t) => [passing(t, speed, pause), y, z, 0] },
    smoke: engineSmoke((t) => [passing(t, speed, pause) - long * 0.345, y + height * 0.98, z], order + 0.05),
  };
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
  air: [],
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
  air: [volcano([-7, 8.05, -17])],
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
  air: [fountain([-8.4, 0.75, 0.7])],
};

const medieval: LivingEra = {
  people: [traveller("med0", 2.12, "strong", "walk", "wave"), traveller("med1", 2.02, "lady", "walkLady", "wave", { calm: 0.8 }), traveller("med2", 2.06, "teen", "walkTeen", "happy"), VISITORS.punk,
    traveller("med3", 2.04, "bus", "walk", "wave"), traveller("vik1", 2.06, "strong", "walkLady", "wave"), VISITORS.queen, traveller("rome3", 2.02, "bus", "walk", "happy", { calm: 0.6 })],
  layers: [
    { file: "far.webp", distance: 32, order: 1 },
    { file: "mid.webp", distance: 20.5, order: 2, warp: FRONT_GRASS },
    { file: "plants.webp", distance: 20.4, order: 2.2, warp: WOODS },
    { file: "flags.webp", distance: 17.3, order: 3, warp: banners([[-6.7, 1.3, 2.9], [-3.5, 1.3, 2.9], [3.4, 1.3, 2.9], [8.1, 1.3, 2.9]]) },
    { file: "station.webp", distance: 15.6, order: 6, colour: MACHINE_LIGHT },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING },
  ],
  creatures: [
    // Only the sails turn: they're the part in front of the tower.
    { file: "windmill", height: 9, order: 1.6, at: [[9.6, 0.2, -13, 0.12]], move: "if(ahead>.13*H&&(up>.42*H||abs(side)>.2*H)){ vec2 q=vec2(side,up-.638*H); float a=t*.45; vec2 w=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); spot.y+=w.y-q.y; spot.xyz+=vec3(A.z,0.,-A.x)*(w.x-q.x); }" },
    { file: "horse", height: 2.5, order: 7.5, shadow: 2.6, at: [[7.45, 0.02, 0.1, -0.65]], move: "float k=smoothstep(.2*H,.5*H,ahead)*smoothstep(.5*H,.85*H,up); spot.y+=k*(.09*sin(t*.8)+.03*sin(t*2.1)); spot.x+=k*.06*sin(t*.5); spot.y+=.012*sin(t*1.5)*smoothstep(.4*H,.7*H,up);" },
  ],
  sky: [[1, 0.84, 0.58], [0.96, 0.88, 0.72], [0.44, 0.68, 0.88], [0.1, 0.31, 0.62], [0.58, 0.6, 0.68], [1.35, 1.14, 0.92]],
  light: { sun: "#ffc88c", strength: 5.6, sky: "#a9ccf0", ground: "#8f9a58", shade: "#222018" },
  haze: { colour: "#ffe4b4", far: 0.2, near: 0.05 },
  dust: [0.98, 0.92, 0.74],
  birds: true,
  air: [],
};

const viking: LivingEra = {
  people: [traveller("vik0", 2.16, "strong", "walk", "wave"), traveller("vik1", 2.06, "strong", "walkLady", "wave"), traveller("vik2", 1.98, "teen", "walkTeen", "happy"), traveller("cyber2", 2.06, "lady", "walkLady", "wave", { unstick: true }),
    traveller("vik4", 2.0, "lady", "walkLady", "wave", { calm: 0.7 }), VISITORS.hunter, traveller("med3", 2.04, "bus", "walk", "wave"), traveller("rome1", 2.1, "strong", "walk", "wave")],
  layers: [
    { file: "far.webp", distance: 32, order: 1, warp: "{ float k=smoothstep(.60,.64,u.y); d+=vec2(.0022*sin(u.y*260.+T*1.6),.0007*sin(u.x*60.+T))*k; }" },
    // She rides at anchor.
    { file: "boat.webp", distance: 25, order: 1.8, warp: "float bx=u.x-.33; d=vec2((u.y-.68)*.024*sin(T*.7),bx*.045*sin(T*.7)+.0045*sin(T*1.05)); if(u.y<.42&&u.x>.2) d.x+=.003*sin(T*1.9+u.y*24.+u.x*18.)*W*smoothstep(.1,.35,u.y);" },
    { file: "mid.webp", distance: 20.5, order: 2, warp: FRONT_GRASS },
    { file: "plants.webp", distance: 19.8, order: 2.2, warp: WOODS },
    { file: "station.webp", distance: 15.6, order: 6, colour: MACHINE_LIGHT },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING },
  ],
  creatures: [{
    file: "moose", height: 2.75, order: 7.5, shadow: 2.8, at: [[7.6, 0.02, 0.1, -0.35]],
    move: "float k=smoothstep(.12*H,.34*H,ahead)*smoothstep(.45*H,.7*H,up); spot.y+=k*(.06*sin(t*.7)+.02*sin(t*2.2)); spot.x+=k*.13*sin(t*.42); spot.y+=.014*sin(t*1.3)*smoothstep(.4*H,.65*H,up);",
  }],
  sky: [[1, 0.74, 0.6], [0.92, 0.78, 0.74], [0.5, 0.62, 0.8], [0.14, 0.28, 0.52], [0.52, 0.54, 0.66], [1.25, 1.02, 0.94]],
  light: { sun: "#ffc6a0", strength: 5, sky: "#b4ccee", ground: "#7f8a76", shade: "#1a2028" },
  haze: { colour: "#e6dce4", far: 0.12, near: 0.02 },
  dust: [0.95, 0.96, 1],
  birds: true,
  air: [snow, fires([[4.68, 1.0, 0.45]])],
};

const renaissance: LivingEra = {
  people: [traveller("ren0", 2.04, "normal", "walk", "wave", { calm: 0.4 }), traveller("ren1", 2.02, "lady", "walkLady", "wave", { calm: 0.8 }), traveller("med2", 2.06, "teen", "walkTeen", "happy"), traveller("cyber0", 2.04, "bus", "walkLady", "wave", { unstick: true }),
    traveller("med1", 2.02, "lady", "walkLady", "wave", { calm: 0.8 }), traveller("rome3", 2.02, "bus", "walk", "happy", { calm: 0.6 }), traveller("egypt3", 2.0, "lady", "walkLady", "wave", { calm: 0.6 }), traveller("med0", 2.12, "strong", "walk", "wave")],
  layers: [
    { file: "far.webp", distance: 32, order: 1 },
    { file: "mid.webp", distance: 20.5, order: 2 },
    { file: "plants.webp", distance: 21, order: 1.9, warp: WOODS },
    { file: "flags.webp", distance: 17.2, order: 3, warp: banners([[-6.7, 1.2, 2.8], [-3.3, 1.2, 2.8], [4.9, 1.2, 2.8], [8.1, 1.2, 2.8]]) },
    { file: "station.webp", distance: 15.6, order: 6, colour: MACHINE_LIGHT },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING },
  ],
  creatures: [{ // the inventor's flying machine
    file: "flyer", height: 1.7, order: 1.4, at: [[0, 8, -12, 0]], move: "float w=abs(side); spot.y+=pow(w,1.3)*.2*sin(t*3.4-w*.8);",
    fly: (t) => { const u = t * 0.11; return [11 * Math.sin(u), 7.5 + 0.7 * Math.sin(t * 0.43), -12 + 3 * Math.cos(u), 0.75 * Math.cos(u)]; },
  }],
  sky: [[1, 0.78, 0.5], [0.98, 0.85, 0.66], [0.46, 0.66, 0.86], [0.1, 0.28, 0.58], [0.6, 0.55, 0.62], [1.38, 1.1, 0.84]],
  light: { sun: "#ffc086", strength: 6, sky: "#a9c4ec", ground: "#c89a70", shade: "#33201a" },
  haze: { colour: "#ffdca8", far: 0.24, near: 0.04 },
  dust: [1, 0.88, 0.7],
  birds: true,
  air: [fountain([-8.57, 0.71, 0.45])],
};

const cityTrain = train(20.5, 2.75, 3.4, 12, 2.6);
const industrial: LivingEra = {
  people: [traveller("ind0", 2.12, "normal", "walk", "wave", { calm: 0.3 }), traveller("ind1", 2.06, "bus", "walkLady", "wave"), traveller("ind2", 1.96, "teen", "walkTeen", "happy"), traveller("dino2", 2.0, "lady", "walkLady", "happy", { unstick: true }),
    traveller("med3", 2.04, "bus", "walk", "wave"), traveller("ren1", 2.02, "lady", "walkLady", "wave", { calm: 0.8 }), traveller("vik2", 1.98, "teen", "walkTeen", "happy"), traveller("rome1", 2.1, "strong", "walk", "wave")],
  layers: [
    { file: "far.webp", distance: 32, order: 1, colour: "c.rgb*=1.+.18*smoothstep(.6,.85,c.r)*sin(T*1.1+floor(u.x*40.)*1.7);" },
    { file: "mid.webp", distance: 20.5, order: 2 },
    { file: "station.webp", distance: 15.6, order: 6, colour: MACHINE_LIGHT },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING },
  ],
  creatures: [cityTrain.creature],
  sky: [[1, 0.66, 0.36], [0.94, 0.7, 0.5], [0.6, 0.56, 0.6], [0.28, 0.3, 0.44], [0.48, 0.4, 0.42], [1.2, 0.88, 0.66]],
  light: { sun: "#ffb272", strength: 5.6, sky: "#a8a8c8", ground: "#a87a5a", shade: "#221816" },
  haze: { colour: "#f0c08c", far: 0.34, near: 0.1 },
  dust: [0.86, 0.76, 0.68],
  birds: false,
  air: [chimneys([[-12.1, 7.4, -16], [-7.3, 7.4, -16], [0.5, 6.9, -16], [5.5, 9.4, -16], [13.6, 9.3, -16]], [0.72, 0.6, 0.54]), cityTrain.smoke],
};

const desertTrain = train(32, 10.2, 4, 8, 1.6);
const wildwest: LivingEra = {
  people: [traveller("west0", 2.14, "strong", "walk", "wave", { calm: 0.4 }), traveller("west1", 2.06, "lady", "walkLady", "happy"), traveller("west2", 2.0, "normal", "walk", "happy", { calm: 0.5 }), VISITORS.agent,
    traveller("ind0", 2.12, "normal", "walk", "wave", { calm: 0.3 }), VISITORS.pharaoh, traveller("ind1", 2.06, "bus", "walkLady", "wave"), traveller("vik1", 2.06, "strong", "walkLady", "wave")],
  layers: [
    { file: "far.webp", distance: 32, order: 1 },
    { file: "mid.webp", distance: 20.5, order: 2, warp: FRONT_GRASS },
    { file: "station.webp", distance: 15.6, order: 6, colour: MACHINE_LIGHT },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING },
  ],
  creatures: [
    desertTrain.creature,
    { file: "stage", height: 2.3, order: 7.5, at: [[7.75, 0.02, 0.2, 0.55]], shadow: 4.2, move: "float k=smoothstep(-.42*H,-.9*H,side)*smoothstep(.4*H,.75*H,up); spot.y+=k*(.05*sin(t*1.1)+.02*sin(t*2.7)); spot.z+=k*.04*sin(t*.6);" },
  ],
  sky: [[1, 0.6, 0.28], [1, 0.72, 0.46], [0.56, 0.62, 0.74], [0.13, 0.28, 0.54], [0.58, 0.44, 0.48], [1.4, 0.98, 0.68]],
  light: { sun: "#ffb068", strength: 6.4, sky: "#9fb8e6", ground: "#d08a50", shade: "#3a1c12" },
  haze: { colour: "#ffc88c", far: 0.26, near: 0.08 },
  dust: [1, 0.76, 0.5],
  birds: true,
  air: [desertTrain.smoke],
};

const cyberpunk: LivingEra = {
  people: [traveller("cyber0", 2.04, "bus", "walkLady", "wave", { unstick: true }), VISITORS.punk, traveller("cyber2", 2.06, "lady", "walkLady", "wave", { unstick: true }), VISITORS.queen,
    VISITORS.agent, VISITORS.hunter, traveller("egypt2", 2.0, "normal", "walk", "wave", { calm: 0.6 }), VISITORS.elder],
  layers: [
    { file: "far.webp", distance: 32, order: 1, colour: NEON },
    { file: "mid.webp", distance: 20.5, order: 2, colour: NEON },
    { file: "station.webp", distance: 15.6, order: 6, colour: MACHINE_LIGHT },
    { file: "tent.webp", distance: 15.5, order: 7, warp: AWNING },
  ],
  creatures: [
    { // flying cars, some near and some far, both ways
      file: "car1", height: 0.72, order: 2.6, glow: 0.55, at: [[0, 6, -4, 0], [0, 7, -9, 0]], move: "spot.y+=.05*sin(t*2.+side);",
      fly: (t, i) => [passing(t + i * 9, 5.5 - i * 1.5, 3 + i * 2, 17), 5.9 + i * 1.3 + 0.15 * Math.sin(t * 1.3 + i), -3.5 - i * 4, 0],
    },
    {
      file: "car2", height: 0.95, order: 1.7, glow: 0.45, at: [[0, 6, -8, 0], [0, 8, -11, 0]], move: "spot.y+=.05*sin(t*1.7+side);",
      fly: (t, i) => [-passing(t + 4 + i * 7, 4.2 - i * 0.9, 4, 20), 5 + i * 2.6 + 0.2 * Math.sin(t * 1.1 + i), -8 - i * 3, Math.PI],
    },
    { // the drinks robot does its rounds
      file: "robot", height: 1.75, order: 7.5, glow: 0.18, shadow: 1.8, at: [[6.7, 0.1, 0.3, -0.3]], move: "spot.y+=.02*sin(t*3.)*smoothstep(.2*H,.5*H,up); spot.x+=.03*sin(t*1.6)*smoothstep(.2*H,H,up);",
      fly: (t) => [6.7 + 0.35 * smooth(-0.4, 0.4, Math.sin(t * 0.35)), 0.1, 0.3, -0.35 + 0.5 * Math.sin(t * 0.35 + 0.5)],
    },
  ],
  sky: [[0.55, 0.12, 0.42], [0.34, 0.1, 0.42], [0.12, 0.06, 0.28], [0.03, 0.025, 0.12], [0.1, 0.05, 0.2], [0.55, 0.2, 0.55]],
  sun: [0.42, 0.5, 0.95],
  light: { sun: "#9a8cff", strength: 2.6, sky: "#5a4ab8", ground: "#8a2a7a", shade: "#05040f" },
  haze: { colour: "#a0409c", far: 0.26, near: 0.08 },
  dust: [0.62, 0.5, 0.95],
  birds: false,
  lamp: [0.5, 0.85, 1.35],
  air: [rain],
};

export const ERAS: Record<string, LivingEra> = { dinosaur, egypt, rome, medieval, viking, renaissance, industrial, wildwest, cyberpunk };
