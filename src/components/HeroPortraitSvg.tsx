import React, { useEffect, useRef } from 'react';
import { getBuiltHeroPosts, resolveSelectedSupportHero } from '../data/baseGridConfig';
import { drawCitadelHeroUnit } from '../render/baseBuildingsRenderer';
import { drawGuardianHeroUnit } from '../render/heroRenderer';
import { getHeroSpriteUrl } from '../render/heroSprites';
import { HeroSkinDef, PlayerProgress, SupportHeroKind, WeaponId } from '../types/game';

/**
 * Detailed 2.5D sci-fi exo-armor portrait for Base Defense & Support Heroes
 */
export const DefenseHeroPortraitSvg: React.FC<{
  kind: SupportHeroKind;
  size?: number;
  className?: string;
}> = ({ kind, size = 56, className = '' }) => {
  const accent = kind === 'titan' ? '#F59E0B' : kind === 'valkyrie' ? '#E879F9' : '#34D399';
  const spriteUrl = getHeroSpriteUrl(kind);

  if (spriteUrl) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderColor: `${accent}7A`,
        }}
        className={`shrink-0 rounded-xl border bg-[#080D1A] flex items-center justify-center overflow-hidden p-0.5 ${className}`}
      >
        <img
          src={spriteUrl}
          alt={kind}
          width={size}
          height={size}
          decoding="async"
          draggable={false}
          className="w-full h-full object-contain select-none"
        />
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 ${className}`}
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="12"
        fill="#080D1A"
        stroke={accent}
        strokeOpacity="0.48"
        strokeWidth="1.4"
      />
      {/* Tactical reticle backdrop */}
      <circle cx="32" cy="32" r="22" stroke={accent} strokeOpacity="0.18" strokeWidth="1" />
      <path d="M32 6 V12 M32 52 V58 M6 32 H12 M52 32 H58" stroke="#475569" strokeOpacity="0.5" strokeWidth="1" />

      {kind === 'titan' && (
        <g>
          {/* Ground shadow */}
          <ellipse cx="32" cy="41" rx="18" ry="8" fill="#020617" fillOpacity="0.7" />
          {/* Rear heat vents */}
          <rect x="23" y="40" width="18" height="10" rx="3" fill="#1E293B" stroke="#D97706" strokeWidth="1.2" />
          <rect x="25.5" y="48" width="4" height="3.5" rx="1" fill="#FB923C" />
          <rect x="34.5" y="48" width="4" height="3.5" rx="1" fill="#FB923C" />
          {/* Heavy torso */}
          <rect x="20" y="24" width="24" height="20" rx="5" fill="#451A03" stroke="#F59E0B" strokeWidth="1.5" />
          {/* Left arm + Curved Energy Shield */}
          <rect x="13" y="21" width="7" height="13" rx="2.5" fill="#78350F" stroke="#FBBF24" strokeWidth="1.1" />
          <path d="M11 24 C15 11, 29 10, 35 16" stroke="#38BDF8" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M13 24 C17 13, 28 12, 33 17" stroke="#E0F2FE" strokeWidth="1.2" strokeLinecap="round" />
          {/* Right arm + Heavy Plasma Cannon */}
          <rect x="44" y="21" width="7" height="13" rx="2.5" fill="#78350F" stroke="#FBBF24" strokeWidth="1.1" />
          <rect x="42" y="10" width="8" height="19" rx="2" fill="#1E293B" stroke="#94A3B8" strokeWidth="1" />
          <rect x="43.5" y="12" width="2" height="10" fill="#FB923C" />
          <rect x="46.5" y="12" width="2" height="10" fill="#FB923C" />
          <circle cx="46" cy="9.5" r="2.2" fill="#FED7AA" />
          {/* Broad layered shoulder pauldrons */}
          <rect x="14" y="26" width="10" height="13" rx="3" fill="#B45309" stroke="#FCD34D" strokeWidth="1.3" />
          <rect x="40" y="26" width="10" height="13" rx="3" fill="#B45309" stroke="#FCD34D" strokeWidth="1.3" />
          <rect x="16" y="29" width="6" height="2.4" fill="#FDE68A" />
          <rect x="42" y="29" width="6" height="2.4" fill="#FDE68A" />
          {/* Mech helmet & slit visor */}
          <circle cx="32" cy="27" r="7.5" fill="#1E293B" stroke="#F59E0B" strokeWidth="1.5" />
          <rect x="29.5" y="24" width="5" height="8" rx="1" fill="#78350F" />
          <rect x="26.5" y="21" width="11" height="3" rx="1" fill="#38BDF8" />
        </g>
      )}

      {kind === 'valkyrie' && (
        <g>
          <ellipse cx="32" cy="40" rx="15" ry="7" fill="#020617" fillOpacity="0.65" />
          {/* Laser sight */}
          <line x1="36" y1="5" x2="36" y2="16" stroke="#E879F9" strokeOpacity="0.6" strokeWidth="1.1" strokeDasharray="2 2" />
          {/* Wing stabilizers */}
          <polygon points="27,34 11,47 16,37 23,31" fill="#2E1065" stroke="#E879F9" strokeWidth="1.3" />
          <polygon points="37,34 53,47 48,37 41,31" fill="#2E1065" stroke="#E879F9" strokeWidth="1.3" />
          <circle cx="12.5" cy="45.5" r="1.8" fill="#F5D0FE" />
          <circle cx="51.5" cy="45.5" r="1.8" fill="#F5D0FE" />
          {/* Sleek exo-torso */}
          <polygon points="32,20 42,30 39,43 25,43 22,30" fill="#1E1B4B" stroke="#C084FC" strokeWidth="1.4" />
          {/* Arms holding long Sniper Railgun */}
          <rect x="22" y="20" width="5" height="10" rx="2" fill="#3B0764" stroke="#E879F9" strokeWidth="1.1" />
          <rect x="37" y="19" width="5" height="11" rx="2" fill="#3B0764" stroke="#E879F9" strokeWidth="1.1" />
          <rect x="33.5" y="8" width="5" height="22" rx="1.5" fill="#0F172A" stroke="#CBD5E1" strokeWidth="1" />
          <rect x="34.2" y="6" width="1.3" height="17" fill="#E2E8F0" />
          <rect x="36.8" y="6" width="1.3" height="17" fill="#E2E8F0" />
          <rect x="35.5" y="8" width="1.2" height="14" fill="#E879F9" />
          {/* Angled recon pauldrons */}
          <polygon points="23,25 16,31 19,37 25,33" fill="#4C1D95" stroke="#E879F9" strokeWidth="1.2" />
          <polygon points="41,25 48,31 45,37 39,33" fill="#4C1D95" stroke="#E879F9" strokeWidth="1.2" />
          {/* Sniper helmet + asymmetric optic visor */}
          <circle cx="32" cy="27" r="6.8" fill="#0F172A" stroke="#E879F9" strokeWidth="1.4" />
          <path d="M27 24 Q32 20 37 24" stroke="#F0ABFC" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="34.5" cy="22.8" r="1.7" fill="#FB7185" />
        </g>
      )}

      {kind === 'nova' && (
        <g>
          <ellipse cx="32" cy="41" rx="16" ry="7" fill="#020617" fillOpacity="0.65" />
          {/* Large twin-tank cryo/stasis backpack */}
          <rect x="21" y="34" width="22" height="15" rx="4" fill="#064E3B" stroke="#34D399" strokeWidth="1.3" />
          <rect x="23" y="37" width="6.5" height="9" rx="2.5" fill="#2DD4BF" />
          <rect x="34.5" y="37" width="6.5" height="9" rx="2.5" fill="#2DD4BF" />
          <circle cx="32" cy="41.5" r="2.8" fill="#022C22" stroke="#A7F3D0" strokeWidth="1.2" />
          {/* Tech exo-torso */}
          <rect x="22" y="24" width="20" height="15" rx="5" fill="#022C22" stroke="#34D399" strokeWidth="1.4" />
          {/* Arms + Stasis Emitter */}
          <rect x="18" y="19" width="5" height="11" rx="2" fill="#065F46" stroke="#6EE7B7" strokeWidth="1.1" />
          <rect x="41" y="18" width="5" height="12" rx="2" fill="#065F46" stroke="#6EE7B7" strokeWidth="1.1" />
          <rect x="36" y="11" width="6" height="14" rx="2" fill="#0F172A" stroke="#2DD4BF" strokeWidth="1.1" />
          <circle cx="39" cy="10" r="3.4" stroke="#99F6E4" strokeWidth="1.6" />
          <circle cx="39" cy="10" r="1.6" fill="#5EEAD4" />
          {/* Rounded tech pauldrons */}
          <circle cx="20.5" cy="28" r="4.5" fill="#047857" stroke="#6EE7B7" strokeWidth="1.2" />
          <circle cx="43.5" cy="28" r="4.5" fill="#047857" stroke="#6EE7B7" strokeWidth="1.2" />
          {/* Tech helmet + full turquoise visor */}
          <circle cx="32" cy="27" r="7.2" fill="#0F172A" stroke="#34D399" strokeWidth="1.4" />
          <path d="M26 26 A6 6 0 0 1 38 26 Z" fill="#2DD4BF" />
          <circle cx="30" cy="23.5" r="1.4" fill="#CCFBF1" />
          {/* Orbiting repair mini-drone */}
          <line x1="32" y1="27" x2="14" y2="15" stroke="#34D399" strokeOpacity="0.45" strokeWidth="1" />
          <polygon points="14,11 18,16 14,15 10,16" fill="#064E3B" stroke="#6EE7B7" strokeWidth="1.1" />
          <circle cx="14" cy="14.5" r="1.4" fill="#A7F3D0" />
        </g>
      )}
    </svg>
  );
};

/**
 * Live DPR-aware animated 2.5D Canvas preview for the Guardian (reflecting active skin & weapon)
 */
export const GuardianCanvasPreview: React.FC<{
  skin: HeroSkinDef;
  weaponId: WeaponId;
  size?: number;
  className?: string;
}> = ({ skin, weaponId, size = 84, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    let rafId = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      // Subtle holographic grid reticle
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(size / 2, 6);
      ctx.lineTo(size / 2, size - 6);
      ctx.moveTo(6, size / 2);
      ctx.lineTo(size - 6, size / 2);
      ctx.stroke();

      ctx.strokeStyle = `${skin.primaryColor}44`;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.39, 0, Math.PI * 2);
      ctx.stroke();

      drawGuardianHeroUnit(ctx, {
        skin,
        weaponId,
        x: size / 2,
        y: size / 2 + 7,
        scale: size / 70,
        time: t,
        barrelSpin: t * 5.5,
        tiltRad: Math.sin(t * 1.6) * 0.06,
        thrusterPower: 0.35 + Math.sin(t * 3.2) * 0.12,
        interceptPrimed: false,
      });

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [skin, weaponId, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-xl border border-slate-800 bg-[#080D1A] ${className}`}
    />
  );
};

