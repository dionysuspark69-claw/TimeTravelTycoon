import { useState } from "react";
import { useIdleGame } from "@/lib/stores/useIdleGame";
import { useMenu } from "@/lib/stores/useMenu";
import { usePrestigePerks } from "@/lib/stores/usePrestigePerks";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog";
import { Button } from "./ui/button";
import { Trophy, RefreshCcw, Star } from "lucide-react";
import { getPrestigeMultiplier, getPrestigePoints, getPrestigeRequirements } from "@/lib/balance";
import { formatChronoValue } from "@/lib/utils";

const times = (n: number) => `x${n < 100 ? Number(n.toFixed(1)) : formatChronoValue(n)}`;

// Persistent prestige surface: a control-cluster button that pulses gold when a
// prestige is available, opening the requirements, then a separate confirmation.
export function PrestigeDialog() {
  const { prestigeOpen: open, setPrestigeOpen } = useMenu();
  const [confirming, setConfirming] = useState(false);
  const { totalEarned, chronocoins, unlockedDestinations, timeMachineLevel, timeMachineCount, prestigeLevel, prestigePoints, prestige } = useIdleGame();
  const machinesKept = Math.max(1, 1 + usePrestigePerks((s) => s.getPerkValue("machine_retention")));

  const { earnReq: EARN_REQ, levelReq: LEVEL_REQ, countReq: COUNT_REQ } = getPrestigeRequirements(prestigeLevel);
  const requirements = [
    { label: `Earn ${formatChronoValue(EARN_REQ)} CC`, now: totalEarned, need: EARN_REQ, val: formatChronoValue(totalEarned) },
    { label: `Time Machine Lv.${LEVEL_REQ}`, now: timeMachineLevel, need: LEVEL_REQ, val: `Lv.${timeMachineLevel}` },
    { label: `Own ${COUNT_REQ} Machines`, now: timeMachineCount, need: COUNT_REQ, val: `${timeMachineCount}` },
  ];
  const ready = requirements.every((r) => r.now >= r.need);
  const bonusNow = times(getPrestigeMultiplier(prestigePoints));
  const bonusNext = times(getPrestigeMultiplier(prestigePoints + getPrestigePoints(totalEarned, prestigeLevel)));

  const setOpen = (next: boolean) => {
    setConfirming(false);
    setPrestigeOpen(next);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          aria-label={ready ? "Prestige, ready" : "Prestige"}
          className={`h-9 w-9 backdrop-blur-sm ${
            ready
              ? "bg-yellow-600/90 border-yellow-400 text-white animate-pulse"
              : "bg-black/80 border-cyan-500/30 text-cyan-200"
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-[#231d17] border-yellow-500/40 text-white">
        <DialogHeader>
          <DialogTitle className="font-display text-xl text-yellow-300 flex items-center gap-2">
            <Trophy className="w-5 h-5" /> {ready && confirming ? "Start over now?" : "Prestige"}
          </DialogTitle>
          <DialogDescription className="text-sm text-gray-200 text-left">
            {!ready
              ? `Start over in exchange for a permanent income bonus. Meet all three goals to unlock Prestige ${prestigeLevel + 1}.`
              : confirming
                ? `You'll give up ${formatChronoValue(chronocoins)} coins, ${timeMachineCount - Math.min(machinesKept, timeMachineCount)} machines and ${unlockedDestinations.length - 1} unlocked eras. This can't be undone.`
                : `Start over in exchange for ${bonusNext} income for good.`}
          </DialogDescription>
        </DialogHeader>

        {ready ? (
          <div className="space-y-3">
            {!confirming && (
              <div className="text-sm text-gray-200 bg-black/30 rounded-lg p-3 space-y-2">
                <p className="flex gap-2">
                  <RefreshCcw className="w-4 h-4 mt-0.5 shrink-0 text-red-400" />
                  <span><b className="text-white">Starts over:</b> coins, unlocked eras, missions, all core upgrades, queue, boarding, VIP and dispatch levels, and machines (you'll have {machinesKept}).</span>
                </p>
                <p className="flex gap-2">
                  <Star className="w-4 h-4 mt-0.5 shrink-0 text-yellow-400" />
                  <span><b className="text-white">You keep:</b> your team, artifacts, prestige bonuses and perks, and your scanner, offline and era expertise levels. You also pick a new perk, and can earn achievement rewards again.</span>
                </p>
              </div>
            )}
            <p className="text-sm text-yellow-200">
              Prestige bonus: {bonusNow} income now, <b>{bonusNext}</b> after. {!confirming && "It grows the more you earn first."}
            </p>
            {confirming ? (
              <div className="flex gap-2">
                <Button onClick={() => setConfirming(false)} className="flex-1 min-h-[44px] bg-white/15 hover:bg-white/25 text-white">
                  Keep playing
                </Button>
                <Button
                  onClick={() => { prestige(); setOpen(false); }}
                  className="flex-1 min-h-[44px] bg-red-700 hover:bg-red-800 text-white font-bold"
                >
                  Yes, start over
                </Button>
              </div>
            ) : (
              <Button onClick={() => setConfirming(true)} className="w-full min-h-[44px] bg-[#f2c14e] hover:bg-[#ffd36b] text-[#241a08] font-bold">
                Prestige for {bonusNext} income
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {prestigePoints > 0 && <p className="text-sm text-yellow-200">Your bonus so far: {bonusNow} income</p>}
            {requirements.map((r) => {
              const done = r.now >= r.need;
              return (
                <div key={r.label}>
                  <div className={`flex justify-between text-xs mb-0.5 ${done ? "text-green-400" : "text-gray-200"}`}>
                    <span>{done ? "✓ " : ""}{r.label}</span>
                    <span>{r.val}</span>
                  </div>
                  <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${done ? "bg-green-500" : "bg-[#f2c14e]"}`} style={{ width: `${Math.min(1, r.now / r.need) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
