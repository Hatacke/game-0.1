import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Clock,
  Crosshair,
  Flame,
  Gauge,
  Info,
  Lock,
  Orbit,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZapOff,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { pluralize } from '../utils/pluralize';
import { ResourceIcon } from './ResourceIcon';
import {
  getPrimaryModifierDef,
  getTacticalModifierDef,
} from '../config/dailyRift';
import { createBaseSiegeMissionConfig } from '../data/baseConfig';
import {
  getSectorById,
  getSkillById,
  getWeaponById,
  getWeaponPowerStats,
  MISSIONS,
  SKILLS,
} from '../data/campaign';
import {
  formatActLevelLabel,
  formatSectorDebuffHud,
  isActFinaleMission,
} from '../data/campaignActs';
import { CombatEngine } from '../engine/combatEngine';
import {
  CinematicAlertEvent,
  DiscoveryEvent,
  HeroDebuffType,
  HudSnapshot,
  MissionConfig,
  MissionOutcome,
  MusicThemeId,
  PlayerProgress,
  RogueliteUpgrade,
  SkillId,
  TacticalNotifIcon,
  TacticalNotifTone,
  TacticalNotificationEvent,
  TutorialFlags,
  TutorialStepId,
  WeaponId,
} from '../types/game';
import { AudioSettingsPanel } from './AudioSettingsPanel';
import { DiscoveryModal } from './DiscoveryModal';
import { DefenseHeroPortraitSvg } from './HeroPortraitSvg';
import { ActVictoryBackdrop } from './ActVictoryBackdrop';
import { IskraAvatar } from './IskraAvatar';
import { OnboardingTipModal } from './OnboardingTipModal';
import {
  OnboardingGuideId,
  shouldShowOnboardingGuide,
} from '../data/onboardingGuides';
import { SkillEmblem } from './SkillSelector';
import { CombatTutorialBanner } from './TutorialOverlay';
import { WeaponArtwork } from './WeaponArtwork';
import { AdminCombatMiniPanel } from './AdminCombatMiniPanel';
import { StoryOnboardingStep } from '../systems/storyOnboarding';
import {
  AdminBattleBuildConfig,
  AdminCombatRuntimeState,
  applyAdminBattleBuildToProgress,
} from '../state/adminSandbox';

interface CombatScreenProps {
  mission: MissionConfig;
  progress: PlayerProgress;
  endlessBestWave?: number;
  endlessBestScore?: number;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
  musicTheme?: MusicThemeId;
  hapticsEnabled?: boolean;
  performanceMode?: 'auto' | 'high_fps';
  onToggleMute: () => void;
  onChangeMusicVolume: (volume: number) => void;
  onChangeSfxVolume: (volume: number) => void;
  onChangeMusicTheme?: (theme: MusicThemeId) => void;
  onToggleHaptics?: () => void;
  onTogglePerformanceMode?: () => void;
  onMarkIntelSeen: (event: DiscoveryEvent) => void;
  onMissionComplete: (mission: MissionConfig, outcome: MissionOutcome) => void;
  onEquipWeapon?: (weaponId: WeaponId) => void;
  onExitToMap: () => void;
  onLaunchMission: (mission: MissionConfig) => void;
  onMarkTutorialFlag?: (flag: keyof TutorialFlags, nextStep?: TutorialStepId) => void;
  onSkipTutorial?: () => void;
  adminMode?: boolean;
  adminBattleBuild?: AdminBattleBuildConfig;
  storyOnboardingStep?: StoryOnboardingStep;
}

interface RadioInterceptToast {
  id: number;
  speaker: 'iskra' | 'boss';
  speakerName?: string;
  text: string;
  mood: 'calm' | 'alert' | 'victory';
}

interface ActiveTacticalNotif {
  id: number;
  tone: TacticalNotifTone;
  icon: TacticalNotifIcon;
  text: string;
  durationMs: number;
  priority: number;
  expiresAt: number;
}

interface ActiveCinematicAlert {
  id: number;
  title: string;
  subtitle?: string;
  accentColor: string;
  tone: 'crimson' | 'amber' | 'violet';
}

const TACTICAL_TONE_STYLES: Record<
  TacticalNotifTone,
  {
    bg: string;
    border: string;
    text: string;
    marker: string;
    bar: string;
    icon: string;
  }
> = {
  gold: {
    bg: 'bg-amber-950/80',
    border: 'border-amber-400/40',
    text: 'text-amber-100',
    marker: '#FBBF24',
    bar: '#FDE047',
    icon: 'text-amber-300',
  },
  cyan: {
    bg: 'bg-cyan-950/80',
    border: 'border-cyan-400/40',
    text: 'text-cyan-100',
    marker: '#22D3EE',
    bar: '#67E8F9',
    icon: 'text-cyan-300',
  },
  crimson: {
    bg: 'bg-rose-950/85',
    border: 'border-rose-500/45',
    text: 'text-rose-100',
    marker: '#FB7185',
    bar: '#FB7185',
    icon: 'text-rose-300',
  },
  violet: {
    bg: 'bg-violet-950/85',
    border: 'border-violet-400/45',
    text: 'text-violet-100',
    marker: '#A78BFA',
    bar: '#C4B5FD',
    icon: 'text-violet-300',
  },
};

function renderTacticalNotifIcon(icon: TacticalNotifIcon, className: string) {
  switch (icon) {
    case 'overdrive':
      return <Sparkles className={className} />;
    case 'support':
      return <Shield className={className} />;
    case 'combo':
      return <Zap className={className} />;
    case 'wave':
      return <Flame className={className} />;
    case 'cleanse':
      return <Check className={className} />;
    case 'anomaly':
      return <Orbit className={className} />;
    case 'alert':
      return <AlertTriangle className={className} />;
    case 'bonus':
    default:
      return <Star className={className} />;
  }
}

