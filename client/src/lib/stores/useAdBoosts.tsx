import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

export type AdBoostType = "revenue" | "customers" | "speed";

export interface AdBoost {
  type: AdBoostType;
  multiplier: number;
  duration: number;
  endsAt: number;
}

const DURATION = 5 * 60 * 1000;
const MULTIPLIERS: Record<AdBoostType, number> = { revenue: 2, customers: 2, speed: 1.5 };

/** Free boosts. One of each kind can run at a time, and can be started again when it ends. */
interface AdBoostsState {
  activeBoosts: AdBoost[];
  startBoost: (type: AdBoostType) => boolean;
  getActiveBoost: (type: AdBoostType) => AdBoost | undefined;
  getRevenueMultiplier: () => number;
  getCustomerMultiplier: () => number;
  getSpeedMultiplier: () => number;
  update: (deltaTime: number) => void;
}

export const useAdBoosts = create<AdBoostsState>()(
  subscribeWithSelector((set, get) => ({
    activeBoosts: [],

    startBoost: (type) => {
      if (get().getActiveBoost(type)) return false;
      const boost = { type, multiplier: MULTIPLIERS[type], duration: DURATION, endsAt: Date.now() + DURATION };
      set((s) => ({ activeBoosts: [...s.activeBoosts.filter((b) => b.type !== type), boost] }));
      return true;
    },

    getActiveBoost: (type) => get().activeBoosts.find((b) => b.type === type && b.endsAt > Date.now()),
    getRevenueMultiplier: () => get().getActiveBoost("revenue")?.multiplier ?? 1,
    getCustomerMultiplier: () => get().getActiveBoost("customers")?.multiplier ?? 1,
    getSpeedMultiplier: () => get().getActiveBoost("speed")?.multiplier ?? 1,

    update: () => {
      const now = Date.now();
      const running = get().activeBoosts.filter((b) => b.endsAt > now);
      if (running.length !== get().activeBoosts.length) set({ activeBoosts: running });
    },
  }))
);
