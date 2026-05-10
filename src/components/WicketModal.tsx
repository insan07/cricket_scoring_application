import { useState } from 'react';

export type DismissalType = 'Bowled' | 'Caught' | 'LBW' | 'Run Out' | 'Stumped' | 'Hit Wicket';

export interface WicketInfo {
  dismissalType: DismissalType;
  dismissedPlayerId: string;
  fielderId?: string;
  newBatsmanId?: string;
}

interface Player {
  id: string;
  name: string;
}

interface Props {
  striker: Player | null;
  nonStriker: Player | null;
  fieldingTeamPlayers: Player[];
  availableBatsmen: Player[];
  strikerRuns: number;
  strikerBalls: number;
  nonStrikerRuns: number;
  nonStrikerBalls: number;
  onConfirm: (info: WicketInfo) => void;
  onCancel: () => void;
}

const DISMISSALS: { type: DismissalType; icon: string; needsFielder: boolean }[] = [
  { type: 'Bowled',    icon: '🏏',  needsFielder: false },
  { type: 'Caught',   icon: '🫳',  needsFielder: true  },
  { type: 'LBW',      icon: '🦵',  needsFielder: false },
  { type: 'Run Out',  icon: '🏃',  needsFielder: true  },
  { type: 'Stumped',  icon: '🧤',  needsFielder: true  },
  { type: 'Hit Wicket', icon: '💥', needsFielder: false },
];

