export function Coin({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`shrink-0 ${className}`}>
      <circle cx="12" cy="12" r="11" fill="#b9801d" />
      <circle cx="12" cy="11" r="10" fill="#f2c14e" />
      <path d="M12 6v5l3.5 2" fill="none" stroke="#7a5210" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
