import { useIdleGame } from "@/lib/stores/useIdleGame";
import { useMenu } from "@/lib/stores/useMenu";
import { COACH_STEPS, coachStep, upgradesBought, type CoachStep } from "@/lib/coach";
import { formatChronoValue } from "@/lib/utils";
import { Button } from "./ui/button";

/** The step a new player is on, or null once the tutorial is over. */
export function useCoachStep(): CoachStep | null {
  const travelOpened = useMenu((s) => s.travelOpened);
  return useIdleGame((s) =>
    s.tutorialShown ? null : coachStep({ trips: s.totalTripsCompleted, upgradesBought: upgradesBought(s), travelOpened }));
}

function UpgradeText() {
  const coins = useIdleGame((s) => Math.floor(s.chronocoins));
  const cost = useIdleGame((s) => s.getCapacityUpgradeCost(1));
  return coins >= cost
    ? <>You can afford <b>Capacity</b>. Tap its gold Buy button so more people fit on each trip.</>
    : <>Save up {formatChronoValue(cost)} coins for <b>Capacity</b>. You have {formatChronoValue(coins)}. Tap the scene for extra.</>;
}

/** Sits between the scene and the menu, so it never covers either. */
export function OnboardingTutorial() {
  const step = useCoachStep();
  const finish = useIdleGame((s) => s.setTutorialShown);
  if (!step) return null;

  const [title, body] = {
    trip: ["Welcome to ChronoTransit!", <>Your first passengers are boarding. Every finished trip pays you coins.</>],
    upgrade: ["Buy your first upgrade", <UpgradeText />],
    travel: ["See where you can go", <>Tap <b>Travel</b> to see the next era.</>],
    done: ["You're ready!", <>Save up to unlock a new era. You'll keep earning while you're away.</>],
  }[step];

  return (
    <div role="status" className="shrink-0 flex items-center gap-3 px-3 py-2 bg-[#f2c14e] text-[#241a08]">
      <div className="flex-1 min-w-0">
        <div className="font-display text-sm leading-tight">
          {title} <span className="font-sans text-xs opacity-80">{COACH_STEPS.indexOf(step) + 1} of {COACH_STEPS.length}</span>
        </div>
        <div className="text-sm leading-snug">{body}</div>
      </div>
      <Button size="sm" onClick={finish} className="shrink-0 min-h-[44px] bg-[#241a08] text-white hover:bg-[#3a2b10]">
        {step === "done" ? "Let's go" : "Skip"}
      </Button>
    </div>
  );
}
