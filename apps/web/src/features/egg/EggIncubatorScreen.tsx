import React from 'react';
import { ThreeStage } from '../../components/ThreeStage.tsx';
import { SPECIES_CATALOGUE, getHomeRoomConfig, type SpeciesEntry } from '../../lib/models.ts';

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
  onSelectSpecies: (slug: string) => void;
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
  onSelectSpecies,
}) => {
  const progress = egg?.incubationProgress ?? 0;
  const ready = progress >= 100 || egg?.status === 'READY_TO_HATCH';
  const isHatching = hatchSequence === 'hatching';
  const isRevealed = hatchSequence === 'revealed';
  const revealRoomName = getHomeRoomConfig(selectedSpecies).roomName;

  return (
    <div className="app-shell">
      {notice && (
        <div className={`dynamic-toast ${notice.error ? 'error' : ''}`}>
          <span className="dot" />
          <span>{notice.text}</span>
        </div>
      )}

      <div className="app-topbar">
        <div>
          <h1 className="topbar-title">
            {isRevealed
              ? `Welcome, ${hatchedPetName || companion?.profile?.name || speciesInfo.name}!`
              : isHatching
                ? 'Something Magical Is Happening...'
                : 'Choose & Warm Your Egg'}
          </h1>
        </div>
        <div className="topbar-actions">
          <button className="btn-mist" onClick={onLogout}>
            Sign Out
          </button>
        </div>
      </div>

      <div className="sanctuary-grid">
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
                  {speciesInfo.eggName} → {speciesInfo.name}
                </h2>
                <p style={{ margin: '6px 0 14px', fontSize: 13, color: 'var(--muted)' }}>
                  Spend a few gentle moments warming your egg in the cozy nest until it cracks open.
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

              {!isHatching && (
                <div className="clean-card">
                  <div className="egg-grid">
                    {SPECIES_CATALOGUE.map((sp) => (
                      <button
                        key={sp.slug}
                        className={`egg-chip ${selectedSpecies === sp.slug ? 'active' : ''}`}
                        onClick={() => onSelectSpecies(sp.slug)}
                      >
                        <div style={{ fontSize: 12.5, fontWeight: 800, color: 'var(--ink)' }}>{sp.name}</div>
                        <div style={{ fontSize: 11, color: 'var(--muted)' }}>{sp.eggName}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
