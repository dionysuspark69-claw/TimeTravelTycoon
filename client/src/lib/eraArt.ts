import dinosaurScene from "@/assets/eras/dinosaur.webp";
import dinosaurPeople from "@/assets/eras/dinosaur-people.webp";
import egyptScene from "@/assets/eras/egypt.webp";
import egyptPeople from "@/assets/eras/egypt-people.webp";
import cyberpunkScene from "@/assets/eras/cyberpunk.webp";
import cyberpunkPeople from "@/assets/eras/cyberpunk-people.webp";

export interface EraArt {
  scene: string;
  // A strip of four passengers, side by side.
  people: string;
  alt: string;
  // Shown while the picture loads.
  sky: string;
  deep: string;
  card: string;
  night?: boolean;
  // Places in the crew strip (see station.ts), chosen so nobody appears twice.
  crew: { seller: number; guard: number; extras: [number, number] };
}

// Eras with a painted scene. The others still use the cross-section view.
export const ERA_ART: Record<string, EraArt> = {
  dinosaur: {
    scene: dinosaurScene, people: dinosaurPeople, alt: "Dinosaurs roam a jungle under an erupting volcano",
    sky: "linear-gradient(#2f6f8f, #ffd9a0 58%, #3b2a20)", deep: "#231c1f", card: "#392e30",
    crew: { seller: 0, guard: 1, extras: [3, 4] },
  },
  egypt: {
    scene: egyptScene, people: egyptPeople, alt: "Pyramids, the Sphinx and a painted temple in golden desert light",
    sky: "linear-gradient(#3f7fb0, #ffd8a0 58%, #6b452a)", deep: "#38221a", card: "#523528",
    crew: { seller: 1, guard: 2, extras: [4, 5] },
  },
  cyberpunk: {
    scene: cyberpunkScene, people: cyberpunkPeople, alt: "A neon city at night with flying cars and food stalls",
    sky: "linear-gradient(#120a30, #7a2a80 58%, #140d26)", deep: "#0e0c1f", card: "#221e3f",
    night: true, crew: { seller: 0, guard: 2, extras: [3, 5] },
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
