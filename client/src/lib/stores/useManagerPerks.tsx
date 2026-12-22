import { create } from "zustand";
import { persist } from "zustand/middleware";
import { VIP_PAY } from "../balance";

// Branch choice: at milestone level, player picks A or B
export interface PerkBranch {
  milestone: number; // 10 or 25
  optionA: { name: string; description: string; id: string };
  optionB: { name: string; description: string; id: string };
}

export const MANAGER_PERK_BRANCHES: Record<string, PerkBranch[]> = {
  recruiter: [
    {
      milestone: 10,
      optionA: { id: "recruiter_beacon", name: "Temporal Beacon", description: "Extra waves of customers: +20% customer rate" },
      optionB: { id: "recruiter_rush", name: "Rush Hour", description: "+15% customer rate and +5% trip speed" },
    },
    {
      milestone: 25,
      optionA: { id: "recruiter_vip", name: "VIP Network", description: `Doubles your VIP chance (up to 20%). VIPs pay ${VIP_PAY}x` },
      optionB: { id: "recruiter_bulk", name: "Bulk Booking", description: "Each machine carries 2 extra passengers" },
    },
  ],
  technician: [
    {
      milestone: 10,
      optionA: { id: "tech_slipstream", name: "Slipstream", description: "50% of trips are instant" },
      optionB: { id: "tech_precision", name: "Precision Routing", description: "+20% trip speed" },
    },
    {
      milestone: 25,
      optionA: { id: "tech_overclock", name: "Overclock", description: "Active: all trips instant for 10s (5min cooldown)" },
      optionB: { id: "tech_momentum", name: "Momentum", description: "Each trip in a row is 5% faster (up to 50%). Resets when idle" },
    },
  ],
  accountant: [
    {
      milestone: 10,
      optionA: { id: "acct_compound", name: "Compound Interest", description: "Every 100 trips permanently adds 1% revenue" },
      optionB: { id: "acct_surge", name: "Revenue Surge", description: "Every 5th trip pays 2x" },
    },
    {
      milestone: 25,
      optionA: { id: "acct_timeshare", name: "Time-Share", description: "5% of trips pay 3x" },
      optionB: { id: "acct_optimizer", name: "Fare Optimizer", description: "+15% revenue" },
    },
  ],
  "timeline-optimizer": [
    {
      milestone: 10,
      optionA: { id: "tlo_multiline", name: "Multi-Timeline", description: "Each machine carries 1 extra passenger" },
      optionB: { id: "tlo_efficiency", name: "Timeline Efficiency", description: "+30% customer rate" },
    },
    {
      milestone: 25,
      optionA: { id: "tlo_convergence", name: "Timeline Convergence", description: "50 extra customers arrive every 5 minutes, up to your queue limit" },
      optionB: { id: "tlo_cascade", name: "Cascade Effect", description: "20% chance after a trip that the next one is instant" },
    },
  ],
};

interface ManagerPerksState {
  choices: Record<string, string>; // "managerId_milestone" -> chosen perkId
  pendingChoice: { managerId: string; milestone: number } | null;
  setPendingChoice: (val: { managerId: string; milestone: number } | null) => void;
  makeChoice: (managerId: string, milestone: number, perkId: string) => void;
  hasChosen: (managerId: string, milestone: number) => boolean;
  getChosenPerk: (managerId: string, milestone: number) => string | null;
  hasPerkId: (perkId: string) => boolean;
}

export const useManagerPerks = create<ManagerPerksState>()(
  persist(
    (set, get) => ({
      choices: {},
      pendingChoice: null,
      setPendingChoice: (val) => set({ pendingChoice: val }),
      makeChoice: (managerId, milestone, perkId) => {
        const key = `${managerId}_${milestone}`;
        set(s => ({
          choices: { ...s.choices, [key]: perkId },
          pendingChoice: null,
        }));
      },
      hasChosen: (managerId, milestone) => {
        const key = `${managerId}_${milestone}`;
        return !!get().choices[key];
      },
      getChosenPerk: (managerId, milestone) => {
        const key = `${managerId}_${milestone}`;
        return get().choices[key] || null;
      },
      hasPerkId: (perkId) => {
        return Object.values(get().choices).includes(perkId);
      },
    }),
    { name: "chronotransit-manager-perks", version: 1, migrate: (s: any) => ({ choices: {}, pendingChoice: null, ...s }) }
  )
);
