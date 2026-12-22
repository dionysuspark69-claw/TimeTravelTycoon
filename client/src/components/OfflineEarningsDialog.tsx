import { useEffect } from "react";
import { useIdleGame } from "@/lib/stores/useIdleGame";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";
import { Button } from "./ui/button";
import { Coin } from "./Coin";
import { formatChronoValue } from "@/lib/utils";

export function OfflineEarningsDialog() {
  // Worked out by the game on load, on return to the tab and after an account sync.
  const earnings = useIdleGame((s) => s._pendingOfflineEarnings);

  useEffect(() => {
    useIdleGame.getState().calculateOfflineEarnings();
  }, []);

  // Everyone gets the welcome-back bonus, however they close the window.
  const collect = () => {
    const game = useIdleGame.getState();
    if (game._pendingOfflineEarnings <= 0) return;
    game.addChronocoins(game._pendingOfflineEarnings);
    game.claimOfflineEarnings();
  };

  return (
    <Dialog open={earnings > 0} onOpenChange={(o) => { if (!o) collect(); }}>
      <DialogContent className="bg-[var(--era-deep,#1c2220)] border-white/15 text-white">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Welcome back!</DialogTitle>
          <DialogDescription className="text-gray-200">Your time machines kept running while you were away.</DialogDescription>
        </DialogHeader>
        <div className="py-4 text-center">
          <div className="font-display text-5xl text-[#ffe08a] flex items-center justify-center gap-3">
            <Coin className="w-12 h-12" />
            {formatChronoValue(earnings * 2)}
          </div>
          <div className="text-gray-200 text-sm mt-3">
            {formatChronoValue(earnings)} earned, doubled by your welcome-back bonus
          </div>
        </div>
        <Button onClick={collect} className="w-full h-12 text-lg font-bold bg-[#f2c14e] hover:bg-[#ffd36b] text-[#241a08]">
          Collect
        </Button>
      </DialogContent>
    </Dialog>
  );
}
