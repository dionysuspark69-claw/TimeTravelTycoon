import { useEffect, useLayoutEffect, useRef, useState } from "react";
import capsule from "@/assets/eras/capsule.webp";
import { ERA_ART, stageLayout } from "@/lib/eraArt";
import { useIdleGame } from "@/lib/stores/useIdleGame";

const BOARD_MS = 450;
const MIN_AWAY_MS = 700;
const MAX_AWAY_MS = 1500;
// Fast fleets make many trips a second; only some of them are acted out.
const REST_MS = 3500;
// The next group walks up while the machine is still away.
const REFILL_MS = 450;

type Phase = "here" | "boarding" | "away" | "refilling";

function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().catch(() => {});
}

/** Acts out trips from the game's own trip timer. */
function useTripPhase(): Phase {
  const [phase, setPhase] = useState<Phase>("here");
  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number, fn: () => void) => {
      const t = setTimeout(() => { timers.delete(t); fn(); }, ms);
      timers.add(t);
    };
    let busy = false;
    const unsubscribe = useIdleGame.subscribe((state, previous) => {
      if (busy || document.hidden || state.tripEndTime === null || state.tripEndTime === previous.tripEndTime) return;
      busy = true;
      const away = Math.min(MAX_AWAY_MS, Math.max(MIN_AWAY_MS, state.tripEndTime - Date.now() - BOARD_MS));
      setPhase("boarding");
      later(BOARD_MS, () => setPhase("away"));
      later(BOARD_MS + REFILL_MS, () => setPhase("refilling"));
      later(BOARD_MS + away, () => setPhase("here"));
      later(BOARD_MS + away + REST_MS, () => { busy = false; });
    });
    return () => { unsubscribe(); timers.forEach(clearTimeout); };
  }, []);
  return phase;
}

export function EraStage() {
  const era = useIdleGame((s) => s.currentDestination);
  // The group for this trip plus whoever is behind them.
  const group = useIdleGame((s) => Math.min(4, Math.max(1, Math.floor(s.waitingCustomers) + s.processingCustomers)));
  const phase = useTripPhase();

  // Keep the previous era on screen until the next one's pictures are ready.
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    const art = ERA_ART[era];
    if (!art) return;
    let current = true;
    Promise.all([art.scene, art.people, capsule].map(loadImage)).then(() => { if (current) setShown(era); });
    return () => { current = false; };
  }, [era]);

  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const art = shown ? ERA_ART[shown] : null;
  const queued = phase === "here" || phase === "refilling";
  const machineAway = phase === "away" || phase === "refilling";
  const queue = queued ? group : 0;

  return (
    <div ref={boxRef} className="absolute inset-0 overflow-hidden" style={{ background: (art ?? ERA_ART[era])?.sky }}>
      {art && box.w > 0 && (
        <div key={shown} className="absolute era-stage-in" style={stageLayout(box.w, box.h)}>
          <img src={art.scene} alt={art.alt} className="block w-full h-full max-w-none" draggable={false} />
          {[3, 2, 1, 0].map((i) => (
            <div
              key={i}
              aria-hidden
              className="absolute passenger"
              style={{
                left: `${33.4 - i * 6.3}%`,
                top: i % 2 ? "35%" : "36.2%",
                width: "9.6%",
                aspectRatio: "2 / 3",
                opacity: i < queue ? 1 : 0,
                transform: `translateX(${i < queue ? 0 : queued ? -60 : 90}%)`,
                transitionDelay: queued ? `${i * 90}ms` : "0ms",
              }}
            >
              <div
                className="w-full h-full passenger-bob"
                style={{
                  backgroundImage: `url(${art.people})`,
                  backgroundSize: "400% 100%",
                  backgroundPosition: `${(i * 100) / 3}% 0`,
                  animationDelay: `${-0.4 * i}s`,
                }}
              />
            </div>
          ))}
          <img
            src={capsule}
            alt=""
            draggable={false}
            className="absolute time-machine max-w-none"
            style={{
              left: "43.2%",
              top: "28.3%",
              width: "13.6%",
              opacity: machineAway ? 0 : 1,
              transform: machineAway ? "translateY(-70%) scale(.8)" : "none",
            }}
          />
          <div aria-hidden className="absolute time-beam" style={{ opacity: phase === "away" ? 1 : 0 }} />
        </div>
      )}
    </div>
  );
}
