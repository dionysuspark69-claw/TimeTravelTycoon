import { create } from "zustand";
import { subscribeWithSelector, persist } from "zustand/middleware";
import { toast } from "sonner";
import { formatChronoValue } from "@/lib/utils";
import { getTripParams } from "../tripParams";
import { estimateIncome } from "../tripSimulation";
import { useAudio } from "./useAudio";
import { useChronoMeter } from "./useChronoMeter";
import { TIME_PERIODS, useIdleGame } from "./useIdleGame";
import { MANAGER_TYPES, useManagers } from "./useManagers";
import { usePrestigePerks } from "./usePrestigePerks";

export type MissionType = "earn_coins" | "complete_trips" | "hire_manager" | "use_boosts" | "unlock_destination" | "earn_in_time" | "upgrade_machine" | "reach_level" | "visit_destination";

export interface Mission {
  id: string;
  type: MissionType;
  description: string;
  progress: number;
  target: number;
  reward: number;
  timeLimit?: number;
  startedAt?: number;
  // A harder follow-up with a bigger reward.
  isChain?: boolean;
  // Older saves marked follow-ups with a chain icon instead.
  icon?: string;
}

interface MissionsState {
  missions: Mission[];
  completedMissionIds: string[];
  nextMissionId: number;
  missionStreak: number;
  lastMissionCompletedAt: number;
  rerollsAvailable: number;

  generateMission: (excludeTypes?: MissionType[]) => Mission;
  checkProgress: () => void;
  completeMission: (missionId: string) => void;
  initializeMissions: () => void;
  // New missions for a new run.
  restartMissions: () => void;
  getStreakBonus: () => { revenueBonus: number; speedBonus: number };
  updateStreak: () => void;
  rerollMission: (missionId: string) => void;
}

interface Context {
  incomePerSec: number;
  tripsPerSec: number;
  // Grows by one for every three missions taken.
  stage: number;
  level: number;
}

interface Template {
  weight: number;
  describe: (target: number) => string;
  target: (c: Context) => number;
  // The larger of a flat amount per unit and this many seconds of income.
  rewardPerUnit: number;
  rewardSeconds: number;
  timeLimit?: number;
  available?: () => boolean;
}

const s = (n: number) => (n === 1 ? "" : "s");

const TEMPLATES: Record<MissionType, Template> = {
  earn_coins: {
    weight: 3, rewardPerUnit: 0.3, rewardSeconds: 0,
    describe: (n) => `Earn ${formatChronoValue(n)} ChronoCoins`,
    target: (c) => Math.max(500, c.incomePerSec * 120),
  },
  complete_trips: {
    weight: 3, rewardPerUnit: 75, rewardSeconds: 30,
    describe: (n) => `Complete ${formatChronoValue(n)} trips`,
    target: (c) => Math.max(5, c.tripsPerSec * 120),
  },
  hire_manager: {
    weight: 2, rewardPerUnit: 300, rewardSeconds: 60,
    describe: (n) => `Upgrade any manager ${n} time${s(n)}`,
    target: (c) => Math.min(5, 1 + c.stage),
    available: () => MANAGER_TYPES.some((m) => useManagers.getState().getManagerLevel(m.id) < m.maxLevel),
  },
  use_boosts: {
    weight: 2, rewardPerUnit: 10, rewardSeconds: 30,
    describe: (n) => `Tap the scene ${n} time${s(n)}`,
    target: (c) => Math.min(60, 10 + 5 * c.stage),
  },
  unlock_destination: {
    weight: 1, rewardPerUnit: 800, rewardSeconds: 90,
    describe: (n) => `Unlock ${n} new era${s(n)}`,
    target: () => 1,
    available: () => useIdleGame.getState().unlockedDestinations.length < TIME_PERIODS.length,
  },
  earn_in_time: {
    weight: 2, rewardPerUnit: 0.3, rewardSeconds: 0, timeLimit: 5 * 60 * 1000,
    describe: (n) => `Earn ${formatChronoValue(n)} coins in 5 minutes`,
    target: (c) => Math.max(1000, c.incomePerSec * 240),
  },
  upgrade_machine: {
    weight: 3, rewardPerUnit: 100, rewardSeconds: 45,
    describe: (n) => `Buy ${n} upgrade${s(n)} of any type`,
    target: (c) => Math.min(20, 3 + 2 * c.stage),
  },
  reach_level: {
    weight: 1, rewardPerUnit: 200, rewardSeconds: 60,
    describe: (n) => `Reach time machine level ${n}`,
    target: (c) => c.level + 3 + c.level * 0.05,
  },
  visit_destination: {
    weight: 2, rewardPerUnit: 60, rewardSeconds: 45,
    describe: (n) => `Complete ${formatChronoValue(n)} trips without changing era`,
    target: (c) => Math.max(10, c.tripsPerSec * 180),
  },
};

