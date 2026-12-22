import { useMissions, type MissionType } from "@/lib/stores/useMissions";
import { Card } from "./ui/card";
import { Progress } from "./ui/progress";
import {
  ArrowUpCircle, CheckCircle2, Coins, Flame, Gauge, Globe, Hand, MapPin, Rocket, Timer, TrendingUp, Users, Zap,
  type LucideIcon,
} from "lucide-react";
import { formatChronoValue } from "@/lib/utils";

const ICONS: Record<MissionType, LucideIcon> = {
  earn_coins: Coins,
  complete_trips: Rocket,
  hire_manager: Users,
  use_boosts: Hand,
  unlock_destination: Globe,
  earn_in_time: Timer,
  upgrade_machine: ArrowUpCircle,
  reach_level: Gauge,
  visit_destination: MapPin,
};

export function MissionsPanel() {
  const { missions, missionStreak, getStreakBonus, rerollsAvailable, rerollMission } = useMissions();
  const streakBonus = getStreakBonus();
  const hasActiveStreak = missionStreak > 0;
  const bonusPercent = Math.round(streakBonus.revenueBonus * 100);
  
  return (
    <div className="space-y-2 mt-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-white font-semibold text-lg">Missions</h3>
        {hasActiveStreak && (
          <div className="flex items-center gap-2 bg-gradient-to-r from-orange-900/40 to-red-900/40 border border-orange-500/50 rounded-lg px-3 py-1">
            <Flame className="w-4 h-4 text-orange-400 animate-pulse" />
            <span className="text-orange-400 font-bold">{missionStreak}x Streak</span>
          </div>
        )}
      </div>
      
      {hasActiveStreak && (
        <Card className="bg-gradient-to-r from-orange-900/20 to-red-900/20 border-orange-500/30 p-3 mb-3">
          <div className="flex items-center gap-2 mb-2">
            <TrendingUp className="w-4 h-4 text-orange-400" />
            <span className="text-orange-400 font-semibold text-sm">Active Streak Bonuses</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center gap-1">
              <Zap className="w-3 h-3 text-green-400" />
              <span className="text-gray-300">Revenue: <span className="text-green-400 font-bold">+{bonusPercent}%</span></span>
            </div>
            <div className="flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-200" />
              <span className="text-gray-300">Speed: <span className="text-amber-200 font-bold">+{bonusPercent}%</span></span>
            </div>
          </div>
          <p className="text-gray-400 text-xs mt-2">Keep completing missions to maintain your streak!</p>
        </Card>
      )}
      
      <p className="text-gray-400 text-sm mb-4">Complete missions to earn ChronoCoin bonuses and build your streak!</p>
      
      {missions.length === 0 ? (
        <Card className="bg-[var(--era-card)] border-white/10 p-4">
          <p className="text-gray-400 text-center">No active missions. Keep playing to unlock new challenges!</p>
        </Card>
      ) : (
        missions.map((mission) => {
          const progressPercent = (mission.progress / mission.target) * 100;
          const Icon = ICONS[mission.type] ?? Rocket;
          const isComplete = mission.progress >= mission.target;
          
          return (
            <Card
              key={mission.id}
              className={`bg-[var(--era-card)] border-white/10 p-3 transition-all ${
                isComplete ? "border-green-500 bg-green-900/20" :
                mission.isChain ? "border-yellow-500/60 bg-yellow-900/10" : ""
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-2 flex-1">
                  <Icon className="w-6 h-6 text-amber-200 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="text-white font-semibold">{mission.description}</div>
                    {mission.isChain && <div className="text-yellow-400 text-xs font-semibold">Follow-up: 3x reward</div>}
                    <div className="text-gray-400 text-xs">
                      Progress: {formatChronoValue(mission.progress)} / {formatChronoValue(mission.target)}
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2">
                  {isComplete && <CheckCircle2 className="w-5 h-5 text-green-400" />}
                  {!isComplete && (
                    <button
                      onClick={() => rerollMission(mission.id)}
                      disabled={rerollsAvailable <= 0}
                      className={`text-xs px-2 py-1 rounded border transition-colors ${
                        rerollsAvailable > 0
                          ? "border-cyan-500/50 text-amber-200 hover:bg-cyan-500/10"
                          : "border-gray-700 text-gray-400 cursor-not-allowed"
                      }`}
                      title={rerollsAvailable > 0 ? `Reroll (${rerollsAvailable} left)` : "No rerolls left"}
                    >
                      🔄 {rerollsAvailable}
                    </button>
                  )}
                  <div className="text-right">
                    <div className="text-amber-200 font-semibold">+{formatChronoValue(mission.reward)}</div>
                    <div className="text-gray-300 text-xs">ChronoCoins</div>
                  </div>
                </div>
              </div>
              
              <Progress 
                value={progressPercent} 
                className="h-2"
              />
            </Card>
          );
        })
      )}
    </div>
  );
}
