import { useState, useCallback, useEffect, useRef } from "react";
import { FloatingText } from "./FloatingText";
import { formatChronoValue } from "@/lib/utils";
import { useIdleGame } from "@/lib/stores/useIdleGame";

interface FloatingTextItem {
  id: number;
  text: string;
  x: number;
  y: number;
  color?: string;
}

let nextId = 0;

// Only spawn a floating text at most once every 2 seconds.
// Between spawns, accumulate coins so the number shown is meaningful.
const FLOAT_INTERVAL_MS = 2000;

export function FloatingTextManager() {
  const [floatingTexts, setFloatingTexts] = useState<FloatingTextItem[]>([]);
  const chronocoins = useIdleGame((state) => state.chronocoins);
  const previousCoinsRef = useRef(chronocoins);
  const accumulatedRef = useRef(0);
  const lastSpawnRef = useRef(0);

  useEffect(() => {
    const diff = chronocoins - previousCoinsRef.current;
    previousCoinsRef.current = chronocoins;

    if (diff <= 0) return;

    accumulatedRef.current += diff;

    const now = Date.now();
    if (now - lastSpawnRef.current < FLOAT_INTERVAL_MS) return;
    lastSpawnRef.current = now;

    const total = accumulatedRef.current;
    accumulatedRef.current = 0;

    if (total < 1) return;

    // The middle of the scene, which is not the middle of a phone held sideways.
    const scene = document.querySelector(".game-scene")?.getBoundingClientRect();
    const centerX = scene ? scene.left + scene.width / 2 : window.innerWidth / 2;
    const centerY = window.innerHeight * 0.3;
    const randomX = centerX + (Math.random() - 0.5) * 100;
    const randomY = centerY + (Math.random() - 0.5) * 50;

    const id = nextId++;
    setFloatingTexts((prev) => [...prev, { id, text: `+${formatChronoValue(Math.floor(total))}`, color: "#ffe08a", x: randomX, y: randomY }]);
  }, [chronocoins]);

  const removeFloatingText = useCallback((id: number) => {
    setFloatingTexts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  return (
    <>
      {floatingTexts.map((item) => (
        <FloatingText
          key={item.id}
          text={item.text}
          x={item.x}
          y={item.y}
          color={item.color}
          onComplete={() => removeFloatingText(item.id)}
        />
      ))}
    </>
  );
}