const STREAK_DECAY_TIME = 30 * 60 * 1000;

function getContext(taken: number): Context {
  const game = useIdleGame.getState();
  const { perSec, tripsPerSec } = estimateIncome(getTripParams(game, { temporary: false }));
  return { incomePerSec: perSec, tripsPerSec, stage: Math.floor(taken / 3), level: game.timeMachineLevel };
}

function createMission(id: number, type: MissionType, chainFrom?: Mission): Mission {
  const template = TEMPLATES[type];
  const context = getContext(id);
  const jitter = 0.75 + Math.random() * 0.5;
  let target = Math.max(1, Math.round(template.target(context) * (type === "reach_level" ? 1 : jitter)));
  if (type === "reach_level") target = Math.max(target, context.level + 1);
  let reward = Math.max(10, target * template.rewardPerUnit, context.incomePerSec * template.rewardSeconds);
  if (chainFrom) {
    target = type === "reach_level" ? target + 3 : target * 2;
    reward *= 3;
  }
  return {
    id: `mission-${id}`, type, progress: 0, target, reward: Math.floor(reward),
    description: template.describe(target),
    ...(template.timeLimit && { timeLimit: template.timeLimit, startedAt: Date.now() }),
    ...(chainFrom && { isChain: true }),
  };
}

function pickType(exclude: MissionType[]): MissionType {
  const all = (Object.keys(TEMPLATES) as MissionType[]).filter((t) => TEMPLATES[t].available?.() !== false);
  const fresh = all.filter((t) => !exclude.includes(t));
  const pool = fresh.length > 0 ? fresh : all;
  let roll = Math.random() * pool.reduce((sum, t) => sum + TEMPLATES[t].weight, 0);
  for (const type of pool) if ((roll -= TEMPLATES[type].weight) <= 0) return type;
  return pool[0];
}

// Lifetime totals that missions count from. Progress is what they gained since
// the last look, so a mission never starts out already complete.
function readTotals() {
  const g = useIdleGame.getState();
  return {
    era: g.currentDestination,
    earned: g.totalEarned,
    trips: g.totalTripsCompleted,
    managers: g.totalManagerUpgrades,
    taps: useChronoMeter.getState().taps,
    eras: g.unlockedDestinations.length,
    upgrades: g.timeMachineLevel + g.timeMachineCapacity + g.timeMachineSpeed + g.timeMachineCount
      + g.customerGenerationRate + g.queueSize + g.boardingSpeed + g.vipChance + g.turnaroundTime
      + g.artifactScanner + g.offlineInfra + g.autoDispatch + g.eraExpertise,
  };
}
let lastTotals: ReturnType<typeof readTotals> | null = null;

// Call when totals change for a reason other than play, such as loading a save.
export function resetMissionBaseline() {
  lastTotals = null;
}

