import { useAdBoosts, AdBoostType } from "@/lib/stores/useAdBoosts";
import { Card } from "./ui/card";
import { Button } from "./ui/button";
import { Zap, ExternalLink } from "lucide-react";
import { useState, useEffect, useRef } from "react";

const AD_CLIENT = "ca-pub-7190597981311614";

declare global {
  interface Window {
    // AdSense's global is an array you push ad-unit config objects onto.
    adsbygoogle: object[];
  }
}

// Inject AdSense script once
let adSenseInjected = false;
function ensureAdSenseLoaded() {
  if (adSenseInjected || document.querySelector('script[src*="adsbygoogle"]')) {
    adSenseInjected = true;
    return;
  }
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${AD_CLIENT}`;
  script.crossOrigin = "anonymous";
  document.head.appendChild(script);
  adSenseInjected = true;
}

// Push an ad unit after it's mounted
function pushAd() {
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch {
    // ignore
  }
}

// A single display ad unit rendered inline
function DisplayAd({ slotId }: { slotId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);

  useEffect(() => {
    ensureAdSenseLoaded();
    if (!pushed.current && ref.current) {
      pushed.current = true;
      // Small delay to let AdSense script load
      setTimeout(pushAd, 500);
    }
  }, []);

  return (
    <div ref={ref} className="w-full">
      <ins
        className="adsbygoogle"
        style={{ display: "block", minHeight: "90px" }}
        data-ad-client={AD_CLIENT}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="false" // "true" makes it wider than the menu it sits in
      />
    </div>
  );
}

const BOOSTS: { type: AdBoostType; icon: string; label: string; description: string }[] = [
  { type: "revenue", icon: "💰", label: "2x Revenue", description: "Trips pay double for 5 minutes" },
  { type: "customers", icon: "👥", label: "2x Customers", description: "Twice as many people arrive for 5 minutes" },
  { type: "speed", icon: "⚡", label: "1.5x Speed", description: "Faster trips for 5 minutes" },
];

const formatTime = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
};

export function AdBoostPanel() {
  const activeBoosts = useAdBoosts((s) => s.activeBoosts);
  const startBoost = useAdBoosts((s) => s.startBoost);
  const [, setTick] = useState(0);

  useEffect(() => {
    if (activeBoosts.length === 0) return;
    const interval = setInterval(() => setTick((t) => t + 1), 500);
    return () => clearInterval(interval);
  }, [activeBoosts]);

  return (
    <div className="space-y-2 mt-4">
      <h3 className="text-white font-display text-lg flex items-center gap-2">
        <Zap className="w-5 h-5 text-amber-200" /> Free Boosts
      </h3>
      <p className="text-gray-300 text-sm">Start any of these whenever you like. When one ends, you can start it again.</p>

      <div className="grid gap-2 lg:grid-cols-3">
        {BOOSTS.map(({ type, icon, label, description }) => {
          const left = (activeBoosts.find((b) => b.type === type)?.endsAt ?? 0) - Date.now();
          const active = left > 0;
          return (
            <Card key={type} className="bg-[var(--era-card)] border-white/10 p-3 flex items-center gap-3">
              <div className="text-2xl">{icon}</div>
              <div className="flex-1 min-w-0">
                <div className="text-white font-display text-base">{label}</div>
                <div className="text-gray-300 text-sm">{description}</div>
              </div>
              <Button onClick={() => startBoost(type)} disabled={active} size="sm" aria-label={active ? `${label} is on` : `Start ${label}`} className="buy-button shrink-0 tabular-nums">
                {active ? formatTime(left) : "Start"}
              </Button>
            </Card>
          );
        })}
      </div>

      <div className="bg-black/30 rounded-lg p-2 border border-white/5">
        <div className="text-xs text-gray-400 text-center mb-1">Advertisement</div>
        <DisplayAd slotId="auto" />
      </div>

      {/* Link to about page for SEO/AdSense content signal */}
      <div className="pt-2 border-t border-white/5">
        <a
          href="/about"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-1 text-xs text-gray-300 hover:text-amber-200 transition-colors"
        >
          <ExternalLink className="w-3 h-3" />
          About ChronoTransit
        </a>
      </div>
    </div>
  );
}
