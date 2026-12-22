import { useIdleGame, TIME_PERIODS } from "@/lib/stores/useIdleGame";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "./ui/toggle-group";
import { MapPin, Users, Trophy, Settings, Plus, Minus, Sparkles, ChevronDown, ChevronUp, Medal, Target } from "lucide-react";
import { ManagersPanel } from "./ManagersPanel";
import { AchievementsPanel } from "./AchievementsPanel";
import { MissionsPanel } from "./MissionsPanel";
import { CollectionsPanel } from "./CollectionsPanel";
import { AdBoostPanel } from "./AdBoostPanel";
import { useCoachStep } from "./OnboardingTutorial";
import { useLivingScene } from "@/lib/stores/useLiving";
import { useMenu } from "@/lib/stores/useMenu";
import { LeaderboardPanel } from "./LeaderboardPanel";
import { DailyRewardCard } from "./DailyRewardCard";
import { useDailyReward } from "@/lib/stores/useDailyReward";
import { useAchievements } from "@/lib/stores/useAchievements";
import { useArtifacts, ARTIFACT_COLLECTIONS } from "@/lib/stores/useArtifacts";
import { Coin } from "./Coin";
import { ERA_ART } from "@/lib/eraArt";
import { nextStationStep, type StationUpgrade } from "@/lib/station";
import { EraPicker } from "./EraPicker";
import { useState, useEffect, useRef } from "react";
import { formatChronoValue } from "@/lib/utils";
import { UPGRADE_COSTS, VIP_PAY } from "@/lib/balance";
import { getBoardingMs, getMaxQueue, getVipRate } from "@/lib/tripParams";
import { useEconomyEngine, type RecommendationKey } from "@/lib/useEconomyEngine";