/**
 * Live DPR-aware animated 2.5D Canvas preview for Citadel Heroes (Titan, Valkyrie, Nova)
 */
export const DefenseHeroCanvasPreview: React.FC<{
  kind: SupportHeroKind;
  size?: number;
  className?: string;
}> = ({ kind, size = 72, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const accent = kind === 'titan' ? '#F59E0B' : kind === 'valkyrie' ? '#E879F9' : '#34D399';
  const spriteUrl = getHeroSpriteUrl(kind);

  useEffect(() => {
    if (spriteUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);

    let rafId = 0;
    const start = performance.now();

    const renderFrame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(size / 2, 5);
      ctx.lineTo(size / 2, size - 5);
      ctx.moveTo(5, size / 2);
      ctx.lineTo(size - 5, size / 2);
      ctx.stroke();

      ctx.strokeStyle = `${accent}44`;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size * 0.39, 0, Math.PI * 2);
      ctx.stroke();

      drawCitadelHeroUnit(ctx, {
        kind,
        x: size / 2,
        y: size / 2 + 2,
        r: (kind === 'titan' ? 13 : 11.5) * (size / 64),
        angle: -Math.PI / 2 + Math.sin(t * 1.4) * 0.32,
        time: t,
        shieldHp: kind === 'titan' ? 1 : 0,
        showBadge: false,
      });

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [kind, accent, size, spriteUrl]);

  if (spriteUrl) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderColor: `${accent}66`,
        }}
        className={`shrink-0 rounded-xl border bg-[#080D1A] flex items-center justify-center overflow-hidden p-0.5 ${className}`}
      >
        <img
          src={spriteUrl}
          alt={kind}
          width={size}
          height={size}
          decoding="async"
          draggable={false}
          className="w-full h-full object-contain select-none"
        />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`shrink-0 rounded-xl border border-slate-800 bg-[#080D1A] ${className}`}
    />
  );
};

