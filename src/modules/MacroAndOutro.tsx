import React from 'react';
import {Img, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import type {
  BrandProfile,
  BrassBalanceScaleScene,
  DualCitySparkHudScene,
  EconomistLadder3DScene,
  FramelessFloorLaserScene,
  IvoryMagazineOutroScene,
  ThreeMaterialPillarsScene,
} from '../types/episode';
import {BrassBalanceScaleWidget, EconomistLadderChart3D} from '../components/DataVisuals';
import {
  EditorialHeadline,
  EditorialPill,
  FONT_BLACK,
  FONT_SANS,
  FONT_SERIF,
  FullBleedVisual,
  MATERIAL_STYLES,
  MaterialCard,
  PALETTE,
  SceneTransitionRig,
  clamp01,
  easeInOutCubic,
  easeOutQuart,
  lerp,
  resolveToneColor,
} from '../components/DesignSystem';

/** 15. 全幅无遮挡双城/双轨分屏 + 底角紧致宝石感曲线 HUD（仅 248px 高，让 70%+ 实景充分呼吸） */
export const RenderDualCitySparkHud: React.FC<{scene: DualCitySparkHudScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  const leftP = easeOutQuart(clamp01((frame - props.leftHud.at) / 28));
  const rightP = easeOutQuart(clamp01((frame - props.rightHud.at) / 28));
  const upPath = 'M 16 122 C 160 116, 260 90, 390 68 C 495 50, 575 34, 638 22';
  const downPath = 'M 16 26 C 170 36, 275 68, 405 94 C 505 112, 575 124, 638 132';

  const leftLine = props.leftHud.direction === 'up' ? upPath : downPath;
  const rightLine = props.rightHud.direction === 'up' ? upPath : downPath;

  return (
    <SceneTransitionRig startFrame={startFrame} endFrame={endFrame} inTransition={scene.inTransition} outTransition={scene.outTransition} impacts={scene.impacts}>
      <div style={{position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: '1fr 1fr', overflow: 'hidden'}}>
        <div style={{position: 'relative', overflow: 'hidden', borderRight: '3px solid rgba(248,212,134,0.52)'}}>
          <FullBleedVisual backdrop={props.leftBackdrop} startFrame={startFrame} endFrame={endFrame} />
        </div>
        <div style={{position: 'relative', overflow: 'hidden'}}>
          <FullBleedVisual backdrop={props.rightBackdrop} startFrame={startFrame} endFrame={endFrame} />
        </div>
      </div>

      {/* Left Top Header */}
      <div style={{position: 'absolute', left: 96, top: 118, zIndex: 38}}>
        <div style={{fontFamily: FONT_SERIF, fontSize: 60, color: PALETTE.white, textShadow: '0 4px 16px rgba(0,0,0,0.72)'}}>{props.leftTitle}</div>
        <div style={{display: 'flex', gap: 14, marginTop: 14}}>
          {props.leftPills.map((p, i) => (
            <EditorialPill
              key={i}
              frame={frame}
              at={p.at}
              outAt={endFrame - 10}
              surface={p.surface}
              icon={p.icon}
              label={p.label}
              accent={p.surface === 'jade' ? PALETTE.jadeBright : PALETTE.goldBright}
              fontSize={27}
            />
          ))}
        </div>
      </div>

      {/* Right Top Header */}
      {frame >= props.rightAt && (
        <div style={{position: 'absolute', right: 96, top: 118, textAlign: 'right', zIndex: 38}}>
          <div style={{fontFamily: FONT_SERIF, fontSize: 56, color: PALETTE.vermilionSoft, textShadow: '0 4px 16px rgba(0,0,0,0.72)'}}>{props.rightTitle}</div>
          <div style={{display: 'flex', justifyContent: 'flex-end', gap: 14, marginTop: 14}}>
            {props.rightPills.map((p, i) => (
              <EditorialPill
                key={i}
                frame={frame}
                at={p.at}
                outAt={endFrame - 10}
                surface={p.surface}
                icon={p.icon}
                label={p.label}
                accent={PALETTE.vermilionBright}
                fontSize={27}
              />
            ))}
          </div>
        </div>
      )}

      {/* Center Warm Ivory Divider Badge */}
      {frame >= props.centerBadge.at && (
        <div style={{position: 'absolute', left: '50%', top: '52%', transform: 'translate(-50%, -50%)', zIndex: 42}}>
          <MaterialCard frame={frame} at={props.centerBadge.at} outAt={endFrame - 10} surface="ivory" style={{padding: '16px 38px', borderRadius: 999, border: '2.5px solid #D9B05B'}}>
            <span style={{fontFamily: FONT_BLACK, fontSize: 34, color: PALETTE.ink}}>{props.centerBadge.label}</span>
          </MaterialCard>
        </div>
      )}

      {/* Compact Bottom-Left Jade Spark HUD */}
      <MaterialCard
        frame={frame}
        at={props.leftHud.at}
        outAt={endFrame - 10}
        surface="jade"
        style={{position: 'absolute', left: 96, bottom: 122, width: 720, height: 248, padding: '22px 28px', zIndex: 36}}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontFamily: FONT_BLACK, fontSize: 30, color: PALETTE.white}}>{props.leftHud.title}</span>
          <span style={{fontFamily: FONT_BLACK, fontSize: 26, color: PALETTE.jadeBright}}>{props.leftHud.trendLabel}</span>
        </div>
        <svg width={664} height={154} viewBox="0 0 664 154" style={{marginTop: 8}}>
          <defs>
            <linearGradient id="xt65-sparkL" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34D399" stopOpacity={0.38} />
              <stop offset="100%" stopColor="#34D399" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <path d={`${leftLine} L 638 144 L 16 144 Z`} fill="url(#xt65-sparkL)" opacity={leftP} />
          <path d={leftLine} fill="none" stroke="#5EEAD4" strokeWidth={6} strokeLinecap="round" strokeDasharray={720} strokeDashoffset={720 * (1 - leftP)} />
          {leftP > 0.7 && <circle cx={638} cy={props.leftHud.direction === 'up' ? 22 : 132} r={9} fill="#5EEAD4" stroke="#FFF" strokeWidth={3} />}
        </svg>
      </MaterialCard>

      {/* Compact Bottom-Right Vermilion Spark HUD */}
      {frame >= props.rightHud.at && (
        <MaterialCard
          frame={frame}
          at={props.rightHud.at}
          outAt={endFrame - 10}
          surface="vermilion"
          style={{position: 'absolute', right: 96, bottom: 122, width: 720, height: 248, padding: '22px 28px', zIndex: 36}}
        >
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
            <span style={{fontFamily: FONT_BLACK, fontSize: 30, color: PALETTE.white}}>{props.rightHud.title}</span>
            <span style={{fontFamily: FONT_BLACK, fontSize: 26, color: PALETTE.vermilionBright}}>{props.rightHud.trendLabel}</span>
          </div>
          <svg width={664} height={154} viewBox="0 0 664 154" style={{marginTop: 8}}>
            <defs>
              <linearGradient id="xt65-sparkR" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F26457" stopOpacity={0.34} />
                <stop offset="100%" stopColor="#F26457" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <path d={`${rightLine} L 638 146 L 16 146 Z`} fill="url(#xt65-sparkR)" opacity={rightP} />
            <path d={rightLine} fill="none" stroke="#F26457" strokeWidth={6} strokeLinecap="round" strokeDasharray={720} strokeDashoffset={720 * (1 - rightP)} />
            {rightP > 0.7 && <circle cx={638} cy={props.rightHud.direction === 'up' ? 22 : 132} r={9} fill="#F26457" stroke="#FFF" strokeWidth={3} />}
          </svg>
        </MaterialCard>
      )}
    </SceneTransitionRig>
  );
};

