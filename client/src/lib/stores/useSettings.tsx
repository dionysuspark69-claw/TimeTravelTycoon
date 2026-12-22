import { create } from "zustand";
import { persist } from "zustand/middleware";

interface SettingsState {
  use2DMode: boolean;
  livingScenes: boolean;
  toggle2DMode: () => void;
  set2DMode: (val: boolean) => void;
  setLivingScenes: (on: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      use2DMode: true,
      livingScenes: true,
      toggle2DMode: () => set((s) => ({ use2DMode: !s.use2DMode })),
      set2DMode: (val) => set({ use2DMode: val }),
      setLivingScenes: (livingScenes) => set({ livingScenes }),
    }),
    {
      name: "chronotransit-settings", version: 2, migrate: (s: any) => ({ use2DMode: true, ...s }),
    }
  )
);
