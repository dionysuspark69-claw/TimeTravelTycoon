interface FloatingTextProps {
  text: string;
  x: number;
  y: number;
  color?: string;
  onComplete: () => void;
}

export function FloatingText({ text, x, y, color = "#ffe08a", onComplete }: FloatingTextProps) {
  return (
    <div className="floating-text font-display" style={{ left: x, top: y, color }} onAnimationEnd={onComplete}>
      {text}
    </div>
  );
}