/** 16. 实景直叠无框金色着陆轨迹 + 全宽翡翠激光底线横梁（矢量盾牌，无模糊 Emoji） */
export const RenderFramelessFloorLaser: React.FC<{scene: FramelessFloorLaserScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  const shieldP = easeOutQuart(clamp01((frame - startFrame) / 14));
  const curveP = easeOutQuart(clamp01((frame - props.curveAt) / 34));
  const ceilP = easeOutQuart(clamp01((frame - props.ceilingAt) / 16));

  return (
    <SceneTransitionRig startFrame={startFrame} endFrame={endFrame} inTransition={scene.inTransition} outTransition={scene.outTransition} impacts={scene.impacts}>
      <FullBleedVisual backdrop={scene.backdrop} startFrame={startFrame} endFrame={endFrame} />
      <EditorialHeadline
        frame={frame}
        at={startFrame + 2}
        outAt={endFrame - 10}
        kicker={props.kicker}
        title={props.title}
        accentWord={props.accentWord}
        accentColor={PALETTE.jadeBright}
        x={110}
        y={108}
      />

      {frame >= props.ceilingAt && (
        <div style={{position: 'absolute', right: 110, top: 288, zIndex: 38}}>
          <EditorialPill
            frame={frame}
            at={props.ceilingAt}
            outAt={endFrame - 10}
            surface="vermilion"
            icon="✕"
            label={props.ceilingPill}
            accent={PALETTE.goldBright}
            fontSize={32}
          />
        </div>
      )}

      <svg
        width={1920}
        height={440}
        viewBox="0 0 1920 440"
        style={{position: 'absolute', left: 0, top: 500, opacity: shieldP * (1 - clamp01((frame - (endFrame - 10)) / 10)), zIndex: 36, pointerEvents: 'none'}}
      >
        {ceilP > 0 && (
          <line x1={110} y1={22} x2={1810} y2={22} stroke="rgba(242,100,87,0.72)" strokeWidth={3.5} strokeDasharray="16 12" opacity={ceilP} />
        )}
        <path
          d="M 120 110 C 420 124, 650 264, 980 282 C 1260 294, 1520 282, 1780 280"
          fill="none"
          stroke={PALETTE.goldBright}
          strokeWidth={9}
          strokeLinecap="round"
          strokeDasharray={1800}
          strokeDashoffset={1800 * (1 - curveP)}
        />
        {curveP > 0.65 && (
          <g opacity={clamp01((curveP - 0.65) / 0.35)}>
            <circle cx={1780} cy={280} r={14} fill={PALETTE.goldBright} stroke="#FFF" strokeWidth={4} />
            <rect x={1440} y={198} width={316} height={58} rx={14} fill="rgba(24,20,16,0.86)" stroke={PALETTE.goldBright} strokeWidth={2} />
            <text x={1598} y={238} textAnchor="middle" fill={PALETTE.goldBright} fontFamily={FONT_BLACK} fontSize={30}>
              {props.landingPill}
            </text>
          </g>
        )}

        <rect x={110} y={306} width={1700} height={14} rx={7} fill="#34D399" />
        <rect x={110} y={320} width={1700} height={86} rx={16} fill="rgba(14,44,36,0.90)" stroke="#34D399" strokeWidth={2} />
        <g transform="translate(534, 344)">
          <path
            d="M 18 2 L 34 8 L 34 20 C 34 29 27 36 18 39 C 9 36 2 29 2 20 L 2 8 Z"
            fill="rgba(52,211,153,0.22)"
            stroke="#34D399"
            strokeWidth={2.8}
            strokeLinejoin="round"
          />
          <path d="M 11 20 L 16 25 L 26 14" fill="none" stroke={PALETTE.goldBright} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x={984} y={376} textAnchor="middle" fill="#BFF2DF" fontFamily={FONT_BLACK} fontSize={36}>
          {props.floorLabel}
        </text>
      </svg>
    </SceneTransitionRig>
  );
};

