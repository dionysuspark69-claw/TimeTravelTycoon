import { useEffect, useRef, useState } from "react";
import { LivingScene } from "@/living/engine";
import { useIdleGame } from "@/lib/stores/useIdleGame";
import { useLiving } from "@/lib/stores/useLiving";
import { ERA_ART } from "@/lib/eraArt";
import { EraStage } from "./EraStage";

/** An era as a living 3D place, driven by the game's own trips. The painted scene stands in until it's ready. */
export default function LivingStage({ era }: { era: string }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [covered, setCovered] = useState(true);

  useEffect(() => {
    const el = box.current!, { giveUp } = useLiving.getState();
    let scene: LivingScene;
    try {
      scene = new LivingScene({ era, canvas: canvas.current!, onTooSlow: () => giveUp("slow"), onLost: () => giveUp("error") });
    } catch (e) {
      console.warn("Living scene unavailable:", e);
      giveUp("error");
      return;
    }
    let alive = true, running = false, slowest: ReturnType<typeof setTimeout>;
    const run = () => { if (running && !document.hidden) scene.start(); else scene.stop(); };

    const share = (s = useIdleGame.getState()) => {
      scene.setQueue(Math.floor(s.waitingCustomers) + s.processingCustomers);
      scene.setMachines(s.timeMachineCount);
    };
    share();
    const unsubscribe = useIdleGame.subscribe((s, before) => {
      share(s);
      if (!document.hidden && s.tripEndTime !== null && s.tripEndTime !== before.tripEndTime) scene.trip();
    });
    const observer = new ResizeObserver(() => scene.resize(el.clientWidth, el.clientHeight));
    observer.observe(el);
    scene.resize(el.clientWidth, el.clientHeight);

    scene.load().then(() => {
      if (!alive) return;
      running = true;
      run();
      setReady(true);
      slowest = setTimeout(() => setCovered(false), 900);
    }).catch((e) => { if (alive) { console.warn("Living scene failed to load:", e); giveUp("error"); } });

    // The tap area lies on top, so listen from the scene's container.
    const area = el.closest(".game-scene") as HTMLElement | null;
    let from: { id: number; x: number } | null = null, moved = 0;
    const down = (e: PointerEvent) => { scene.touch(); from = { id: e.pointerId, x: e.clientX }; moved = 0; };
    const move = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      from.x = e.clientX;
      moved += Math.abs(dx);
      if (moved > 8) scene.drag(dx);
    };
    const up = () => { from = null; };
    // A drag isn't a tap for coins.
    const click = (e: MouseEvent) => { if (moved > 8) { e.stopPropagation(); moved = 0; } };
    area?.addEventListener("pointerdown", down);
    area?.addEventListener("click", click, true);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    document.addEventListener("visibilitychange", run);
    return () => {
      alive = false;
      clearTimeout(slowest);
      unsubscribe();
      observer.disconnect();
      area?.removeEventListener("pointerdown", down);
      area?.removeEventListener("click", click, true);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      document.removeEventListener("visibilitychange", run);
      scene.dispose();
    };
  }, [era]);

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden bg-[#d99a5c]" data-living={ready ? "ready" : "loading"}>
      {covered && <EraStage />}
      <canvas
        ref={canvas}
        role="img"
        aria-label={`Travellers wait beside a brass time machine. ${ERA_ART[era].alt}`}
        className="absolute inset-0 transition-opacity duration-700"
        style={{ opacity: ready ? 1 : 0 }}
      />
    </div>
  );
}
