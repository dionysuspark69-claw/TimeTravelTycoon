import { create } from "zustand";

/** What's open on screen. Never saved. */
interface MenuState {
  tab: string;
  travelOpened: boolean;
  prestigeOpen: boolean;
  setTab: (tab: string) => void;
  setPrestigeOpen: (open: boolean) => void;
}

export const useMenu = create<MenuState>()((set) => ({
  tab: "upgrades",
  travelOpened: false,
  prestigeOpen: false,
  setTab: (tab) => set((s) => ({ tab, travelOpened: s.travelOpened || tab === "destinations" })),
  setPrestigeOpen: (prestigeOpen) => set({ prestigeOpen }),
}));