/** 17. 《经济学人》风暖象牙纸卡 3D 阶梯柱状图 */
export const RenderEconomistLadder3D: React.FC<{scene: EconomistLadder3DScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  return (
    <SceneTransitionRig startFrame={startFrame} endFrame={endFrame} inTransition={scene.inTransition} outTransition={scene.outTransition} impacts={scene.impacts}>
      <FullBleedVisual backdrop={scene.backdrop} startFrame={startFrame} endFrame={endFrame} />
      <EditorialHeadline
        frame={frame}
        at={startFrame + 2}
        outAt={endFrame - 10}
        title={props.title}
        accentWord={props.accentWord}
        accentColor={resolveToneColor(props.accentTone ?? 'vermilion')}
        x={110}
        y={104}
        fontSize={62}
      />
      <EconomistLadderChart3D frame={frame} startAt={startFrame + 4} outAt={endFrame - 10} config={props} />
    </SceneTransitionRig>
  );
};

/** 18. 无框拉丝黄铜物理倾斜平衡天平 */
export const RenderBrassBalanceScale: React.FC<{scene: BrassBalanceScaleScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  return (
    <SceneTransitionRig startFrame={startFrame} endFrame={endFrame} inTransition={scene.inTransition} outTransition={scene.outTransition} impacts={scene.impacts}>
      <FullBleedVisual backdrop={scene.backdrop} startFrame={startFrame} endFrame={endFrame} />
      <EditorialHeadline
        frame={frame}
        at={startFrame + 2}
        outAt={endFrame - 10}
        kicker={props.kicker}
        title={props.title}
        accentWord={props.accentWord}
        accentColor={PALETTE.goldBright}
        x={110}
        y={104}
      />

      {props.topPills && props.topPills.length > 0 && (
        <div style={{position: 'absolute', left: 110, top: 264, display: 'flex', gap: 14, zIndex: 36}}>
          {props.topPills.map((p, i) => (
            <EditorialPill
              key={i}
              frame={frame}
              at={p.at}
              outAt={endFrame - 10}
              surface={p.surface}
              label={p.label}
              accent={p.surface === 'vermilion' ? PALETTE.vermilionBright : PALETTE.goldBright}
              fontSize={28}
            />
          ))}
        </div>
      )}

      {props.warningPill && frame >= props.warningPill.at && (
        <div
          style={{
            position: 'absolute',
            left: 180,
            top: 366,
            padding: '15px 30px',
            borderRadius: 14,
            background: 'rgba(130, 26, 20, 0.90)',
            border: '2px solid #F26457',
            fontFamily: FONT_BLACK,
            fontSize: 32,
            color: '#FFE8E5',
            zIndex: 42,
            opacity: easeOutQuart(clamp01((frame - props.warningPill.at) / 14)),
          }}
        >
          ✕ {props.warningPill.label}
        </div>
      )}

      <BrassBalanceScaleWidget frame={frame} startAt={startFrame + 6} outAt={endFrame - 10} config={props} />
    </SceneTransitionRig>
  );
};

