import dinosaurScene from "@/assets/eras/dinosaur.webp";
import egyptScene from "@/assets/eras/egypt.webp";
import romeScene from "@/assets/eras/rome.webp";
import medievalScene from "@/assets/eras/medieval.webp";
import vikingScene from "@/assets/eras/viking.webp";
import renaissanceScene from "@/assets/eras/renaissance.webp";
import industrialScene from "@/assets/eras/industrial.webp";
import wildwestScene from "@/assets/eras/wildwest.webp";
import cyberpunkScene from "@/assets/eras/cyberpunk.webp";

export interface EraArt {
  scene: string;
  // The four who queue first, front to back (see assets/people).
  people: string[];
  alt: string;
  // Shown while the picture loads.
  sky: string;
  deep: string;
  card: string;
  night?: boolean;
  // Staff and extra customers from other eras, chosen so nobody appears twice.
  crew: { seller: string; guard: string; extras: [string, string] };
}

// Eras with a painted scene. The others still use the cross-section view.
export const ERA_ART: Record<string, EraArt> = {
  dinosaur: {
    scene: dinosaurScene, people: ["dino0", "dino1", "dino2", "dino3"], alt: "Dinosaurs roam a jungle under an erupting volcano",
    sky: "linear-gradient(#2f6f8f, #ffd9a0 58%, #3b2a20)", deep: "#231c1f", card: "#392e30",
    crew: { seller: "egypt2", guard: "cyber3", extras: ["egypt1", "cyber1"] },
  },
  egypt: {
    scene: egyptScene, people: ["egypt0", "egypt1", "egypt2", "egypt3"], alt: "Pyramids, the Sphinx and a painted temple in golden desert light",
    sky: "linear-gradient(#3f7fb0, #ffd8a0 58%, #6b452a)", deep: "#38221a", card: "#523528",
    crew: { seller: "cyber3", guard: "dino3", extras: ["cyber1", "dino1"] },
  },
  rome: {
    scene: romeScene, people: ["rome0", "rome1", "rome2", "rome3"], alt: "The Colosseum and a marble temple below a long aqueduct",
    sky: "linear-gradient(#3b87c4, #fbe3b8 58%, #80573a)", deep: "#2b1c1a", card: "#452e2a",
    crew: { seller: "egypt2", guard: "cyber3", extras: ["dino3", "med2"] },
  },
  medieval: {
    scene: medievalScene, people: ["med0", "med1", "med2", "med3"], alt: "A castle on a green hill above a village with a windmill",
    sky: "linear-gradient(#3f8fd0, #f3ecc8 58%, #6b4a3a)", deep: "#1c2220", card: "#2e3833",
    crew: { seller: "rome3", guard: "vik1", extras: ["egypt1", "cyber1"] },
  },
  viking: {
    scene: vikingScene, people: ["vik0", "vik1", "vik2", "vik4"], alt: "A longship on a fjord under snowy mountains, beside a great hall",
    sky: "linear-gradient(#4a7fae, #f6cdb8 58%, #3f4150)", deep: "#1a1f2a", card: "#2b3343",
    crew: { seller: "med3", guard: "rome1", extras: ["cyber2", "dino1"] },
  },
  renaissance: {
    scene: renaissanceScene, people: ["ren0", "ren1", "med2", "med1"], alt: "A domed cathedral and a painter's easel among Tuscan hills",
    sky: "linear-gradient(#3f86c4, #fbe6c0 58%, #7a5040)", deep: "#2a1b1e", card: "#442d31",
    crew: { seller: "rome3", guard: "med0", extras: ["egypt3", "cyber0"] },
  },
  industrial: {
    scene: industrialScene, people: ["ind0", "ind1", "ind2", "med3"], alt: "A brick factory, a clock tower and a steam train in a smoky city",
    sky: "linear-gradient(#5f6f8e, #f6cf94 58%, #403a44)", deep: "#1e1c24", card: "#35313d",
    crew: { seller: "ren1", guard: "rome1", extras: ["dino2", "vik2"] },
  },
  wildwest: {
    scene: wildwestScene, people: ["west0", "west1", "west2", "ind0"], alt: "A saloon, a stagecoach and a steam train below red canyon cliffs",
    sky: "linear-gradient(#3f7fb8, #ffb070 58%, #84402c)", deep: "#2b1a16", card: "#472d25",
    crew: { seller: "ind1", guard: "vik1", extras: ["egypt0", "cyber3"] },
  },
  cyberpunk: {
    scene: cyberpunkScene, people: ["cyber0", "cyber1", "cyber2", "cyber3"], alt: "A neon city at night with flying cars and food stalls",
    sky: "linear-gradient(#120a30, #7a2a80 58%, #140d26)", deep: "#0e0c1f", card: "#221e3f",
    night: true, crew: { seller: "egypt2", guard: "dino3", extras: ["egypt1", "dino1"] },
  },
};

export const DEFAULT_THEME = { deep: "#1d1922", card: "#302a38" };

const ART_RATIO = 1920 / 883;
const LEDGE = 0.84; // cut the picture here, just below the ground
const MACHINE_TOP = 0.28;
const HUD_H = 64;

/** Size and position of the whole picture so it fills a w × h box with the time machine in view. */
export function stageLayout(w: number, h: number, machines = 1) {
  const height = Math.max(w / ART_RATIO, h / LEDGE);
  const width = height * ART_RATIO;
  // On short, wide screens show less ground rather than hide the machine behind the coin counter.
  const top = Math.min(0, Math.max(h - height, Math.max(h - height * LEDGE, Math.min(HUD_H - height * MACHINE_TOP, h - height * 0.76))));
  // On narrow screens the machine moves right of centre, leaving room for the queue.
  // With more gates open it sits in the middle, so the next gate shows too.
  const centre = width > w * 1.3 && machines < 2 ? 0.66 : 0.5;
  const left = Math.min(0, Math.max(w - width, w * centre - width / 2));
  return { width, height, left, top };
}