function DestinationsList() {
  const {
    chronocoins,
    unlockedDestinations,
    currentDestination,
    unlockDestination,
    setDestination,
  } = useIdleGame();
  const { getCollectionProgress, isCollectionComplete } = useArtifacts();

  return (
    <>
      {TIME_PERIODS.map((destination) => {
        const isUnlocked = unlockedDestinations.includes(destination.id);
        const isCurrent = currentDestination === destination.id;
        const collection = ARTIFACT_COLLECTIONS.find((c) => c.destinationId === destination.id);
        const artifactCount = collection
          ? Math.round(getCollectionProgress(destination.id) * collection.artifacts.length)
          : 0;
        const artifactTotal = collection?.artifacts.length ?? 0;
        const collectionDone = collection ? isCollectionComplete(destination.id) : false;

        return (
          <Card
            key={destination.id}
            className="bg-[var(--era-card)] border-white/10 p-3"
            style={{
              borderColor: isCurrent ? destination.color : undefined,
              borderWidth: isCurrent ? 2 : 1,
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="text-white font-display text-base flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: destination.color }} />
                  {destination.name}
                  {/* Artifact badge */}
                  {isUnlocked && artifactTotal > 0 && (
                    <span
                      className={`ml-auto text-xs px-1.5 py-0.5 rounded-full font-bold ${
                        collectionDone
                          ? "bg-yellow-500/30 text-yellow-300 border border-yellow-500/40"
                          : artifactCount > 0
                          ? "bg-purple-500/30 text-purple-300 border border-purple-500/40"
                          : "bg-gray-700/50 text-gray-300 border border-gray-600/30"
                      }`}
                    >
                      {collectionDone ? "⭐" : "🔮"} {artifactCount}/{artifactTotal}
                    </span>
                  )}
                </div>
                <div className="text-gray-300 text-sm">{destination.era}</div>
                <div className="text-gray-300 text-xs">{destination.description}</div>
                <div className="text-amber-200 text-sm mt-1">Base Fare: {destination.baseFare}</div>
                {destination.specialTrait && (
                  <div className="flex items-center gap-1 mt-1">
                    <span className="text-xs">{destination.specialTrait.icon}</span>
                    <span className="text-xs font-semibold text-amber-100">{destination.specialTrait.label}</span>
                    <span className="text-xs text-gray-300">— {destination.specialTrait.description}</span>
                  </div>
                )}
                {destination.pros.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {destination.pros.map((pro, idx) => (
                      <div key={idx} className="flex items-center gap-1 text-green-400 text-xs">
                        <Plus className="w-3 h-3" />
                        <span>{pro}</span>
                      </div>
                    ))}
                  </div>
                )}
                {destination.cons.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {destination.cons.map((con, idx) => (
                      <div key={idx} className="flex items-center gap-1 text-red-400 text-xs">
                        <Minus className="w-3 h-3" />
                        <span>{con}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="ml-3 shrink-0">
                {!isUnlocked ? (
                  <Button
                    onClick={() => unlockDestination(destination.id)}
                    disabled={chronocoins < destination.unlockCost}
                    size="sm"
                    className="buy-button"
                  >
                    Unlock <Coin className="w-4 h-4 mx-1" /> {formatChronoValue(destination.unlockCost)}
                  </Button>
                ) : !isCurrent ? (
                  <Button
                    onClick={() => setDestination(destination.id)}
                    size="sm"
                    className="buy-button"
                  >
                    <MapPin className="w-4 h-4 mr-1" />
                    Select
                  </Button>
                ) : (
                  <div className="text-green-400 text-sm font-semibold">Active</div>
                )}
              </div>
            </div>
          </Card>
        );
      })}
    </>
  );
}

// Format payback into compact string
function fmtPayback(secs: number): string {
  if (secs >= 9999) return "N/A";
  if (secs < 60) return `${secs}s`;
  return `${Math.round(secs / 60)}m`;
}

function paybackColor(secs: number): string {
  if (secs < 30) return "text-green-400";
  if (secs < 120) return "text-yellow-400";
  return "text-gray-300";
}

interface UpgradeCardDecorProps {
  isRecommended: boolean;
  canAfford: boolean;
  maxAffordable: number;
  gainPerSec: number;
  paybackSeconds: number;
  cost: number;
  chronocoins: number;
}

function UpgradeDecor({ isRecommended, canAfford, maxAffordable, gainPerSec, paybackSeconds, cost, chronocoins }: UpgradeCardDecorProps) {
  const shortfall = cost - chronocoins;
  const showNeedMore = !canAfford;
  const color = paybackColor(paybackSeconds);

  return (
    <div className="flex items-center gap-2 mt-1 flex-wrap">
      {isRecommended && (
        <span className="bg-cyan-500/20 text-amber-200 text-xs px-1 rounded font-semibold">
          {canAfford
            ? "⚡ Best"
            : maxAffordable > 0
            ? `⚡ Best (x${maxAffordable})`
            : "⚡ Next Target"}
        </span>
      )}
      {showNeedMore ? (
        <span className="text-gray-300 text-xs">
          Need {formatChronoValue(Math.max(0, shortfall))} more
        </span>
      ) : (
        <span className={`text-xs ${color}`}>
          {gainPerSec > 0
            ? <>+{gainPerSec < 1000 ? gainPerSec.toFixed(1) : formatChronoValue(gainPerSec)} CC/s &nbsp;·&nbsp; Payback: {fmtPayback(paybackSeconds)}</>
            : "Won't raise income yet"}
        </span>
      )}
    </div>
  );
}

const BestBadge = () => (
  <span className="ml-2 bg-cyan-500/20 text-amber-200 text-xs px-1 rounded font-semibold font-sans">⚡ Best</span>
);

/** Tells the player what the next levels will add to the scene. */
function StationHint({ upgrade, level }: { upgrade: StationUpgrade; level: number }) {
  const painted = useIdleGame((s) => s.currentDestination in ERA_ART);
  const living = useLivingScene();
  const next = nextStationStep(upgrade, level);
  // The living station is already complete; only the second machine is still to come.
  if (!painted || !next || (living && next.at !== 2)) return null;
  return <div className="text-xs text-amber-100 mt-1">Adds {living ? "a machine at Gate 2" : next.name} at {upgrade === "machines" ? `${next.at} machines` : `level ${next.at}`}</div>;
}

export function UpgradePanel() {
  const [isExpanded, setIsExpanded] = useState(true);
  const [multiplier, setMultiplier] = useState<number | 'max'>(1);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const { tab, setTab } = useMenu();
  // Over a living scene the tabs always stay in reach; tapping the open one closes it.
  const living = useLivingScene();
  const tabBefore = useRef<string | null>(null);
  const coach = useCoachStep();

  const economy = useEconomyEngine();
  
  const {
    chronocoins,
    timeMachineLevel,
    timeMachineCapacity,
    timeMachineSpeed,
    timeMachineCount,
    customerGenerationRate,
    unlockedDestinations,
    currentDestination,
    
    queueSize,
    boardingSpeed,
    vipChance,
    turnaroundTime,
    artifactScanner,
    offlineInfra,
    autoDispatch,
    eraExpertise,
    
    upgradeTimeMachine,
    upgradeCapacity,
    upgradeSpeed,
    upgradeCustomerRate,
    buyTimeMachine,
    unlockDestination,
    setDestination,
    
    upgradeQueueSize,
    upgradeBoardingSpeed,
    upgradeVipChance,
    upgradeTurnaround,
    upgradeArtifactScanner,
    upgradeOfflineInfra,
    upgradeAutoDispatch,
    upgradeEraExpertise,
    
    getTimeMachineUpgradeCost,
    getCapacityUpgradeCost,
    getSpeedUpgradeCost,
    getCustomerRateUpgradeCost,
    getTimeMachineBuyCost,
    
    getQueueSizeCost,
    getBoardingSpeedCost,
    getVipChanceCost,
    getTurnaroundCost,
    getArtifactScannerCost,
    getOfflineInfraCost,
    getAutoDispatchCost,
    getEraExpertiseCost,
    
    computeMaxAffordable,
  } = useIdleGame();
  
  const { getUnclaimedAchievements } = useAchievements();
  const unclaimedCount = getUnclaimedAchievements().length;

  // Subscribe to the daily-reward day so the tab dot updates on claim; the
  // actual availability is a time-based check.
  useDailyReward(s => s.lastClaimedDay);
  const questsDot = useDailyReward.getState().canClaim();

  const timeMachineEffectiveMultiplier = multiplier === 'max' 
    ? computeMaxAffordable(...UPGRADE_COSTS.timeMachine, timeMachineLevel, chronocoins)
    : multiplier;
  const timeMachineCost = getTimeMachineUpgradeCost(timeMachineEffectiveMultiplier);
  const canAffordTimeMachine = chronocoins >= timeMachineCost && timeMachineEffectiveMultiplier > 0;
  
  const capacityEffectiveMultiplier = multiplier === 'max'
    ? computeMaxAffordable(...UPGRADE_COSTS.capacity, timeMachineCapacity, chronocoins)
    : multiplier;
  const capacityCost = getCapacityUpgradeCost(capacityEffectiveMultiplier);
  const canAffordCapacity = chronocoins >= capacityCost && capacityEffectiveMultiplier > 0;

  // On a phone the button the tutorial talks about can be further down the list.
  const coachBuy = coach === "upgrade" && canAffordCapacity;
  useEffect(() => {
    if (coachBuy) document.querySelector(".coach-ring")?.scrollIntoView({ block: "nearest" });
  }, [coachBuy, tab]);
  
  const speedEffectiveMultiplier = multiplier === 'max'
    ? computeMaxAffordable(...UPGRADE_COSTS.speed, timeMachineSpeed, chronocoins)
    : multiplier;
  const speedCost = getSpeedUpgradeCost(speedEffectiveMultiplier);
  const canAffordSpeed = chronocoins >= speedCost && speedEffectiveMultiplier > 0;
  
  const customerRateEffectiveMultiplier = multiplier === 'max'
    ? computeMaxAffordable(...UPGRADE_COSTS.customerRate, customerGenerationRate, chronocoins)
    : multiplier;
  const customerRateCost = getCustomerRateUpgradeCost(customerRateEffectiveMultiplier);
  const canAffordCustomerRate = chronocoins >= customerRateCost && customerRateEffectiveMultiplier > 0;
  
  const buyTimeMachineEffectiveMultiplier = multiplier === 'max'
    ? computeMaxAffordable(...UPGRADE_COSTS.machine, timeMachineCount, chronocoins)
    : multiplier;
  const buyTimeMachineCost = getTimeMachineBuyCost(buyTimeMachineEffectiveMultiplier);
  const canAffordBuyTimeMachine = chronocoins >= buyTimeMachineCost && buyTimeMachineEffectiveMultiplier > 0;
  
  return (
    <div className={`w-full bg-[var(--era-deep)] flex flex-col min-h-0 ${isExpanded ? "flex-1" : ""}`} style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      {/* A living scene gets the room instead; there, eras are one tap away under Travel. */}
      <div className={living && tab !== "destinations" ? "h-1" : "flex items-center gap-2 p-2"}>
        {(!living || (isExpanded && tab === "destinations")) && <EraPicker />}
        {!living && <Button
          onClick={() => setIsExpanded(!isExpanded)}
          variant="ghost"
          size="sm"
          className="shrink-0 min-h-[44px] text-white hover:bg-white/10 hover:text-white"
        >
          {isExpanded ? (
            <>
              <ChevronDown className="w-4 h-4 mr-1" />
              Hide
            </>
          ) : (
            <>
              <ChevronUp className="w-4 h-4 mr-1" />
              Show
            </>
          )}
        </Button>}
      </div>
      
      {(isExpanded || living) && (
        <div className={`px-2 pb-2 flex-1 min-h-0 flex flex-col ${isExpanded ? "" : "menu-closed"}`}>
          <Tabs value={tab} onValueChange={setTab} className="w-full flex-1 min-h-0 flex flex-col">
        <TabsList
          className="dock grid w-full grid-cols-6 bg-black/30 shrink-0 phone:order-last phone:mt-2"
          onPointerDownCapture={() => { tabBefore.current = tab; }}
          onClick={(e) => {
            const name = (e.target as HTMLElement).closest("[role=tab]");
            if (living && name) setIsExpanded(!(isExpanded && tabBefore.current === useMenu.getState().tab));
          }}
        >
          <TabsTrigger value="upgrades" className="flex flex-col sm:flex-row items-center gap-0.5 sm:gap-2 text-[11px] sm:text-sm px-1 sm:px-3 min-h-[48px] data-[state=active]:bg-white/15">
            <Settings className="w-4 h-4" />
            <span>Upgrades</span>
          </TabsTrigger>
          <TabsTrigger value="destinations" className={`flex flex-col sm:flex-row items-center gap-0.5 sm:gap-2 text-[11px] sm:text-sm px-1 sm:px-3 min-h-[48px] data-[state=active]:bg-white/15 ${coach === "travel" ? "coach-ring" : ""}`}>
            <MapPin className="w-4 h-4" />
            <span>Travel</span>
          </TabsTrigger>
          <TabsTrigger value="team" className="flex flex-col sm:flex-row items-center gap-0.5 sm:gap-2 text-[11px] sm:text-sm px-1 sm:px-3 min-h-[48px] data-[state=active]:bg-white/15">
            <Users className="w-4 h-4" />
            <span>Team</span>
          </TabsTrigger>
          <TabsTrigger value="quests" className="flex flex-col sm:flex-row items-center gap-0.5 sm:gap-2 relative text-[11px] sm:text-sm px-1 sm:px-3 min-h-[48px] data-[state=active]:bg-white/15">
            <Target className="w-4 h-4" />
            <span>Quests</span>
            {questsDot && (
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-purple-400 rounded-full border border-gray-900" />
            )}
          </TabsTrigger>
          <TabsTrigger value="awards" className="flex flex-col sm:flex-row items-center gap-0.5 sm:gap-2 relative text-[11px] sm:text-sm px-1 sm:px-3 min-h-[48px] data-[state=active]:bg-white/15">
            <Trophy className="w-4 h-4" />
            <span>Collection</span>
            {unclaimedCount > 0 && (
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border border-gray-900" />
            )}
          </TabsTrigger>
          <TabsTrigger value="leaderboard" className="flex flex-col sm:flex-row items-center gap-0.5 sm:gap-2 text-[11px] sm:text-sm px-1 sm:px-3 min-h-[48px] data-[state=active]:bg-white/15">
            <Medal className="w-4 h-4" />
            <span>Ranks</span>
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="upgrades" className="space-y-2 mt-2 max-h-[45vh] phone:max-h-none phone:flex-1 phone:min-h-0 phone:mt-0 overflow-y-auto overflow-x-hidden overscroll-contain pr-2 pb-4">
          <div className="lg:flex lg:items-center lg:justify-between lg:gap-4">
          {/* Compact Decision Header */}
          <Card className={`bg-[var(--era-card)] border-white/10 px-3 py-2 mb-1 ${living ? "phone:hidden" : ""}`}>
            <div className="flex items-center gap-1.5 mb-0.5">
              <span className="text-white font-bold text-xs">Recommended:</span>
              <span className="text-white text-xs">{economy.recommendation}</span>
              <span className="bg-cyan-500/20 text-amber-200 text-xs px-1 rounded ml-1">⚡</span>
            </div>
            <div className="phone:hidden text-gray-300 text-xs mb-0.5">Reason: {economy.recommendationReason}</div>
            <div className="text-xs text-amber-400">
              Bottleneck: {economy.bottleneckShortLabel}
            </div>
          </Card>

          <div className="mb-2 shrink-0 phone:flex phone:items-center phone:gap-2 phone:mb-0 lg:flex lg:items-center lg:gap-3">
            <div className="text-amber-200 text-xs font-semibold mb-1 phone:mb-0 lg:mb-0">Buy amount</div>
            <ToggleGroup 
              type="single" 
              value={String(multiplier)} 
              onValueChange={(value) => value && setMultiplier(value === 'max' ? 'max' : Number(value))}
              className="justify-start flex-wrap gap-1"
            >
              <ToggleGroupItem value="1" className="text-xs px-2 py-1 min-h-[40px] data-[state=on]:bg-[#f2c14e] data-[state=on]:text-[#241a08]">
                1x
              </ToggleGroupItem>
              <ToggleGroupItem value="5" className="text-xs px-2 py-1 min-h-[40px] data-[state=on]:bg-[#f2c14e] data-[state=on]:text-[#241a08]">
                5x
              </ToggleGroupItem>
              <ToggleGroupItem value="10" className="text-xs px-2 py-1 min-h-[40px] data-[state=on]:bg-[#f2c14e] data-[state=on]:text-[#241a08]">
                10x
              </ToggleGroupItem>
              <ToggleGroupItem value="100" className="text-xs px-2 py-1 min-h-[40px] data-[state=on]:bg-[#f2c14e] data-[state=on]:text-[#241a08]">
                100x
              </ToggleGroupItem>
              <ToggleGroupItem value="max" className="text-xs px-2 py-1 min-h-[40px] data-[state=on]:bg-purple-600 data-[state=on]:text-white">
                Max
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          </div>
          
          <div className="phone:hidden text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2 mt-1">Core Upgrades</div>

          <div className="grid gap-2 lg:grid-cols-2">
          <Card className="bg-[var(--era-card)] border-white/10 p-3">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="text-white font-display text-base">Time Machine Level</div>
                <div className="text-gray-300 text-sm">Level {timeMachineLevel} - Increase fare per trip</div>
                <UpgradeDecor
                  isRecommended={economy.recommendationKey === "timeMachine"}
                  canAfford={canAffordTimeMachine}
                  maxAffordable={timeMachineEffectiveMultiplier}
                  gainPerSec={economy.upgrades.timeMachine.projectedGainPerSec}
                  paybackSeconds={economy.upgrades.timeMachine.paybackSeconds}
                  cost={timeMachineCost}
                  chronocoins={chronocoins}
                />
                <StationHint upgrade="level" level={timeMachineLevel} />
                {multiplier !== 1 && !canAffordTimeMachine && timeMachineEffectiveMultiplier === 0 && (
                  <div className="text-yellow-400 text-xs mt-1">Max: 0 (need more coins)</div>
                )}
                {typeof multiplier === 'number' && canAffordTimeMachine && timeMachineEffectiveMultiplier < multiplier && (
                  <div className="text-yellow-400 text-xs mt-1">Max: {timeMachineEffectiveMultiplier}</div>
                )}
              </div>
              <Button
                onClick={() => upgradeTimeMachine(timeMachineEffectiveMultiplier)}
                disabled={!canAffordTimeMachine}
                size="sm"
                className="buy-button ml-2 shrink-0"
              >
                Buy{timeMachineEffectiveMultiplier > 1 ? ` ×${timeMachineEffectiveMultiplier}` : ""} <Coin className="w-4 h-4 mx-1" /> {formatChronoValue(timeMachineCost)}
              </Button>
            </div>
          </Card>
          
          <Card className="bg-[var(--era-card)] border-white/10 p-3">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="text-white font-display text-base">Capacity</div>
                <div className="text-gray-300 text-sm">Level {timeMachineCapacity} - Customers per trip</div>
                <UpgradeDecor
                  isRecommended={economy.recommendationKey === "capacity"}
                  canAfford={canAffordCapacity}
                  maxAffordable={capacityEffectiveMultiplier}
                  gainPerSec={economy.upgrades.capacity.projectedGainPerSec}
                  paybackSeconds={economy.upgrades.capacity.paybackSeconds}
                  cost={capacityCost}
                  chronocoins={chronocoins}
                />
                <StationHint upgrade="capacity" level={timeMachineCapacity} />
                {multiplier !== 1 && !canAffordCapacity && capacityEffectiveMultiplier === 0 && (
                  <div className="text-yellow-400 text-xs mt-1">Max: 0 (need more coins)</div>
                )}
                {typeof multiplier === 'number' && canAffordCapacity && capacityEffectiveMultiplier < multiplier && (
                  <div className="text-yellow-400 text-xs mt-1">Max: {capacityEffectiveMultiplier}</div>
                )}
              </div>
              <Button
                onClick={() => upgradeCapacity(capacityEffectiveMultiplier)}
                disabled={!canAffordCapacity}
                size="sm"
                className={`buy-button ml-2 shrink-0 ${coachBuy ? "coach-ring" : ""}`}
              >
                Buy{capacityEffectiveMultiplier > 1 ? ` ×${capacityEffectiveMultiplier}` : ""} <Coin className="w-4 h-4 mx-1" /> {formatChronoValue(capacityCost)}
              </Button>
            </div>
          </Card>
          
          <Card className="bg-[var(--era-card)] border-white/10 p-3">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="text-white font-display text-base">Speed</div>
                <div className="text-gray-300 text-sm">Level {timeMachineSpeed} - Faster trips</div>
                <UpgradeDecor
                  isRecommended={economy.recommendationKey === "speed"}
                  canAfford={canAffordSpeed}
                  maxAffordable={speedEffectiveMultiplier}
                  gainPerSec={economy.upgrades.speed.projectedGainPerSec}
                  paybackSeconds={economy.upgrades.speed.paybackSeconds}
                  cost={speedCost}
                  chronocoins={chronocoins}
                />
                {multiplier !== 1 && !canAffordSpeed && speedEffectiveMultiplier === 0 && (
                  <div className="text-yellow-400 text-xs mt-1">Max: 0 (need more coins)</div>
                )}
                {typeof multiplier === 'number' && canAffordSpeed && speedEffectiveMultiplier < multiplier && (
                  <div className="text-yellow-400 text-xs mt-1">Max: {speedEffectiveMultiplier}</div>
                )}
              </div>
              <Button
                onClick={() => upgradeSpeed(speedEffectiveMultiplier)}
                disabled={!canAffordSpeed}
                size="sm"
                className="buy-button ml-2 shrink-0"
              >
                Buy{speedEffectiveMultiplier > 1 ? ` ×${speedEffectiveMultiplier}` : ""} <Coin className="w-4 h-4 mx-1" /> {formatChronoValue(speedCost)}
              </Button>
            </div>
          </Card>
          
          <Card className="bg-[var(--era-card)] border-white/10 p-3">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="text-white font-display text-base">Customer Generation</div>
                <div className="text-gray-300 text-sm">Level {customerGenerationRate} - More customers</div>
                <UpgradeDecor
                  isRecommended={economy.recommendationKey === "customerRate"}
                  canAfford={canAffordCustomerRate}
                  maxAffordable={customerRateEffectiveMultiplier}
                  gainPerSec={economy.upgrades.customerRate.projectedGainPerSec}
                  paybackSeconds={economy.upgrades.customerRate.paybackSeconds}
                  cost={customerRateCost}
                  chronocoins={chronocoins}
                />
                <StationHint upgrade="customers" level={customerGenerationRate} />
                {multiplier !== 1 && !canAffordCustomerRate && customerRateEffectiveMultiplier === 0 && (
                  <div className="text-yellow-400 text-xs mt-1">Max: 0 (need more coins)</div>
                )}
                {typeof multiplier === 'number' && canAffordCustomerRate && customerRateEffectiveMultiplier < multiplier && (
                  <div className="text-yellow-400 text-xs mt-1">Max: {customerRateEffectiveMultiplier}</div>
                )}
              </div>
              <Button
                onClick={() => upgradeCustomerRate(customerRateEffectiveMultiplier)}
                disabled={!canAffordCustomerRate}
                size="sm"
                className="buy-button ml-2 shrink-0"
              >
                Buy{customerRateEffectiveMultiplier > 1 ? ` ×${customerRateEffectiveMultiplier}` : ""} <Coin className="w-4 h-4 mx-1" /> {formatChronoValue(customerRateCost)}
              </Button>
            </div>
          </Card>
          
          <Card className="bg-[var(--era-card)] border-white/10 p-3">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <div className="text-white font-display text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  Time Machines
                </div>
                <div className="text-gray-300 text-sm">Own {timeMachineCount} - {timeMachineCount * timeMachineCapacity} total capacity</div>
                <UpgradeDecor
                  isRecommended={economy.recommendationKey === "buyMachine"}
                  canAfford={canAffordBuyTimeMachine}
                  maxAffordable={buyTimeMachineEffectiveMultiplier}
                  gainPerSec={economy.upgrades.buyMachine.projectedGainPerSec}
                  paybackSeconds={economy.upgrades.buyMachine.paybackSeconds}
                  cost={buyTimeMachineCost}
                  chronocoins={chronocoins}
                />
                <StationHint upgrade="machines" level={timeMachineCount} />
                {multiplier !== 1 && !canAffordBuyTimeMachine && buyTimeMachineEffectiveMultiplier === 0 && (
                  <div className="text-yellow-400 text-xs mt-1">Max: 0 (need more coins)</div>
                )}
                {typeof multiplier === 'number' && canAffordBuyTimeMachine && buyTimeMachineEffectiveMultiplier < multiplier && (
                  <div className="text-yellow-400 text-xs mt-1">Max: {buyTimeMachineEffectiveMultiplier}</div>
                )}
              </div>
              <Button
                onClick={() => buyTimeMachine(buyTimeMachineEffectiveMultiplier)}
                disabled={!canAffordBuyTimeMachine}
                size="sm"
                className="buy-button ml-2 shrink-0"
              >
                Buy{buyTimeMachineEffectiveMultiplier > 1 ? ` ×${buyTimeMachineEffectiveMultiplier}` : ""} <Coin className="w-4 h-4 mx-1" /> {formatChronoValue(buyTimeMachineCost)}
              </Button>
            </div>
          </Card>

          </div>

          {/* Advanced Operations collapsible section */}
          <button
            onClick={() => setShowAdvanced(v => !v)}
            className={`w-full flex items-center justify-between mt-3 px-3 py-2.5 rounded-lg border transition-all ${
              showAdvanced
                ? "bg-purple-900/30 border-purple-500/50 text-purple-300"
                : "bg-gray-800/60 border-gray-600/50 text-gray-300 hover:border-purple-500/40 hover:text-purple-300"
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="text-base">⚙️</span>
              <span className="font-bold text-sm">Advanced Operations</span>
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-purple-500/20 text-purple-400 border border-white/10">
                {[queueSize, boardingSpeed, vipChance, artifactScanner, offlineInfra, autoDispatch, eraExpertise].filter(v => v > 1).length} active
              </span>
            </div>
            <span className="text-xs">{showAdvanced ? "▲ collapse" : "▼ expand"}</span>
          </button>

          {showAdvanced && (
            <div className="space-y-2 mt-2 bg-gray-900/30 rounded-lg p-2 border border-gray-700/30">
              <div className="text-xs font-semibold text-gray-300 uppercase tracking-wider mt-3 mb-1">Operations</div>
              {/* Queue Size */}
              <Card className="bg-[var(--era-card)] border-white/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-white font-display text-base">Queue Size{economy.recommendationKey === "queueSize" && <BestBadge />}</div>
                    <div className="text-gray-300 text-sm">Level {queueSize} - Max queue: {getMaxQueue(queueSize)} customers</div>
                    <div className="text-xs text-blue-400">Throughput</div>
                  </div>
                  <Button
                    onClick={() => upgradeQueueSize(1)}
                    disabled={chronocoins < getQueueSizeCost(1)}
                    size="sm"
                    className="buy-button ml-2 shrink-0"
                  >
                    <Coin className="w-4 h-4 mr-1" />
                    {formatChronoValue(getQueueSizeCost(1))}
                  </Button>
                </div>
              </Card>

              {/* Boarding Speed */}
              <Card className="bg-[var(--era-card)] border-white/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-white font-display text-base">Boarding Speed{economy.recommendationKey === "boardingSpeed" && <BestBadge />}</div>
                    <div className="text-gray-300 text-sm">Level {boardingSpeed} - Board delay: {Math.round(getBoardingMs(boardingSpeed, autoDispatch))}ms</div>
                    <div className="text-xs text-blue-400">Throughput</div>
                  </div>
                  <Button
                    onClick={() => upgradeBoardingSpeed(1)}
                    disabled={chronocoins < getBoardingSpeedCost(1)}
                    size="sm"
                    className="buy-button ml-2 shrink-0"
                  >
                    <Coin className="w-4 h-4 mr-1" />
                    {formatChronoValue(getBoardingSpeedCost(1))}
                  </Button>
                </div>
              </Card>

              <div className="text-xs font-semibold text-gray-300 uppercase tracking-wider mt-3 mb-1">Demand</div>
              {/* VIP Chance */}
              <Card className="bg-[var(--era-card)] border-white/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-white font-display text-base">VIP Chance{economy.recommendationKey === "vipChance" && <BestBadge />}</div>
                    <div className="text-gray-300 text-sm">Level {vipChance} - VIP rate: {(getVipRate(vipChance) * 100).toFixed(0)}%, each pays {VIP_PAY}x</div>
                    <div className="text-xs text-yellow-400">Revenue spike</div>
                  </div>
                  <Button
                    onClick={() => upgradeVipChance(1)}
                    disabled={chronocoins < getVipChanceCost(1)}
                    size="sm"
                    className="buy-button ml-2 shrink-0"
                  >
                    <Coin className="w-4 h-4 mr-1" />
                    {formatChronoValue(getVipChanceCost(1))}
                  </Button>
                </div>
              </Card>

              {/* Turnaround Time - hidden until mechanic is fully wired */}

              <div className="text-xs font-semibold text-gray-300 uppercase tracking-wider mt-3 mb-1">Research</div>
              {/* Artifact Scanner */}
              <Card className="bg-[var(--era-card)] border-white/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-white font-display text-base">Artifact Scanner</div>
                    <div className="text-gray-300 text-sm">Level {artifactScanner} - Drop multiplier: {(1 + (artifactScanner - 1) * 0.15).toFixed(2)}x</div>
                    <div className="text-xs text-purple-400">Collection</div>
                  </div>
                  <Button
                    onClick={() => upgradeArtifactScanner(1)}
                    disabled={chronocoins < getArtifactScannerCost(1)}
                    size="sm"
                    className="buy-button ml-2 shrink-0"
                  >
                    <Coin className="w-4 h-4 mr-1" />
                    {formatChronoValue(getArtifactScannerCost(1))}
                  </Button>
                </div>
              </Card>

              <div className="text-xs font-semibold text-gray-300 uppercase tracking-wider mt-3 mb-1">Infrastructure</div>
              {/* Offline Infrastructure */}
              <Card className="bg-[var(--era-card)] border-white/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-white font-display text-base">Offline Infrastructure</div>
                    <div className="text-gray-300 text-sm">Level {offlineInfra} - Offline cap: {240 + (offlineInfra - 1) * 60}min</div>
                    <div className="text-xs text-gray-300">Offline cap</div>
                  </div>
                  <Button
                    onClick={() => upgradeOfflineInfra(1)}
                    disabled={chronocoins < getOfflineInfraCost(1)}
                    size="sm"
                    className="buy-button ml-2 shrink-0"
                  >
                    <Coin className="w-4 h-4 mr-1" />
                    {formatChronoValue(getOfflineInfraCost(1))}
                  </Button>
                </div>
              </Card>

              {/* Auto-Dispatch */}
              <Card className="bg-[var(--era-card)] border-white/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-white font-display text-base">Auto-Dispatch{economy.recommendationKey === "autoDispatch" && <BestBadge />}</div>
                    <div className="text-gray-300 text-sm">Level {autoDispatch} - Boarding takes {Math.round((1 - Math.max(0.4, 1 - (autoDispatch - 1) * 0.05)) * 100)}% less time (max 60%)</div>
                    <div className="text-xs text-amber-200">Efficiency</div>
                  </div>
                  <Button
                    onClick={() => upgradeAutoDispatch(1)}
                    disabled={chronocoins < getAutoDispatchCost(1)}
                    size="sm"
                    className="buy-button ml-2 shrink-0"
                  >
                    <Coin className="w-4 h-4 mr-1" />
                    {formatChronoValue(getAutoDispatchCost(1))}
                  </Button>
                </div>
              </Card>

              {/* Era Expertise */}
              <Card className="bg-[var(--era-card)] border-white/10 p-3">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="text-white font-display text-base">Era Expertise{economy.recommendationKey === "eraExpertise" && <BestBadge />}</div>
                    <div className="text-gray-300 text-sm">Level {eraExpertise} - Era bonus: +{((eraExpertise - 1) * 5).toFixed(0)}%</div>
                    <div className="text-xs text-orange-400">Era bonus</div>
                  </div>
                  <Button
                    onClick={() => upgradeEraExpertise(1)}
                    disabled={chronocoins < getEraExpertiseCost(1)}
                    size="sm"
                    className="buy-button ml-2 shrink-0"
                  >
                    <Coin className="w-4 h-4 mr-1" />
                    {formatChronoValue(getEraExpertiseCost(1))}
                  </Button>
                </div>
              </Card>
            </div>
          )}

          <div className="border-t border-white/10 my-2 pt-2">
            <AdBoostPanel />
          </div>
        </TabsContent>
        
        <TabsContent value="team" className="space-y-2 mt-2 max-h-[45vh] phone:max-h-none phone:flex-1 phone:min-h-0 phone:mt-0 overflow-y-auto overflow-x-hidden overscroll-contain pr-2 pb-4">
          <ManagersPanel />
        </TabsContent>

        <TabsContent value="quests" className="space-y-2 mt-2 max-h-[45vh] phone:max-h-none phone:flex-1 phone:min-h-0 phone:mt-0 overflow-y-auto overflow-x-hidden overscroll-contain pr-2 pb-4">
          <DailyRewardCard />
          <div className="border-t border-white/10 my-2 pt-2">
            <MissionsPanel />
          </div>
        </TabsContent>

        <TabsContent value="awards" className="mt-2 max-h-[45vh] phone:max-h-none phone:flex-1 phone:min-h-0 phone:mt-0 overflow-y-auto overflow-x-hidden overscroll-contain pr-2 pb-4">
          {/* Achievements and Artifacts are co-equal collectible tracks. */}
          <Tabs defaultValue="achievements" className="w-full">
            <TabsList className="grid w-full grid-cols-2 bg-gray-800/70 mb-2">
              <TabsTrigger value="achievements" className="relative text-xs min-h-[40px]">
                Achievements
                {unclaimedCount > 0 && (
                  <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border border-gray-900" />
                )}
              </TabsTrigger>
              <TabsTrigger value="artifacts" className="text-xs min-h-[40px]">Artifacts</TabsTrigger>
            </TabsList>
            <TabsContent value="achievements" className="space-y-2">
              <AchievementsPanel />
            </TabsContent>
            <TabsContent value="artifacts" className="space-y-2">
              <CollectionsPanel />
            </TabsContent>
          </Tabs>
        </TabsContent>
        
        <TabsContent value="destinations" className="space-y-2 mt-2 max-h-[45vh] phone:max-h-none phone:flex-1 phone:min-h-0 phone:mt-0 overflow-y-auto overflow-x-hidden overscroll-contain pr-2 pb-4">
          <DestinationsList />
        </TabsContent>

        <TabsContent value="leaderboard" className="space-y-2 mt-2 max-h-[45vh] phone:max-h-none phone:flex-1 phone:min-h-0 phone:mt-0 overflow-y-auto overflow-x-hidden overscroll-contain pr-2 pb-4">
          <LeaderboardPanel />
        </TabsContent>
          </Tabs>
        </div>
      )}
    </div>
  );
}
