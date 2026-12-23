import { create } from "zustand";
import { useIdleGame } from "./useIdleGame";
import { useSettings } from "./useSettings";

const SLOW_KEY = "chronotransit-living-slow";
const RETRY_MS = 7 * 24 * 3600 * 1000;
const LIVING_ERAS = ["dinosaur", "egypt", "rome", "medieval", "viking", "renaissance", "industrial", "wildwest", "cyberpunk"];

function deviceCanRun(): boolean {
  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return false;
    if (Date.now() - Number(localStorage.getItem(SLOW_KEY) ?? 0) < RETRY_MS) return false;
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

interface LivingState {
  able: boolean;
  /** Turns the living scene off for this visit; `slow` remembers it for a week. */
  giveUp: (why: "slow" | "error") => void;
}

export const useLiving = create<LivingState>()((set) => ({
  able: typeof window !== "undefined" && deviceCanRun(),
  giveUp: (why) => {
    if (why === "slow") try { localStorage.setItem(SLOW_KEY, String(Date.now())); } catch { /* private browsing */ }
    set({ able: false });
  },
}));

/** Whether the era on screen should be shown as a living 3D scene. */
export function useLivingScene(): boolean {
  const era = useIdleGame((s) => s.currentDestination);
  const flat = useSettings((s) => s.use2DMode);
  const wanted = useSettings((s) => s.livingScenes);
  const able = useLiving((s) => s.able);
  return LIVING_ERAS.includes(era) && flat && wanted && able;
}

/** Turning it back on in Settings gives a slow device another try. */
export function retryLiving() {
  try { localStorage.removeItem(SLOW_KEY); } catch { /* private browsing */ }
  useLiving.setState({ able: deviceCanRun() });
}
