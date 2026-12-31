import React, { useEffect, useRef, useState } from 'react';
import { Gauge, Music, Smartphone, Volume2, VolumeX, Zap } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { MusicThemeId } from '../types/game';
import {
  isScreenShakeEnabled,
  setScreenShakeEnabled,
  subscribeScreenShakeEnabled,
} from '../utils/screenShakeSettings';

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
  const [screenShake, setScreenShake] = useState<boolean>(() => isScreenShakeEnabled());

  useEffect(() => {
    return subscribeScreenShakeEnabled(setScreenShake);
  }, []);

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
      soundEngine.upgradePick();
    }
  };

  return (
    <div
      className={`obs-card rounded-2xl text-left ${
        compact ? 'p-3 space-y-3' : 'p-3.5 space-y-3.5'
      }`}
    >
      {/* Header row with master mute switch */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#C5D6EE]">
          Баланс аудио
        </span>
        <button
          type="button"
          onClick={onToggleMute}
          className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
            muted
              ? 'border-rose-400/50 bg-rose-950/50 text-rose-200 hover:bg-rose-950/70'
              : 'obs-btn-secondary !min-h-[40px] !text-[#38ECC8]'
          }`}
        >
          {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          <span>{muted ? 'Звук выкл.' : 'Звук вкл.'}</span>
        </button>
      </div>

      {/* Music volume slider */}
      <div className={muted ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
        <div className="mb-1 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleToggleMusicChannel}
            aria-label={musicPct > 0 ? 'Выключить музыку' : 'Включить музыку'}
            className="flex min-h-[40px] items-center gap-1.5 font-medium text-[#F8FBFF] hover:text-[#38ECC8] transition-colors"
          >
            <Music
              className={`h-3.5 w-3.5 ${
                musicPct > 0 && !muted ? 'text-[#38ECC8]' : 'text-[#8399BF]'
              }`}
            />
            <span>Музыка</span>
          </button>
          <span className="font-mono-num text-[11px] font-semibold text-[#38ECC8]">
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
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#081326] accent-teal-400"
        />
      </div>

      {/* SFX volume slider */}
      <div className={muted ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
        <div className="mb-1 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={handleToggleSfxChannel}
            aria-label={sfxPct > 0 ? 'Выключить эффекты' : 'Включить эффекты'}
            className="flex min-h-[40px] items-center gap-1.5 font-medium text-[#F8FBFF] hover:text-[#FAE897] transition-colors"
          >
            <Zap
              className={`h-3.5 w-3.5 ${
                sfxPct > 0 && !muted ? 'text-[#FAE897]' : 'text-[#8399BF]'
              }`}
            />
            <span>Эффекты (Звук)</span>
          </button>
          <span className="font-mono-num text-[11px] font-semibold text-[#FAE897]">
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
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[#081326] accent-amber-400"
        />
      </div>

      {/* Music theme selector */}
      {onChangeMusicTheme && (
        <div className={muted ? 'opacity-50 transition-opacity' : 'transition-opacity'}>
          <div className="mb-1.5 text-[11px] font-medium text-[#C5D6EE]">Стиль музыки</div>
          <div className="obs-rail grid grid-cols-3 gap-1 rounded-xl p-1" role="radiogroup" aria-label="Стиль музыки">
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
                  className={`min-h-[40px] rounded-lg px-1.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#E6F0FC] text-[#0E1B36] font-bold shadow-sm'
                      : 'text-[#C5D6EE] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Screen Shake Toggle + Performance Mode Toggle */}
      <div className="space-y-2 border-t border-[#E2EEFF]/12 pt-2.5">
        <button
          type="button"
          onClick={() => {
            soundEngine.uiClick();
            setScreenShakeEnabled(!screenShake);
          }}
          className={`obs-btn-secondary !min-h-[40px] flex w-full items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold whitespace-nowrap ${
            screenShake
              ? '!border-[#38ECC8]/50 !bg-[#38ECC8]/12 !text-[#9FFAE6]'
              : '!text-[#9CB2D4]'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          <span>Тряска экрана: {screenShake ? 'Вкл.' : 'Выкл.'}</span>
        </button>

        {onTogglePerformanceMode && (
          <button
            type="button"
            onClick={() => {
              soundEngine.uiClick();
              onTogglePerformanceMode();
            }}
            className={`obs-btn-secondary !min-h-[40px] flex w-full items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold whitespace-nowrap ${
              performanceMode === 'high_fps'
                ? '!border-[#FAE897]/55 !bg-[#FAE897]/14 !text-[#FAE897]'
                : ''
            }`}
          >
            <Gauge className="h-3.5 w-3.5 shrink-0" />
            <span>
              Режим графики: {performanceMode === 'high_fps' ? '60 кадр/с+' : 'Баланс'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
};