export default function WicketModal({
  striker,
  nonStriker,
  fieldingTeamPlayers,
  availableBatsmen,
  strikerRuns,
  strikerBalls,
  nonStrikerRuns,
  nonStrikerBalls,
  onConfirm,
  onCancel,
}: Props) {
  const [step, setStep] = useState(1);
  const [dismissalType, setDismissalType] = useState<DismissalType | null>(null);
  const [dismissedPlayerId, setDismissedPlayerId] = useState<string>(striker?.id || '');
  const [fielderId, setFielderId] = useState<string>('');
  const [newBatsmanId, setNewBatsmanId] = useState<string>('');

  const selectedDismissal = DISMISSALS.find(d => d.type === dismissalType);
  const needsFielder = selectedDismissal?.needsFielder ?? false;

  const handleSelectDismissal = (type: DismissalType) => {
    setDismissalType(type);
    // Auto-advance after brief visual confirmation
    setTimeout(() => setStep(2), 220);
  };

  const handleSelectDismissed = (id: string) => {
    setDismissedPlayerId(id);
    const next = needsFielder ? 3 : 4;
    setTimeout(() => setStep(next), 220);
  };

  const handleSelectFielder = (id: string) => {
    setFielderId(id);
    setTimeout(() => setStep(4), 220);
  };

  const handleSelectNewBatsman = (id: string) => {
    setNewBatsmanId(id);
  };

  const handleConfirm = () => {
    if (!dismissalType || !dismissedPlayerId) return;
    onConfirm({
      dismissalType,
      dismissedPlayerId,
      fielderId: needsFielder ? fielderId : undefined,
      newBatsmanId: newBatsmanId || undefined,
    });
  };

  const canConfirm = dismissalType && dismissedPlayerId && (availableBatsmen.length === 0 || newBatsmanId);

  const stepTitles = ['Dismissal Type', 'Who Was Dismissed?', 'Fielder', 'New Batsman'];
  const totalSteps = needsFielder ? 4 : 3;
  const displayStep = needsFielder ? step : step === 4 ? 3 : step;

  const btnBase: React.CSSProperties = {
    border: 'none',
    borderRadius: '0.75rem',
    cursor: 'pointer',
    fontFamily: 'inherit',
    fontWeight: '700',
    fontSize: '1.1rem',
    transition: 'all 0.15s ease',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '0.5rem',
  };

  return (
    <div style={{
      position: 'fixed', inset: 0,
      backgroundColor: 'rgba(0,0,0,0.88)',
      zIndex: 2000,
      display: 'flex',
      flexDirection: 'column',
      backdropFilter: 'blur(4px)',
    }}>
      {/* Header bar */}
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '1.25rem 1.5rem',
        borderBottom: '1px solid #1e2d4a',
        backgroundColor: '#0f1f3d',
        flexShrink: 0,
      }}>
        <div>
          <div style={{ color: '#8aadd4', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            Step {displayStep} of {totalSteps}
          </div>
          <div style={{ color: 'white', fontSize: '1.2rem', fontWeight: '800', marginTop: '0.25rem' }}>
            {stepTitles[step - 1]}
          </div>
        </div>
        <button
          onClick={onCancel}
          style={{
            backgroundColor: 'rgba(255,255,255,0.08)',
            border: '1px solid #1e2d4a',
            color: 'white',
            borderRadius: '2rem',
            padding: '0.6rem 1.25rem',
            cursor: 'pointer',
            fontWeight: '700',
            fontSize: '1rem',
          }}
        >
          Cancel
        </button>
      </div>

      {/* Step progress dots */}
      <div style={{ display: 'flex', gap: '0.5rem', padding: '1rem 1.5rem 0', flexShrink: 0 }}>
        {Array.from({ length: totalSteps }).map((_, i) => (
          <div key={i} style={{
            height: '4px', flex: 1, borderRadius: '2px',
            backgroundColor: i < displayStep ? '#ef4444' : '#1e2d4a',
            transition: 'background-color 0.3s',
          }} />
        ))}
      </div>

      {/* Scrollable content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '1.5rem' }}>

        {/* ── STEP 1: Dismissal Type ── */}
        {step === 1 && (
          <div>
            <p style={{ color: '#8aadd4', marginBottom: '1rem', fontSize: '1rem' }}>
              How was the batsman dismissed?
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
              {DISMISSALS.map(d => {
                const selected = dismissalType === d.type;
                return (
                  <button
                    key={d.type}
                    onClick={() => handleSelectDismissal(d.type)}
                    style={{
                      ...btnBase,
                      minHeight: '90px',
                      backgroundColor: selected ? '#ef4444' : '#0f1f3d',
                      border: `2px solid ${selected ? '#ef4444' : '#1e2d4a'}`,
                      color: selected ? 'white' : '#8aadd4',
                      transform: selected ? 'scale(0.97)' : 'scale(1)',
                      boxShadow: selected ? '0 0 20px rgba(239,68,68,0.5)' : 'none',
                    }}
                  >
                    <span style={{ fontSize: '2rem' }}>{d.icon}</span>
                    <span style={{ fontSize: '1rem', fontWeight: '800', color: selected ? 'white' : 'white' }}>{d.type}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── STEP 2: Dismissed Batsman ── */}
        {step === 2 && (
          <div>
            <p style={{ color: '#8aadd4', marginBottom: '0.5rem', fontSize: '1rem' }}>
              {dismissalType === 'Run Out' ? 'Which batsman was run out?' : 'Confirm the dismissed batsman:'}
            </p>
            {dismissalType && (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#ef444422', border: '1px solid #ef4444', borderRadius: '0.5rem', padding: '0.4rem 0.75rem', marginBottom: '1rem' }}>
                <span>{DISMISSALS.find(d => d.type === dismissalType)?.icon}</span>
                <span style={{ color: '#ef4444', fontWeight: '700', fontSize: '0.9rem' }}>{dismissalType}</span>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {[
                striker && { player: striker, runs: strikerRuns, balls: strikerBalls, label: 'Striker' },
                nonStriker && { player: nonStriker, runs: nonStrikerRuns, balls: nonStrikerBalls, label: 'Non-striker' },
              ].filter(Boolean).map((item: any) => {
                const selected = dismissedPlayerId === item.player.id;
                return (
                  <button
                    key={item.player.id}
                    onClick={() => handleSelectDismissed(item.player.id)}
                    style={{
                      ...btnBase,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      minHeight: '80px',
                      padding: '1rem 1.5rem',
                      backgroundColor: selected ? '#ef444433' : '#0f1f3d',
                      border: `2px solid ${selected ? '#ef4444' : '#1e2d4a'}`,
                      textAlign: 'left',
                      boxShadow: selected ? '0 0 20px rgba(239,68,68,0.3)' : 'none',
                    }}
                  >
                    <div>
                      <div style={{ color: 'white', fontSize: '1.2rem', fontWeight: '800' }}>{item.player.name}</div>
                      <div style={{ color: '#8aadd4', fontSize: '0.875rem', marginTop: '0.25rem' }}>{item.label}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ color: 'white', fontSize: '1.75rem', fontWeight: '900' }}>{item.runs}</div>
                      <div style={{ color: '#4a6a9a', fontSize: '0.875rem' }}>({item.balls}b)</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── STEP 3: Fielder (only for Caught / Run Out / Stumped) ── */}
        {step === 3 && needsFielder && (
          <div>
            <p style={{ color: '#8aadd4', marginBottom: '1rem', fontSize: '1rem' }}>
              {dismissalType === 'Caught' ? 'Who caught it?' :
               dismissalType === 'Stumped' ? 'Stumped by (wicket keeper):' :
               'Who ran out the batsman?'}
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {fieldingTeamPlayers.map(p => {
                const selected = fielderId === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => handleSelectFielder(p.id)}
                    style={{
                      ...btnBase,
                      flexDirection: 'row',
                      justifyContent: 'flex-start',
                      minHeight: '70px',
                      padding: '0.875rem 1.25rem',
                      gap: '1rem',
                      backgroundColor: selected ? '#ef444422' : '#0f1f3d',
                      border: `2px solid ${selected ? '#ef4444' : '#1e2d4a'}`,
                      color: 'white',
                      boxShadow: selected ? '0 0 16px rgba(239,68,68,0.25)' : 'none',
                    }}
                  >
                    <div style={{
                      width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
                      backgroundColor: selected ? '#ef4444' : '#1e2d4a',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: '1rem',
                    }}>
                      {selected ? '✓' : p.name.charAt(0).toUpperCase()}
                    </div>
                    <span style={{ fontSize: '1.1rem', fontWeight: '700' }}>{p.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* ── STEP 4: New Batsman ── */}
        {step === 4 && (
          <div>
            {availableBatsmen.length === 0 ? (
              <div style={{
                textAlign: 'center', padding: '3rem 1.5rem',
                backgroundColor: '#0f1f3d', borderRadius: '1rem',
                border: '2px solid #ef4444',
              }}>
                <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🏏</div>
                <h2 style={{ color: 'white', margin: '0 0 0.5rem 0' }}>Innings Complete</h2>
                <p style={{ color: '#8aadd4', margin: 0 }}>All batsmen have batted or are out</p>
              </div>
            ) : (
              <>
                <p style={{ color: '#8aadd4', marginBottom: '1rem', fontSize: '1rem' }}>
                  Who comes in next?
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {availableBatsmen.map((p, idx) => {
                    const selected = newBatsmanId === p.id;
                    return (
                      <button
                        key={p.id}
                        onClick={() => handleSelectNewBatsman(p.id)}
                        style={{
                          ...btnBase,
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          minHeight: '70px',
                          padding: '0.875rem 1.25rem',
                          backgroundColor: selected ? '#10b98122' : '#0f1f3d',
                          border: `2px solid ${selected ? '#10b981' : '#1e2d4a'}`,
                          color: 'white',
                          boxShadow: selected ? '0 0 16px rgba(16,185,129,0.25)' : 'none',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div style={{
                            width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0,
                            backgroundColor: selected ? '#10b981' : '#1e2d4a',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '1rem', fontWeight: '800',
                          }}>
                            {selected ? '✓' : idx + 1 + ''}
                          </div>
                          <span style={{ fontSize: '1.1rem', fontWeight: '700' }}>{p.name}</span>
                        </div>
                        {selected && (
                          <span style={{ color: '#10b981', fontSize: '0.875rem', fontWeight: '700' }}>SELECTED</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Bottom action area */}
      <div style={{
        padding: '1.25rem 1.5rem',
        borderTop: '1px solid #1e2d4a',
        backgroundColor: '#0a1628',
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.75rem',
      }}>
        {/* Step nav buttons (back) */}
        {step > 1 && (
          <button
            onClick={() => {
              if (step === 4 && !needsFielder) setStep(2);
              else setStep(s => s - 1);
            }}
            style={{
              minHeight: '56px',
              backgroundColor: 'transparent',
              border: '1px solid #1e2d4a',
              borderRadius: '0.75rem',
              color: '#8aadd4',
              fontWeight: '700',
              fontSize: '1rem',
              cursor: 'pointer',
            }}
          >
            ← Back
          </button>
        )}

        {/* Confirm button — only on last step */}
        {step === 4 && (
          <button
            onClick={handleConfirm}
            disabled={!canConfirm}
            style={{
              minHeight: '72px',
              backgroundColor: canConfirm ? '#ef4444' : '#1e2d4a',
              border: 'none',
              borderRadius: '0.75rem',
              color: 'white',
              fontWeight: '900',
              fontSize: '1.25rem',
              cursor: canConfirm ? 'pointer' : 'not-allowed',
              opacity: canConfirm ? 1 : 0.5,
              boxShadow: canConfirm ? '0 0 24px rgba(239,68,68,0.5)' : 'none',
              letterSpacing: '0.03em',
            }}
          >
            🏏 Confirm Wicket
          </button>
        )}
        {/* If innings complete, show a finish innings button */}
        {step === 4 && availableBatsmen.length === 0 && (
          <button
            onClick={() => onConfirm({ dismissalType: dismissalType!, dismissedPlayerId, fielderId, newBatsmanId: undefined })}
            style={{
              minHeight: '72px',
              backgroundColor: '#10b981',
              border: 'none',
              borderRadius: '0.75rem',
              color: 'white',
              fontWeight: '900',
              fontSize: '1.25rem',
              cursor: 'pointer',
              boxShadow: '0 0 24px rgba(16,185,129,0.4)',
            }}
          >
            ✅ End Innings
          </button>
        )}
      </div>
    </div>
  );
}
