import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ERA_ART, stageLayout } from "@/lib/eraArt";
import { machineImage, personImage, pieceImage, piecePosition, stationPieces, type StationPiece } from "@/lib/station";
import { useIdleGame } from "@/lib/stores/useIdleGame";
import { useManagers } from "@/lib/stores/useManagers";

const MIN_AWAY_MS = 700;
const MAX_AWAY_MS = 1500;
// Fast fleets make many trips a second; only some of them are acted out.
const REST_MS = 4500;
// The next group walks up while the machine is still away.
const REFILL_MS = 450;

// Walking speed in percent of the picture per second, matched to the length of
// the drawn steps so feet don't slide.
const WALK_SPEED = 15;
const PERSON_WIDTH = 9.6;
const MACHINE_X = 45.2;
const SEATS = 4;
const placeInLine = (i: number) => (i < SEATS ? 33.4 - i * 6.3 : 31 - (i - SEATS) * 5.5);
const boardMs = (i: number) => ((MACHINE_X - placeInLine(i)) / WALK_SPEED) * 1000;

type Phase = "here" | "boarding" | "away" | "refilling";

function loadImage(src: string) {
  const img = new Image();
  img.src = src;
  return img.decode().catch(() => {});
}

/** Acts out trips from the game's own trip timer. */
function useTripPhase(group: React.RefObject<number>): Phase {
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
      // Leave once the last person is aboard.
      const board = boardMs(Math.min(SEATS, group.current ?? 1) - 1);
      const away = Math.min(MAX_AWAY_MS, Math.max(MIN_AWAY_MS, state.tripEndTime - Date.now() - board));
      setPhase("boarding");
      later(board, () => setPhase("away"));
      later(board + REFILL_MS, () => setPhase("refilling"));
      later(board + away, () => setPhase("here"));
      later(board + away + REST_MS, () => { busy = false; });
    });
    return () => { unsubscribe(); timers.forEach(clearTimeout); };
  }, [group]);
  return phase;
}

// The third machine is the second one again, moved over to its own gate.
const MACHINES = [
  { picture: "main", style: piecePosition("machine-main") },
  { picture: "gate", style: piecePosition("machine-gate") },
  { picture: "gate", style: piecePosition("machine-gate", 13.5) },
] as const;

// One person: a sheet with a row of steps above a row of standing poses.
function Person({ name, walking = false, index = 0 }: { name: string; walking?: boolean; index?: number }) {
  return (
    <div className="person">
      <img src={personImage(name)} alt="" draggable={false} className={walking ? "walking" : "standing"} style={{ animationDelay: `${-0.37 * index}s` }} />
    </div>
  );
}

type Spot = "outside" | "line" | "aboard";

// Someone in the queue. They walk whenever their spot changes, and stand once there.
function Passenger({ name, index, spot, enterFrom }: { name: string; index: number; spot: Spot; enterFrom: number }) {
  const [arrived, setArrived] = useState<Spot>("outside");
  const x = spot === "line" ? 0 : spot === "aboard" ? MACHINE_X - placeInLine(index) : -enterFrom;
  const ms = spot === "line" ? (enterFrom / WALK_SPEED) * 1000 : spot === "aboard" ? boardMs(index) : 0;
  return (
    <div
      aria-hidden
      className="absolute passenger"
      onTransitionEnd={(e) => { if (e.propertyName === "transform") setArrived(spot); }}
      style={{
        left: `${placeInLine(index)}%`,
        top: index >= SEATS ? "34%" : index % 2 ? "35%" : "36.2%",
        width: `${index >= SEATS ? 8.8 : PERSON_WIDTH}%`,
        opacity: spot === "line" ? 1 : 0,
        transform: `translateX(${(x / (index >= SEATS ? 8.8 : PERSON_WIDTH)) * 100}%)`,
        // They fade out only at the machine's door.
        transition: spot === "outside" ? "none" : `transform ${ms}ms linear, opacity 200ms ease ${spot === "aboard" ? Math.max(0, ms - 200) : 0}ms`,
      }}
    >
      <Person name={name} walking={spot !== arrived} index={index} />
    </div>
  );
}