const SUPPORT_SHORT_EFFECT: Record<SupportHeroKind, string> = {
  titan: 'Щит + Стан',
  valkyrie: '4 крит-залпа',
  nova: '+7% ОЗ · Слом',
};

/**
 * Compact Companion Support Hero selector for pre-combat modals (Briefing, Endless, Deep Raid)
 */
export const SupportHeroSelector: React.FC<{
  progress: PlayerProgress;
  onSelectSupportHero?: (kind: SupportHeroKind | null) => void;
}> = ({ progress, onSelectSupportHero }) => {
  const builtPosts = getBuiltHeroPosts(progress.base);
  if (builtPosts.length === 0) return null;

  const activeKind = resolveSelectedSupportHero(progress)?.kind ?? null;

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/65 p-2.5">
      <div className="mb-1.5 flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-200">Поддержка напарника</span>
        <span className="font-mono-num text-[11px] text-amber-300">7с · 1/бой</span>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {builtPosts.map((post) => {
          const isSelected = post.kind === activeKind;
          return (
            <button
              key={post.kind}
              type="button"
              title={`${post.heroInfo.heroName} (Ур. ${post.item.level}): ${SUPPORT_SHORT_EFFECT[post.kind]}`}
              onClick={() => onSelectSupportHero?.(post.kind)}
              className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left transition-all ${
                isSelected
                  ? 'bg-slate-800/95 text-slate-100'
                  : 'border-slate-800 bg-slate-950/65 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
              style={isSelected ? { borderColor: `${post.def.accent}AA` } : undefined}
            >
              <DefenseHeroPortraitSvg kind={post.kind} size={24} />
              <div className="min-w-0 flex-1 leading-tight">
                <div
                  className="truncate text-[11px] font-bold"
                  style={{ color: isSelected ? post.def.accent : undefined }}
                >
                  {post.heroInfo.heroName}
                </div>
                <div className="font-mono-num text-[11px] text-slate-400">
                  Ур. {post.item.level}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
