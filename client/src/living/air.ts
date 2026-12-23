import { smooth } from "./cast";
import type { Put } from "./particles";

type V3 = [number, number, number];
/** A cloud of specks belonging to one era. `place` puts each speck where it should be at time `t`. */
export interface Air {
  count: number;
  order: number;
  /** Glowing dots rather than soft puffs. */
  glow?: boolean;
  place: (t: number) => (i: number, chance: (k: number) => number, put: Put) => void;
}
const { sin, cos, pow, exp, min } = Math;

export const volcano = ([cx, cy, cz]: V3): Air => ({
  count: 90, order: 1.3,
  place: (t) => (i, r, put) => {
    if (i < 62) { // the plume leans with the wind and cools as it climbs
      const ph = (t / 26 + i / 62) % 1, hot = exp(-ph * 11), l = 0.5 + 0.32 * ph + 0.12 * r(2);
      put(cx + 13 * pow(ph, 1.35) + (0.35 + 2.2 * ph) * (r(0) - 0.5) * 2, cy + 7.2 * pow(ph, 0.8) + (0.2 + 1.5 * ph) * (r(1) - 0.5) * 2, cz + 0.2, 0.75 + 2.7 * ph,
        l + hot * 1.3, l * 0.92 + hot * 0.42, l * 0.88 + hot * 0.05, 0.62 * smooth(0, 0.03, ph) * (1 - smooth(0.55, 1, ph)), r(3) * 6 + t * 0.05 * (r(0) - 0.5));
    } else {
      const ph = (t * (0.22 + 0.2 * r(2)) + r(0)) % 1;
      put(cx + (r(1) - 0.5) * (0.8 + 3.6 * ph), cy + 4.4 * ph * (1.1 - ph) * (0.5 + r(3)), cz + 0.3, 0.09, 4.5, 1.7, 0.4, sin(ph * 3.14));
    }
  },
});

export const fountain = ([x, y, z]: V3): Air => ({
  count: 120, order: 7.6, glow: true,
  place: (t) => (i, r, put) => {
    const ph = (t * (0.95 + 0.2 * r(1)) + r(0)) % 1, a = (i % 8) * 0.785 + (r(2) - 0.5) * 0.12, d = 1.35 - 0.95 * ph;
    put(x + cos(a) * d, y + 1.5 * ph * (1.15 - ph) * 1.7, z + sin(a) * d * 0.7, 0.035 + 0.03 * r(3), 0.9, 1.05, 1.15, 0.55);
  },
});

/** Lazy smoke from chimneys. */
export const chimneys = (tops: V3[], [r_, g, b]: V3): Air => ({
  count: tops.length * 24, order: 1.3,
  place: (t) => (i, r, put) => {
    const [x, y, z] = tops[i % tops.length], ph = (t / 22 + Math.floor(i / tops.length) / 24 + (i % tops.length) * 0.17) % 1, l = 0.82 + 0.25 * r(2);
    put(x + 6.5 * pow(ph, 1.3) + (0.15 + 1.1 * ph) * (r(0) - 0.5), y + 3.4 * pow(ph, 0.75) + ph * (r(1) - 0.5), z + 0.3, 0.4 + 1.7 * ph, r_ * l, g * l, b * l, 0.6 * smooth(0, 0.04, ph) * (1 - smooth(0.5, 1, ph)), r(3) * 6 + t * 0.06 * (r(0) - 0.5));
  },
});

/** Steam an engine leaves behind. `stack` says where its chimney was at any moment. */
export const engineSmoke = (stack: (t: number) => V3, order: number): Air => ({
  count: 60, order,
  place: (t) => (i, r, put) => {
    const life = 3.4, ph = (t / life + i / 60) % 1, age = ph * life, [x, y, z] = stack(t - age), l = 0.86 + 0.24 * r(2);
    put(x + 0.35 * age + 0.5 * ph * (r(0) - 0.5), y + 2 * pow(ph, 0.6) + 0.5 * ph * (r(1) - 0.5), z, 0.16 + 0.85 * pow(ph, 0.7), 1.08 * l, 1.0 * l, 0.94 * l, 0.5 * smooth(0, 0.03, ph) * (1 - smooth(0.25, 1, ph)), r(3) * 6 + age * 0.3);
  },
});

export const snow: Air = {
  count: 210, order: 12, glow: true,
  place: (t) => (i, r, put) => {
    const z = -9 + 17 * r(2), fall = (t * (0.05 + 0.04 * r(1)) + r(0)) % 1, wide = 26;
    const x = ((r(3) * wide + t * (0.35 + 0.3 * r(1)) + 0.5 * sin(t * 0.8 + i)) % wide) - wide / 2;
    put(x, 9 - 9.2 * fall, z, (0.022 + 0.03 * r(1)) * (z > 4 ? 1.5 : 1), 1, 1.03, 1.1, 0.75);
  },
};

export const rain: Air = {
  count: 170, order: 12, glow: true,
  place: (t) => (i, r, put) => {
    const z = -8 + 17 * r(2), fall = (t * (0.95 + 0.4 * r(1)) + r(0)) % 1;
    put(-13 + 26 * r(3) - 0.9 * fall, 9.5 - 9.5 * fall, z, 0.2 + 0.16 * r(1), 0.55, 0.65, 1, 0.3, 1.48, 0.035);
  },
};

export const fires = (places: V3[], order = 7.7): Air => ({
  count: places.length * 26, order, glow: true,
  place: (t) => (i, r, put) => {
    const [x, y, z] = places[i % places.length], ph = (t * (0.9 + 0.6 * r(1)) + r(0)) % 1, spark = r(2) > 0.8;
    if (spark) put(x + 0.25 * sin(t * 2 + i) * ph, y + 1.7 * ph, z, 0.018, 3.4, 1.6, 0.5, sin(ph * 3.14));
    else put(x + (r(3) - 0.5) * 0.2 * (1 - ph) + 0.05 * sin(t * 7 + i), y + 0.55 * ph, z, 0.15 * (1 - ph * 0.75), 1.9, 0.85 - 0.4 * ph, 0.18, 0.7 * min(1, ph * 8) * (1 - ph));
  },
});
