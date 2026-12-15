import React from 'react';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import type {
  ArchiveDiffScene,
  BrandProfile,
  HostMagazineCardScene,
  KineticStatementScene,
  MaterialBannersScene,
  NewsprintCommuniqueScene,
  OpeningHookScene,
  PrismForkRibbonsScene,
} from '../types/episode';
import {
  EditorialHeadline,
  EditorialPill,
  EditorialStamp,
  FONT_BLACK,
  FONT_SANS,
  FONT_SERIF,
  FullBleedVisual,
  MATERIAL_STYLES,
  MaterialCard,
  PALETTE,
  SceneTransitionRig,
  clamp01,
  easeOutCubic,
  easeOutQuart,
  lerp,
  resolveToneColor,
} from '../components/DesignSystem';

/** 01. 开场 3 拍快闪钩子 + 声波脉冲 + 主题砸落 */
export const RenderOpeningHook: React.FC<{scene: OpeningHookScene; brand: BrandProfile}> = ({scene, brand}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {startFrame, endFrame, props} = scene;
  const heroAt = props.heroSlam.at;
  const heroIn = frame >= heroAt;
  const heroPop = heroIn ? spring({frame: frame - heroAt, fps, config: {damping: 12, stiffness: 205, mass: 0.72}}) : 0;
  const heroSweep = clamp01((frame - heroAt - 4) / 26);

  const badge = props.topBadge ?? brand.openingBadge;

  const renderAccentTitle = (title: string, accentWord?: string) => {
    if (!accentWord || !title.includes(accentWord)) return title;
    const parts = title.split(accentWord);
    return (
      <>
        {parts[0]}
        <span style={{color: PALETTE.goldBright}}>{accentWord}</span>
        {parts.slice(1).join(accentWord)}
      </>
    );
  };

  return (
    <SceneTransitionRig
      startFrame={startFrame}
      endFrame={endFrame}
      inTransition={scene.inTransition}
      outTransition={scene.outTransition}
      impacts={scene.impacts}
    >
      <FullBleedVisual backdrop={scene.backdrop} startFrame={startFrame} endFrame={endFrame} />

      {/* Cinema viewfinder gold corner ticks */}
      <svg width={1920} height={1080} viewBox="0 0 1920 1080" style={{position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 20}}>
        <g stroke="rgba(248,212,134,0.48)" strokeWidth={2.5} fill="none">
          <path d="M 48 88 L 48 48 L 88 48" />
          <path d="M 1832 48 L 1872 48 L 1872 88" />
          <path d="M 48 992 L 48 1032 L 88 1032" />
          <path d="M 1832 1032 L 1872 1032 L 1872 992" />
        </g>
      </svg>

      {badge && (
        <div style={{position: 'absolute', top: 38, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 32, opacity: clamp01((frame - startFrame) / 10)}}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              padding: '7px 22px',
              borderRadius: 999,
              background: 'rgba(20, 17, 14, 0.72)',
              border: '1px solid rgba(248, 212, 134, 0.42)',
              backdropFilter: 'blur(18px)',
              fontFamily: FONT_SANS,
              fontWeight: 700,
              fontSize: 22,
              color: PALETTE.goldBright,
              letterSpacing: '0.10em',
            }}
          >
            <span style={{width: 8, height: 8, borderRadius: '50%', background: PALETTE.goldBright}} />
            {badge}
          </div>
        </div>
      )}

      {/* 3-beat rapid opening pills (disappear cleanly right before hero slam) */}
      {frame < heroAt + 4 && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 390,
            display: 'flex',
            justifyContent: 'center',
            gap: 24,
            zIndex: 36,
            opacity: 1 - clamp01((frame - (heroAt - 10)) / 10),
          }}
        >
          {props.beats.map((b, idx) => (
            <EditorialPill
              key={idx}
              frame={frame}
              at={b.at}
              outAt={heroAt - 10}
              surface={b.surface}
              label={b.label}
              accent={resolveToneColor(b.tone ?? 'gold')}
              fontSize={34}
            />
          ))}
        </div>
      )}

      {/* Pulse callout pill (e.g. "一定要听完") */}
      {props.pulsePill && frame >= props.pulsePill.at && frame < (props.pulsePill.outAt ?? heroAt) + 8 && (
        <div style={{position: 'absolute', left: 0, right: 0, top: 510, display: 'flex', justifyContent: 'center', zIndex: 38}}>
          <EditorialPill
            frame={frame}
            at={props.pulsePill.at}
            outAt={props.pulsePill.outAt ?? heroAt - 4}
            surface={props.pulsePill.surface ?? 'vermilion'}
            icon="◉"
            label={props.pulsePill.label}
            accent={PALETTE.goldBright}
            fontSize={36}
          />
        </div>
      )}

      {/* Hero Title Impact Slam + Champagne Light Sweep */}
      {heroIn && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 345,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            zIndex: 42,
            opacity: Math.min(1, heroPop * 1.4),
            transform: frame - heroAt > 24 ? undefined : `scale(${lerp(1.36, 1, heroPop).toFixed(4)})`,
          }}
        >
          <div
            style={{
              padding: '8px 26px',
              borderRadius: 999,
              background: 'rgba(246, 241, 231, 0.94)',
              border: '2px solid #C99A44',
              fontFamily: FONT_BLACK,
              fontSize: 28,
              color: PALETTE.ink,
              letterSpacing: '0.08em',
              marginBottom: 18,
              boxShadow: '0 12px 30px rgba(0,0,0,0.40)',
            }}
          >
            {props.heroSlam.kicker}
          </div>
          <div
            style={{
              fontFamily: FONT_SERIF,
              fontSize: 96,
              color: PALETTE.white,
              letterSpacing: '0.04em',
              lineHeight: 1.08,
              textShadow: '0 8px 28px rgba(0,0,0,0.72)',
              whiteSpace: 'nowrap',
            }}
          >
            {renderAccentTitle(props.heroSlam.title, props.heroSlam.accentWord)}
          </div>
          <div
            style={{
              marginTop: 18,
              width: Math.round(easeOutQuart(clamp01((frame - heroAt - 2) / 18)) * 520),
              height: 4,
              borderRadius: 2,
              background: 'linear-gradient(90deg, transparent, #F8D486, transparent)',
            }}
          />
          {props.heroSlam.subPill && (
            <div style={{marginTop: 22}}>
              <EditorialPill frame={frame} at={heroAt + 8} surface="bronze" label={props.heroSlam.subPill} accent={PALETTE.goldBright} fontSize={30} />
            </div>
          )}
          {heroSweep > 0 && heroSweep < 1 && (
            <div
              style={{
                position: 'absolute',
                top: -20,
                left: `${lerp(10, 90, heroSweep)}%`,
                width: 90,
                height: 240,
                background: 'linear-gradient(90deg, transparent, rgba(255,244,214,0.42), transparent)',
                transform: 'skewX(-18deg)',
                pointerEvents: 'none',
              }}
            />
          )}
        </div>
      )}
    </SceneTransitionRig>
  );
};