export const CombatScreen: React.FC<CombatScreenProps> = ({
  mission,
  progress,
  endlessBestWave = 0,
  endlessBestScore = 0,
  muted,
  musicVolume,
  sfxVolume,
  musicTheme = 'adaptive',
  hapticsEnabled = true,
  performanceMode = 'auto',
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onChangeMusicTheme,
  onToggleHaptics,
  onTogglePerformanceMode,
  onMarkIntelSeen,
  onMissionComplete,
  onEquipWeapon,
  onExitToMap,
  onLaunchMission,
  onMarkTutorialFlag,
  onSkipTutorial,
  adminMode = false,
  adminBattleBuild,
  storyOnboardingStep,
}) => {
  const battlefieldContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CombatEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const sector = getSectorById(hud?.currentSectorId ?? mission.sectorId);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [adminRuntime, setAdminRuntime] = useState<AdminCombatRuntimeState>(() => ({
    godMode: Boolean(adminMode && adminBattleBuild?.enabled && adminBattleBuild.startGodMode),
    damageMult: 1,
    timeScale:
      adminMode && adminBattleBuild?.enabled ? adminBattleBuild.startingSpeed : 1,
  }));
  const adminBattleBuildRef = useRef(adminBattleBuild);
  adminBattleBuildRef.current = adminBattleBuild;
  const adminModeRef = useRef(adminMode);
  adminModeRef.current = adminMode;
  const [radioToast, setRadioToast] = useState<RadioInterceptToast | null>(null);
  const [tacticalNotif, setTacticalNotif] = useState<ActiveTacticalNotif | null>(null);
  const [cinematicAlert, setCinematicAlert] = useState<ActiveCinematicAlert | null>(null);
  const [rogueliteCards, setRogueliteCards] = useState<RogueliteUpgrade[] | null>(null);
  const [showControlsHint, setShowControlsHint] = useState(false);
  const [showSkillHint, setShowSkillHint] = useState(false);
  const [bossHintRemaining, setBossHintRemaining] = useState<number | null>(null);
  const [runKey, setRunKey] = useState(0);
  const [startedInStoryOnboarding] = useState<boolean>(() =>
    Boolean(storyOnboardingStep && storyOnboardingStep !== 'completed')
  );
  const [storyLaneDone, setStoryLaneDone] = useState(false);
  const [storySkillDone, setStorySkillDone] = useState(false);
  const [storyTacticalDone, setStoryTacticalDone] = useState(false);
  const [storyOverdriveDone, setStoryOverdriveDone] = useState(false);
  const storyLaneChangesRef = useRef(0);
  const storyPrevLaneRef = useRef<number | null>(null);
  const bossHintTriggeredRef = useRef(false);
  const skillHintArmedRef = useRef(false);
  const tacticalNotifRef = useRef<ActiveTacticalNotif | null>(null);
  const tacticalNotifTimerRef = useRef<number | null>(null);
  const cinematicAlertTimerRef = useRef<number | null>(null);
  const notifSeqRef = useRef(1);

  const pushTacticalNotif = (event: TacticalNotificationEvent) => {
    const now = Date.now();
    const durationMs = Math.max(2000, Math.min(2400, event.durationMs ?? 2200));
    const priority = event.priority ?? 2;
    const current = tacticalNotifRef.current;
    if (current && now < current.expiresAt && current.priority > priority && current.expiresAt - now > 500) {
      return;
    }
    const next: ActiveTacticalNotif = {
      id: notifSeqRef.current++,
      tone: event.tone,
      icon: event.icon,
      text: event.text,
      durationMs,
      priority,
      expiresAt: now + durationMs,
    };
    tacticalNotifRef.current = next;
    setTacticalNotif(next);
    if (tacticalNotifTimerRef.current !== null) {
      window.clearTimeout(tacticalNotifTimerRef.current);
    }
    tacticalNotifTimerRef.current = window.setTimeout(() => {
      if (tacticalNotifRef.current?.id === next.id) {
        tacticalNotifRef.current = null;
        setTacticalNotif(null);
      }
      tacticalNotifTimerRef.current = null;
    }, durationMs);
  };

  const pushCinematicAlert = (event: CinematicAlertEvent) => {
    const durationMs = Math.max(1200, Math.min(1500, event.durationMs ?? 1400));
    const tone = event.tone ?? 'crimson';
    const accentColor =
      event.accentColor ||
      (tone === 'amber' ? '#FBBF24' : tone === 'violet' ? '#C084FC' : '#FB7185');
    const next: ActiveCinematicAlert = {
      id: notifSeqRef.current++,
      title: event.title,
      subtitle: event.subtitle,
      accentColor,
      tone,
    };
    setCinematicAlert(next);
    if (cinematicAlertTimerRef.current !== null) {
      window.clearTimeout(cinematicAlertTimerRef.current);
    }
    cinematicAlertTimerRef.current = window.setTimeout(() => {
      setCinematicAlert((prev) => (prev?.id === next.id ? null : prev));
      cinematicAlertTimerRef.current = null;
    }, durationMs);
  };

  const triggerStoryDoneToast = (msg: string) => {
    pushTacticalNotif({
      tone: 'cyan',
      icon: 'cleanse',
      text: msg,
      durationMs: 2000,
      priority: 4,
    });
  };

  useEffect(() => {
    setStoryLaneDone(false);
    setStorySkillDone(false);
    setStoryTacticalDone(false);
    setStoryOverdriveDone(false);
    storyLaneChangesRef.current = 0;
    storyPrevLaneRef.current = null;
  }, [mission.id, runKey]);

  const [raidCalloutWave, setRaidCalloutWave] = useState<number | null>(null);
  useEffect(() => {
    if (mission.id !== 'deep_raid_tutorial') {
      setRaidCalloutWave(null);
      return;
    }
    const w = hud?.waveIndex ?? 1;
    setRaidCalloutWave(w);
    const timer = window.setTimeout(() => {
      setRaidCalloutWave((prev) => (prev === w ? null : prev));
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [mission.id, hud?.waveIndex, runKey]);

  // Track lane switches on Story 1.1 Wave 1 so the swipe hint disappears automatically once learned
  useEffect(() => {
    if (storyOnboardingStep !== 'combat_1_1' || mission.id !== '1-1' || storyLaneDone) return;
    if (hud?.activeLane === undefined) return;
    if (storyPrevLaneRef.current === null) {
      storyPrevLaneRef.current = hud.activeLane;
      return;
    }
    if (storyPrevLaneRef.current !== hud.activeLane) {
      storyPrevLaneRef.current = hud.activeLane;
      storyLaneChangesRef.current += 1;
      if (storyLaneChangesRef.current >= 2) {
        setStoryLaneDone(true);
        triggerStoryDoneToast('Отличный перехват!');
      }
    }
  }, [hud?.activeLane, storyOnboardingStep, mission.id, storyLaneDone]);

  // Auto-dismiss tactical upgrade hint as soon as player buys ANY damage/speed tactical upgrade
  const totalTacticalLevels =
    (hud?.tacticalLevels.damage ?? 0) + (hud?.tacticalLevels.speed ?? 0);
  useEffect(() => {
    if (
      storyOnboardingStep === 'combat_1_1' &&
      mission.id === '1-1' &&
      !storyTacticalDone &&
      totalTacticalLevels > 0
    ) {
      setStoryTacticalDone(true);
      triggerStoryDoneToast('Усиление орудия активно!');
    }
  }, [storyOnboardingStep, mission.id, storyTacticalDone, totalTacticalLevels]);
  const [discoveryQueue, setDiscoveryQueue] = useState<DiscoveryEvent[]>([]);
  const [outcome, setOutcome] = useState<MissionOutcome | null>(null);
  const [showEpilogue, setShowEpilogue] = useState(false);
  const [showRiftTooltip, setShowRiftTooltip] = useState(false);
  const [activeGuideId, setActiveGuideId] = useState<OnboardingGuideId | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const pointerGestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    hasMovedThisGesture: boolean;
    movedDist: number;
  } | null>(null);
  const prevBestRef = useRef({ wave: endlessBestWave, score: endlessBestScore });
  const latestProgressRef = useRef(progress);
  latestProgressRef.current = progress;
  const equippedSkillsRef = useRef<SkillId[]>(progress.equippedSkills);
  equippedSkillsRef.current =
    hud?.equippedSkills && hud.equippedSkills.length > 0
      ? hud.equippedSkills
      : progress.equippedSkills;
  const onMissionCompleteRef = useRef(onMissionComplete);
  onMissionCompleteRef.current = onMissionComplete;
  const onMarkIntelSeenRef = useRef(onMarkIntelSeen);
  onMarkIntelSeenRef.current = onMarkIntelSeen;

  useEffect(() => {
    prevBestRef.current = { wave: endlessBestWave, score: endlessBestScore };
  }, [runKey, mission.id]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    setPaused(false);
    setSpeed(1);
    tacticalNotifRef.current = null;
    setTacticalNotif(null);
    setRadioToast(null);
    setCinematicAlert(null);
    setRogueliteCards(null);
    setDiscoveryQueue([]);
    setOutcome(null);
    setShowEpilogue(false);
    setShowRiftTooltip(false);

    // Determine if this mission has an interactive first-time onboarding guide (Sector 1 Levels 1-4)
    const guideCandidate: OnboardingGuideId | null =
      mission.id === 'deep_raid_tutorial'
        ? null
        : mission.id === '1-1'
          ? 'campaign_1_1'
          : mission.id === '1-2'
            ? 'campaign_1_2'
            : mission.objectiveType === 'defeat_miniboss'
              ? 'campaign_1_3_miniboss'
              : mission.objectiveType === 'defeat_boss'
                ? 'campaign_1_4_boss'
                : null;
    const showGuideNow = guideCandidate && shouldShowOnboardingGuide(guideCandidate) ? guideCandidate : null;
    setActiveGuideId(showGuideNow);

    const buildCfg = adminBattleBuildRef.current;
    const useOverride = Boolean(
      adminModeRef.current && buildCfg?.enabled && buildCfg.applyMode === 'override'
    );
    const engineProgress = useOverride && buildCfg
      ? applyAdminBattleBuildToProgress(latestProgressRef.current, buildCfg)
      : latestProgressRef.current;

    const engine = new CombatEngine(canvas, mission, engineProgress, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onIskraMessage: (text, mood = 'calm', durationMs = 2800, speaker = 'iskra', speakerName) => {
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        soundEngine.iskraPing(mood);
        setRadioToast({
          id: notifSeqRef.current++,
          speaker,
          speakerName,
          text,
          mood,
        });
        toastTimerRef.current = window.setTimeout(() => {
          setRadioToast(null);
          toastTimerRef.current = null;
        }, Math.min(2800, durationMs));
      },
      onTacticalNotification: (event) => {
        pushTacticalNotif(event);
      },
      onCinematicAlert: (event) => {
        pushCinematicAlert(event);
      },
      onRogueliteOffer: (cards) => {
        setRogueliteCards(cards);
      },
      onDiscovery: (event) => {
        onMarkIntelSeenRef.current(event);
        setDiscoveryQueue((prev) => {
          if (prev.some((item) => item.id === event.id)) return prev;
          return [...prev, event];
        });
      },
      onWaveBanner: (banner) => {
        const label = banner.customTitle
          ? banner.customTitle
          : banner.totalWaves !== null
            ? `Волна ${banner.waveNumber}/${banner.totalWaves}${banner.threatPercent > 0 ? ` · Угроза +${banner.threatPercent}%` : ''}`
            : `Волна ${banner.waveNumber}${banner.subtitle ? ` · ${banner.subtitle}` : ''}`;
        pushTacticalNotif({
          tone: banner.isBossWave || banner.isFinaleAssault ? 'crimson' : 'crimson',
          icon: 'wave',
          text: label,
          durationMs: 2200,
          priority: banner.isBossWave || banner.isFinaleAssault ? 4 : 3,
        });
      },
      onMissionComplete: (res) => {
        setOutcome(res);
        try {
          onMissionCompleteRef.current(mission, res);
        } catch (err) {
          console.error('[CombatScreen] onMissionComplete callback error:', err);
        }
      },
    });

    engineRef.current = engine;
    if (adminModeRef.current && buildCfg?.enabled) {
      if (buildCfg.startGodMode) engine.setAdminGodMode(true);
      if (buildCfg.startingSpeed !== 1) engine.setAdminTimeScale(buildCfg.startingSpeed);
      if (buildCfg.startingGold > 0) engine.adminAddGold(buildCfg.startingGold);
      setAdminRuntime({
        godMode: Boolean(buildCfg.startGodMode),
        damageMult: 1,
        timeScale: buildCfg.startingSpeed,
      });
    } else {
      setAdminRuntime({ godMode: false, damageMult: 1, timeScale: 1 });
    }
    engine.start();
    engine.resize();
    if (showGuideNow) {
      engine.setPaused(true);
    }

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (tacticalNotifTimerRef.current) window.clearTimeout(tacticalNotifTimerRef.current);
      if (cinematicAlertTimerRef.current) window.clearTimeout(cinematicAlertTimerRef.current);
      engine.destroy();
      engineRef.current = null;
    };
  }, [mission, runKey]);

  // Dynamically resize combat canvas whenever battlefield flex container changes height/width
  useEffect(() => {
    const container = battlefieldContainerRef.current;
    if (!container) return;

    const syncCanvasSize = (width?: number, height?: number) => {
      const rect = container.getBoundingClientRect();
      const w = typeof width === 'number' && width > 0 ? width : rect.width;
      const h = typeof height === 'number' && height > 0 ? height : rect.height;
      if (w > 0 && h > 0) {
        engineRef.current?.resize(w, h);
      }
    };

    syncCanvasSize();

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver((entries) => {
        const entry = entries[0];
        if (entry) {
          syncCanvasSize(entry.contentRect.width, entry.contentRect.height);
        } else {
          syncCanvasSize();
        }
      });
      observer.observe(container);
    }

    const handleViewportResize = () => syncCanvasSize();
    window.addEventListener('resize', handleViewportResize);
    window.addEventListener('orientationchange', handleViewportResize);
    window.visualViewport?.addEventListener('resize', handleViewportResize);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', handleViewportResize);
      window.removeEventListener('orientationchange', handleViewportResize);
      window.visualViewport?.removeEventListener('resize', handleViewportResize);
    };
  }, [mission, runKey]);

  // First-time non-blocking 4-lane navigation hint (routed into tactical HUD slot)
  useEffect(() => {
    if (hud?.laneCount !== 4) return;
    try {
      if (localStorage.getItem('rubezh_4lane_hint_seen') === '1') return;
      localStorage.setItem('rubezh_4lane_hint_seen', '1');
    } catch {
      return;
    }
    pushTacticalNotif({
      tone: 'cyan',
      icon: 'bonus',
      text: '4 линии активны · тапайте по полосам или свайпайте',
      durationMs: 2400,
      priority: 4,
    });
  }, [hud?.laneCount]);

  // UI-level hard failsafe: if boss defeat cinematic stays active without transitioning to Victory, force completion
  const bossCinematicActive = Boolean(hud?.bossDefeatCinematic?.active);
  useEffect(() => {
    if (!bossCinematicActive || outcome) return;
    setBossHintRemaining(null);
    setDiscoveryQueue([]);
    setPaused(false);
    const failsafeId = window.setTimeout(() => {
      engineRef.current?.forceCompleteBossDefeat();
    }, 3400);
    return () => {
      window.clearTimeout(failsafeId);
    };
  }, [bossCinematicActive, outcome]);

  // Keyboard shortcuts (1/2/3/4 lanes, A/D/Ф/В & Arrows step, Q/W/E skills, R Overdrive, Escape pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (outcome || rogueliteCards || discoveryQueue.length > 0) return;
      const lower = e.key.toLowerCase();
      if (e.key === '1') engineRef.current?.selectLane(0);
      else if (e.key === '2') engineRef.current?.selectLane(1);
      else if (e.key === '3') engineRef.current?.selectLane(2);
      else if (e.key === '4') {
        if (engineRef.current?.getLaneCount() === 4) {
          engineRef.current.selectLane(3);
        }
      } else if (e.key === 'ArrowLeft' || lower === 'a' || lower === 'ф') {
        engineRef.current?.stepLane(-1);
      } else if (e.key === 'ArrowRight' || lower === 'd' || lower === 'в') {
        engineRef.current?.stepLane(1);
      } else if (lower === 'q') {
        const sid = equippedSkillsRef.current[0];
        if (sid) {
          engineRef.current?.useSkill(sid);
          if (showSkillHint) {
            setShowSkillHint(false);
            onMarkTutorialFlag?.('combatSkillSeen', 'go_base');
          }
        }
      } else if (lower === 'w') {
        const sid = equippedSkillsRef.current[1];
        if (sid) {
          engineRef.current?.useSkill(sid);
          if (showSkillHint) {
            setShowSkillHint(false);
            onMarkTutorialFlag?.('combatSkillSeen', 'go_base');
          }
        }
      } else if (lower === 'e') {
        const sid = equippedSkillsRef.current[2];
        if (sid) {
          engineRef.current?.useSkill(sid);
          if (showSkillHint) {
            setShowSkillHint(false);
            onMarkTutorialFlag?.('combatSkillSeen', 'go_base');
          }
        }
      } else if (lower === 'r') engineRef.current?.activateOverdrive();
      else if (e.key === 'Escape') {
        setPaused((p) => {
          const next = !p;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    const onAndroidBack = () => {
      if (outcome || rogueliteCards || discoveryQueue.length > 0) return;
      setPaused((p) => {
        const next = !p;
        engineRef.current?.setPaused(next);
        return next;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('rubezh:android-back', onAndroidBack);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('rubezh:android-back', onAndroidBack);
    };
  }, [outcome, rogueliteCards, discoveryQueue.length]);

  const handleDismissDiscovery = () => {
    setDiscoveryQueue((prev) => prev.slice(1));
    engineRef.current?.advanceDiscovery();
  };

  const togglePause = () => {
    if (discoveryQueue.length > 0) return;
    soundEngine.uiClick();
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const effectiveSpeed = adminMode ? adminRuntime.timeScale : speed;

  const toggleSpeed = () => {
    soundEngine.uiClick();
    if (adminMode && adminRuntime.timeScale !== 1 && adminRuntime.timeScale !== 2) {
      setSpeed(1);
      setAdminRuntime((prev) => ({ ...prev, timeScale: 1 }));
      engineRef.current?.setAdminTimeScale(1);
      engineRef.current?.setSpeed(1);
      return;
    }
    const next: 1 | 2 = effectiveSpeed === 1 ? 2 : 1;
    setSpeed(next);
    if (adminMode) {
      setAdminRuntime((prev) => ({ ...prev, timeScale: next }));
      engineRef.current?.setAdminTimeScale(next);
    }
    engineRef.current?.setSpeed(next);
  };

  const handleRestart = () => {
    soundEngine.uiClick();
    setRunKey((k) => k + 1);
  };

  const handleSkillClick = (id: SkillId) => {
    engineRef.current?.useSkill(id);
    if (storyOnboardingStep === 'combat_1_1' && mission.id === '1-1' && !storySkillDone) {
      setStorySkillDone(true);
      triggerStoryDoneToast('Навык применён!');
    }
    if (showSkillHint) {
      setShowSkillHint(false);
      onMarkTutorialFlag?.('combatSkillSeen', 'go_base');
    }
  };

  // Step 1a: Level 1 controls hint (2.2s non-blocking banner at battle start)
  useEffect(() => {
    bossHintTriggeredRef.current = false;
    skillHintArmedRef.current = false;
    setShowSkillHint(false);
    setBossHintRemaining(null);

    const tutorialActive = !progress.tutorialCompleted;
    if (
      tutorialActive &&
      mission.id === '1-1' &&
      !progress.tutorialFlags?.combatControlsSeen
    ) {
      setShowControlsHint(true);
      const timer = window.setTimeout(() => {
        setShowControlsHint(false);
        onMarkTutorialFlag?.('combatControlsSeen', 'combat_skill');
      }, 2400);
      return () => window.clearTimeout(timer);
    }

    setShowControlsHint(false);
    return undefined;
  }, [mission.id, runKey]);

  // Step 1b: Highlight first ready active skill on Level 1
  useEffect(() => {
    if (
      progress.tutorialCompleted ||
      progress.tutorialFlags?.combatSkillSeen ||
      mission.id !== '1-1' ||
      showControlsHint ||
      outcome ||
      paused ||
      rogueliteCards ||
      discoveryQueue.length > 0
    ) {
      return;
    }
    const firstSkillId = (hud?.equippedSkills?.[0] || progress.equippedSkills[0]) as
      | SkillId
      | undefined;
    if (!firstSkillId || !hud) return;
    const st = hud.skills[firstSkillId];
    const ready = st ? st.ready : false;
    const locked = (hud.heroDebuffs ?? []).some(
      (d) => d.type === 'skill_lock' || d.type === 'stun'
    );
    if (ready && !locked && !skillHintArmedRef.current) {
      skillHintArmedRef.current = true;
      const delayId = window.setTimeout(() => {
        setShowSkillHint(true);
      }, 1100);
      return () => window.clearTimeout(delayId);
    }
    return undefined;
  }, [
    hud,
    mission.id,
    outcome,
    paused,
    progress.equippedSkills,
    progress.tutorialCompleted,
    progress.tutorialFlags?.combatSkillSeen,
    rogueliteCards,
    discoveryQueue.length,
    showControlsHint,
  ]);

  // Step 4: First Boss soft-pause dodge tutorial (2.5s auto-resuming banner)
  useEffect(() => {
    if (
      progress.tutorialCompleted ||
      progress.tutorialFlags?.bossDodgeSeen ||
      mission.objectiveType !== 'defeat_boss' ||
      outcome ||
      bossHintTriggeredRef.current
    ) {
      return;
    }

    bossHintTriggeredRef.current = true;
    const startTimer = window.setTimeout(() => {
      engineRef.current?.setPaused(true);
      setBossHintRemaining(2.5);
    }, 350);

    return () => window.clearTimeout(startTimer);
  }, [mission.id, mission.objectiveType, outcome, progress.tutorialCompleted, progress.tutorialFlags?.bossDodgeSeen, runKey]);

  useEffect(() => {
    if (bossHintRemaining === null) return;
    if (bossHintRemaining <= 0) {
      setBossHintRemaining(null);
      if (!paused) {
        engineRef.current?.setPaused(false);
      }
      onMarkTutorialFlag?.('bossDodgeSeen');
      return;
    }
    const tick = window.setTimeout(() => {
      setBossHintRemaining((prev) => (prev === null ? null : Math.max(0, +(prev - 0.1).toFixed(1))));
    }, 100);
    return () => window.clearTimeout(tick);
  }, [bossHintRemaining, onMarkTutorialFlag, paused]);

  const handleDismissBossHint = () => {
    setBossHintRemaining(null);
    if (!paused) {
      engineRef.current?.setPaused(false);
    }
    onMarkTutorialFlag?.('bossDodgeSeen');
  };

  const handleSkipCombatTutorial = () => {
    setShowControlsHint(false);
    setShowSkillHint(false);
    if (bossHintRemaining !== null) {
      setBossHintRemaining(null);
      if (!paused) {
        engineRef.current?.setPaused(false);
      }
    }
    onSkipTutorial?.();
  };

  const handleUpgradePick = (id: string) => {
    setRogueliteCards(null);
    engineRef.current?.applyRogueliteUpgrade(id);
  };

  const hpPct = hud ? Math.max(0, Math.min(100, (hud.bastionHp / hud.bastionMaxHp) * 100)) : 100;
  const nextMission = MISSIONS[mission.index + 1];
  const overdriveReady = Boolean(hud && hud.overdriveCharge >= 100 && hud.overdriveActiveTimer <= 0);
  const overdriveActive = Boolean(hud && hud.overdriveActiveTimer > 0);
  const activeDebuffs = hud?.heroDebuffs ?? [];
  const isHeroStunned = activeDebuffs.some((d) => d.type === 'stun');
  const isSkillsLocked = activeDebuffs.some((d) => d.type === 'skill_lock');
  const activeSkillOrder = (
    hud?.equippedSkills && hud.equippedSkills.length > 0
      ? hud.equippedSkills
      : progress.equippedSkills
  ).slice(0, 3);

  const bossCinematic = hud?.bossDefeatCinematic?.active ? hud.bossDefeatCinematic : null;
  const bossCinematicFinisher = bossCinematic?.finisherLabel || 'ЛИКВИДАЦИЯ';

  return (
    <div className="fixed inset-0 z-40 mx-auto flex w-full max-w-[430px] flex-col overflow-hidden bg-[#070B14]">
      {/* ==================== COMPACT TOP HUD ==================== */}
      <header
        className={`z-20 shrink-0 w-full border-b border-slate-800/90 bg-[#0B1220]/95 px-2.5 pb-1.5 pt-[max(8px,env(safe-area-inset-top))] transition-opacity duration-500 ${
          bossCinematic ? 'pointer-events-none opacity-25' : 'opacity-100'
        }`}
      >
        {/* Row 1: Objective, resources, controls */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="min-w-0 flex-1 overflow-hidden">
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-slate-400">
              {mission.isDailyRift ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded border border-amber-400/50 bg-amber-500/15 px-1.5 py-px text-[11px] font-bold text-amber-200 whitespace-nowrap">
                  <Zap className="h-3 w-3 shrink-0" />
                  <span>Разлом дня</span>
                </span>
              ) : (
                !mission.isEndless &&
                !mission.isBaseSiege &&
                !mission.isDeepRaid && (
                  <span
                    className="shrink-0 rounded border px-1.5 py-px font-mono-num text-[11px] font-bold whitespace-nowrap"
                    style={{
                      borderColor: `${sector.palette.accentHex}55`,
                      backgroundColor: `${sector.palette.accentHex}16`,
                      color: sector.palette.accentHex,
                    }}
                  >
                    {formatActLevelLabel(mission, true)}
                  </span>
                )
              )}
              {!mission.isDailyRift && (
                <span className="min-w-0 truncate font-semibold text-slate-200">
                  {mission.isEndless || mission.objectiveType === 'defeat_boss'
                    ? sector.name
                    : mission.id === 'deep_raid_tutorial'
                      ? 'Тренировочный Рейд'
                      : mission.name}
                </span>
              )}
              {!(
                mission.objectiveType === 'defeat_miniboss' ||
                mission.objectiveType === 'defeat_boss' ||
                Boolean(mission.miniBoss) ||
                mission.isDeepRaid
              ) &&
                Boolean(hud?.objectiveText || mission.objectiveLabel) && (
                  <>
                    <span className="shrink-0" aria-hidden="true">·</span>
                    <span
                      className={`shrink-0 font-mono-num whitespace-nowrap ${
                        hud?.blitz ? 'font-bold text-amber-300' : 'text-slate-300'
                      }`}
                    >
                      {hud?.objectiveText || mission.objectiveLabel}
                    </span>
                  </>
                )}
              {mission.isEndless && hud && (
                <>
                  <span className="shrink-0" aria-hidden="true">·</span>
                  <span className="shrink-0 font-mono-num whitespace-nowrap text-amber-300">
                    {hud.endlessScore.toLocaleString('ru-RU')}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={toggleSpeed}
              aria-label="Переключить скорость боя"
              className={`flex h-10 min-w-[40px] items-center justify-center rounded-lg border px-2 font-mono-num text-xs font-bold transition-colors ${
                effectiveSpeed > 1
                  ? 'border-amber-400/70 bg-amber-400/15 text-amber-300'
                  : effectiveSpeed < 1
                    ? 'border-fuchsia-400/70 bg-fuchsia-500/15 text-fuchsia-200'
                    : 'border-slate-700/80 bg-slate-900 text-slate-300 hover:text-white'
              }`}
            >
              ×{effectiveSpeed}
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Включить звук' : 'Выключить звук'}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 hover:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={togglePause}
              aria-label="Пауза"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900 text-slate-300 hover:text-white"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Dedicated Mini-Boss / Boss / Deep Raid Mission Objective Strip (never collides with top-right buttons) */}
        {(mission.objectiveType === 'defeat_miniboss' ||
          mission.objectiveType === 'defeat_boss' ||
          Boolean(mission.miniBoss) ||
          mission.isDeepRaid) && (
          <div
            className={`mt-1 flex items-center justify-between gap-2 rounded-md border px-2 py-0.5 text-[11px] ${
              mission.objectiveType === 'defeat_boss' || mission.isDeepRaid
                ? 'border-rose-400/40 bg-gradient-to-r from-rose-950/50 via-slate-900/90 to-fuchsia-950/35'
                : 'border-purple-400/45 bg-gradient-to-r from-purple-950/55 via-slate-900/90 to-amber-950/35'
            }`}
          >
            <span className="flex min-w-0 items-center gap-1.5 font-semibold text-amber-200">
              <Crosshair
                className={`h-3 w-3 shrink-0 ${
                  mission.objectiveType === 'defeat_boss' || mission.isDeepRaid
                    ? 'text-rose-300'
                    : 'text-purple-300'
                }`}
              />
              <span className="truncate">{hud?.objectiveText || mission.objectiveLabel}</span>
            </span>
          </div>
        )}

        {/* Dedicated Blitz Breakthrough continuous wave progress bar */}
        {hud?.blitz && (
          <div className="mt-1 rounded-md border border-amber-400/40 bg-gradient-to-r from-amber-950/35 via-slate-900/85 to-cyan-950/30 px-2 py-1">
            <div className="mb-0.5 flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1 font-bold text-amber-200">
                <Zap className="h-3 w-3 shrink-0" />
                <span>Блиц:</span>
                <span className="font-mono-num text-amber-100">
                  {hud.blitz.defeated} / {hud.blitz.total}
                </span>
              </span>
              <span
                className={`font-mono-num text-[11px] font-semibold ${
                  hud.blitz.phase === 3
                    ? 'text-rose-300'
                    : hud.blitz.phase === 2
                      ? 'text-amber-300'
                      : 'text-cyan-300'
                }`}
              >
                {hud.blitz.phase === 3
                  ? 'Финальный натиск'
                  : hud.blitz.phase === 2
                    ? 'Нарастание потока'
                    : 'Разгон потока'}
              </span>
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-900/95">
              <div
                className={`h-full transition-all duration-200 ease-out ${
                  hud.blitz.phase === 3
                    ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500'
                    : 'bg-gradient-to-r from-cyan-400 via-amber-300 to-amber-400'
                }`}
                style={{
                  width: `${Math.min(100, Math.max(0, (hud.blitz.defeated / Math.max(1, hud.blitz.total)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Row 2: Bastion HP bar + Gold & Crystals + Timer */}
        <div className="mt-1 flex items-center gap-2.5">
          <div className="flex-1">
            <div className="mb-0.5 flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-300">
                Бастион
                {hud?.dailyRift?.glassCannon && (
                  <span className="ml-1.5 font-mono-num text-[11px] font-bold text-rose-400">
                    · СТЕКЛО
                  </span>
                )}
                {hud && hud.stasisTimer > 0 && (
                  <span className="ml-1.5 text-violet-300">
                    · Стазис {hud.stasisTimer.toFixed(1)}с
                  </span>
                )}
              </span>
              <span
                className={`font-mono-num ${
                  hud?.dailyRift?.glassCannon
                    ? 'font-bold text-rose-300'
                    : 'text-slate-200'
                }`}
              >
                {hud?.dailyRift?.glassCannon
                  ? `${Math.min(1, hud.bastionHp)}/1 ОЗ`
                  : `${hud?.bastionHp ?? 120}/${hud?.bastionMaxHp ?? 120}`}
                {!hud?.dailyRift?.glassCannon && hud && hud.bastionShield > 0 && (
                  <span className="ml-1 text-sky-300">+{hud.bastionShield}</span>
                )}
              </span>
            </div>
            <div
              className={`relative h-1.5 w-full overflow-hidden rounded-full ${
                hud?.dailyRift?.glassCannon
                  ? 'bg-rose-950/90 ring-1 ring-rose-500/50'
                  : 'bg-slate-800'
              }`}
            >
              <div
                className={`h-full transition-all duration-150 ${
                  hud?.dailyRift?.glassCannon ? 'animate-pulse' : ''
                }`}
                style={{
                  width: `${hpPct}%`,
                  backgroundColor: hud?.dailyRift?.glassCannon
                    ? '#F43F5E'
                    : hpPct > 40
                      ? sector.palette.allyPrimary
                      : '#FB7185',
                }}
              />
              {!hud?.dailyRift?.glassCannon && hud && hud.bastionShield > 0 && (
                <div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-sky-400 to-amber-300 transition-all duration-150"
                  style={{
                    width: `${Math.min(100, (hud.bastionShield / Math.max(1, hud.bastionMaxShield)) * 100)}%`,
                  }}
                />
              )}
            </div>
            {hud && hud.isBaseSiege && hud.baseWallMaxHp > 0 && (
              <div className="mt-1 flex items-center gap-2 text-[11px]">
                <span className="shrink-0 font-semibold text-cyan-300">Стены</span>
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-150"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.baseWallHp / hud.baseWallMaxHp) * 100))}%`,
                    }}
                  />
                </div>
                <span className="font-mono-num shrink-0 text-cyan-200">
                  {hud.baseWallHp}/{hud.baseWallMaxHp}
                </span>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 font-mono-num text-xs">
            {hud && hud.timeRemaining !== null && (
              <span
                className={`flex items-center gap-1 font-semibold ${
                  hud.timeRemaining <= 15 ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                <Clock className="h-3 w-3" />
                {Math.ceil(hud.timeRemaining)}с
              </span>
            )}
            <span className="flex items-center gap-1 text-amber-300 tabular-nums">
              <ResourceIcon type="gold" size={12} />
              {hud?.gold ?? 0}
            </span>
            <span className="flex items-center gap-1 text-cyan-300 tabular-nums">
              <ResourceIcon type="crystals" size={12} />
              {progress.crystals}
            </span>
          </div>
        </div>

        {/* Row 3: Smart Tactical Notification Slot (fixed height, 0% layout shift) + Daily Rift / Sector Modifier idle layer */}
        {(() => {
          const activeBreather =
            hud?.nextWaveBreather && !bossCinematic && !rogueliteCards && !outcome
              ? hud.nextWaveBreather
              : null;
          const hasTacticalOverlay = Boolean(tacticalNotif || activeBreather);

          const renderTacticalStrip = () => {
            if (tacticalNotif) {
              const st = TACTICAL_TONE_STYLES[tacticalNotif.tone];
              return (
                <div
                  key={tacticalNotif.id}
                  className={`animate-tactical-slot-in pointer-events-none relative flex h-[26px] w-full items-center gap-1.5 overflow-hidden rounded border pr-2 ${st.bg} ${st.border}`}
                >
                  <span
                    aria-hidden="true"
                    className="w-[3px] shrink-0 self-stretch"
                    style={{ backgroundColor: st.marker }}
                  />
                  {renderTacticalNotifIcon(tacticalNotif.icon, `h-3 w-3 shrink-0 ${st.icon}`)}
                  <span
                    className={`min-w-0 flex-1 truncate whitespace-nowrap text-[11px] font-semibold leading-none ${st.text}`}
                  >
                    {tacticalNotif.text}
                  </span>
                  <span
                    aria-hidden="true"
                    className="animate-tactical-drain pointer-events-none absolute bottom-0 left-[3px] right-0 h-[2px]"
                    style={{
                      backgroundColor: st.bar,
                      animationDuration: `${tacticalNotif.durationMs}ms`,
                    }}
                  />
                </div>
              );
            }

            if (activeBreather) {
              const breatherPct = Math.max(
                0,
                Math.min(
                  100,
                  (activeBreather.remainingSec / Math.max(0.1, activeBreather.totalSec)) * 100
                )
              );
              return (
                <div className="animate-tactical-slot-in pointer-events-none relative flex h-[26px] w-full items-center gap-1.5 overflow-hidden rounded border border-cyan-400/40 bg-cyan-950/80 pr-2">
                  <span aria-hidden="true" className="w-[3px] shrink-0 self-stretch bg-cyan-400" />
                  <Clock className="h-3 w-3 shrink-0 text-cyan-300" />
                  <span className="min-w-0 flex-1 truncate whitespace-nowrap text-[11px] font-semibold leading-none text-cyan-100">
                    Волна {activeBreather.nextWave}
                    {activeBreather.totalWaves ? `/${activeBreather.totalWaves}` : ''} · передышка
                  </span>
                  <span className="font-mono-num shrink-0 text-[10.5px] font-bold text-amber-300">
                    {activeBreather.remainingSec.toFixed(1)}с
                  </span>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-[3px] h-[2px] bg-cyan-300 transition-all duration-100"
                    style={{ width: `calc((100% - 3px) * ${breatherPct / 100})` }}
                  />
                </div>
              );
            }

            return null;
          };

          if (hud?.dailyRift) {
            const dr = hud.dailyRift;
            const pDef = getPrimaryModifierDef(dr.primaryId);
            const tDef = getTacticalModifierDef(dr.tacticalId);
            return (
              <div className="relative mt-1 min-h-[26px]">
                <div
                  className={`flex flex-wrap items-center gap-1 text-[11px] transition-all duration-200 ${
                    hasTacticalOverlay
                      ? 'pointer-events-none translate-y-1 opacity-0'
                      : 'translate-y-0 opacity-100'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setShowRiftTooltip((prev) => !prev);
                    }}
                    title="Показать описание правил Разлома дня"
                    className="inline-flex items-center gap-1 rounded border border-amber-400/40 bg-amber-500/12 px-1.5 py-0.5 font-semibold text-amber-200 hover:bg-amber-500/20 whitespace-nowrap"
                  >
                    <span>{pDef.shortName}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      setShowRiftTooltip((prev) => !prev);
                    }}
                    title="Показать описание правил Разлома дня"
                    className="inline-flex items-center gap-1 rounded border border-sky-400/40 bg-sky-500/12 px-1.5 py-0.5 font-semibold text-sky-200 hover:bg-sky-500/20 whitespace-nowrap"
                  >
                    <span>{tDef.shortName}</span>
                    <Info className="h-3 w-3 shrink-0 text-slate-300" />
                  </button>

                  <div className="flex flex-wrap items-center gap-1 font-mono-num">
                    {dr.commandersTotal > 0 && (
                      <span className="rounded border border-purple-400/45 bg-purple-500/15 px-1.5 py-0.5 font-bold text-purple-200 whitespace-nowrap">
                        Ком. {Math.min(dr.commandersTotal, dr.commandersDefeated + (dr.nextCommanderTimer > 0 ? 0 : 1))}/{dr.commandersTotal}
                        {dr.nextCommanderTimer > 0 && ` · ${dr.nextCommanderTimer.toFixed(1)}с`}
                      </span>
                    )}
                    {dr.overheated && (
                      <span className="rounded border border-rose-500/55 bg-rose-500/20 px-1.5 py-0.5 font-bold text-rose-200 whitespace-nowrap">
                        ПЕРЕГРЕВ −50%
                      </span>
                    )}
                    {!dr.overheated && dr.swapBoostTimer > 0 && (
                      <span className="rounded border border-emerald-400/50 bg-emerald-500/20 px-1.5 py-0.5 font-bold text-emerald-200 whitespace-nowrap">
                        СМЕНА +15%
                      </span>
                    )}
                    {dr.adrenalineStacks > 0 && (
                      <span className="rounded border border-amber-400/50 bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-200 whitespace-nowrap">
                        АДР. +{Math.min(35, Math.round(dr.adrenalineStacks * 3.5))}%
                      </span>
                    )}
                    {dr.jamDamageBoostActive && (
                      <span className="rounded border border-cyan-400/50 bg-cyan-500/20 px-1.5 py-0.5 font-bold text-cyan-200 whitespace-nowrap">
                        НАВЫКИ +15%
                      </span>
                    )}
                    {(dr.chronoGlitchActiveTimer ?? 0) > 0 && (
                      <span className="rounded border border-purple-400/55 bg-purple-500/20 px-1.5 py-0.5 font-bold text-purple-200 whitespace-nowrap">
                        КРИТ ×2 ({(dr.chronoGlitchActiveTimer ?? 0).toFixed(1)}с)
                      </span>
                    )}
                    {(dr.stormWarnTimer ?? 0) > 0 && dr.stormWarnLane !== null && dr.stormWarnLane !== undefined && (
                      <span className="rounded border border-sky-400/55 bg-sky-500/20 px-1.5 py-0.5 font-bold text-sky-200 whitespace-nowrap">
                        ЭМИ Л.{dr.stormWarnLane + 1}
                      </span>
                    )}
                    {(() => {
                      const infectedLanes =
                        dr.infectedLanes && dr.infectedLanes.length > 0
                          ? dr.infectedLanes
                          : dr.infectedLane !== null
                            ? [dr.infectedLane]
                            : [];
                      if (infectedLanes.length === 0) return null;
                      const lanesLabel = infectedLanes.map((l) => l + 1).join(',');
                      if (dr.infectedActiveTimer > 0) {
                        return (
                          <span className="rounded border border-rose-400/50 bg-rose-500/20 px-1.5 py-0.5 font-bold text-rose-200 whitespace-nowrap">
                            ТОКСИН Л.{lanesLabel}
                          </span>
                        );
                      }
                      if (dr.infectedWarnTimer > 0) {
                        return (
                          <span className="rounded border border-orange-400/50 bg-orange-500/20 px-1.5 py-0.5 font-bold text-orange-200 whitespace-nowrap">
                            ЗАРАЖЕНИЕ Л.{lanesLabel}
                          </span>
                        );
                      }
                      return null;
                    })()}
                    {dr.gravWarnTimer > 0 && dr.gravDir !== 0 && (
                      <span className="rounded border border-violet-400/50 bg-violet-500/20 px-1.5 py-0.5 font-bold text-violet-200 whitespace-nowrap">
                        СДВИГ {dr.gravDir > 0 ? '→' : '←'}
                      </span>
                    )}
                  </div>
                </div>

                {hasTacticalOverlay && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex items-center">
                    {renderTacticalStrip()}
                  </div>
                )}

                {showRiftTooltip && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setShowRiftTooltip(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute left-0 right-0 top-full z-30 mt-1.5 rounded-xl border border-amber-400/45 bg-[#0A1120]/98 p-2.5 text-[11px] shadow-2xl">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="font-display font-semibold text-amber-200">
                          Активные правила Разлома дня
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowRiftTooltip(false)}
                          aria-label="Закрыть подсказку"
                          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-slate-100"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        <div className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-2 py-1.5">
                          <div className="font-semibold text-rose-200">
                            Главное правило: {pDef.name}
                          </div>
                          <div className="mt-0.5 leading-snug text-slate-200">{pDef.summary}</div>
                        </div>
                        <div className="rounded-lg border border-sky-400/30 bg-sky-500/10 px-2 py-1.5">
                          <div className="font-semibold text-sky-200">
                            Тактический модификатор: {tDef.name}
                          </div>
                          <div className="mt-0.5 leading-snug text-slate-200">{tDef.summary}</div>
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          }

          return (
            <div className="relative mt-1 h-[26px] w-full overflow-hidden">
              <div
                className={`absolute inset-0 flex items-center justify-between gap-2 text-[11px] text-slate-400 transition-all duration-200 ${
                  hasTacticalOverlay
                    ? 'pointer-events-none translate-y-1 opacity-0'
                    : 'translate-y-0 opacity-100'
                }`}
              >
                {sector.modifierType !== 'none' && hud ? (
                  <>
                    <span className="flex min-w-0 items-center gap-1 truncate">
                      {sector.modifierType === 'ion_storm' && <Zap className="h-3 w-3 shrink-0 text-cyan-300" />}
                      {sector.modifierType === 'overheat' && <Flame className="h-3 w-3 shrink-0 text-rose-400" />}
                      {sector.modifierType === 'cryo_storm' && <Snowflake className="h-3 w-3 shrink-0 text-sky-300" />}
                      {sector.modifierType === 'gravity_shift' && <Orbit className="h-3 w-3 shrink-0 text-emerald-300" />}
                      {sector.modifierType === 'time_anomaly' && <Clock className="h-3 w-3 shrink-0 text-purple-300" />}
                      {sector.modifierType === 'solar_flare' && <Sun className="h-3 w-3 shrink-0 text-amber-400" />}
                      {sector.modifierType === 'quantum_resonance' && <Sparkles className="h-3 w-3 shrink-0 text-pink-300" />}
                      {sector.modifierType === 'prism_overclock' && <Zap className="h-3 w-3 shrink-0 text-blue-300" />}
                      {sector.modifierType === 'singularity_surge' && <Orbit className="h-3 w-3 shrink-0 text-amber-300" />}
                      {sector.modifierType === 'magnetic_pulse' && <Zap className="h-3 w-3 shrink-0 text-cyan-300" />}
                      {sector.modifierType === 'nanite_swarm' && <Sparkles className="h-3 w-3 shrink-0 text-emerald-300" />}
                      {sector.modifierType === 'crimson_overdrive' && <Flame className="h-3 w-3 shrink-0 text-rose-400" />}
                      {sector.modifierType === 'chrono_rift' && <Clock className="h-3 w-3 shrink-0 text-violet-300" />}
                      {sector.modifierType === 'eternity_collapse' && <Sun className="h-3 w-3 shrink-0 text-yellow-300" />}
                      {(sector.modifierType === 'lava_eruptions' || sector.modifierType === 'meteor_shower') && (
                        <Flame className="h-3 w-3 shrink-0 text-orange-400" />
                      )}
                      {(sector.modifierType === 'tailwind_storm' ||
                        sector.modifierType === 'minefield' ||
                        sector.modifierType === 'conveyor') && (
                        <Zap className="h-3 w-3 shrink-0 text-amber-300" />
                      )}
                      {(sector.modifierType === 'digital_fog' ||
                        sector.modifierType === 'polarity_shift' ||
                        sector.modifierType === 'duplication' ||
                        sector.modifierType === 'singularity_flux' ||
                        sector.modifierType === 'act2_mirror_prism' ||
                        sector.modifierType === 'act2_quantum_seam' ||
                        sector.modifierType === 'act2_shadow_labyrinth' ||
                        sector.modifierType === 'act2_singularity_source') && (
                        <Orbit className="h-3 w-3 shrink-0 text-purple-300" />
                      )}
                      {(sector.modifierType === 'corrosion' || sector.modifierType === 'act2_acid_belt') && (
                        <Sparkles className="h-3 w-3 shrink-0 text-lime-400" />
                      )}
                      {sector.modifierType === 'act2_cryo_corona' && (
                        <Snowflake className="h-3 w-3 shrink-0 text-sky-300" />
                      )}
                      {(sector.modifierType === 'act2_plasma_storm' ||
                        sector.modifierType === 'act2_supernova') && (
                        <Flame className="h-3 w-3 shrink-0 text-rose-400" />
                      )}
                      {sector.modifierType === 'act2_sun_shard' && (
                        <Sun className="h-3 w-3 shrink-0 text-amber-400" />
                      )}
                      {(sector.modifierType === 'act2_fleet_wreckage' ||
                        sector.modifierType === 'act2_monolith_shadow' ||
                        sector.modifierType === 'act2_resonance_tunnel' ||
                        sector.modifierType === 'act2_cyber_necropolis' ||
                        sector.modifierType === 'act2_gravity_pit' ||
                        sector.modifierType === 'act2_titan_forge' ||
                        sector.modifierType === 'act2_echo_nebula' ||
                        sector.modifierType === 'act2_inquisition' ||
                        sector.modifierType === 'act2_swarm_bastion' ||
                        sector.modifierType === 'act2_entropy_limit' ||
                        sector.modifierType === 'act2_architect_gate' ||
                        sector.modifierType === 'act3_quantum_drift' ||
                        sector.modifierType === 'act3_tachyon_surge' ||
                        sector.modifierType === 'act3_null_field' ||
                        sector.modifierType === 'act3_omega_nexus' ||
                        sector.modifierType === 'act4_astral_storm' ||
                        sector.modifierType === 'act4_dark_forge' ||
                        sector.modifierType === 'act4_pulsar_ring' ||
                        sector.modifierType === 'act4_eternity_edge') && (
                        <Zap className="h-3 w-3 shrink-0 text-cyan-300" />
                      )}
                      {(sector.modifierType === 'act3_void_tides' ||
                        sector.modifierType === 'act3_astral_mirror' ||
                        sector.modifierType === 'act3_reality_fracture' ||
                        sector.modifierType === 'act4_abyss_rift' ||
                        sector.modifierType === 'act4_collapse_field' ||
                        sector.modifierType === 'act4_prism_horizon' ||
                        sector.modifierType === 'act4_astral_monolith') && (
                        <Orbit className="h-3 w-3 shrink-0 text-fuchsia-300" />
                      )}
                      {(sector.modifierType === 'act3_entropy_cascade' ||
                        sector.modifierType === 'act3_eclipse_corona' ||
                        sector.modifierType === 'act4_crimson_nebula' ||
                        sector.modifierType === 'act4_supernova_throne') && (
                        <Flame className="h-3 w-3 shrink-0 text-amber-400" />
                      )}
                      {(sector.modifierType === 'act3_beyond_horizon' ||
                        sector.modifierType === 'act4_eternal_nexus' ||
                        sector.modifierType === 'act4_rift_heart') && (
                        <Sparkles className="h-3 w-3 shrink-0 text-yellow-300" />
                      )}
                      <span className="truncate text-slate-300">{sector.modifierName}</span>
                    </span>
                    <span className="font-mono-num shrink-0 text-rose-300">
                      {formatSectorDebuffHud(
                        sector.modifierType,
                        hud.modifierState.active,
                        hud.modifierState.countdown,
                        hud.modifierState.specialLane
                      )}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex min-w-0 items-center gap-1.5 truncate text-slate-400/90">
                      <Radio className="h-3 w-3 shrink-0 text-cyan-400/70" />
                      <span className="truncate">{sector.name}</span>
                    </span>
                    <span className="font-mono-num shrink-0 text-[10.5px] text-slate-500">
                      Такт. канал · норма
                    </span>
                  </>
                )}
              </div>

              {hasTacticalOverlay && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center">
                  {renderTacticalStrip()}
                </div>
              )}
            </div>
          );
        })()}

        {/* Boss HP bar + Cast bar (rendered below Row 3 so tactical notifications stay visible during Boss fights) */}
        {hud?.boss && (
          <div className="mt-1.5 rounded-lg border border-rose-500/40 bg-rose-950/35 px-2.5 py-1">
            <div className="mb-0.5 flex items-center justify-between text-[11px]">
              <span className="font-display font-semibold text-rose-200">
                {hud.boss.name}
                {hud.boss.phase === 2 && (
                  <span className="ml-1.5 text-amber-300">· Фаза II</span>
                )}
                {hud.boss.phase === 3 && (
                  <span className="ml-1.5 text-rose-400">· Фаза III</span>
                )}
                {hud.boss.phaseTransition && (
                  <span className="ml-1.5 font-mono-num text-cyan-300">· ПЕРЕСТРОЙКА</span>
                )}
                {hud.boss.invulnerable && !hud.boss.phaseTransition && (
                  <span className="ml-1.5 font-mono-num text-purple-300">· ЩИТ УЗЛОВ</span>
                )}
                {(hud.boss.overheatTimer ?? 0) > 0 && !hud.boss.phaseTransition && (
                  <span className="ml-1.5 font-mono-num text-amber-300">· УЯЗВИМОСТЬ</span>
                )}
              </span>
              <span className="font-mono-num text-rose-200">
                {hud.boss.hp}/{hud.boss.maxHp}
              </span>
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
              <div
                className={`h-full transition-all duration-100 ${
                  hud.boss.phaseTransition
                    ? 'bg-gradient-to-r from-cyan-400 to-sky-300'
                    : hud.boss.invulnerable
                      ? 'bg-gradient-to-r from-purple-500 to-fuchsia-400'
                      : hud.boss.phase === 3
                        ? 'bg-gradient-to-r from-rose-600 via-red-500 to-orange-400'
                        : 'bg-gradient-to-r from-rose-600 to-amber-400'
                }`}
                style={{ width: `${Math.max(0, (hud.boss.hp / hud.boss.maxHp) * 100)}%` }}
              />
              <div className="pointer-events-none absolute top-0 bottom-0 left-[33%] w-px bg-slate-950/80" />
              <div className="pointer-events-none absolute top-0 bottom-0 left-[66%] w-px bg-slate-950/80" />
            </div>

            {/* Boss strong-attack cast / charge bar directly below Boss HP */}
            {hud.boss.castLabel && (hud.boss.castProgress > 0 || hud.boss.phaseTransition) && (
              <div className="mt-1">
                <div className="mb-0.5 flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate font-semibold text-amber-200">
                    {hud.boss.castLabel}
                  </span>
                  <span className="font-mono-num shrink-0 text-rose-300">
                    {hud.boss.castInterruptible
                      ? `Сбив ${Math.round((hud.boss.castInterruptRatio ?? 0) * 100)}%`
                      : `${Math.round(hud.boss.castProgress * 100)}%`}
                  </span>
                </div>
                <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-slate-950/90">
                  <div
                    className={`h-full transition-all duration-75 ${
                      hud.boss.phaseTransition
                        ? 'bg-gradient-to-r from-cyan-400 to-sky-500'
                        : hud.boss.castInterruptible
                          ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500'
                          : 'bg-gradient-to-r from-amber-500 to-rose-500'
                    }`}
                    style={{ width: `${Math.min(100, Math.round(hud.boss.castProgress * 100))}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </header>

      {/* ==================== FLEXIBLE CENTER BATTLEFIELD ==================== */}
      <div
        ref={battlefieldContainerRef}
        className="relative flex-1 min-h-0 w-full select-none overflow-hidden"
      >
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore unsupported pointer capture
            }
            pointerGestureRef.current = {
              pointerId: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              hasMovedThisGesture: false,
              movedDist: 0,
            };
          }}
          onPointerMove={(e) => {
            const g = pointerGestureRef.current;
            if (!g || g.pointerId !== e.pointerId) return;
            if (g.hasMovedThisGesture) return;
            const dx = e.clientX - g.startX;
            const dy = e.clientY - g.startY;
            g.movedDist = Math.max(g.movedDist, Math.hypot(dx, dy));
            if (Math.abs(dx) >= 28 && Math.abs(dx) >= Math.abs(dy) * 0.75) {
              g.hasMovedThisGesture = true;
              engineRef.current?.stepLane(dx > 0 ? 1 : -1);
            }
          }}
          onPointerUp={(e) => {
            const g = pointerGestureRef.current;
            if (!g || g.pointerId !== e.pointerId) return;
            try {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            } catch {
              // ignore
            }
            pointerGestureRef.current = null;
            if (g.hasMovedThisGesture) return;
            if (g.movedDist < 14) {
              engineRef.current?.handleCanvasPointer(e.clientX, e.clientY);
            }
          }}
          onPointerCancel={(e) => {
            const g = pointerGestureRef.current;
            if (g && g.pointerId === e.pointerId) {
              try {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              } catch {
                // ignore
              }
              pointerGestureRef.current = null;
            }
          }}
          className="absolute inset-0 block h-full w-full touch-none select-none cursor-pointer"
        />

        {/* Subtle lane markers with active lane highlight */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-1 grid px-3 text-center font-mono-num text-[11px] ${
            hud?.laneCount === 4 ? 'grid-cols-4' : 'grid-cols-3'
          }`}
        >
          {(hud?.laneCount === 4 ? (['I', 'II', 'III', 'IV'] as const) : (['I', 'II', 'III'] as const)).map(
            (label, idx) => {
              const isSelected = (hud?.activeLane ?? 1) === idx;
              return (
                <span
                  key={label}
                  className="transition-colors duration-100"
                  style={{
                    color: isSelected
                      ? overdriveActive
                        ? '#FDE047'
                        : sector.palette.allyPrimary
                      : 'rgba(148, 163, 184, 0.5)',
                    fontWeight: isSelected ? 700 : 500,
                  }}
                >
                  {label}
                </span>
              );
            },
          )}
        </div>

        {/* Compact translucent Radio-Intercept strip (Iskra story/phase lines & Boss intercepts) — pinned directly under Top HUD, 0% Hero/Bastion/Boss overlap */}
        {radioToast &&
          !outcome &&
          !showControlsHint &&
          !(storyOnboardingStep === 'combat_1_1' && mission.id === '1-1') &&
          !(storyOnboardingStep === 'combat_1_2_blitz' && mission.id === '1-2') &&
          bossHintRemaining === null &&
          !bossCinematic &&
          !(mission.id === 'deep_raid_tutorial' && raidCalloutWave !== null) && (
            <div
              key={radioToast.id}
              className={`animate-radio-strip-in pointer-events-none absolute inset-x-2 top-1.5 z-20 flex max-h-[42px] items-center gap-2 overflow-hidden rounded-lg border bg-slate-950/75 px-2 py-1 shadow-[0_6px_18px_rgba(2,6,23,0.45)] backdrop-blur-md ${
                radioToast.speaker === 'boss'
                  ? 'border-rose-400/45'
                  : 'border-cyan-400/35'
              }`}
            >
              {radioToast.speaker === 'boss' ? (
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-rose-400/50 bg-rose-950/80 text-rose-300">
                  <Radio className="h-3.5 w-3.5" />
                </div>
              ) : (
                <IskraAvatar
                  size={24}
                  accentColor={sector.palette.accentHex}
                  mood={radioToast.mood}
                  className="shrink-0"
                />
              )}
              <p className="min-w-0 flex-1 line-clamp-2 text-[10.5px] leading-[1.2] text-slate-100">
                <span
                  className="mr-1 font-display font-bold uppercase tracking-wide"
                  style={{
                    color:
                      radioToast.speaker === 'boss'
                        ? '#FDA4AF'
                        : radioToast.mood === 'alert'
                          ? '#FB7185'
                          : '#67E8F9',
                  }}
                >
                  {radioToast.speaker === 'boss'
                    ? radioToast.speakerName || 'Перехват'
                    : 'Искра'}
                  :
                </span>
                <span>{radioToast.text}</span>
              </p>
            </div>
          )}

        {/* Unified Cinematic Alert Ribbon (Boss Attack Warnings, Phase 2/3, Final Surge, Boss/Mini-Boss Spawn) — transparent gradient ribbon, NO dark box, upper-middle safe zone */}
        {!outcome && !bossCinematic?.bannerVisible && (() => {
          const activeRibbon = hud?.boss?.warningText
            ? {
                key: `warn_${hud.boss.warningText}`,
                title: hud.boss.warningText,
                subtitle: undefined as string | undefined,
                accentColor: hud.boss.warningColor || '#F97316',
              }
            : hud?.boss?.phaseBannerText
              ? {
                  key: `phase_${hud.boss.phaseBannerText}`,
                  title: hud.boss.phaseBannerText,
                  subtitle: hud.boss.name,
                  accentColor: '#FBBF24',
                }
              : cinematicAlert
                ? {
                    key: `cin_${cinematicAlert.id}`,
                    title: cinematicAlert.title,
                    subtitle: cinematicAlert.subtitle,
                    accentColor: cinematicAlert.accentColor,
                  }
                : null;

          if (!activeRibbon) return null;

          return (
            <div
              key={activeRibbon.key}
              className="animate-cinematic-alert-in pointer-events-none absolute inset-x-0 top-[32%] z-20 flex -translate-y-1/2 flex-col items-center"
            >
              <div
                aria-hidden="true"
                className="h-[1px] w-full"
                style={{
                  background: `linear-gradient(90deg, transparent 4%, ${activeRibbon.accentColor} 50%, transparent 96%)`,
                }}
              />
              <div
                className="w-full px-4 py-1.5 text-center"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(15,23,42,0) 0%, rgba(15,23,42,0.55) 22%, rgba(15,23,42,0.55) 78%, rgba(15,23,42,0) 100%)',
                }}
              >
                <div
                  className="flex items-center justify-center gap-1.5 font-display text-[13px] font-extrabold uppercase tracking-[0.14em] text-slate-50"
                  style={{ textShadow: `0 1px 10px ${activeRibbon.accentColor}CC` }}
                >
                  <AlertTriangle
                    className="h-3.5 w-3.5 shrink-0"
                    style={{ color: activeRibbon.accentColor }}
                  />
                  <span className="truncate">{activeRibbon.title}</span>
                </div>
                {activeRibbon.subtitle && (
                  <div className="mt-0.5 truncate font-mono-num text-[10.5px] font-semibold tracking-wider text-slate-200/90">
                    {activeRibbon.subtitle}
                  </div>
                )}
              </div>
              <div
                aria-hidden="true"
                className="h-[1px] w-full"
                style={{
                  background: `linear-gradient(90deg, transparent 4%, ${activeRibbon.accentColor} 50%, transparent 96%)`,
                }}
              />
            </div>
          );
        })()}

        {/* Story Onboarding Progressive Combat Callout — pinned under Top HUD so Hero & Bastion stay 100% unobstructed */}
        {!outcome &&
          !bossCinematic &&
          !rogueliteCards &&
          ((storyOnboardingStep === 'combat_1_1' && mission.id === '1-1') ||
            (storyOnboardingStep === 'combat_1_2_blitz' &&
              mission.id === '1-2' &&
              overdriveReady &&
              !storyOverdriveDone)) && (() => {
            const waveNum = hud?.waveIndex ?? 1;
            const isBlitzOverdrive =
              storyOnboardingStep === 'combat_1_2_blitz' && overdriveReady && !storyOverdriveDone;
            const showWave1 = !isBlitzOverdrive && waveNum === 1 && !storyLaneDone;
            const showWave2 = !isBlitzOverdrive && waveNum === 2 && !storySkillDone;
            const showWave3 = !isBlitzOverdrive && waveNum >= 3 && !storyTacticalDone;
            if (!isBlitzOverdrive && !showWave1 && !showWave2 && !showWave3) return null;

            const label = isBlitzOverdrive
              ? 'ИСКРА · ОВЕРДРАЙВ ГОТОВ'
              : showWave1
                ? 'ИСКРА · ВОЛНА 1 · ПЕРЕХВАТ'
                : showWave2
                  ? 'ИСКРА · ВОЛНА 2 · НАВЫК ОТКРЫТ'
                  : 'ИСКРА · ВОЛНА 3 · ПРОКАЧКА В БОЮ';
            const text = isBlitzOverdrive
              ? 'Овердрайв ядра заряжен на 100%! Нажми золотую полосу снизу для ×1.6 темпа огня!'
              : showWave1
                ? 'Нажимай на линию или свайпай влево/вправо, чтобы перехватывать врагов. Стрельба идёт автоматически.'
                : showWave2
                  ? 'Открыт первый активный навык! Нажми подсвеченную кнопку снизу, чтобы ударить по линии.'
                  : 'С врагов падает боевое золото! Нажми «Урон» или «Темп» на нижней панели, чтобы усилиться.';
            return (
              <div
                key={label}
                className="story-holo-pop pointer-events-none absolute inset-x-2 top-1.5 z-20 flex items-center gap-2 overflow-hidden rounded-lg border border-teal-400/55 bg-[#081222]/82 px-2.5 py-1.5 shadow-[0_8px_20px_rgba(2,6,23,0.55)] backdrop-blur-md"
              >
                <div
                  aria-hidden="true"
                  className="story-scan-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-teal-300/20 to-transparent"
                />
                <IskraAvatar
                  size={24}
                  accentColor={isBlitzOverdrive ? '#FBBF24' : '#2DD4BF'}
                  mood="calm"
                  className="relative z-10 shrink-0"
                />
                <div className="relative z-10 min-w-0">
                  <div
                    className={`font-mono-num text-[10px] font-bold tracking-wider ${
                      isBlitzOverdrive ? 'text-amber-300' : 'text-teal-300'
                    }`}
                  >
                    {label}
                  </div>
                  <p className="text-[10.5px] leading-snug text-slate-100">{text}</p>
                </div>
              </div>
            );
          })()}

        {/* Deep Raid interactive tutorial non-blocking Iskra wave callouts — pinned under Top HUD (0% Hero/Bastion overlap) */}
        {!outcome &&
          !bossCinematic &&
          !rogueliteCards &&
          mission.id === 'deep_raid_tutorial' &&
          raidCalloutWave !== null && (() => {
            const label =
              raidCalloutWave <= 1
                ? 'ИСКРА · РЕЙД · ВОЛНА 1/3 · МУТАТОР'
                : raidCalloutWave === 2
                  ? 'ИСКРА · РЕЙД · ВОЛНА 2/3 · ЭЛИТА'
                  : 'ИСКРА · РЕЙД · БОСС РОТАЦИИ';
            const text =
              raidCalloutWave <= 1
                ? 'В Глубоком Рейде активны мутаторы риска! «Форсаж Роя» ускоряет врагов, но даёт +20% к наградам.'
                : raidCalloutWave === 2
                  ? 'Элитная волна! Сбивай энергоячейки на поле, прожимай навыки и копи Овердрайв перед Боссом.'
                  : 'Финал тренировочного Рейда! Победи Босса ротации, чтобы получить Рейтинг Рейда и Ядра Роя!';
            return (
              <div
                key={`raid_callout_${raidCalloutWave}`}
                className="story-holo-pop pointer-events-none absolute inset-x-2 top-1.5 z-20 flex items-center gap-2 overflow-hidden rounded-lg border border-fuchsia-400/55 bg-[#120820]/82 px-2.5 py-1.5 shadow-[0_8px_20px_rgba(2,6,23,0.55)] backdrop-blur-md"
              >
                <div
                  aria-hidden="true"
                  className="story-scan-sweep pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-fuchsia-300/20 to-transparent"
                />
                <IskraAvatar
                  size={24}
                  accentColor="#E879F9"
                  mood={raidCalloutWave >= 3 ? 'alert' : 'calm'}
                  className="relative z-10 shrink-0"
                />
                <div className="relative z-10 min-w-0">
                  <div className="font-mono-num text-[10px] font-bold tracking-wider text-fuchsia-300">
                    {label}
                  </div>
                  <p className="text-[10.5px] leading-snug text-slate-100">{text}</p>
                </div>
              </div>
            );
          })()}

        {/* Animated swipe / lane-switch visual guide in middle of battlefield so it NEVER covers Hero sprite or Iskra banner */}
        {!outcome &&
          !bossCinematic &&
          !rogueliteCards &&
          storyOnboardingStep === 'combat_1_1' &&
          mission.id === '1-1' &&
          (hud?.waveIndex ?? 1) === 1 &&
          !storyLaneDone && (
            <div className="pointer-events-none absolute inset-x-0 top-[44%] z-20 flex flex-col items-center">
              <div className="story-swipe-hand flex items-center gap-2 rounded-full border border-teal-300/80 bg-[#071324]/90 px-3.5 py-1.5 text-[11px] font-extrabold tracking-wide text-teal-200 shadow-lg">
                <span>←</span>
                <span>ТАП ПО ЛИНИИ / СВАЙП</span>
                <span>→</span>
              </div>
            </div>
          )}

        {/* Step 1a: Interactive Controls Hint on Level 1 (2.4s non-blocking) */}
        {showControlsHint && !outcome && storyOnboardingStep !== 'combat_1_1' && (
          <CombatTutorialBanner
            variant="controls"
            title="Искра · Управление (1/5)"
            message="Нажимай на любую линию для мгновенного телепорта или свайпай влево/вправо. Стрельба идёт автоматически."
            onDismiss={() => {
              setShowControlsHint(false);
              onMarkTutorialFlag?.('combatControlsSeen', 'combat_skill');
            }}
            onSkipAll={handleSkipCombatTutorial}
          />
        )}

        {/* Step 1b: First Active Skill Ready Callout */}
        {showSkillHint && !showControlsHint && !outcome && !paused && !rogueliteCards && discoveryQueue.length === 0 && storyOnboardingStep !== 'combat_1_1' && (
          <CombatTutorialBanner
            variant="skill"
            title="Искра · Навык заряжен (1/5)"
            message="Нажми навык, чтобы зачистить линию!"
            onDismiss={() => {
              setShowSkillHint(false);
              onMarkTutorialFlag?.('combatSkillSeen', 'go_base');
            }}
            onSkipAll={handleSkipCombatTutorial}
          />
        )}

        {/* Step 4: First Boss Soft-Pause Dodge Guide (2.5s) */}
        {bossHintRemaining !== null && !outcome && (
          <CombatTutorialBanner
            variant="boss"
            title="Искра · Первый Босс (4/5)"
            message="Босс атакует по линиям! Красная зона — опасность, зелёная стрелка — безопасный путь. Уворачивайся свайпами!"
            remainingSeconds={bossHintRemaining}
            totalSeconds={2.5}
            onDismiss={handleDismissBossHint}
            onSkipAll={handleSkipCombatTutorial}
          />
        )}

        {/* Cinematic Boss Defeat Banner («БОСС УНИЧТОЖЕН!» / «УГРОЗА ЛИКВИДИРОВАНА») */}
        {bossCinematic && bossCinematic.bannerVisible && !outcome && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center px-4">
            <div
              className="animate-boss-banner-in relative w-full max-w-[340px] overflow-hidden rounded-xl border bg-slate-950/88 px-5 py-4 text-center backdrop-blur-md"
              style={{
                borderColor: `${bossCinematic.accentColor}CC`,
                boxShadow: `0 0 36px -6px ${bossCinematic.accentColor}AA, inset 0 0 24px -10px ${bossCinematic.accentColor}66`,
              }}
            >
              <div
                className="mx-auto mb-2 h-[2px] w-24 rounded-full"
                style={{
                  background: `linear-gradient(90deg, transparent, ${bossCinematic.accentColor}, transparent)`,
                }}
              />
              <div className="font-mono-num text-[11px] font-bold tracking-[0.26em] text-slate-300/90 uppercase">
                Подтверждение ликвидации
              </div>
              <div
                className="font-display mt-1.5 text-lg font-extrabold tracking-[0.08em] text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.45)]"
                style={{ textShadow: `0 0 18px ${bossCinematic.accentColor}` }}
              >
                {bossCinematic.bannerTitle}
              </div>
              <div className="mt-1 text-[12px] font-bold tracking-wide text-slate-100">
                {bossCinematic.bossName}
              </div>
              <div
                className="font-mono-num mt-1.5 text-[11px] font-extrabold tracking-[0.2em] uppercase"
                style={{ color: bossCinematic.accentColor }}
              >
                • {bossCinematicFinisher} •
              </div>
              <div
                className="mx-auto mt-2.5 h-[2px] w-32 rounded-full"
                style={{
                  background: `linear-gradient(90deg, transparent, ${bossCinematic.accentColor}, transparent)`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* ==================== STREAMLINED BOTTOM CONTROL PANEL ==================== */}
      <footer
        className={`z-20 shrink-0 w-full flex flex-col gap-1.5 border-t border-slate-800/90 bg-[#0B1220]/98 px-2.5 pt-1.5 pb-[max(12px,calc(env(safe-area-inset-bottom,0px)+8px))] transition-opacity duration-500 ${
          bossCinematic ? 'pointer-events-none opacity-25' : 'opacity-100'
        }`}
      >
        {activeDebuffs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {activeDebuffs.map((d) => {
              const pct = Math.max(0, Math.min(100, (d.remaining / Math.max(0.1, d.duration)) * 100));
              const DebuffIcon = (type: HeroDebuffType) => {
                if (type === 'stun') return <ZapOff className="h-3 w-3 shrink-0" style={{ color: d.color }} />;
                if (type === 'slow') return <Snowflake className="h-3 w-3 shrink-0" style={{ color: d.color }} />;
                if (type === 'weaken') return <Skull className="h-3 w-3 shrink-0" style={{ color: d.color }} />;
                if (type === 'skill_lock') return <Lock className="h-3 w-3 shrink-0" style={{ color: d.color }} />;
                return <AlertTriangle className="h-3 w-3 shrink-0" style={{ color: d.color }} />;
              };
              return (
                <div
                  key={d.type}
                  className="relative flex min-w-0 flex-1 items-center justify-between gap-1.5 overflow-hidden rounded-md border bg-slate-950/95 px-2 py-0.5"
                  style={{ borderColor: `${d.color}88` }}
                >
                  <div className="flex min-w-0 items-center gap-1">
                    {DebuffIcon(d.type)}
                    <span className="truncate text-[11px] font-semibold text-slate-100">
                      {d.label}
                    </span>
                  </div>
                  <span
                    className="font-mono-num shrink-0 text-[11px] font-bold"
                    style={{ color: d.color }}
                  >
                    {d.remaining.toFixed(1)}с
                  </span>
                  <div
                    className="pointer-events-none absolute bottom-0 left-0 h-[2.5px] transition-all duration-75"
                    style={{ width: `${pct}%`, backgroundColor: d.color }}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Overdrive Strip + Companion Support Hero Button (hidden on Story 1.1; animated materialize & pointer on Story 1.2) */}
        {!(storyOnboardingStep === 'combat_1_1' && mission.id === '1-1') && (
        <div
          className={`relative flex items-stretch gap-1.5 ${
            storyOnboardingStep === 'combat_1_2_blitz' && mission.id === '1-2'
              ? 'story-unlock-materialize'
              : ''
          }`}
        >
          {storyOnboardingStep === 'combat_1_2_blitz' &&
            mission.id === '1-2' &&
            overdriveReady &&
            !storyOverdriveDone && (
              <div className="story-pointer-down pointer-events-none absolute -top-9 left-1/2 z-30 flex flex-col items-center">
                <span className="rounded-full border border-amber-100 bg-amber-400 px-2.5 py-0.5 font-mono-num text-[11px] font-extrabold tracking-wider text-slate-950 uppercase shadow-lg whitespace-nowrap">
                  ЖМИ ОВЕРДРАЙВ
                </span>
                <ChevronDown className="h-4 w-4 -mt-1 text-amber-300" />
              </div>
            )}
          <button
            type="button"
            disabled={!overdriveReady}
            onClick={() => {
              engineRef.current?.activateOverdrive();
              if (
                storyOnboardingStep === 'combat_1_2_blitz' &&
                mission.id === '1-2' &&
                !storyOverdriveDone
              ) {
                setStoryOverdriveDone(true);
                triggerStoryDoneToast('Овердрайв ×1.6 запущен!');
              }
            }}
            title="Овердрайв ядра (×1.6 темп на 100%)"
            className={`relative flex min-h-[44px] min-w-0 flex-1 items-center justify-between overflow-hidden rounded-lg border px-2.5 text-[11px] font-semibold transition-all ${
              overdriveReady
                ? storyOnboardingStep === 'combat_1_2_blitz' &&
                  mission.id === '1-2' &&
                  !storyOverdriveDone
                  ? 'border-amber-100 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 ring-2 ring-amber-300 animate-pulse'
                  : 'border-amber-200 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.45)] hover:brightness-105 active:scale-[0.99]'
                : overdriveActive
                  ? 'border-amber-300 bg-gradient-to-r from-amber-500/35 via-yellow-400/35 to-amber-500/35 text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.35)] cursor-default'
                  : 'border-slate-800 bg-slate-950/90 text-slate-400 cursor-default'
            }`}
          >
            {!overdriveReady && (
              <div
                className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-150"
                style={{
                  width: overdriveActive
                    ? `${((hud?.overdriveActiveTimer ?? 0) / (hud?.overdriveMaxTimer ?? 6)) * 100}%`
                    : `${hud?.overdriveCharge ?? 0}%`,
                  backgroundColor: overdriveActive
                    ? 'rgba(250, 204, 21, 0.55)'
                    : 'rgba(251, 191, 36, 0.2)',
                }}
              />
            )}
            <span className="relative z-10 flex min-w-0 items-center gap-1 truncate">
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="truncate">
                {overdriveReady
                  ? 'Овердрайв · ×1.6'
                  : overdriveActive
                    ? 'Овердрайв ×1.6'
                    : hud?.supportHero
                      ? 'Овердрайв · ×1.6'
                      : 'Овердрайв ядра (×1.6 темп)'}
              </span>
            </span>
            <span className="relative z-10 ml-1 shrink-0 font-mono-num whitespace-nowrap">
              {overdriveReady
                ? 'ГОТОВ'
                : overdriveActive
                  ? `${(hud?.overdriveActiveTimer ?? 0).toFixed(1)}с`
                  : `${hud?.overdriveCharge ?? 0}%`}
            </span>
          </button>

          {hud?.supportHero && (
            <button
              type="button"
              disabled={!hud.supportHero.ready || isHeroStunned}
              onClick={() => engineRef.current?.activateHeroSupport()}
              title={`Поддержка: ${hud.supportHero.name} (${hud.supportHero.charges}/${hud.supportHero.maxCharges} за бой)`}
              className={`relative flex min-h-[44px] shrink-0 items-center gap-1.5 overflow-hidden rounded-lg border px-2 text-left transition-all ${
                hud.supportHero.activeTimer > 0
                  ? 'border-amber-400 bg-slate-900 text-amber-100 shadow-[0_0_12px_-3px_rgba(250,204,21,0.75)]'
                  : hud.supportHero.ready && !isHeroStunned
                    ? 'bg-slate-900/95 text-slate-100 hover:brightness-110 active:scale-[0.97]'
                    : 'border-slate-800 bg-slate-950/85 text-slate-500 opacity-65 cursor-not-allowed'
              }`}
              style={
                hud.supportHero.activeTimer <= 0 && hud.supportHero.ready && !isHeroStunned
                  ? {
                      borderColor: `${hud.supportHero.accent}AA`,
                      boxShadow: `0 0 12px -4px ${hud.supportHero.accent}`,
                    }
                  : undefined
              }
            >
              {hud.supportHero.activeTimer > 0 && (
                <>
                  <div
                    className="pointer-events-none absolute inset-y-0 left-0 bg-amber-400/20 transition-all duration-75"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (hud.supportHero.activeTimer / hud.supportHero.duration) * 100)
                      )}%`,
                    }}
                  />
                  <div
                    className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-200 transition-all duration-75"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, (hud.supportHero.activeTimer / hud.supportHero.duration) * 100)
                      )}%`,
                    }}
                  />
                </>
              )}
              <DefenseHeroPortraitSvg
                kind={hud.supportHero.kind}
                size={22}
                className={`relative z-10 ${hud.supportHero.used ? 'grayscale opacity-55' : ''}`}
              />
              <div className="relative z-10 leading-tight">
                <div className="text-[11px] font-bold text-slate-100 whitespace-nowrap">
                  {hud.supportHero.name}
                </div>
                <div
                  className="font-mono-num text-[11px] font-bold whitespace-nowrap"
                  style={{
                    color:
                      hud.supportHero.activeTimer > 0
                        ? '#FDE047'
                        : hud.supportHero.ready && !isHeroStunned
                          ? hud.supportHero.accent
                          : '#64748B',
                  }}
                >
                  {isHeroStunned
                    ? 'СТАН'
                    : hud.supportHero.activeTimer > 0
                      ? `${hud.supportHero.activeTimer.toFixed(1)}с`
                      : hud.supportHero.ready
                        ? `${hud.supportHero.charges}/${hud.supportHero.maxCharges}`
                        : `0/${hud.supportHero.maxCharges}`}
                </div>
              </div>
            </button>
          )}
        </div>
        )}

        {/* 3 Active Equipped Hero Skills (Story 1.1: hidden Wave 1, materialized Wave 2+ with moving pointer) */}
        {(!(storyOnboardingStep === 'combat_1_1' && mission.id === '1-1') || (hud?.waveIndex ?? 1) >= 2) && (
        <div
          className={`relative grid grid-cols-3 gap-1.5 ${
            storyOnboardingStep === 'combat_1_1' && mission.id === '1-1'
              ? 'story-unlock-materialize'
              : ''
          }`}
        >
          {storyOnboardingStep === 'combat_1_1' &&
            mission.id === '1-1' &&
            (hud?.waveIndex ?? 1) >= 2 &&
            !storySkillDone && (
              <div className="story-pointer-down pointer-events-none absolute -top-9 left-[16.5%] z-30 flex flex-col items-center">
                <span className="rounded-full border border-teal-100 bg-teal-400 px-2 py-0.5 font-mono-num text-[11px] font-extrabold tracking-wider text-slate-950 uppercase shadow-lg whitespace-nowrap">
                  НАВЫК
                </span>
                <ChevronDown className="h-4 w-4 -mt-1 text-teal-300" />
              </div>
            )}
          {activeSkillOrder.map((skillId, idx) => {
            const storyLockedSlot =
              storyOnboardingStep === 'combat_1_1' && mission.id === '1-1' && idx > 0;
            const def = SKILLS[skillId] || getSkillById(skillId);
            const st = hud?.skills[skillId];
            const level = st?.level ?? progress.skillLevels[skillId] ?? 1;
            const ready = st ? st.ready : true;
            const cd = st ? st.cooldown : 0;
            const maxCd = st ? st.maxCooldown : def.baseCooldown;
            const fillRatio = ready ? 0 : Math.min(1, cd / maxCd);
            const activeTimer =
              skillId === 'interceptor_drone'
                ? (hud?.interceptorDroneTimer ?? 0)
                : skillId === 'core_overcharge'
                  ? (hud?.coreOverchargeTimer ?? 0)
                  : skillId === 'twin_barrel'
                    ? (hud?.activeSkillBuffs.twinBarrel ?? 0)
                    : skillId === 'headhunter'
                      ? (hud?.activeSkillBuffs.headhunter ?? 0)
                      : skillId === 'chain_resonance'
                        ? (hud?.activeSkillBuffs.chainResonance ?? 0)
                        : skillId === 'instant_intercept'
                          ? (hud?.activeSkillBuffs.instantIntercept ?? 0)
                          : skillId === 'reflective_dome'
                            ? (hud?.activeSkillBuffs.reflectiveDome ?? 0)
                            : skillId === 'energy_absorption'
                              ? (hud?.activeSkillBuffs.energyAbsorption ?? 0)
                              : skillId === 'indestructibility'
                                ? (hud?.activeSkillBuffs.indestructibility ?? 0)
                                : skillId === 'gold_impulse'
                                  ? (hud?.activeSkillBuffs.goldImpulse ?? 0)
                                  : 0;
            const isEffectRunning = activeTimer > 0;
            const isJammed = Boolean(
              hud?.jammedSkill &&
                hud.jammedSkill.skillId === skillId &&
                hud.jammedSkill.remaining > 0
            );
            const blockedByDebuff = isSkillsLocked || isHeroStunned || isJammed || storyLockedSlot;
            const clickable = ready && !blockedByDebuff;

            const isTutorialSkillHighlight =
              (showSkillHint ||
                (storyOnboardingStep === 'combat_1_1' &&
                  mission.id === '1-1' &&
                  (hud?.waveIndex ?? 1) >= 2 &&
                  !storySkillDone)) &&
              idx === 0 &&
              clickable;

            return (
              <button
                key={skillId}
                type="button"
                data-tutorial-target={`combat-skill-${idx}`}
                disabled={!clickable}
                onClick={() => handleSkillClick(skillId)}
                className={`relative flex min-h-[52px] flex-col items-center justify-center overflow-hidden rounded-xl border px-1.5 py-1 text-center transition-all duration-150 ${
                  isTutorialSkillHighlight
                    ? 'z-30 ring-2 ring-amber-300 shadow-[0_0_22px_rgba(251,191,36,0.75)] bg-amber-950/55 animate-pulse'
                    : blockedByDebuff
                      ? isSkillsLocked
                        ? 'border-red-500/80 bg-red-950/60 cursor-not-allowed'
                        : 'border-amber-400/70 bg-amber-950/35 cursor-not-allowed'
                      : isEffectRunning
                        ? 'bg-slate-900'
                        : ready
                          ? 'bg-slate-900/95 hover:brightness-110 active:scale-[0.97]'
                          : 'border-slate-800 bg-slate-950/85 opacity-80 cursor-not-allowed'
                }`}
                style={
                  blockedByDebuff
                    ? undefined
                    : isEffectRunning
                      ? {
                          borderColor: def.accent,
                          boxShadow: `0 0 14px -3px ${def.accent}`,
                        }
                      : ready
                        ? {
                            borderColor: `${def.accent}70`,
                            boxShadow: `0 0 10px -5px ${def.accent}`,
                          }
                        : undefined
                }
              >
                {!ready && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/75"
                    style={{ height: `${fillRatio * 100}%` }}
                  />
                )}

                <div className="relative z-10 flex w-full items-center justify-between gap-1">
                  <div className="flex min-w-0 items-center gap-1">
                    <SkillEmblem skill={def} size={18} />
                    <span
                      className="font-mono-num text-[11px] font-bold tabular-nums whitespace-nowrap"
                      style={{ color: isEffectRunning ? def.accent : ready ? '#F8FAFC' : '#94A3B8' }}
                    >
                      {isEffectRunning
                        ? `${activeTimer.toFixed(1)}с`
                        : ready
                          ? 'Готов'
                          : `${cd.toFixed(1)}с`}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono-num text-[11px] font-semibold leading-none text-slate-400 tabular-nums">
                    Ур.{level}
                  </span>
                </div>
                <span className="relative z-10 mt-0.5 line-clamp-2 max-w-full whitespace-normal text-[11px] font-semibold leading-tight text-slate-100">
                  {def.name}
                </span>

                {storyLockedSlot && (
                  <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-0.5 rounded-xl bg-slate-950/80 backdrop-blur-[1px]">
                    <Lock className="h-3.5 w-3.5 text-amber-300" />
                    <span className="text-[11px] font-bold text-amber-200">Позже</span>
                  </div>
                )}

                {isSkillsLocked && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#180408]/75">
                    <svg
                      className="pointer-events-none absolute inset-0 h-full w-full opacity-75"
                      preserveAspectRatio="none"
                      viewBox="0 0 100 60"
                    >
                      <path
                        d="M0 15H100M0 30H100M0 45H100M20 0V60M40 0V60M60 0V60M80 0V60"
                        stroke="#EF4444"
                        strokeWidth="1.5"
                      />
                    </svg>
                    <div className="relative flex items-center gap-1 rounded border border-red-500/80 bg-black/85 px-1.5 py-0.5 text-[11px] font-bold text-red-300 shadow">
                      <Lock className="h-2.5 w-2.5 text-red-400" />
                      <span>БЛОК</span>
                    </div>
                  </div>
                )}

                {!isSkillsLocked && isJammed && hud?.jammedSkill && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#1A040A]/82 animate-pulse">
                    <svg
                      className="pointer-events-none absolute inset-0 h-full w-full opacity-80"
                      preserveAspectRatio="none"
                      viewBox="0 0 100 60"
                    >
                      <path
                        d="M0 10H100M0 24H100M0 38H100M0 50H100M15 0L25 60M55 0L48 60M82 0L88 60"
                        stroke="#F43F5E"
                        strokeWidth="1.4"
                        strokeDasharray="6 3"
                      />
                    </svg>
                    <div className="relative flex items-center gap-1 rounded border border-rose-500/85 bg-black/90 px-1.5 py-0.5 text-[11px] font-bold text-rose-300 shadow">
                      <Lock className="h-2.5 w-2.5 text-rose-400" />
                      <span>ВЗЛОМ {hud.jammedSkill.remaining.toFixed(1)}с</span>
                    </div>
                  </div>
                )}

                {!isSkillsLocked && !isJammed && isHeroStunned && (
                  <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-950/60">
                    <div className="flex items-center gap-1 rounded border border-amber-400/75 bg-black/85 px-1.5 py-0.5 text-[11px] font-bold text-amber-300">
                      <ZapOff className="h-2.5 w-2.5 text-amber-400" />
                      <span>СТАН</span>
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
        )}

        {/* Quick Tactical Upgrade Bar (Story 1.1: materialized Wave 3+ with reactive pointer that disappears after purchase) */}
        {(!(storyOnboardingStep === 'combat_1_1' && mission.id === '1-1') || (hud?.waveIndex ?? 1) >= 3) && (() => {
          const highlightStoryTactical =
            storyOnboardingStep === 'combat_1_1' &&
            mission.id === '1-1' &&
            (hud?.waveIndex ?? 1) >= 3 &&
            !storyTacticalDone;
          const canBuyDmg = Boolean(hud && hud.gold >= hud.tacticalCosts.damage);
          const canBuySpd = Boolean(hud && hud.gold >= hud.tacticalCosts.speed);
          return (
        <div
          className={`relative grid gap-1.5 ${hud?.isBaseSiege ? 'grid-cols-4' : 'grid-cols-3'} ${
            storyOnboardingStep === 'combat_1_1' && mission.id === '1-1'
              ? 'story-unlock-materialize'
              : ''
          }`}
        >
          {highlightStoryTactical && (canBuyDmg || canBuySpd) && (
            <div
              className="story-pointer-down pointer-events-none absolute -top-9 z-30 flex flex-col items-center"
              style={{ left: canBuyDmg ? '16.5%' : '50%' }}
            >
              <span className="rounded-full border border-amber-100 bg-amber-400 px-2 py-0.5 font-mono-num text-[11px] font-extrabold tracking-wider text-slate-950 uppercase shadow-lg whitespace-nowrap">
                УСИЛЬ
              </span>
              <ChevronDown className="h-4 w-4 -mt-1 text-amber-300" />
            </div>
          )}
          <button
            type="button"
            disabled={!hud || hud.gold < hud.tacticalCosts.damage}
            onClick={() => {
              engineRef.current?.buyTacticalUpgrade('damage');
              if (highlightStoryTactical) {
                setStoryTacticalDone(true);
                triggerStoryDoneToast('Урон усилен!');
              }
            }}
            className={`relative flex items-center justify-between rounded-lg border px-2 py-1.5 text-left transition-all ${
              hud && hud.gold >= hud.tacticalCosts.damage
                ? highlightStoryTactical
                  ? 'border-amber-200 bg-amber-950/55 text-slate-100 ring-2 ring-amber-300 animate-pulse'
                  : 'border-amber-400/45 bg-slate-900/90 text-slate-100 hover:bg-slate-800 active:scale-[0.98]'
                : 'border-slate-800/80 bg-slate-950/60 text-slate-500 cursor-not-allowed'
            }`}
          >
            <div className="flex min-w-0 items-center gap-1">
              <Crosshair className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold">Урон</div>
                <div className="font-mono-num text-[11px] text-slate-400">
                  Ур.{hud?.tacticalLevels.damage ?? 0}
                </div>
              </div>
            </div>
            <span className="font-mono-num text-[11px] font-bold text-amber-300">
              {hud?.tacticalCosts.damage ?? 48}
            </span>
          </button>

          <button
            type="button"
            disabled={!hud || hud.gold < hud.tacticalCosts.speed}
            onClick={() => {
              engineRef.current?.buyTacticalUpgrade('speed');
              if (highlightStoryTactical) {
                setStoryTacticalDone(true);
                triggerStoryDoneToast('Темп огня усилен!');
              }
            }}
            className={`relative flex items-center justify-between rounded-lg border px-2 py-1.5 text-left transition-all ${
              hud && hud.gold >= hud.tacticalCosts.speed
                ? highlightStoryTactical && !canBuyDmg
                  ? 'border-sky-200 bg-sky-950/55 text-slate-100 ring-2 ring-sky-300 animate-pulse'
                  : 'border-sky-400/45 bg-slate-900/90 text-slate-100 hover:bg-slate-800 active:scale-[0.98]'
                : 'border-slate-800/80 bg-slate-950/60 text-slate-500 cursor-not-allowed'
            }`}
          >
            <div className="flex min-w-0 items-center gap-1">
              <Gauge className="h-3.5 w-3.5 shrink-0 text-sky-300" />
              <div className="min-w-0">
                <div className="truncate text-[11px] font-semibold">Темп</div>
                <div className="font-mono-num text-[11px] text-slate-400">
                  Ур.{hud?.tacticalLevels.speed ?? 0}
                </div>
              </div>
            </div>
            <span className="font-mono-num text-[11px] font-bold text-amber-300">
              {hud?.tacticalCosts.speed ?? 48}
            </span>
          </button>

          {(() => {
            const isGlassCannon = Boolean(mission.dailyRift?.primaryId === 'glass_cannon');
            const hpFull = Boolean(hud && hud.bastionHp >= hud.bastionMaxHp);
            const shieldFull = Boolean(hud && hud.bastionShield >= hud.bastionMaxShield);
            const wallFull = Boolean(!hud?.isBaseSiege || hud.baseWallHp >= hud.baseWallMaxHp);
            const hasDebuffs = activeDebuffs.length > 0;
            const barrierMaxed =
              (outcome && isGlassCannon) ||
              (hpFull && shieldFull && wallFull && !hasDebuffs);
            const canBuyBarrier =
              !outcome && Boolean(hud && hud.gold >= hud.tacticalCosts.repair && !barrierMaxed);
            const subLabel = barrierMaxed
              ? 'Макс.'
              : hasDebuffs && hpFull && shieldFull && wallFull
                ? 'Очистка'
                : hasDebuffs
                  ? '+Очистка'
                  : !wallFull
                    ? 'Стены/ОЗ'
                    : hpFull
                      ? '+щит'
                      : '+20% ОЗ';
            return (
              <button
                type="button"
                disabled={!canBuyBarrier}
                onClick={() => {
                  engineRef.current?.buyTacticalUpgrade('repair');
                  if (highlightStoryTactical) {
                    setStoryTacticalDone(true);
                    triggerStoryDoneToast('Барьер усилен!');
                  }
                }}
                className={`flex items-center justify-between rounded-lg border px-2 py-1.5 text-left transition-all ${
                  canBuyBarrier
                    ? hasDebuffs
                      ? 'border-teal-400/75 bg-teal-950/35 text-slate-100 hover:bg-teal-900/45 active:scale-[0.98]'
                      : hpFull
                        ? 'border-sky-400/55 bg-slate-900/90 text-slate-100 hover:bg-slate-800 active:scale-[0.98]'
                        : 'border-emerald-400/45 bg-slate-900/90 text-slate-100 hover:bg-slate-800 active:scale-[0.98]'
                    : 'border-slate-800/80 bg-slate-950/60 text-slate-500 opacity-75 cursor-not-allowed'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1">
                  <Shield
                    className={`h-3.5 w-3.5 shrink-0 ${
                      barrierMaxed
                        ? 'text-slate-600'
                        : hasDebuffs
                          ? 'text-teal-300'
                          : hpFull
                            ? 'text-sky-300'
                            : 'text-emerald-300'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[11px] font-semibold">Барьер</div>
                    <div
                      className={`font-mono-num truncate text-[11px] ${
                        hasDebuffs ? 'text-teal-300' : 'text-slate-400'
                      }`}
                    >
                      {subLabel}
                    </div>
                  </div>
                </div>
                <span className="font-mono-num text-[11px] font-bold text-amber-300">
                  {barrierMaxed ? '—' : (hud?.tacticalCosts.repair ?? 45)}
                </span>
              </button>
            );
          })()}

          {hud?.isBaseSiege && (
            <button
              type="button"
              disabled={!hud || hud.gold < hud.tacticalCosts.turretBoost}
              onClick={() => engineRef.current?.buyTacticalUpgrade('turret_boost')}
              className={`flex items-center justify-between rounded-lg border px-2 py-1.5 text-left transition-all ${
                hud && hud.gold >= hud.tacticalCosts.turretBoost
                  ? 'border-rose-400/45 bg-slate-900/90 text-slate-100 hover:bg-slate-800 active:scale-[0.98]'
                  : 'border-slate-800/80 bg-slate-950/60 text-slate-500 cursor-not-allowed'
              }`}
            >
              <div className="flex min-w-0 items-center gap-1">
                <Flame className="h-3.5 w-3.5 shrink-0 text-rose-300" />
                <div className="min-w-0">
                  <div className="truncate text-[11px] font-semibold">Турели</div>
                  <div className="font-mono-num text-[11px] text-slate-400">
                    Ур.{hud.tacticalLevels.turretBoost}
                  </div>
                </div>
              </div>
              <span className="font-mono-num text-[11px] font-bold text-amber-300">
                {hud.tacticalCosts.turretBoost}
              </span>
            </button>
          )}
        </div>
          );
        })()}
      </footer>

      {/* ==================== ROGUELITE WAVE UPGRADE MODAL ==================== */}
      {rogueliteCards && !outcome && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-xs">
          <div className="w-full max-w-[385px] rounded-2xl border border-slate-700/80 bg-[#0C1322] p-4 shadow-2xl">
            <div className="text-center">
              <div
                className={`text-xs font-medium ${
                  hud?.blitz ? 'text-amber-300' : 'text-teal-300'
                }`}
              >
                {hud?.blitz
                  ? `Блиц-прорыв · ${hud.blitz.defeated} / ${hud.blitz.total}`
                  : `Волна ${hud?.waveIndex ?? 1} отражена`}
              </div>
              <h3 className="font-display mt-1 text-base font-semibold text-slate-100">
                Выберите улучшение
              </h3>
            </div>

            <div className="mt-4 space-y-2.5">
              {rogueliteCards.map((card) => {
                const currentStack = hud?.activeUpgrades[card.id] || 0;
                const tagLower = (card.tag || '').toLowerCase();
                const isEpic = currentStack >= 2 || /эпик|ульт|особый|квантов/i.test(tagLower);
                const isRare = !isEpic && (currentStack === 1 || /крит|цеп|щит|турел|взрыв/i.test(tagLower));
                const rarityBorder = isEpic
                  ? 'border-fuchsia-400/75 bg-fuchsia-950/25 hover:border-fuchsia-300'
                  : isRare
                    ? 'border-sky-400/65 bg-sky-950/20 hover:border-sky-300'
                    : 'border-slate-700/80 bg-slate-900/85 hover:border-teal-400/80';
                const iconBoxClass = isEpic
                  ? 'border-fuchsia-400/60 bg-fuchsia-950/60 text-fuchsia-300'
                  : isRare
                    ? 'border-sky-400/60 bg-sky-950/60 text-sky-300'
                    : 'border-slate-700 bg-slate-950 text-teal-300';
                const CardIcon = /щит|барьер|брон/i.test(tagLower + card.name)
                  ? Shield
                  : /крит|урон|мощ/i.test(tagLower + card.name)
                    ? Crosshair
                    : /темп|скор|ускор|молн|цеп/i.test(tagLower + card.name)
                      ? Zap
                      : /взрыв|плазм|огн|турел/i.test(tagLower + card.name)
                        ? Flame
                        : /крио|холод|стазис/i.test(tagLower + card.name)
                          ? Snowflake
                          : Sparkles;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => handleUpgradePick(card.id)}
                    className={`group flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all duration-150 active:scale-[0.99] ${rarityBorder}`}
                  >
                    <div
                      className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${iconBoxClass}`}
                    >
                      <CardIcon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-slate-100 group-hover:text-teal-200">
                          {card.name}
                        </span>
                        <span className="font-mono-num text-[11px] text-slate-300">
                          {card.tag}
                          {currentStack > 0 ? ` · Ур.${currentStack + 1}` : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {card.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== FIRST-APPEARANCE DISCOVERY MODAL ==================== */}
      {discoveryQueue.length > 0 && !outcome && !rogueliteCards && !showRiftTooltip && (
        <DiscoveryModal
          event={discoveryQueue[0]}
          queueRemaining={discoveryQueue.length - 1}
          onDismiss={handleDismissDiscovery}
        />
      )}

      {/* ==================== PAUSE MODAL ==================== */}
      {paused && !outcome && !rogueliteCards && discoveryQueue.length === 0 && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-xs">
          <div className="w-full max-w-[345px] rounded-2xl border border-slate-700/80 bg-[#0C1322] p-5 text-center shadow-2xl">
            <h3 className="font-display text-base font-semibold text-slate-100">Пауза</h3>
            <p className="mt-1 text-xs text-slate-400">
              {mission.isDailyRift
                ? `Разлом дня · ${mission.dailyRift?.title ?? mission.name}`
                : !mission.isEndless && !mission.isBaseSiege && !mission.isDeepRaid
                  ? `${formatActLevelLabel(mission)} · ${mission.name}`
                  : mission.name}
            </p>
            <p
              className="mt-0.5 text-[11px] font-medium"
              style={{ color: getWeaponById(hud?.equippedWeaponId ?? progress.selectedWeapon).projectileColor }}
            >
              Оружие: {getWeaponById(hud?.equippedWeaponId ?? progress.selectedWeapon).name}
            </p>
            <div className="mx-auto mt-2 h-[54px] w-[142px]">
              <WeaponArtwork
                weaponId={hud?.equippedWeaponId ?? progress.selectedWeapon}
                className="h-full w-full"
              />
            </div>

            <div className="mt-4">
              <AudioSettingsPanel
                compact
                muted={muted}
                musicVolume={musicVolume}
                sfxVolume={sfxVolume}
                musicTheme={musicTheme}
                hapticsEnabled={hapticsEnabled}
                performanceMode={performanceMode}
                onToggleMute={onToggleMute}
                onChangeMusicVolume={onChangeMusicVolume}
                onChangeSfxVolume={onChangeSfxVolume}
                onChangeMusicTheme={onChangeMusicTheme}
                onToggleHaptics={onToggleHaptics}
                onTogglePerformanceMode={onTogglePerformanceMode}
              />
            </div>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={togglePause}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-teal-400 py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
              >
                <Play className="h-4 w-4 fill-current" />
                <span>Продолжить</span>
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-semibold text-slate-200 whitespace-nowrap hover:bg-slate-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Начать заново</span>
              </button>
              {mission.isEndless && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.uiClick();
                    setPaused(false);
                    engineRef.current?.retreatEndless();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/45 bg-amber-400/12 py-2.5 text-xs font-semibold text-amber-200 whitespace-nowrap hover:bg-amber-400/20"
                >
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Завершить и сохранить результат</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  soundEngine.uiClick();
                  onExitToMap();
                }}
                className="w-full rounded-xl py-2.5 text-xs font-medium text-slate-400 hover:text-slate-200 whitespace-nowrap"
              >
                {mission.isEndless ? 'Выйти без сохранения' : 'Вернуться на карту'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== VICTORY / DEFEAT / ENDLESS SUMMARY MODAL ==================== */}
      {outcome && !showEpilogue && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/86 p-3 backdrop-blur-xs transition-opacity duration-300">
          <div className="animate-victory-modal-in flex max-h-[90dvh] w-full max-w-[360px] flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-[#0C1322] text-center shadow-2xl">
            {outcome.isEndless ? (
              <div className="overflow-y-auto p-4">
                <div className="text-xs font-semibold text-teal-300">Бесконечный рубеж</div>
                <h3 className="font-display mt-1 text-lg font-bold text-slate-100">
                  Забег завершён
                </h3>

                {((outcome.wavesCleared ?? 0) > prevBestRef.current.wave ||
                  (outcome.endlessScore ?? 0) > prevBestRef.current.score) && (
                  <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                    <Trophy className="h-4 w-4" />
                    <span>Новый личный рекорд!</span>
                  </div>
                )}

                <div className="mt-4 space-y-2 border-y border-slate-800/90 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Пройдено волн</span>
                    <span className="font-mono-num font-semibold text-slate-100">
                      {outcome.wavesCleared ?? 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Набрано очков</span>
                    <span className="font-mono-num font-semibold text-amber-300">
                      {(outcome.endlessScore ?? 0).toLocaleString('ru-RU')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Уничтожено целей</span>
                    <span className="font-mono-num font-semibold text-slate-100">
                      {outcome.enemiesDefeated}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Повержено боссов</span>
                    <span className="font-mono-num font-semibold text-rose-300">
                      {outcome.bossesDefeatedCount ?? 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Время выживания</span>
                    <span className="font-mono-num font-semibold text-slate-200">
                      {Math.floor((outcome.durationSec ?? 0) / 60)}:
                      {((outcome.durationSec ?? 0) % 60).toString().padStart(2, '0')}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Получено кристаллов</span>
                    <span className="flex items-center gap-1 font-mono-num font-semibold text-cyan-300 tabular-nums">
                      <ResourceIcon type="crystals" size={14} />+{outcome.crystalsEarned}
                    </span>
                  </div>
                </div>

                {outcome.newlyUnlockedSkills && outcome.newlyUnlockedSkills.length > 0 && (
                  <div className="mt-3 rounded-xl border border-teal-400/50 bg-teal-400/12 px-3 py-2 text-left">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-teal-300">
                      Тактический контракт выполнен
                    </div>
                    {outcome.newlyUnlockedSkills.map((sid) => {
                      const sDef = getSkillById(sid);
                      return (
                        <div key={sid} className="mt-1">
                          <div className="text-xs font-bold text-slate-100">
                            Навык: {sDef.name}
                          </div>
                          <div className="text-[11px] text-slate-300">{sDef.shortHint}</div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {outcome.newlyDiscoveredEnemies.length > 0 && (
                  <p className="mt-2.5 text-[11px] text-teal-300">
                    Открыты новые записи в разделе «Архив».
                  </p>
                )}

                <div className="mt-5 space-y-2.5">
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="w-full rounded-xl bg-teal-400 py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
                  >
                    Новый забег
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.uiClick();
                      onExitToMap();
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-semibold text-slate-300 whitespace-nowrap hover:bg-slate-800"
                  >
                    В меню режима
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto p-4">
                <div
                  className={`text-xs font-semibold ${
                    outcome.victory ? 'text-teal-300' : 'text-rose-400'
                  }`}
                >
                  {outcome.victory ? 'Рубеж удержан' : 'Прорыв обороны'}
                </div>
                <h3 className="font-display mt-1 text-lg font-bold text-slate-100">
                  {outcome.victory ? 'Победа' : 'Поражение'}
                </h3>
                {mission.isDailyRift ? (
                  <p className="mt-1 inline-flex items-center justify-center gap-1 text-xs font-medium text-amber-200">
                    <Zap className="h-3.5 w-3.5 shrink-0" />
                    <span>Разлом дня · {mission.dailyRift?.title ?? mission.name}</span>
                  </p>
                ) : (
                  !mission.isEndless &&
                  !mission.isBaseSiege &&
                  !mission.isDeepRaid && (
                    <p className="mt-1 text-xs font-medium text-slate-300">
                      {formatActLevelLabel(mission)} · {mission.name}
                    </p>
                  )
                )}

                {outcome.victory && (
                  <div className="mt-3 flex items-center justify-center gap-2">
                    {[1, 2, 3].map((n) => (
                      <Star
                        key={n}
                        className={`h-7 w-7 transition-transform ${
                          n <= outcome.stars
                            ? 'fill-amber-400 text-amber-400 scale-105'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                )}

                <div className="mt-4 space-y-2 border-y border-slate-800/90 py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Прочность «Бастиона»</span>
                    <span className="font-mono-num font-semibold text-slate-100">
                      {outcome.hpPercent}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Уничтожено целей</span>
                    <span className="font-mono-num font-semibold text-slate-100">
                      {outcome.enemiesDefeated}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Получено кристаллов</span>
                    <span className="flex items-center gap-1 font-mono-num font-semibold text-cyan-300 tabular-nums">
                      <ResourceIcon type="crystals" size={14} />+{outcome.crystalsEarned}
                    </span>
                  </div>
                  {(outcome.alloyEarned > 0 ||
                    outcome.techDataEarned > 0 ||
                    (outcome.plasmaEarned ?? 0) > 0 ||
                    (outcome.swarmCoresEarned ?? 0) > 0) && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="shrink-0 whitespace-nowrap text-slate-400">Ресурсы Цитадели</span>
                      <div className="flex flex-wrap items-center justify-end gap-2 font-mono-num font-semibold tabular-nums">
                        {outcome.alloyEarned > 0 && (
                          <span className="flex items-center gap-1 text-amber-300">
                            <ResourceIcon type="alloy" size={14} />+{outcome.alloyEarned}
                          </span>
                        )}
                        {outcome.techDataEarned > 0 && (
                          <span className="flex items-center gap-1 text-violet-300">
                            <ResourceIcon type="techData" size={14} />+{outcome.techDataEarned}
                          </span>
                        )}
                        {(outcome.plasmaEarned ?? 0) > 0 && (
                          <span className="flex items-center gap-1 text-purple-300">
                            <ResourceIcon type="plasma" size={14} />+{outcome.plasmaEarned}
                          </span>
                        )}
                        {(outcome.swarmCoresEarned ?? 0) > 0 && (
                          <span className="flex items-center gap-1 text-rose-300">
                            <ResourceIcon type="swarmCores" size={14} />+{outcome.swarmCoresEarned}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  {(outcome.diamondsEarned ?? 0) > 0 && (
                    <div className="flex items-center justify-between rounded-lg border border-sky-400/40 bg-sky-500/12 px-2.5 py-1.5">
                      <span className="font-semibold text-sky-200">
                        {outcome.isDailyRift
                          ? 'Награда Разлома дня'
                          : 'Первая победа над Боссом'}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-num font-bold text-sky-300 tabular-nums">
                        <ResourceIcon type="diamonds" size={14} />+{outcome.diamondsEarned}{' '}
                        {pluralize(outcome.diamondsEarned ?? 0, ['Алмаз', 'Алмаза', 'Алмазов'])}
                      </span>
                    </div>
                  )}
                  {outcome.isDeepRaid && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">
                        Глубокий Рейд (Угр. {outcome.deepRaidDepth ?? mission.deepRaidDepth ?? 1})
                      </span>
                      <span className="font-mono-num font-semibold text-amber-300">
                        {outcome.victory ? `+${outcome.deepRaidScore ?? 0} рейтинга` : 'Не пройден'}
                      </span>
                    </div>
                  )}
                </div>

                {outcome.isDailyRift && outcome.victory && (
                  <p
                    className={`mt-2.5 text-[11px] font-semibold ${
                      outcome.dailyRiftFirstClearToday ? 'text-amber-300' : 'text-slate-400'
                    }`}
                  >
                    {outcome.dailyRiftFirstClearToday
                      ? `Разлом дня закрыт! Серия побед: ${outcome.dailyRiftStreakAfter ?? 1} дн.`
                      : 'Награда за сегодня уже получена · тренировочный забег'}
                  </p>
                )}

                {outcome.isBaseSiege && outcome.victory && (
                  <p className="mt-2.5 text-[11px] font-semibold text-cyan-300">
                    Осада {outcome.siegeLevel} отбита{outcome.wallsIntact ? ' · Энергостены целы!' : ''}
                  </p>
                )}

                {outcome.flawlessBastion && (
                  <p className="mt-2 text-[11px] font-semibold text-emerald-300">
                    Безупречная оборона: «Бастион» не получил урона!
                  </p>
                )}

                {outcome.newlyUnlockedWeapon && (() => {
                  const unlockedWep = getWeaponById(outcome.newlyUnlockedWeapon);
                  const wepStats = getWeaponPowerStats(unlockedWep);
                  const alreadyEquipped = progress.selectedWeapon === unlockedWep.id;
                  const wepRate = (2.6 * unlockedWep.fireRateMult).toFixed(2);
                  return (
                    <div
                      className="mt-3 rounded-xl border bg-[#0E1629] p-3 text-left"
                      style={{
                        borderColor: `${unlockedWep.projectileColor}77`,
                        boxShadow: `0 0 24px -10px ${unlockedWep.projectileColor}88`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-amber-300">
                          <Trophy className="h-3.5 w-3.5 shrink-0" />
                          <span>Новое оружие открыто!</span>
                        </div>
                        <span className="font-mono-num text-[11px] font-bold text-teal-300">
                          Мощь {wepStats.powerPct}%
                        </span>
                      </div>
                      <div className="mt-2 h-[84px] w-full overflow-hidden rounded-lg border border-slate-800/90 bg-[#060B16] p-1">
                        <WeaponArtwork
                          weaponId={unlockedWep.id}
                          accentColor={unlockedWep.projectileColor}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="mt-2 flex items-baseline justify-between gap-2">
                        <div className="text-sm font-bold text-slate-100">{unlockedWep.name}</div>
                        <div
                          className="text-[11px] font-semibold"
                          style={{ color: unlockedWep.projectileColor }}
                        >
                          {unlockedWep.tagline}
                        </div>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-slate-300">
                        {unlockedWep.description}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-800/80 pt-1.5 font-mono-num text-[11px] text-slate-300">
                        <span>
                          Урон <strong className="text-slate-100">×{unlockedWep.damageMult.toFixed(2)}</strong>
                        </span>
                        <span>
                          Темп <strong className="text-slate-100">{wepRate}/с</strong>
                        </span>
                        <span>
                          1ц/3ц{' '}
                          <strong className="text-teal-300">
                            {wepStats.singleTargetPct}%/{wepStats.groupTargetPct}%
                          </strong>
                        </span>
                      </div>
                      {onEquipWeapon && (
                        <button
                          type="button"
                          disabled={alreadyEquipped}
                          onClick={() => {
                            soundEngine.upgradePick();
                            onEquipWeapon(unlockedWep.id);
                          }}
                          className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold whitespace-nowrap transition-transform active:scale-[0.98] ${
                            alreadyEquipped
                              ? 'border border-emerald-500/50 bg-emerald-500/15 text-emerald-300 cursor-default'
                              : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                          }`}
                        >
                          {alreadyEquipped ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Экипировано</span>
                            </>
                          ) : (
                            <>
                              <Flame className="h-3.5 w-3.5" />
                              <span>Экипировать сейчас</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })()}

                {outcome.newlyUnlockedSkills && outcome.newlyUnlockedSkills.length > 0 && (
                  <div className="mt-3 rounded-xl border border-teal-400/50 bg-teal-400/12 px-3 py-2 text-left">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-teal-300">
                      Тактический контракт выполнен
                    </div>
                    {outcome.newlyUnlockedSkills.map((sid) => {
                      const sDef = getSkillById(sid);
                      return (
                        <div key={sid} className="mt-1">
                          <div className="text-xs font-bold text-slate-100">
                            Навык: {sDef.name}
                          </div>
                          <div className="text-[11px] text-slate-300">{sDef.shortHint}</div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {outcome.newlyDiscoveredEnemies.length > 0 && (
                  <p className="mt-2 text-[11px] text-teal-300">
                    Открыты новые записи в разделе «Архив».
                  </p>
                )}

                {outcome.damageBreakdown &&
                  (() => {
                    const db = outcome.damageBreakdown;
                    const total = Math.max(1, db.weapon + db.skills + db.intercept + db.turrets);
                    if (db.weapon + db.skills + db.intercept + db.turrets <= 0) return null;
                    const rows = [
                      { label: 'Основное оружие', val: db.weapon, color: 'bg-teal-400' },
                      { label: 'Навыки', val: db.skills, color: 'bg-violet-400' },
                      { label: 'Перехват', val: db.intercept, color: 'bg-amber-400' },
                      { label: 'Турели', val: db.turrets, color: 'bg-sky-400' },
                    ].filter((r) => r.val > 0);
                    return (
                      <details className="mt-3 rounded-xl border border-slate-800/90 bg-slate-900/65 px-3 py-2 text-left">
                        <summary className="cursor-pointer select-none text-[11px] font-semibold text-slate-300">
                          Отчёт боя · распределение урона
                        </summary>
                        <div className="mt-2 space-y-1.5">
                          {rows.map((r) => {
                            const pct = Math.round((r.val / total) * 100);
                            return (
                              <div key={r.label}>
                                <div className="flex items-center justify-between text-[11px]">
                                  <span className="text-slate-300">{r.label}</span>
                                  <span className="font-mono-num text-slate-200 tabular-nums">
                                    {r.val.toLocaleString('ru-RU')} ({pct}%)
                                  </span>
                                </div>
                                <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                                  <div
                                    className={`h-full rounded-full ${r.color}`}
                                    style={{ width: `${Math.max(4, pct)}%` }}
                                  />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </details>
                    );
                  })()}
                </div>

                <div className="shrink-0 border-t border-slate-800/90 bg-[#0C1322]/96 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
                  {(() => {
                    const exitLabel = outcome.isBaseSiege
                      ? 'На Базу'
                      : outcome.isDeepRaid
                        ? 'В меню Рейда'
                        : 'На карту';

                    const handleExitClick = () => {
                      soundEngine.uiClick();
                      onExitToMap();
                    };

                    if (outcome.victory) {
                      const finaleActDef =
                        !outcome.isBaseSiege &&
                        !outcome.isEndless &&
                        !outcome.isDeepRaid &&
                        !outcome.isDailyRift
                          ? isActFinaleMission(mission.id)
                          : undefined;

                      // Финал Акта / Кампании: длинный заголовок эпилога сверху + «На карту» снизу
                      if (outcome.isFinalCampaignVictory || finaleActDef) {
                        return (
                          <div className="space-y-2.5">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.uiClick();
                                setShowEpilogue(true);
                              }}
                              className="w-full rounded-xl bg-amber-400 py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
                            >
                              {finaleActDef?.epilogue.buttonLabel ?? 'Завершить Акт'}
                            </button>
                            <button
                              type="button"
                              onClick={handleExitClick}
                              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-semibold text-slate-300 whitespace-nowrap hover:bg-slate-800"
                            >
                              На карту
                            </button>
                          </div>
                        );
                      }

                      // Разлом дня и Глубокий Рейд: после победы только возврат на карту / в меню (без повтора)
                      if (outcome.isDailyRift || outcome.isDeepRaid) {
                        return (
                          <button
                            type="button"
                            onClick={handleExitClick}
                            className="w-full rounded-xl bg-teal-400 py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
                          >
                            {exitLabel}
                          </button>
                        );
                      }

                      // Осада базы: симметричные «На Базу» и «Следующая Осада»
                      if (outcome.isBaseSiege) {
                        return (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={handleExitClick}
                              className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-2 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-transform active:scale-[0.98]"
                            >
                              На Базу
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.uiClick();
                                onLaunchMission(
                                  createBaseSiegeMissionConfig((outcome.siegeLevel ?? 1) + 1)
                                );
                              }}
                              className="flex items-center justify-center rounded-xl bg-teal-400 px-2 py-3 text-xs font-bold leading-tight text-slate-950 transition-transform active:scale-[0.98]"
                            >
                              Следующая Осада
                            </button>
                          </div>
                        );
                      }

                      // Во время сюжетного обучения (включая победу над первым Боссом 1-4) и после финального босса Акта
                      // убираем кнопку «Следующий уровень», чтобы игрок вернулся на Карту и увидел раскрытие Акта
                      const isStoryOrActBoss =
                        startedInStoryOnboarding ||
                        Boolean(storyOnboardingStep && storyOnboardingStep !== 'completed') ||
                        mission.id === '1-4' ||
                        (mission.objectiveType === 'defeat_boss' && mission.sectorId % 10 === 0);
                      if (nextMission && !isStoryOrActBoss) {
                        return (
                          <div className="grid grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={handleExitClick}
                              className="flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-2 py-3 text-xs font-semibold text-slate-200 hover:bg-slate-800 transition-transform active:scale-[0.98]"
                            >
                              На карту
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.uiClick();
                                onLaunchMission(nextMission);
                              }}
                              className="flex items-center justify-center rounded-xl bg-teal-400 px-2 py-3 text-xs font-bold leading-tight text-slate-950 transition-transform active:scale-[0.98]"
                            >
                              Следующий уровень
                            </button>
                          </div>
                        );
                      }

                      return (
                        <button
                          type="button"
                          onClick={handleExitClick}
                          className="w-full rounded-xl bg-teal-400 py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
                        >
                          На карту
                        </button>
                      );
                    }

                    // Экран поражения: кнопка «Повторить» обязательно остаётся
                    return (
                      <div className="space-y-2.5">
                        <button
                          type="button"
                          onClick={handleRestart}
                          className="w-full rounded-xl bg-teal-400 py-3 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
                        >
                          {outcome.isDeepRaid
                            ? 'Повторить рейд'
                            : outcome.isDailyRift
                              ? 'Повторить Разлом'
                              : 'Повторить миссию'}
                        </button>
                        <button
                          type="button"
                          onClick={handleExitClick}
                          className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2.5 text-xs font-semibold text-slate-300 whitespace-nowrap hover:bg-slate-800"
                        >
                          {exitLabel}
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* First-time mission onboarding guide (auto-pauses engine while reading) */}
      <OnboardingTipModal
        guideId={activeGuideId}
        onClose={() => {
          setActiveGuideId(null);
          engineRef.current?.setPaused(false);
        }}
      />

      {/* ==================== FINAL RUSSIAN STORY ENDING SCREEN ==================== */}
      {showEpilogue && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-[#050914] p-6">
          {(() => {
            const finaleAct = isActFinaleMission(mission.id);
            const story = finaleAct?.epilogue ?? {
              title: 'Акт завершён',
              subtitle: 'Хроники Разлома',
              paragraphs: ['Рубеж удержан. Впереди новые секторы кампании.'],
              footer: 'Кампания продолжается',
              buttonLabel: 'Продолжить',
            };
            const accent = finaleAct?.accentColor ?? '#FBBF24';
            return (
              <>
                <ActVictoryBackdrop actNumber={finaleAct?.id ?? 1} />
                <div className="relative z-10 mx-auto flex h-full max-w-md flex-col justify-between">
                  <div className="flex flex-col items-center pt-4 text-center animate-[fadeIn_0.5s_ease-out]">
                    <div className="relative flex items-center justify-center">
                      <div
                        className="pointer-events-none absolute -inset-3 rounded-full opacity-25 blur-md animate-pulse"
                        style={{ backgroundColor: accent }}
                      />
                      <div
                        className="pointer-events-none absolute -inset-2 rounded-full border border-dashed opacity-50 animate-[spin_18s_linear_infinite]"
                        style={{ borderColor: accent }}
                      />
                      <IskraAvatar
                        size={64}
                        accentColor={accent}
                        mood="victory"
                      />
                    </div>
                    <div className="mt-4 text-xs font-semibold" style={{ color: accent }}>
                      {story.subtitle}
                    </div>
                    <h2 className="font-display mt-1 text-xl font-bold text-slate-50">
                      {story.title}
                    </h2>
                  </div>

                  <div
                    className="my-4 space-y-3.5 overflow-y-auto custom-scroll rounded-2xl border bg-slate-950/75 p-4 text-sm leading-relaxed text-slate-100 backdrop-blur-sm animate-[fadeIn_0.65s_ease-out]"
                    style={{ borderColor: `${accent}55` }}
                  >
                    {story.paragraphs.map((p, idx) => (
                      <p key={idx}>{p}</p>
                    ))}
                  </div>

                  <div className="space-y-2.5 animate-[fadeIn_0.8s_ease-out]">
                    <div className="text-center font-mono-num text-xs text-slate-300">
                      {story.footer}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.uiClick();
                        onExitToMap();
                      }}
                      className="w-full rounded-xl bg-amber-400 py-3.5 text-sm font-semibold text-slate-950 whitespace-nowrap transition-transform active:scale-[0.98]"
                    >
                      Вернуться на карту секторов
                    </button>
                  </div>
                </div>
              </>
            );
          })()}
        </div>
      )}
      {adminMode && !outcome && (
        <AdminCombatMiniPanel
          modeLabel={
            mission.isDailyRift
              ? 'Разлом дня'
              : mission.isEndless
                ? 'Бесконечный рубеж'
                : mission.isDeepRaid
                  ? 'Глубокий Рейд'
                  : 'Кампания'
          }
          runtime={adminRuntime}
          actions={{
            onToggleGodMode: (next) => {
              setAdminRuntime((prev) => ({ ...prev, godMode: next }));
              engineRef.current?.setAdminGodMode(next);
            },
            onSetDamageMult: (mult) => {
              setAdminRuntime((prev) => ({ ...prev, damageMult: mult }));
              engineRef.current?.setAdminDamageMult(mult);
            },
            onSetTimeScale: (scale) => {
              setAdminRuntime((prev) => ({ ...prev, timeScale: scale }));
              engineRef.current?.setAdminTimeScale(scale);
            },
            onFullCharge: () => engineRef.current?.adminFullCharge(),
            onAddGold: (amt) => engineRef.current?.adminAddGold(amt),
            onKillAllEnemies: () => engineRef.current?.adminKillAllEnemies(),
            onSkipWave: () => engineRef.current?.adminSkipWave(),
            onSpawnBoss: () => engineRef.current?.adminSpawnBoss(),
            onInstantWin: () => engineRef.current?.adminForceFinish(true),
            onInstantLose: () => engineRef.current?.adminForceFinish(false),
            onPauseChange: (p) => {
              if (!paused) engineRef.current?.setPaused(p);
            },
          }}
        />
      )}
    </div>
  );
};
