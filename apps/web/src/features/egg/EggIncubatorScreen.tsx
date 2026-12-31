import React, { useRef } from 'react';
import { ThreeStage } from '../stage/ThreeStage.tsx';
import { getHomeRoomConfig, type SpeciesEntry } from '../stage/models.constants.ts';
import { useElasticBottomOverscroll } from '../../shared/hooks/useElasticBottomOverscroll.ts';

export interface EggIncubatorScreenProps {
  egg: any;
  companion: any;
  notice: { text: string; error?: boolean } | null;
  selectedSpecies: string;
  speciesInfo: SpeciesEntry;
  hatchSequence: 'idle' | 'hatching' | 'revealed';
  hatchedPetName: string;
  companionNameInput: string;
  wobbleKey: number;
  busy: boolean;
  onLogout: () => void;
  onTapEgg: (progress: number) => void;
  onEggAction: (action: 'warm' | 'talk' | 'gentle_rock' | 'music') => void;
  onChangeCompanionName: (value: string) => void;
  onHatchEgg: () => void;
  onHatchRevealComplete: () => void;
  onEnterRoom: () => void;
}

export const EggIncubatorScreen: React.FC<EggIncubatorScreenProps> = ({
  egg,
  companion,
  notice,
  selectedSpecies,
  speciesInfo,
  hatchSequence,
  hatchedPetName,
  companionNameInput,
  wobbleKey,
  busy,
  onLogout,
  onTapEgg,
  onEggAction,
  onChangeCompanionName,
  onHatchEgg,
  onHatchRevealComplete,
  onEnterRoom,
}) => {
  const progress = egg?.incubationProgress ?? 0;
  const ready = progress >= 100 || egg?.status === 'READY_TO_HATCH';
  const isHatching = hatchSequence === 'hatching';
  const isRevealed = hatchSequence === 'revealed';
  const revealRoomName = getHomeRoomConfig(selectedSpecies).roomName;
  const elasticRef = useRef<HTMLDivElement | null>(null);
  useElasticBottomOverscroll(elasticRef, true);

  return (
    <div className="app-shell">
      {notice && (
        <div className={`dynamic-toast ${notice.error ? 'error' : ''}`}>
          <span className="dot" />
          <span>{notice.text}</span>
        </div>
      )}

      <div className="app-topbar">
        <div className="topbar-brand">
          <h1 className="topbar-title">
            {isRevealed
              ? `Welcome, ${hatchedPetName || companion?.profile?.name || speciesInfo.name}!`
              : isHatching
                ? 'Something Magical Is Happening...'
                : 'Warm Your Mystery Egg'}
          </h1>
        </div>
        <div className="topbar-actions">
          <button className="btn-mist" onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </div>

      <div ref={elasticRef} className="sanctuary-grid">
        <div className={`stage-card ${isRevealed ? 'hatch-revealed-glow' : ''}`}>
          {isHatching && <div className="hatch-banner-float">✨ Cracking Open... ✨</div>}
          {isRevealed && (
            <div className="hatch-banner-float revealed">
              ✦ {hatchedPetName || companion?.profile?.name || speciesInfo.name} Hatched! ✦
            </div>
          )}
          <ThreeStage
            mode="egg"
            speciesSlug={selectedSpecies}
            modelUrl={speciesInfo.eggModelUrl}
            destinationId="home"
            wobbleTriggerKey={wobbleKey}
            eggProgress={progress}
            hatchSequence={hatchSequence}
            hatchCompanionModelUrl={speciesInfo.baseModelUrl}
            onHatchRevealComplete={onHatchRevealComplete}
            height={440}
            onTapModel={() => {
              if (hatchSequence !== 'idle') return;
              onTapEgg(progress);
            }}
          />
        </div>

        <div className="panel-stack">
          {isRevealed ? (
            <div className="clean-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="section-kicker">Brand-New Companion</div>
              <h2 className="section-heading">
                Say hello to {hatchedPetName || companion?.profile?.name || speciesInfo.name}!
              </h2>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.55 }}>
                Your {speciesInfo.name} just popped out of the {speciesInfo.eggName} in its natural fur, ready to settle into <b>{revealRoomName}</b> and start living a little life of its own!
              </p>
              <button className="btn-fantasy-start" onClick={onEnterRoom}>
                <span>🏡</span>
                <span>ENTER {revealRoomName.toUpperCase()} →</span>
              </button>
            </div>
          ) : (
            <>
              <div className="clean-card">
                <div className="section-kicker">
                  {isHatching
                    ? 'Hatching Right Now!'
                    : ready
                      ? 'Glowing Cracks Appeared: Ready to Hatch!'
                      : progress >= 70
                        ? 'Deep Golden Cracks Forming'
                        : progress >= 35
                          ? 'First Tiny Crack Appeared!'
                          : 'Resting Warmly in the Nest'}
                </div>
                <h2 className="section-heading">
                  {isHatching ? 'Your Mystery Egg Is Hatching!' : 'A Mystery Egg Awaits...'}
                </h2>
                <p style={{ margin: '6px 0 14px', fontSize: 13, color: 'var(--muted)' }}>
                  Every caretaker receives one surprise egg. Spend a few gentle moments warming it in the cozy nest to discover who is tucked inside!
                </p>

                <div className="meter-row">
                  <span>Warmth</span>
                  <div className="meter-track">
                    <div className="meter-fill" style={{ width: `${Math.min(100, progress)}%` }} />
                  </div>
                  <span>{Math.round(progress)}%</span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 16 }}>
                  {(
                    [
                      ['warm', 'Keep Warm'],
                      ['talk', 'Speak Softly'],
                      ['gentle_rock', 'Gentle Rock'],
                      ['music', 'Play Lullaby'],
                    ] as const
                  ).map(([action, label]) => (
                    <button
                      key={action}
                      className="btn-mist"
                      disabled={busy || ready || isHatching}
                      onClick={() => onEggAction(action)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {ready && (
                  <div style={{ marginTop: 20, paddingTop: 18, borderTop: '1px solid var(--line)', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div className="section-kicker">Your egg is glowing & ready!</div>
                    <input
                      className="piku-input"
                      value={companionNameInput}
                      disabled={isHatching}
                      onChange={(e) => onChangeCompanionName(e.target.value)}
                      placeholder="Name your companion"
                    />
                    <button
                      className="btn-fantasy-start"
                      disabled={busy || isHatching || !companionNameInput.trim()}
                      onClick={onHatchEgg}
                    >
                      <span>✦</span>
                      <span>{isHatching ? 'HATCHING...' : `HATCH ${companionNameInput.toUpperCase() || 'PIKU'}`}</span>
                      <span>✦</span>
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