/** 19. 三材质（象牙 + 古铜 + 翡翠）承重柱托起暖象牙横梁 */
export const RenderThreeMaterialPillars: React.FC<{scene: ThreeMaterialPillarsScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  const defaultSurfaces: Array<'ivory' | 'bronze' | 'jade'> = ['ivory', 'bronze', 'jade'];

  return (
    <SceneTransitionRig startFrame={startFrame} endFrame={endFrame} inTransition={scene.inTransition} outTransition={scene.outTransition} impacts={scene.impacts}>
      <FullBleedVisual backdrop={scene.backdrop} startFrame={startFrame} endFrame={endFrame} />
      <EditorialHeadline
        frame={frame}
        at={startFrame + 2}
        outAt={endFrame - 10}
        kicker={props.kicker}
        title={props.title}
        accentWord={props.accentWord}
        accentColor={PALETTE.goldBright}
        x={110}
        y={104}
      />

      {props.topRightPills && props.topRightPills.length > 0 && (
        <div style={{position: 'absolute', right: 110, top: 142, display: 'flex', gap: 16, zIndex: 36}}>
          {props.topRightPills.map((p, i) => (
            <EditorialPill
              key={i}
              frame={frame}
              at={p.at}
              outAt={endFrame - 10}
              surface={p.surface}
              icon={p.icon ?? '★'}
              label={p.label}
              accent={p.surface === 'jade' ? PALETTE.jadeBright : PALETTE.goldBright}
              fontSize={29}
            />
          ))}
        </div>
      )}

      {/* Top Warm Champagne Ivory Beam */}
      <MaterialCard
        frame={frame}
        at={props.beamAt}
        outAt={endFrame - 10}
        surface="ivory"
        style={{
          position: 'absolute',
          left: 110,
          top: 438,
          width: 1700,
          height: 118,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: '2.5px solid #D9B05B',
          zIndex: 37,
        }}
      >
        <span style={{fontFamily: FONT_SERIF, fontSize: 56, color: PALETTE.ink, letterSpacing: '0.06em'}}>{props.beamTitle}</span>
      </MaterialCard>

      {/* 3 Contrasting Material Load-Bearing Pillars */}
      <div style={{position: 'absolute', left: 110, top: 594, width: 1700, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 32, zIndex: 36}}>
        {props.pillars.map((p, idx) => {
          const surface = p.surface ?? defaultSurfaces[idx];
          const mat = MATERIAL_STYLES[surface];
          const numColor = surface === 'jade' ? PALETTE.jadeBright : PALETTE.gold;
          return (
            <MaterialCard key={p.num} frame={frame} at={p.at} outAt={endFrame - 10} surface={surface} style={{height: 304, padding: '40px 28px', textAlign: 'center'}}>
              <div style={{fontFamily: FONT_BLACK, fontSize: 32, color: numColor}}>{p.num}</div>
              <div style={{fontFamily: FONT_BLACK, fontSize: 48, color: mat.textMain, marginTop: 18}}>{p.title}</div>
              <div style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 25, color: mat.isLight ? PALETTE.teal : mat.textSub, marginTop: 14}}>{p.sub}</div>
            </MaterialCard>
          );
        })}
      </div>
    </SceneTransitionRig>
  );
};

