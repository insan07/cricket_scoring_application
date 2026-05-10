import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';

/* ─── tiny helpers ─────────────────────────────────────────────── */
function Stepper({ value, min, max, onChange, label }: {
  value: number; min: number; max: number;
  onChange: (n: number) => void; label: string;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <span style={{ color: '#8aadd4', fontSize: '0.8rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0', border: '1.5px solid #1e2d4a', borderRadius: '0.75rem', overflow: 'hidden' }}>
        <button
          type="button"
          onClick={() => onChange(Math.max(min, value - 1))}
          disabled={value <= min}
          style={{ flex: 1, minHeight: '56px', backgroundColor: '#0f1f3d', border: 'none', color: value <= min ? '#4a6a9a' : '#ffffff', fontSize: '1.5rem', fontWeight: '800', cursor: value <= min ? 'not-allowed' : 'pointer' }}
        >−</button>
        <div style={{ minWidth: '64px', textAlign: 'center', color: 'white', fontWeight: '900', fontSize: '1.5rem', backgroundColor: '#1e2d4a' }}>{value}</div>
        <button
          type="button"
          onClick={() => onChange(Math.min(max, value + 1))}
          disabled={value >= max}
          style={{ flex: 1, minHeight: '56px', backgroundColor: '#0f1f3d', border: 'none', color: value >= max ? '#4a6a9a' : '#ffffff', fontSize: '1.5rem', fontWeight: '800', cursor: value >= max ? 'not-allowed' : 'pointer' }}
        >+</button>
      </div>
    </div>
  );
}

