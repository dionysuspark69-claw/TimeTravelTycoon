import { useEffect, useState, useMemo, useSyncExternalStore, Component, type CSSProperties, type ReactNode } from "react";
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/600.css";
import "@fontsource/figtree/700.css";
import "@fontsource/fredoka/600.css";
import { GameScene } from "./components/GameScene";
import { GameUI } from "./components/GameUI";
import { UpgradePanel } from "./components/UpgradePanel";
import { GameLoop } from "./components/GameLoop";
import { SoundManager } from "./components/SoundManager";
import { OfflineEarningsDialog } from "./components/OfflineEarningsDialog";
import { AchievementChecker } from "./components/AchievementChecker";
import { FloatingTextManager } from "./components/FloatingTextManager";
import { PrestigeTutorial } from "./components/PrestigeTutorial";
import { ActiveEventsDisplay } from "./components/ActiveEventsDisplay";
import { DEFAULT_THEME, ERA_ART } from "./lib/eraArt";
import { useIdleGame } from "./lib/stores/useIdleGame";
import { toast } from "sonner";
import { Toaster } from "./components/ui/sonner";
import { useAuth } from "./lib/stores/useAuth";
import { useLivingScene } from "./lib/stores/useLiving";
import { useSaveState } from "./lib/stores/useSaveState";
import { useGameSave, hasLocalSave } from "./lib/hooks/useGameSave";
import { useActiveTab } from "./lib/hooks/useActiveTab";
import { downloadLocalSave, resetLocalProgress } from "./lib/localSave";
import { NextGoalWidget } from "./components/NextGoalWidget";
import { NewsTicker } from "./components/NewsTicker";
import { PurchaseCelebration } from "./components/PurchaseCelebration";
import { OnboardingTutorial } from "./components/OnboardingTutorial";
import { PrestigePerkChoiceModal } from "./components/PrestigePerkChoiceModal";
import { ManagerPerkChoiceModal } from "./components/ManagerPerkChoiceModal";

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; errorMessage: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }
  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, errorMessage: error instanceof Error ? error.message : String(error) };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 text-white gap-4 p-6">
          <div className="text-2xl font-bold">Something went wrong</div>
          <div className="text-sm text-gray-400 max-w-md text-center break-words">
            Your save is safe. Error: {this.state.errorMessage || "unknown"}
          </div>
          <button
            className="px-4 py-2 bg-cyan-600 rounded hover:bg-cyan-500"
            onClick={() => window.location.reload()}
          >
            Reload Game
          </button>
          <button className="px-4 py-2 text-sm text-cyan-200 underline" onClick={downloadLocalSave}>
            Download a copy of my save
          </button>
          <button
            className="px-4 py-2 text-sm text-gray-300 underline"
            onClick={() => {
              if (!window.confirm("This clears the game in this browser. If you're signed in, your account's save is loaded instead; if not, you start over. Continue?")) return;
              resetLocalProgress();
              window.location.reload();
            }}
          >
            Still stuck? Clear this browser's copy
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Where messages pop up: on phones the bottom belongs to the tabs, so they appear under the coins.
const UPRIGHT = "(max-width: 767px)", SIDEWAYS = "(max-height: 500px) and (orientation: landscape)";
const below = { top: 108, left: 12, right: 12 };
function useMessageSpot() {
  const spot = useSyncExternalStore(
    (changed) => {
      const queries = [matchMedia(UPRIGHT), matchMedia(SIDEWAYS)];
      queries.forEach((q) => q.addEventListener("change", changed));
      return () => queries.forEach((q) => q.removeEventListener("change", changed));
    },
    () => (matchMedia(SIDEWAYS).matches ? "top-left" : matchMedia(UPRIGHT).matches ? "top-center" : "bottom-right"),
  );
  return spot === "bottom-right" ? {} : { position: spot, offset: below, mobileOffset: below } as const;
}

