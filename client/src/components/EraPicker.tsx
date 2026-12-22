import { useEffect, useRef } from "react";
import { TIME_PERIODS, useIdleGame } from "@/lib/stores/useIdleGame";

/** One-tap travel between the eras the player has unlocked. */
export function EraPicker() {
  const unlocked = useIdleGame((s) => s.unlockedDestinations);
  const current = useIdleGame((s) => s.currentDestination);
  const setDestination = useIdleGame((s) => s.setDestination);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    const chip = list?.querySelector<HTMLElement>("[aria-pressed=true]");
    if (list && chip) list.scrollLeft = chip.offsetLeft - (list.clientWidth - chip.offsetWidth) / 2;
  }, [current]);

  return (
    <div ref={listRef} role="group" aria-label="Choose an era" className="relative flex-1 min-w-0 flex gap-1 overflow-x-auto rounded-xl bg-black/30 p-1 no-scrollbar">
      {TIME_PERIODS.filter((p) => unlocked.includes(p.id)).map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={p.id === current}
          onClick={() => setDestination(p.id)}
          className={`shrink-0 min-h-[40px] px-3 rounded-lg text-sm font-bold whitespace-nowrap ${
            p.id === current ? "bg-[#f2c14e] text-[#241a08]" : "text-white hover:bg-white/10"
          }`}
        >
          {p.name}
        </button>
      ))}
    </div>
  );
}
