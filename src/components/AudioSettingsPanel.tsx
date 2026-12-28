import React, { useRef } from 'react';
import { Gauge, Music, Smartphone, Volume2, VolumeX, Zap } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { MusicThemeId } from '../types/game';

interface AudioSettingsPanelProps {
  muted: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  musicTheme?: MusicThemeId;
  hapticsEnabled?: boolean;
  performanceMode?: 'auto' | 'balanced' | 'high_fps';
  onToggleMute: () => void;
  onChangeMusicVolume: (volume: number) => void;
  onChangeSfxVolume: (volume: number) => void;
  onChangeMusicTheme?: (theme: MusicThemeId) => void;
  onToggleHaptics?: () => void;
  onTogglePerformanceMode?: () => void;
  compact?: boolean;
}

const MUSIC_THEME_OPTIONS: Array<{ id: MusicThemeId; label: string }> = [
  { id: 'adaptive', label: 'Адаптив' },
  { id: 'synthwave', label: 'Синтвейв' },
  { id: 'ambient', label: 'Эмбиент' },
];

export const AudioSettingsPanel: React.FC<AudioSettingsPanelProps> = ({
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
  compact = false,
}) => {
  const lastMusicRef = useRef(musicVolume > 0 ? musicVolume : 0.75);
  const lastSfxRef = useRef(sfxVolume > 0 ? sfxVolume : 0.85);

  if (musicVolume > 0.01) lastMusicRef.current = musicVolume;
  if (sfxVolume > 0.01) lastSfxRef.current = sfxVolume;

  const musicPct = Math.round(musicVolume * 100);
  const sfxPct = Math.round(sfxVolume * 100);

  const handleToggleMusicChannel = () => {
    if (musicVolume > 0.01) {
      onChangeMusicVolume(0);
    } else {
      onChangeMusicVolume(lastMusicRef.current || 0.75);
    }
    if (!muted) soundEngine.uiClick();
  };

  const handleToggleSfxChannel = () => {
    if (sfxVolume > 0.01) {
      onChangeSfxVolume(0);
    } else {
      const next = lastSfxRef.current || 0.85;
      onChangeSfxVolume(next);
      if (!muted) soundEngine.uiClick();
    }
  };

  const handleMusicInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value) / 100;
    onChangeMusicVolume(val);
  };

  const handleSfxInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value) / 100;
    onChangeSfxVolume(val);
  };

  const handleSfxPreview = () => {
    if (!muted && sfxVolume > 0.01) {
      soundEngine.setSfxVolume(sfxVolume);
      soundEngine.upgradePick();
    }
  };

  return (
    <div
      className={`rounded-xl border border-slate-800/90 bg-slate-900/75 text-left ${
        compact ? 'p-3 space-y-3' : 'p-3.5 space-y-3.5'
      }`}
    >
      {/* Header row with master mute switch */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Баланс аудио
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
            muted
              ? 'border-rose-500/45 bg-rose-950/40 text-rose-300 hover:bg-rose-950/60'
              : 'border-slate-700/80 bg-slate-950/80 text-teal-300 hover:border-teal-400/50'
          }`}
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          <span>{muted ? 'Звук выкл.' : 'Звук вкл.'}</span>
        </button>
      </div>

      {/* Music volume slider */}
      <div className={muted ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleToggleMusicChannel}
            aria-label={musicPct > 0 ? 'Выключить музыку' : 'Включить музыку'}
            className="flex items-center gap-1.5 font-medium text-slate-200 hover:text-teal-300 transition-colors"
          >
            <Music
              className={`h-3.5 w-3.5 ${
                musicPct > 0 && !muted ? 'text-teal-300' : 'text-slate-500'
              }`}
            />
            <span>Музыка</span>
          </button>
          <span className="font-mono-num text-[11px] font-semibold text-teal-300">
            {musicPct}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={musicPct}
          onChange={handleMusicInput}
          aria-label="Громкость музыки"
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-800 accent-teal-400"
        />
      </div>

      {/* SFX volume slider */}
      <div className={muted ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleToggleSfxChannel}
            aria-label={sfxPct > 0 ? 'Выключить эффекты' : 'Включить эффекты'}
            className="flex items-center gap-1.5 font-medium text-slate-200 hover:text-amber-300 transition-colors"
          >
            <Zap
              className={`h-3.5 w-3.5 ${
                sfxPct > 0 && !muted ? 'text-amber-300' : 'text-slate-500'
              }`}
            />
            <span>Эффекты (Звук)</span>
          </button>
          <span className="font-mono-num text-[11px] font-semibold text-amber-300">
            {sfxPct}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={sfxPct}
          onChange={handleSfxInput}
          onPointerUp={handleSfxPreview}
          onKeyUp={handleSfxPreview}
          aria-label="Громкость звуковых эффектов"
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-800 accent-amber-400"
        />
      </div>

      {/* Music theme selector */}
      {onChangeMusicTheme && (
        <div className={muted ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
          <div className="mb-1.5 text-[11px] font-medium text-slate-300">Стиль музыки</div>
          <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Стиль музыки">
            {MUSIC_THEME_OPTIONS.map((opt) => {
              const active = musicTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    onChangeMusicTheme(opt.id);
                    if (!muted) soundEngine.uiTab();
                  }}
                  className={`min-h-[38px] rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-teal-400/60 bg-teal-400/15 text-teal-200'
                      : 'border-slate-800 bg-slate-950/75 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Performance Mode Toggle (dead Haptics toggle removed per audit 10) */}
      {onTogglePerformanceMode && (
        <div className="border-t border-slate-800/80 pt-2.5">
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              onTogglePerformanceMode();
            }}
            className={`flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-[11px] font-semibold transition-colors whitespace-nowrap ${
              performanceMode === 'high_fps'
                ? 'border-amber-400/55 bg-amber-400/12 text-amber-200'
                : 'border-slate-800 bg-slate-950/75 text-slate-300'
            }`}
          >
            <Gauge className="h-3.5 w-3.5 shrink-0" />
            <span>
              Режим графики: {performanceMode === 'high_fps' ? '60 кадр/с+' : 'Баланс'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};