/** 20. 暖象牙杂志落版片尾（可选 3D 角色画框 + 预告卡 + 模拟鼠标点击关注交互） */
export const RenderIvoryMagazineOutro: React.FC<{scene: IvoryMagazineOutroScene; brand: BrandProfile}> = ({scene, brand}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {startFrame, endFrame, props} = scene;

  const mascotSrc = props.mascotSrc ?? brand.mascotSrc;
  const mascotBadge = props.mascotBadge ?? brand.mascotBadge ?? (brand.name ? `${brand.name} · 科普解读` : '');

  const mascotIn = spring({frame: Math.max(0, frame - startFrame - 6), fps, config: {damping: 13, stiffness: 155, mass: 0.85}});
  const floatY = Math.sin((frame - startFrame) * 0.08) * 6;

  const cursorStart = props.ctaButton.clickAt - 28;
  const cursorP = easeInOutCubic(clamp01((frame - cursorStart) / 28));
  const clicked = frame >= props.ctaButton.clickAt;
  const clickBump = clicked ? spring({frame: frame - props.ctaButton.clickAt, fps, config: {damping: 10, stiffness: 240, mass: 0.6}}) : 0;

  return (
    <SceneTransitionRig startFrame={startFrame} endFrame={endFrame} inTransition={scene.inTransition} outTransition={scene.outTransition} impacts={scene.impacts}>
      <FullBleedVisual
        backdrop={scene.backdrop ?? {src: 'ambient:lightIvory', kind: 'image', scrim: 'lightOutro'}}
        startFrame={startFrame}
        endFrame={endFrame}
      />

      <EditorialHeadline
        frame={frame}
        at={startFrame + 3}
        kicker={props.kicker}
        title={props.title}
        accentWord={props.accentWord}
        accentColor={PALETTE.vermilion}
        x={110}
        y={94}
        fontSize={64}
        serif
        darkInk
      />

      {/* Left Warm Ivory Preview Card */}
      <MaterialCard
        frame={frame}
        at={props.previewCard.at}
        surface="ivory"
        style={{position: 'absolute', left: 110, top: 368, width: 1040, padding: '32px 38px', zIndex: 36}}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center'}}>
          <span style={{fontFamily: FONT_BLACK, fontSize: 34, color: PALETTE.ink}}>{props.previewCard.title}</span>
          <span
            style={{
              padding: '6px 18px',
              borderRadius: 999,
              background: 'rgba(209,67,52,0.12)',
              border: '1px solid rgba(209,67,52,0.38)',
              fontFamily: FONT_BLACK,
              fontSize: 22,
              color: PALETTE.vermilion,
            }}
          >
            • {props.previewCard.badge}
          </span>
        </div>
        <div style={{display: 'flex', flexWrap: 'wrap', gap: 18, marginTop: 22}}>
          {props.previewCard.items.map((it, idx) => (
            <EditorialPill
              key={idx}
              frame={frame}
              at={props.previewCard.at + 6 + idx * 8}
              surface={it.surface}
              icon="✓"
              label={it.label}
              accent={it.surface === 'jade' ? PALETTE.jadeBright : PALETTE.goldBright}
              fontSize={26}
            />
          ))}
        </div>
      </MaterialCard>

      {/* Interactive CTA Button + Secondary Pill */}
      <div style={{position: 'absolute', left: 110, top: 662, display: 'flex', alignItems: 'center', gap: 24, zIndex: 40}}>
        {frame >= props.ctaButton.at && (
          <div
            style={{
              padding: '19px 44px',
              borderRadius: 999,
              background: clicked ? 'linear-gradient(135deg, #1F9D78, #127457)' : 'linear-gradient(135deg, #D14334, #9E2419)',
              border: '2px solid rgba(255,255,255,0.72)',
              boxShadow: clicked ? '0 14px 36px rgba(31,157,120,0.34)' : '0 14px 36px rgba(209,67,52,0.34)',
              fontFamily: FONT_BLACK,
              fontSize: 34,
              color: PALETTE.white,
              transform: clicked ? `scale(${lerp(0.92, 1.0, clickBump).toFixed(4)})` : undefined,
              whiteSpace: 'nowrap',
            }}
          >
            {clicked ? props.ctaButton.afterLabel : props.ctaButton.beforeLabel}
          </div>
        )}
        {props.ctaButton.secondaryPill && (
          <EditorialPill
            frame={frame}
            at={props.ctaButton.at + 12}
            surface="ivory"
            label={props.ctaButton.secondaryPill}
            accent={PALETTE.amber}
            fontSize={27}
          />
        )}
      </div>

      {/* Simulated Cursor sweeping in to click CTA */}
      {frame >= cursorStart && frame < props.ctaButton.clickAt + 28 && (
        <svg
          width={42}
          height={42}
          viewBox="0 0 42 42"
          style={{
            position: 'absolute',
            left: lerp(540, 315, cursorP),
            top: lerp(790, 704, cursorP),
            zIndex: 52,
            opacity: 1 - clamp01((frame - (props.ctaButton.clickAt + 14)) / 14),
            filter: 'drop-shadow(0 6px 12px rgba(0,0,0,0.32))',
            pointerEvents: 'none',
          }}
        >
          <path d="M 6 4 L 34 20 L 20 23 L 15 36 Z" fill="#181614" stroke="#FFFDF8" strokeWidth={2.5} strokeLinejoin="round" />
        </svg>
      )}

      {/* Brand Signature Baseline */}
      {brand.name && (
        <div
          style={{
            position: 'absolute',
            left: 110,
            top: 842,
            width: 1040,
            paddingTop: 18,
            borderTop: '1.5px solid rgba(24,22,20,0.16)',
            display: 'flex',
            alignItems: 'baseline',
            gap: 24,
            zIndex: 36,
          }}
        >
          <span style={{fontFamily: FONT_SERIF, fontSize: 52, color: PALETTE.ink}}>{brand.name}</span>
          {brand.tagline && (
            <span style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 27, color: PALETTE.inkSoft}}>{brand.tagline}</span>
          )}
        </div>
      )}

      {/* Right Column: Optional 3D Mascot Sunlit Ivory Frame OR Clean Editorial Quote Card */}
      {mascotSrc ? (
        <div
          style={{
            position: 'absolute',
            right: 120,
            top: 155,
            width: 530,
            height: 745,
            zIndex: 38,
            opacity: clamp01(mascotIn),
            transform: `translate3d(0, ${(lerp(36, 0, mascotIn) + floatY).toFixed(1)}px, 0)`,
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: 34,
              right: 34,
              top: 56,
              bottom: 84,
              borderRadius: 34,
              background: 'linear-gradient(160deg, rgba(255,253,248,0.92), rgba(243,235,220,0.88))',
              border: '2px solid rgba(196,154,68,0.58)',
              boxShadow: '0 24px 56px rgba(24,18,10,0.14)',
            }}
          />
          <Img
            src={staticFile(mascotSrc)}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: '100%',
              height: '92%',
              objectFit: 'contain',
              filter: 'drop-shadow(0 18px 34px rgba(24,18,10,0.20))',
            }}
          />
          {mascotBadge && (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                bottom: 18,
                transform: 'translateX(-50%)',
                padding: '12px 34px',
                borderRadius: 999,
                background: PALETTE.ink,
                border: '2px solid #E5B454',
                fontFamily: FONT_BLACK,
                fontSize: 28,
                color: PALETTE.goldBright,
                whiteSpace: 'nowrap',
                boxShadow: '0 14px 32px rgba(24,18,10,0.26)',
              }}
            >
              {mascotBadge}
            </div>
          )}
        </div>
      ) : (
        <MaterialCard
          frame={frame}
          at={startFrame + 8}
          surface="bronze"
          style={{
            position: 'absolute',
            right: 110,
            top: 220,
            width: 560,
            height: 620,
            padding: '48px 44px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            zIndex: 38,
          }}
        >
          <div style={{fontFamily: FONT_BLACK, fontSize: 24, color: PALETTE.goldBright, letterSpacing: '0.14em'}}>
            {props.fallbackRightCard?.eyebrow ?? 'KEY TAKEAWAY'}
          </div>
          <div style={{fontFamily: FONT_SERIF, fontSize: 52, color: PALETTE.white, lineHeight: 1.32, marginTop: 22}}>
            {props.fallbackRightCard?.quote ?? '看清真实信号 做出理性决策'}
          </div>
          <div style={{width: 110, height: 3.5, background: PALETTE.goldBright, marginTop: 28}} />
          <div style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 26, color: '#E5CFA3', marginTop: 22, lineHeight: 1.5}}>
            {props.fallbackRightCard?.sub ?? '后续关键政策与数据变化 持续为您拆解'}
          </div>
        </MaterialCard>
      )}
    </SceneTransitionRig>
  );
};
