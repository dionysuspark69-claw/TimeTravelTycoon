import dinosaurScene from "@/assets/eras/dinosaur.webp";
import egyptScene from "@/assets/eras/egypt.webp";
import cyberpunkScene from "@/assets/eras/cyberpunk.webp";

export interface EraArt {
  scene: string;
  // A strip of four passengers, side by side.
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