function App() {
  // Returning users have game state in localStorage — show game immediately, no network wait.
  // New users (no localStorage) see a brief loading screen until the server send their save.
  const localSaveExists = useMemo(() => hasLocalSave(), []);
  const [showGame, setShowGame] = useState(localSaveExists);

  const { loading: authLoading, isAuthenticated } = useAuth();
  const synced = useSaveState((s) => s.synced);
  const isActiveTab = useActiveTab();
  const era = useIdleGame((s) => s.currentDestination);
  const theme = ERA_ART[era] ?? DEFAULT_THEME;

  const living = useLivingScene();
  const messageSpot = useMessageSpot();

  useGameSave(isActiveTab);

  // Fire auth check exactly once on mount.
  useEffect(() => {
    useAuth.getState().fetchUser();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The server sends players back here when a Google sign-in doesn't go through.
  useEffect(() => {
    if (!showGame) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("signin") !== "failed") return;
    url.searchParams.delete("signin");
    window.history.replaceState(null, "", url);
    toast.error("Google sign-in didn't go through. Please try again.", {
      description: "Your progress in this browser is safe.",
      duration: 10000,
    });
  }, [showGame]);

  // For new users: show game once auth + server load resolve.
  useEffect(() => {
    if (localSaveExists) return; // already showing
    if (!authLoading && (synced || !isAuthenticated)) {
      setShowGame(true);
    }
  }, [localSaveExists, authLoading, isAuthenticated, synced]);

  // Hard fallback for new users: show game after 2s regardless of network state.
  // The account sync carries on and can still apply the save afterwards.
  useEffect(() => {
    if (localSaveExists) return;
    const fallback = setTimeout(() => setShowGame(true), 2000);
    return () => clearTimeout(fallback);
  }, [localSaveExists]);

  // After 1s the user can manually skip the loading screen — gives them an
  // escape hatch if anything in the boot path is taking longer than expected.
  const [canSkip, setCanSkip] = useState(false);
  useEffect(() => {
    if (showGame) return;
    const t = setTimeout(() => setCanSkip(true), 1000);
    return () => clearTimeout(t);
  }, [showGame]);

  if (!isActiveTab) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 text-white gap-4 p-6 text-center">
        <div className="text-2xl font-bold">ChronoTransit is open in another tab</div>
        <div className="text-sm text-gray-300 max-w-md">Only one tab can run at a time, so your progress isn't overwritten.</div>
        <button className="px-4 py-2 min-h-[44px] bg-cyan-700 rounded hover:bg-cyan-600" onClick={() => window.location.reload()}>
          Play here
        </button>
      </div>
    );
  }

  if (!showGame) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 gap-4">
        <div className="w-12 h-12 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin" />
        <div className="text-white text-xl font-bold animate-pulse">Loading ChronoTransit...</div>
        <div className="text-gray-400 text-sm">Connecting to time stream...</div>
        {canSkip && (
          <button
            type="button"
            onClick={() => setShowGame(true)}
            className="mt-4 px-4 py-2 text-sm text-cyan-200 border border-cyan-700 rounded hover:bg-cyan-900/30"
          >
            Continue to game →
          </button>
        )}
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <div
        className={`game-shell ${living ? "living" : ""} w-full flex flex-col overflow-hidden transition-colors duration-300`}
        style={(living ? {} : { "--era-deep": theme.deep, "--era-card": theme.card, backgroundColor: theme.deep }) as CSSProperties}
      >
        <div className="game-scene relative">
          <GameScene />
          <GameUI />
          <ActiveEventsDisplay />
          {!living && <NewsTicker />}
        </div>

        <div className="game-menu flex flex-col min-h-0">
          <OnboardingTutorial />
          <NextGoalWidget />
          <UpgradePanel />
        </div>

        <OfflineEarningsDialog />
        <PrestigeTutorial />
        <AchievementChecker />
        <PurchaseCelebration />
        <FloatingTextManager />
        <PrestigePerkChoiceModal />
        <ManagerPerkChoiceModal />
        <GameLoop />
        <SoundManager />
        <Toaster {...messageSpot} />
      </div>
    </ErrorBoundary>
  );
}

export default App;