/** 02. 暖象牙报刊通稿卡 + 朱砂印章重击 */
export const RenderNewsprintCommunique: React.FC<{scene: NewsprintCommuniqueScene}> = ({scene}) => {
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
        y={112}
      />
      <MaterialCard
        frame={frame}
        at={props.cardAt}
        outAt={endFrame - 10}
        surface="ivory"
        style={{position: 'absolute', left: 310, top: 318, width: 1300, padding: '42px 52px', zIndex: 34}}
      >
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid rgba(24,22,20,0.14)', paddingBottom: 16}}>
          <span style={{fontFamily: FONT_BLACK, fontSize: 24, color: PALETTE.vermilion, letterSpacing: '0.10em'}}>{props.headerTag}</span>
          <span style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 22, color: PALETTE.inkSoft}}>摘要节选</span>
        </div>
        <div style={{fontFamily: FONT_SERIF, fontSize: 52, color: PALETTE.ink, marginTop: 22, lineHeight: 1.24}}>{props.headline}</div>
        <div style={{display: 'flex', flexDirection: 'column', gap: 14, marginTop: 24}}>
          {props.bodyLines.map((line, i) => (
            <div key={i} style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 28, color: PALETTE.inkSoft, lineHeight: 1.4}}>
              • {line}
            </div>
          ))}
        </div>
      </MaterialCard>
      <EditorialStamp
        frame={frame}
        at={props.stamp.at}
        outAt={endFrame - 10}
        x={1360}
        y={565}
        text={props.stamp.text}
        subtext={props.stamp.subtext}
        variant={props.stamp.variant ?? 'vermilion'}
        icon={props.stamp.icon ?? 'warn'}
        size="lg"
        tiltDeg={-6}
      />
    </SceneTransitionRig>
  );
};