export const useMissions = create<MissionsState>()(
  persist(
    subscribeWithSelector((set, get) => ({
      missions: [],
      completedMissionIds: [],
      nextMissionId: 0,
      missionStreak: 0,
      lastMissionCompletedAt: 0,
      rerollsAvailable: 1,

      updateStreak: () => {
        const state = get();
        const now = Date.now();
        // Only publish on a real change: this runs every frame, and an
        // unconditional set() here sent React into an endless update loop.
        if (state.missionStreak > 0 && state.lastMissionCompletedAt > 0 && now - state.lastMissionCompletedAt > STREAK_DECAY_TIME) {
          set({ missionStreak: 0 });
        }
      },

      rerollMission: (missionId) => {
        const state = get();
        if (state.rerollsAvailable <= 0) return;
        const remaining = state.missions.filter(m => m.id !== missionId);
        const activeTypes = remaining.map(m => m.type);
        const newMission = state.generateMission(activeTypes);
        set({
          missions: [...remaining, newMission],
          rerollsAvailable: state.rerollsAvailable - 1,
        });
      },

      getStreakBonus: () => {
        // Pure read, safe to call while rendering. GameLoop calls updateStreak.
        const { missionStreak, lastMissionCompletedAt } = get();
        const expired = lastMissionCompletedAt > 0 && Date.now() - lastMissionCompletedAt > STREAK_DECAY_TIME;
        const streak = expired ? 0 : missionStreak;
        return {
          revenueBonus: Math.min(streak * 0.05, 0.5),
          speedBonus: Math.min(streak * 0.05, 0.5),
        };
      },

      generateMission: (excludeTypes = []) => {
        const id = get().nextMissionId;
        set({ nextMissionId: id + 1 });
        return createMission(id, pickType(excludeTypes));
      },

      checkProgress: () => {
        const totals = readTotals();
        const before = lastTotals ?? totals;
        lastTotals = totals;
        const gained = (key: Exclude<keyof typeof totals, "era">) => Math.max(0, totals[key] - before[key]);
        const level = useIdleGame.getState().timeMachineLevel;
        const now = Date.now();

        const { missions, generateMission } = get();
        let changed = false;
        const current: Mission[] = [];
        let expired = 0;
        for (const mission of missions) {
          if (mission.timeLimit && mission.startedAt && now - mission.startedAt > mission.timeLimit) {
            expired++;
            continue;
          }
          let progress = mission.progress;
          switch (mission.type) {
            case "earn_coins":
            case "earn_in_time":       progress += gained("earned"); break;
            case "complete_trips":     progress += gained("trips"); break;
            case "visit_destination":  progress = totals.era === before.era ? progress + gained("trips") : 0; break;
            case "hire_manager":       progress += gained("managers"); break;
            case "use_boosts":         progress += gained("taps"); break;
            case "unlock_destination": progress += gained("eras"); break;
            case "upgrade_machine":    progress += gained("upgrades"); break;
            case "reach_level":        progress = level; break;
          }
          progress = Math.min(progress, mission.target);
          if (progress !== mission.progress) changed = true;
          current.push(progress === mission.progress ? mission : { ...mission, progress });
        }
        for (; expired > 0; expired--) {
          current.push(generateMission(current.map((m) => m.type)));
          changed = true;
        }
        if (changed) set({ missions: current });
        for (const m of current) if (m.progress >= m.target) get().completeMission(m.id);
      },

      completeMission: (missionId) => {
        const state = get();
        const mission = state.missions.find((m) => m.id === missionId);
        if (!mission) return;

        const now = Date.now();
        const newStreak = now - state.lastMissionCompletedAt < STREAK_DECAY_TIME ? state.missionStreak + 1 : 1;
        const reward = Math.floor(mission.reward * usePrestigePerks.getState().getPerkValue("mission_rewards"));
        useIdleGame.getState().addChronocoins(reward);

        const remaining = state.missions.filter((m) => m.id !== missionId);
        // Follow-ups never lead to another follow-up.
        const chain = !mission.isChain && Math.random() < 0.2 && TEMPLATES[mission.type]?.available?.() !== false
          && mission.type !== "unlock_destination";
        const id = state.nextMissionId;
        const next = createMission(id, chain ? mission.type : pickType(remaining.map((m) => m.type)), chain ? mission : undefined);

        set({
          nextMissionId: id + 1,
          // Only recent IDs matter, and the full history would bloat the save.
          completedMissionIds: [...state.completedMissionIds, missionId].slice(-200),
          missions: [...remaining, next],
          missionStreak: newStreak,
          lastMissionCompletedAt: now,
          rerollsAvailable: 1,
        });

        useAudio.getState().playSuccess();
        toast.success("Mission complete!", { description: `${mission.description}: +${formatChronoValue(reward)} coins` });
      },

      initializeMissions: () => {
        const { missions, generateMission } = get();
        const usable = missions
          .filter((m) => m.type in TEMPLATES)
          .map((m) => (m.icon === undefined ? m : { ...m, icon: undefined, isChain: m.isChain || m.icon === "⛓️" }));
        while (usable.length < 3) usable.push(generateMission(usable.map((m) => m.type)));
        if (usable.length !== missions.length || usable.some((m, i) => m !== missions[i])) set({ missions: usable });
      },

      restartMissions: () => {
        resetMissionBaseline();
        set({ missions: [] });
        get().initializeMissions();
      },
    })),
    { name: "chronotransit-missions", version: 2, migrate: (s: any) => ({ rerollsAvailable: 1, missionStreak: 0, completedMissionIds: [], missions: [], ...s }) }
  )
);