/* ─── Main Component ───────────────────────────────────────────── */
export default function SingleMatchSetup() {
  const navigate = useNavigate();
  const teamARef = useRef<HTMLInputElement>(null);

  const [teamA, setTeamA] = useState('');
  const [teamB, setTeamB] = useState('');
  const [playerCountA, setPlayerCountA] = useState(6);
  const [playerCountB, setPlayerCountB] = useState(6);
  const [overs, setOvers] = useState(10);
  const [ballsPerOver, setBallsPerOver] = useState(6);
  const [showPlayerNamesA, setShowPlayerNamesA] = useState(false);
  const [showPlayerNamesB, setShowPlayerNamesB] = useState(false);
  const [playerNamesA, setPlayerNamesA] = useState<string[]>([]);
  const [playerNamesB, setPlayerNamesB] = useState<string[]>([]);
  const [tossWinner, setTossWinner] = useState<'A' | 'B' | null>(null);
  const [tossChoice, setTossChoice] = useState<'bat' | 'bowl' | null>(null);

  useEffect(() => { teamARef.current?.focus(); }, []);

  /* sync player name arrays when counts change */
  useEffect(() => {
    setPlayerNamesA(prev => Array.from({ length: playerCountA }, (_, i) => prev[i] ?? ''));
  }, [playerCountA]);
  useEffect(() => {
    setPlayerNamesB(prev => Array.from({ length: playerCountB }, (_, i) => prev[i] ?? ''));
  }, [playerCountB]);

  const handleStart = () => {
    if (!teamA.trim() || !teamB.trim()) { alert('Enter both team names'); return; }

    const resolveNames = (names: string[], count: number, prefix: string) =>
      Array.from({ length: count }, (_, i) => names[i]?.trim() || `${prefix} ${i + 1}`);

    const newMatch = {
      id: `sm_${Date.now()}`,
      teamA: teamA.trim(),
      teamB: teamB.trim(),
      playerCountA,
      playerCountB,
      playerCount: Math.max(playerCountA, playerCountB), // legacy compat
      overs,
      ballsPerOver,
      tossWinner: tossWinner === 'A' ? teamA.trim() : tossWinner === 'B' ? teamB.trim() : null,
      tossChoice,
      battingFirst: tossWinner && tossChoice
        ? (tossWinner === 'A' && tossChoice === 'bat') || (tossWinner === 'B' && tossChoice === 'bowl')
          ? teamA.trim() : teamB.trim()
        : teamA.trim(),
      playersA: resolveNames(playerNamesA, playerCountA, 'Player'),
      playersB: resolveNames(playerNamesB, playerCountB, 'Player'),
      status: 'in_progress',
      currentScore: 0,
      currentWickets: 0,
      currentOvers: 0,
      lastUpdated: Date.now(),
    };

    const existing = JSON.parse(localStorage.getItem('single_matches') ?? '[]');
    localStorage.setItem('single_matches', JSON.stringify([newMatch, ...existing]));

    // Haptic on start
    try { navigator.vibrate?.(50); } catch (_) {}

    navigate(`/score/single/${newMatch.id}`);
  };

  const section: React.CSSProperties = {
    backgroundColor: '#0f1f3d',
    borderRadius: '1rem',
    border: '1px solid #1e2d4a',
    padding: '1.5rem',
    display: 'flex', flexDirection: 'column', gap: '1rem',
  };
  const divider: React.CSSProperties = {
    height: '1px', backgroundColor: '#1e2d4a', margin: '0.25rem 0',
  };
  const bigInput: React.CSSProperties = {
    backgroundColor: '#0a1628', border: '1.5px solid #1e2d4a', borderRadius: '0.75rem',
    color: 'white', padding: '1rem', fontSize: '1.25rem', fontWeight: '700',
    outline: 'none', width: '100%', fontFamily: 'inherit',
  };
  const sectionLabel: React.CSSProperties = {
    color: '#10b981', fontWeight: '800', fontSize: '0.8rem',
    textTransform: 'uppercase', letterSpacing: '0.08em',
  };

  const canStart = teamA.trim() && teamB.trim();

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a1628', padding: '1.25rem', paddingBottom: '120px' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
        <button
          onClick={() => navigate('/')}
          style={{ background: 'none', border: '1px solid #1e2d4a', borderRadius: '50%', width: 40, height: 40, color: '#8aadd4', fontSize: '1.25rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >←</button>
        <div>
          <h1 style={{ margin: 0, color: 'white', fontSize: '1.5rem', fontWeight: '900' }}>⚡ Quick Match</h1>
          <p style={{ margin: 0, color: '#8aadd4', fontSize: '0.875rem' }}>Get to scoring in under 30 seconds</p>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxWidth: '600px', margin: '0 auto' }}>

        {/* ── Team A ── */}
        <div style={section}>
          <p style={sectionLabel}>🏏 Team A</p>
          <input
            ref={teamARef}
            value={teamA} onChange={e => setTeamA(e.target.value)}
            placeholder="Team A name"
            style={bigInput}
          />
          <Stepper label="Players" value={playerCountA} min={2} max={15} onChange={setPlayerCountA} />
          <button
            type="button"
            onClick={() => setShowPlayerNamesA(v => !v)}
            style={{ background: 'none', border: 'none', color: '#8aadd4', fontSize: '0.9rem', cursor: 'pointer', textAlign: 'left', padding: 0 }}
          >
            {showPlayerNamesA ? '▲ Hide' : '＋ Add player names'} <span style={{ color: '#4a6a9a', fontSize: '0.8rem' }}>(optional)</span>
          </button>
          {showPlayerNamesA && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {Array.from({ length: playerCountA }, (_, i) => (
                <input
                  key={i}
                  value={playerNamesA[i] ?? ''}
                  onChange={e => {
                    const next = [...playerNamesA];
                    next[i] = e.target.value;
                    setPlayerNamesA(next);
                  }}
                  placeholder={`Player ${i + 1}`}
                  style={{ ...bigInput, fontSize: '1rem', padding: '0.75rem' }}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Team B ── */}
        <div style={section}>
          <p style={sectionLabel}>🏏 Team B</p>
          <input
            value={teamB} onChange={e => setTeamB(e.target.value)}
            placeholder="Team B name"
            style={bigInput}
          />
          <Stepper label="Players" value={playerCountB} min={2} max={15} onChange={setPlayerCountB} />
          <button
            type="button"
            onClick={() => setShowPlayerNamesB(v => !v)}
            style={{ background: 'none', border: 'none', color: '#8aadd4', fontSize: '0.9rem', cursor: 'pointer', textAlign: 'left', padding: 0 }}
          >
            {showPlayerNamesB ? '▲ Hide' : '＋ Add player names'} <span style={{ color: '#4a6a9a', fontSize: '0.8rem' }}>(optional)</span>
          </button>
          {showPlayerNamesB && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {Array.from({ length: playerCountB }, (_, i) => (
                <input
                  key={i}
                  value={playerNamesB[i] ?? ''}
                  onChange={e => {
                    const next = [...playerNamesB];
                    next[i] = e.target.value;
                    setPlayerNamesB(next);
                  }}
                  placeholder={`Player ${i + 1}`}
                  style={{ ...bigInput, fontSize: '1rem', padding: '0.75rem' }}
                />
              ))}
            </div>
          )}
        </div>

        {/* ── Match Settings ── */}
        <div style={section}>
          <p style={sectionLabel}>⚙️ Match Settings</p>
          <Stepper label="Overs per Innings" value={overs} min={1} max={50} onChange={setOvers} />
          <div style={divider} />
          <Stepper label="Balls per Over" value={ballsPerOver} min={4} max={8} onChange={setBallsPerOver} />
        </div>

        {/* ── Toss ── */}
        <div style={section}>
          <p style={sectionLabel}>🪙 Toss <span style={{ color: '#4a6a9a', fontSize: '0.75rem', fontWeight: '400', textTransform: 'none' }}>(optional)</span></p>
          <p style={{ margin: 0, color: '#8aadd4', fontSize: '0.9rem' }}>Who won the toss?</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
            {(['A', 'B'] as const).map(side => {
              const name = side === 'A' ? (teamA || 'Team A') : (teamB || 'Team B');
              const active = tossWinner === side;
              return (
                <button
                  key={side}
                  type="button"
                  onClick={() => setTossWinner(active ? null : side)}
                  style={{
                    minHeight: '64px', borderRadius: '0.75rem', border: `2px solid ${active ? '#eab308' : '#1e2d4a'}`,
                    backgroundColor: active ? 'rgba(234,179,8,0.12)' : '#0a1628',
                    color: active ? '#eab308' : '#8aadd4', fontWeight: '800', fontSize: '1rem', cursor: 'pointer',
                    boxShadow: active ? '0 0 16px rgba(234,179,8,0.25)' : 'none',
                  }}
                >{name}</button>
              );
            })}
          </div>

          {tossWinner && (
            <>
              <p style={{ margin: 0, color: '#8aadd4', fontSize: '0.9rem' }}>
                {tossWinner === 'A' ? (teamA || 'Team A') : (teamB || 'Team B')} chose to…
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                {(['bat', 'bowl'] as const).map(choice => {
                  const active = tossChoice === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => setTossChoice(active ? null : choice)}
                      style={{
                        minHeight: '64px', borderRadius: '0.75rem', border: `2px solid ${active ? '#10b981' : '#1e2d4a'}`,
                        backgroundColor: active ? 'rgba(16,185,129,0.12)' : '#0a1628',
                        color: active ? '#10b981' : '#8aadd4', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer',
                        textTransform: 'capitalize',
                        boxShadow: active ? '0 0 16px rgba(16,185,129,0.25)' : 'none',
                      }}
                    >
                      {choice === 'bat' ? '🏏 Bat' : '⚾ Bowl'}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

      </div>

      {/* ── Sticky Start Button ── */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        padding: '1rem 1.25rem',
        backgroundColor: '#0a1628',
        borderTop: '1px solid #1e2d4a',
        zIndex: 50,
      }}>
        <button
          onClick={handleStart}
          disabled={!canStart}
          style={{
            width: '100%', minHeight: '72px',
            backgroundColor: canStart ? '#10b981' : '#1e2d4a',
            border: 'none', borderRadius: '1rem',
            color: 'white', fontWeight: '900', fontSize: '1.4rem',
            cursor: canStart ? 'pointer' : 'not-allowed',
            boxShadow: canStart ? '0 0 32px rgba(16,185,129,0.5)' : 'none',
            letterSpacing: '0.02em', transition: 'all 0.2s',
          }}
        >
          {canStart ? '🚀 Start Match' : 'Enter team names to start'}
        </button>
      </div>
    </div>
  );
}