/** 03. 双页暖象牙档案逐字激光对照 + 倾斜蜡印 */
export const RenderArchiveDiff: React.FC<{scene: ArchiveDiffScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  const scanP = clamp01((frame - props.scanAt) / 28);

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
        fontSize={62}
      />

      <div style={{position: 'absolute', left: 110, top: 282, width: 1700, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 46, zIndex: 35}}>
        {/* Left Historical Ivory Sheet */}
        <MaterialCard frame={frame} at={props.leftSheet.at} outAt={endFrame - 10} surface="ivory" style={{height: 560, padding: '32px 38px', opacity: 0.90}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid rgba(24,22,20,0.12)', paddingBottom: 14}}>
            <span style={{fontFamily: FONT_BLACK, fontSize: 38, color: '#575148'}}>{props.leftSheet.dateLabel}</span>
            <span style={{padding: '5px 16px', borderRadius: 8, background: 'rgba(24,22,20,0.08)', fontFamily: FONT_SANS, fontWeight: 700, fontSize: 22, color: '#575148'}}>
              {props.leftSheet.tag}
            </span>
          </div>
          <div
            style={{
              marginTop: 58,
              height: 230,
              borderRadius: 16,
              background: 'rgba(24,22,20,0.06)',
              border: '2px dashed rgba(24,22,20,0.18)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: FONT_BLACK,
              fontSize: 44,
              color: '#8F897F',
            }}
          >
            {props.leftSheet.highlightText}
          </div>
          <div style={{marginTop: 46, fontFamily: FONT_SANS, fontWeight: 700, fontSize: 25, color: '#78716C'}}>{props.leftSheet.footnote}</div>
        </MaterialCard>

        {/* Right Highlighted Ivory Sheet */}
        <MaterialCard frame={frame} at={props.rightSheet.at} outAt={endFrame - 10} surface="ivory" style={{height: 560, padding: '32px 38px', border: '2.5px solid #D14334'}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '2px solid rgba(209,67,52,0.22)', paddingBottom: 14}}>
            <span style={{fontFamily: FONT_BLACK, fontSize: 38, color: PALETTE.vermilion}}>{props.rightSheet.dateLabel}</span>
            <span style={{padding: '5px 18px', borderRadius: 8, background: PALETTE.vermilion, fontFamily: FONT_BLACK, fontSize: 22, color: PALETTE.white}}>
              {props.rightSheet.tag}
            </span>
          </div>
          <div
            style={{
              marginTop: 44,
              padding: '38px 30px',
              borderRadius: 16,
              background: 'rgba(229, 180, 84, 0.14)',
              border: '2px solid #D9B05B',
              textAlign: 'center',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <div style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 26, color: PALETTE.vermilion}}>{props.rightSheet.subLabel}</div>
            <div style={{fontFamily: FONT_BLACK, fontSize: 54, color: PALETTE.ink, marginTop: 10}}>{props.rightSheet.highlightText}</div>
            {scanP > 0 && scanP < 1 && (
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${(scanP * 100).toFixed(1)}%`,
                  width: 6,
                  background: PALETTE.vermilion,
                  boxShadow: '0 0 22px #D14334',
                }}
              />
            )}
          </div>
          <div style={{marginTop: 46, fontFamily: FONT_SANS, fontWeight: 700, fontSize: 25, color: PALETTE.vermilion}}>★ {props.rightSheet.footnote}</div>
        </MaterialCard>
      </div>

      {/* Center diff connector pill */}
      {frame >= props.scanAt && (
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: 472,
            transform: 'translate(-50%, -50%)',
            padding: '10px 26px',
            borderRadius: 999,
            background: PALETTE.ink,
            border: '2px solid #F8D486',
            fontFamily: FONT_BLACK,
            fontSize: 25,
            color: PALETTE.goldBright,
            boxShadow: '0 14px 32px rgba(0,0,0,0.48)',
            zIndex: 42,
            opacity: easeOutCubic(clamp01((frame - props.scanAt) / 10)),
          }}
        >
          {props.centerBadge}
        </div>
      )}

      {props.seal && (
        <EditorialStamp
          frame={frame}
          at={props.seal.at}
          outAt={endFrame - 10}
          x={1360}
          y={675}
          text={props.seal.text}
          subtext={props.seal.subtext}
          variant={props.seal.variant ?? 'vermilion'}
          icon="seal"
          size="lg"
          tiltDeg={-6}
        />
      )}
    </SceneTransitionRig>
  );
};

/** 04. 无框动感大字爆点快切（2–4 秒转折，零方框） */
export const RenderKineticStatement: React.FC<{scene: KineticStatementScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {startFrame, endFrame, props} = scene;
  const pop = spring({frame: Math.max(0, frame - startFrame), fps, config: {damping: 12, stiffness: 190, mass: 0.72}});
  const accent = resolveToneColor(props.accentTone ?? 'gold');

  return (
    <SceneTransitionRig startFrame={startFrame} endFrame={endFrame} inTransition={scene.inTransition} outTransition={scene.outTransition} impacts={scene.impacts}>
      <FullBleedVisual backdrop={scene.backdrop} startFrame={startFrame} endFrame={endFrame} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 36,
          paddingBottom: 56,
        }}
      >
        {props.eyebrow && (
          <div style={{fontFamily: FONT_BLACK, fontSize: 32, color: accent, letterSpacing: '0.24em', marginBottom: 14, opacity: clamp01((frame - startFrame) / 10)}}>
            {props.eyebrow}
          </div>
        )}
        <div
          style={{
            fontFamily: FONT_SERIF,
            fontSize: 102,
            color: PALETTE.white,
            letterSpacing: '0.05em',
            lineHeight: 1.12,
            textAlign: 'center',
            textShadow: '0 8px 30px rgba(0,0,0,0.75)',
            transform: frame - startFrame > 22 ? undefined : `scale(${lerp(1.24, 1, pop).toFixed(4)})`,
          }}
        >
          {props.bigLine1}
        </div>
        {props.bigLine2 && (
          <div
            style={{
              fontFamily: FONT_BLACK,
              fontSize: 78,
              color: accent,
              letterSpacing: '0.04em',
              marginTop: 12,
              textShadow: '0 6px 24px rgba(0,0,0,0.68)',
            }}
          >
            {props.bigLine2}
          </div>
        )}
        {props.subPills && props.subPills.length > 0 && (
          <div style={{display: 'flex', gap: 20, marginTop: 34}}>
            {props.subPills.map((p, i) => (
              <EditorialPill key={i} frame={frame} at={p.at} outAt={endFrame - 10} surface={p.surface} icon={p.icon} label={p.label} accent={accent} fontSize={30} />
            ))}
          </div>
        )}
      </div>
    </SceneTransitionRig>
  );
};

/** 05. 无框发光棱镜分叉光带（直接贴合立交路网/城市实景，告别巨型暗框） */
export const RenderPrismForkRibbons: React.FC<{scene: PrismForkRibbonsScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  const forkP = easeOutQuart(clamp01((frame - props.forkAt) / 26));
  const upColor = resolveToneColor(props.upperBranch.tone ?? 'jade');
  const loColor = resolveToneColor(props.lowerBranch.tone ?? 'vermilion');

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
        y={108}
      />

      {/* Frameless glowing prism ribbons */}
      <svg width={1920} height={600} viewBox="0 0 1920 600" style={{position: 'absolute', left: 0, top: 270, zIndex: 34, pointerEvents: 'none'}}>
        <defs>
          <linearGradient id="xt65-forkUp" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={PALETTE.goldBright} />
            <stop offset="100%" stopColor={upColor} />
          </linearGradient>
          <linearGradient id="xt65-forkLo" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor={PALETTE.goldBright} />
            <stop offset="100%" stopColor={loColor} />
          </linearGradient>
        </defs>
        <path
          d="M 520 300 C 760 300, 860 155, 1140 155"
          fill="none"
          stroke="url(#xt65-forkUp)"
          strokeWidth={11}
          strokeLinecap="round"
          strokeDasharray={760}
          strokeDashoffset={760 * (1 - forkP)}
        />
        <path
          d="M 520 300 C 760 300, 860 445, 1140 445"
          fill="none"
          stroke="url(#xt65-forkLo)"
          strokeWidth={11}
          strokeLinecap="round"
          strokeDasharray={760}
          strokeDashoffset={760 * (1 - forkP)}
        />
        {forkP > 0.7 && (
          <>
            <circle cx={1140} cy={155} r={11} fill={upColor} stroke="#FFF" strokeWidth={3.5} />
            <circle cx={1140} cy={445} r={11} fill={loColor} stroke="#FFF" strokeWidth={3.5} />
          </>
        )}
      </svg>

      {/* Left Origin Warm Ivory Pill */}
      <MaterialCard
        frame={frame}
        at={startFrame + 4}
        outAt={endFrame - 10}
        surface="ivory"
        style={{position: 'absolute', left: 160, top: 486, width: 370, padding: '26px 32px', textAlign: 'center', zIndex: 36}}
      >
        <div style={{fontFamily: FONT_BLACK, fontSize: 66, color: PALETTE.ink, lineHeight: 1.05}}>{props.originLabel}</div>
        {props.originSub && (
          <div style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 25, color: PALETTE.goldDeep, marginTop: 6}}>{props.originSub}</div>
        )}
      </MaterialCard>

      {/* Upper Jade Branch Card */}
      <MaterialCard
        frame={frame}
        at={props.upperBranch.at}
        outAt={endFrame - 10}
        surface="jade"
        style={{position: 'absolute', left: 1165, top: 348, width: 610, padding: '26px 34px', zIndex: 36}}
      >
        <div style={{fontFamily: FONT_BLACK, fontSize: 42, color: PALETTE.white}}>{props.upperBranch.title}</div>
        <div style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 25, color: PALETTE.jadeSoft, marginTop: 8}}>{props.upperBranch.sub}</div>
      </MaterialCard>

      {/* Lower Vermilion Branch Card */}
      <MaterialCard
        frame={frame}
        at={props.lowerBranch.at}
        outAt={endFrame - 10}
        surface="vermilion"
        style={{position: 'absolute', left: 1165, top: 636, width: 610, padding: '26px 34px', zIndex: 36}}
      >
        <div style={{fontFamily: FONT_BLACK, fontSize: 42, color: PALETTE.white}}>{props.lowerBranch.title}</div>
        <div style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 25, color: PALETTE.vermilionSoft, marginTop: 8}}>{props.lowerBranch.sub}</div>
      </MaterialCard>
    </SceneTransitionRig>
  );
};

/** 06. 暖象牙杂志专题开篇卡（无卡通头像纯编辑排版） */
export const RenderHostMagazineCard: React.FC<{scene: HostMagazineCardScene; brand: BrandProfile}> = ({scene, brand}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  const surface = props.surface ?? 'ivory';
  const mat = MATERIAL_STYLES[surface];
  const headline = props.name || brand.name || '本期深度拆解';
  const eyebrow = props.eyebrow ?? 'SPECIAL REPORT · 本期专题';

  return (
    <SceneTransitionRig startFrame={startFrame} endFrame={endFrame} inTransition={scene.inTransition} outTransition={scene.outTransition} impacts={scene.impacts}>
      <FullBleedVisual backdrop={scene.backdrop} startFrame={startFrame} endFrame={endFrame} />
      <MaterialCard
        frame={frame}
        at={startFrame + 3}
        outAt={endFrame - 10}
        surface={surface}
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          transform: 'translate(-50%, -52%)',
          minWidth: 940,
          maxWidth: 1280,
          padding: '44px 58px 44px 52px',
          display: 'flex',
          alignItems: 'stretch',
          gap: 34,
          zIndex: 38,
        }}
      >
        {/* Left Champagne-Gold & Vermilion Editorial Spine */}
        <div
          style={{
            width: 8,
            borderRadius: 999,
            background: 'linear-gradient(180deg, #D14334 0%, #C99A44 62%, rgba(201,154,68,0.28) 100%)',
            flexShrink: 0,
          }}
        />
        <div style={{flex: 1, display: 'flex', flexDirection: 'column', gap: 16}}>
          <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24}}>
            <span
              style={{
                padding: '7px 20px',
                borderRadius: 999,
                background: PALETTE.vermilion,
                fontFamily: FONT_BLACK,
                fontSize: 22,
                color: PALETTE.white,
                letterSpacing: '0.04em',
                whiteSpace: 'nowrap',
              }}
            >
              {props.rolePill}
            </span>
            <span
              style={{
                fontFamily: FONT_SANS,
                fontWeight: 700,
                fontSize: 21,
                letterSpacing: '0.12em',
                color: mat.isLight ? PALETTE.goldDeep : PALETTE.goldBright,
                whiteSpace: 'nowrap',
              }}
            >
              {eyebrow}
            </span>
          </div>
          <div style={{fontFamily: FONT_SERIF, fontSize: 58, lineHeight: 1.16, color: mat.textMain, letterSpacing: '0.02em'}}>
            {headline}
          </div>
          <div
            style={{
              width: '100%',
              height: 1.5,
              background: mat.isLight
                ? 'linear-gradient(90deg, rgba(196,154,68,0.68), rgba(196,154,68,0.10))'
                : 'linear-gradient(90deg, rgba(248,212,134,0.52), rgba(248,212,134,0.08))',
            }}
          />
          <div style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 29, lineHeight: 1.36, color: mat.isLight ? PALETTE.inkSoft : mat.textSub}}>
            {props.subtitle}
          </div>
        </div>
      </MaterialCard>
    </SceneTransitionRig>
  );
};

/** 07. 多材质编号横幅（暖象牙 + 矿物翡翠 + 烟熏古铜交替，右侧留白给实景建筑） */
export const RenderMaterialBanners: React.FC<{scene: MaterialBannersScene}> = ({scene}) => {
  const frame = useCurrentFrame();
  const {startFrame, endFrame, props} = scene;
  const accent = resolveToneColor(props.accentTone ?? 'gold');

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
        accentColor={accent}
        x={110}
        y={112}
      />

      <div style={{position: 'absolute', left: 110, top: 312, width: 1080, display: 'flex', flexDirection: 'column', gap: 26, zIndex: 36}}>
        {props.items.map((item, idx) => {
          const mat = MATERIAL_STYLES[item.surface];
          const numBg = mat.isLight ? PALETTE.ink : PALETTE.goldBright;
          const numColor = mat.isLight ? PALETTE.goldBright : PALETTE.ink;

          const renderItemTitle = () => {
            if (!item.accentWord || !item.title.includes(item.accentWord)) return item.title;
            const parts = item.title.split(item.accentWord);
            return (
              <>
                {parts[0]}
                <span style={{color: mat.isLight ? PALETTE.vermilion : PALETTE.goldBright}}>{item.accentWord}</span>
                {parts.slice(1).join(item.accentWord)}
              </>
            );
          };

          return (
            <MaterialCard key={idx} frame={frame} at={item.at} outAt={endFrame - 10} surface={item.surface} style={{padding: '30px 38px'}}>
              <div style={{display: 'flex', alignItems: 'center', gap: 28}}>
                <div
                  style={{
                    width: 78,
                    height: 78,
                    borderRadius: 18,
                    background: numBg,
                    color: numColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: FONT_BLACK,
                    fontSize: 36,
                    flexShrink: 0,
                  }}
                >
                  {item.num}
                </div>
                <div>
                  <div style={{fontFamily: FONT_BLACK, fontSize: 44, color: mat.textMain, lineHeight: 1.15}}>{renderItemTitle()}</div>
                  <div style={{fontFamily: FONT_SANS, fontWeight: 700, fontSize: 26, color: mat.textSub, marginTop: 8}}>{item.sub}</div>
                </div>
              </div>
            </MaterialCard>
          );
        })}
      </div>
    </SceneTransitionRig>
  );
};