export function EraStage() {
  const era = useIdleGame((s) => s.currentDestination);
  // The group for this trip plus whoever is behind them.
  const staff = useManagers((s) => Object.values(s.managers).filter((level) => level > 0).length);
  const machines = useIdleGame((s) => Math.min(MACHINES.length, Math.max(1, s.timeMachineCount)));
  // Joined so the scene only redraws when a piece is added.
  const pieceList = useIdleGame((s) => stationPieces({
    capacity: s.timeMachineCapacity, machines: s.timeMachineCount, managers: staff,
    level: s.timeMachineLevel, customers: s.customerGenerationRate,
  }).join());
  const pieces = pieceList ? pieceList.split(",") as StationPiece[] : [];
  const group = useIdleGame((s) => Math.min(pieces.includes("shelter") ? 6 : 4, Math.max(1, Math.floor(s.waitingCustomers) + s.processingCustomers)));
  const groupRef = useRef(1);
  const phase = useTripPhase(groupRef);
  // The line only grows until the next trip, so nobody vanishes from it.
  if (phase === "here") groupRef.current = Math.max(groupRef.current, group);
  else if (phase === "refilling") groupRef.current = group;
  const queue = groupRef.current;

  // Keep the previous era on screen until the next one's pictures are ready.
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => {
    const art = ERA_ART[era];
    if (!art) return;
    let current = true;
    Promise.all([art.scene, machineImage("main", !!art.night), ...art.people.map(personImage)].map(loadImage)).then(() => { if (current) setShown(era); });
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
  const layout = stageLayout(box.w, box.h, machines);
  // New people come in from just outside the part of the picture that is visible.
  const enterFrom = Math.min(36, placeInLine(0) + PERSON_WIDTH + (layout.left / layout.width) * 100);
  const machineAway = phase === "away" || phase === "refilling";

  return (
    <div ref={boxRef} className="absolute inset-0 overflow-hidden" style={{ background: (art ?? ERA_ART[era])?.sky }}>
      {art && box.w > 0 && (
        <div key={shown} className="absolute era-stage-in" style={layout}>
          <img src={art.scene} alt={art.alt} className="block w-full h-full max-w-none" draggable={false} />
          {pieces.map((piece) => (
            <img key={piece} src={pieceImage(piece, shown!, !!art.night)} alt="" draggable={false} className="absolute max-w-none station-piece" style={piecePosition(piece)} />
          ))}
          {pieces.includes("booth") && (
            <div aria-hidden className="absolute station-piece" style={{ left: "10.1%", top: "42.4%", width: "7%", clipPath: "inset(0 0 43% 0)" }}>
              <Person name={art.crew.seller} />
            </div>
          )}
          {[5, 4, 3, 2, 1, 0].map((i) => {
            // The two at the back wait for a later trip.
            const spot: Spot = i >= SEATS ? (i < queue ? "line" : "outside")
              : phase === "boarding" ? (i < queue ? "aboard" : "outside")
              : phase === "away" ? "outside" : i < queue ? "line" : "outside";
            const name = i < SEATS ? art.people[i] : pieces.includes("shelter") ? art.crew.extras[i - SEATS] : null;
            return name && <Passenger key={i} name={name} index={i} spot={spot} enterFrom={enterFrom} />;
          })}
          {staff >= 3 && (
            <div aria-hidden className="absolute station-piece" style={{ left: "54.4%", top: "35.6%", width: "9.2%" }}>
              <Person name={art.crew.guard} index={2} />
            </div>
          )}
          {MACHINES.slice(0, machines).map((m, i) => (
            <img
              key={i}
              src={machineImage(m.picture, !!art.night)}
              alt=""
              draggable={false}
              className="absolute time-machine max-w-none"
              style={{
                ...m.style,
                opacity: machineAway ? 0 : 1,
                transform: machineAway ? "translateY(-70%) scale(.8)" : "none",
                transitionDelay: `${i * 130}ms`,
              }}
            />
          ))}
          <div aria-hidden className="absolute time-beam" style={{ opacity: phase === "away" ? 1 : 0 }} />
        </div>
      )}
    </div>
  );
}
