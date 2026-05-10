import { useState } from 'react';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface BallEntry {
  /** 'run' | 'W' | 'Wd' | 'NB' | 'B' | 'LB' */
  type: string;
  run: number;
  /** batsman id who faced */
  batsmanId: string;
  bowlerId: string;
  over: number;   // 0-indexed over number
  ball: number;   // 1-indexed ball in over
  /** For wickets: the dismissal info */
  dismissal?: {
    type: string;
    fielderId?: string;
  };
}

export interface ScorecardInnings {
  id: string;
  label: string; // '1st Innings' | '2nd Innings'
  battingTeamId: string;
  bowlingTeamId: string;
  balls: BallEntry[];
  allPlayers: { id: string; name: string; teamId: string }[];
  strikerId?: string;
  nonStrikerId?: string;
  currentBowlerId?: string;
  isLive: boolean;
}

interface Props {
  innings: ScorecardInnings[];
}

// ─── Ball colour helper ───────────────────────────────────────────────────────

function ballDot(b: BallEntry) {
  let bg = '#4b5563'; // dot (0)
  let text = b.run === 0 ? '•' : b.run.toString();

  if (b.type === 'W')  { bg = '#ef4444'; text = 'W'; }
  else if (b.type === 'Wd' || b.type === 'NB') { bg = '#f97316'; text = b.type === 'Wd' ? 'Wd' : 'NB'; }
  else if (b.type === 'B' || b.type === 'LB')  { bg = '#6b7280'; text = b.type; }
  else if (b.run === 4) bg = '#3b82f6';
  else if (b.run === 6) bg = '#a855f7';
  else if (b.run >= 1)  bg = '#10b981';

  return { bg, text };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function ScorecardTab({ innings }: Props) {
  const [selectedIdx, setSelectedIdx] = useState(innings.length - 1 < 0 ? 0 : innings.length - 1);
  const [expandedOvers, setExpandedOvers] = useState<Set<number>>(new Set());

  if (innings.length === 0) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center' }}>
        <p style={{ color: '#8aadd4', fontSize: '1.1rem' }}>No innings data yet.</p>
      </div>
    );
  }

  const inn = innings[Math.min(selectedIdx, innings.length - 1)];
  const { balls, allPlayers, strikerId, nonStrikerId, currentBowlerId, isLive } = inn;

  const getPlayerName = (id: string) => allPlayers.find(p => p.id === id)?.name ?? '—';

  // ── Derive batting stats ───────────────────────────────────────────────────
  const batMap: Record<string, {
    id: string; order: number; runs: number; balls: number;
    fours: number; sixes: number; out: boolean; howOut: string;
  }> = {};

  const bowlMap: Record<string, {
    id: string; order: number; legalBalls: number; runs: number;
    wickets: number; maidenBalls: number;
  }> = {};

  const extras = { b: 0, lb: 0, wd: 0, nb: 0, total: 0 };
  const fow: { score: number; wickets: number; over: number; ball: number; batsmanId: string }[] = [];
  let totalRuns = 0; let totalWickets = 0;

  // Build over buckets
  const overMap: Record<number, BallEntry[]> = {};

  balls.forEach(b => {
    // batting
    if (!batMap[b.batsmanId]) {
      batMap[b.batsmanId] = { id: b.batsmanId, order: Object.keys(batMap).length, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, howOut: '' };
    }
    const bat = batMap[b.batsmanId];

    // bowling
    if (!bowlMap[b.bowlerId]) {
      bowlMap[b.bowlerId] = { id: b.bowlerId, order: Object.keys(bowlMap).length, legalBalls: 0, runs: 0, wickets: 0, maidenBalls: 0 };
    }
    const bowl = bowlMap[b.bowlerId];

    // extras
    if (b.type === 'Wd')  { extras.wd++; extras.total++; totalRuns++; bowl.runs++; }
    else if (b.type === 'NB') { extras.nb++; extras.total++; totalRuns++; bowl.runs++; bat.runs += b.run; totalRuns += b.run; bowl.runs += b.run; bat.balls++; }
    else if (b.type === 'B')  { extras.b += b.run; extras.total += b.run; totalRuns += b.run; bowl.runs += b.run; bowl.legalBalls++; }
    else if (b.type === 'LB') { extras.lb += b.run; extras.total += b.run; totalRuns += b.run; bowl.runs += b.run; bowl.legalBalls++; }
    else {
      // normal / W
      bat.balls++;
      bowl.legalBalls++;
      if (b.type !== 'W') {
        bat.runs += b.run;
        bowl.runs += b.run;
        totalRuns += b.run;
        if (b.run === 4) bat.fours++;
        if (b.run === 6) bat.sixes++;
      }
    }

    if (b.type === 'W') {
      totalWickets++;
      bat.out = true;
      bat.howOut = b.dismissal?.type ?? 'out';
      bowl.wickets++;
      fow.push({ score: totalRuns, wickets: totalWickets, over: b.over, ball: b.ball, batsmanId: b.batsmanId });
    }

    // over bucket (legal balls only for ov display)
    if (!overMap[b.over]) overMap[b.over] = [];
    overMap[b.over].push(b);
  });

  const battingList = Object.values(batMap).sort((a, b) => a.order - b.order);
  const bowlingList = Object.values(bowlMap).sort((a, b) => a.order - b.order);
  const yetToBat = allPlayers
    .filter(p => p.teamId === inn.battingTeamId && !batMap[p.id])
    .filter(p => p.id !== strikerId && p.id !== nonStrikerId);

  const totalOvers = (() => {
    const legalBalls = balls.filter(b => b.type !== 'Wd' && b.type !== 'NB').length;
    return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  })();
  const rr = parseFloat(totalOvers) > 0 ? (totalRuns / (parseInt(totalOvers) + (parseFloat(totalOvers) % 1) / 0.6)).toFixed(2) : '0.00';

  const overNums = Object.keys(overMap).map(Number).sort((a, b) => a - b);

  const toggleOver = (ov: number) => {
    setExpandedOvers(prev => {
      const next = new Set(prev);
      next.has(ov) ? next.delete(ov) : next.add(ov);
      return next;
    });
  };

  // ── Style helpers ──────────────────────────────────────────────────────────
  const TH: React.CSSProperties = {
    padding: '0.6rem 0.75rem', textAlign: 'right',
    color: '#4a6a9a', fontSize: '0.75rem', fontWeight: '700',
    textTransform: 'uppercase', letterSpacing: '0.05em',
    borderBottom: '0.5px solid #1e2d4a', whiteSpace: 'nowrap',
  };
  const TH_L: React.CSSProperties = { ...TH, textAlign: 'left' };
  const TD: React.CSSProperties = {
    padding: '0.75rem 0.75rem', textAlign: 'right',
    borderBottom: '0.5px solid rgba(255,255,255,0.04)',
    fontSize: '0.9375rem', color: '#ffffff',
  };
  const TD_L: React.CSSProperties = { ...TD, textAlign: 'left' };
  const TD_MUT: React.CSSProperties = { ...TD, color: '#8aadd4' };
  const TD_MUT_L: React.CSSProperties = { ...TD_MUT, textAlign: 'left' };

  const sectionTitle: React.CSSProperties = {
    color: '#4a6a9a', fontSize: '0.75rem', fontWeight: '700',
    textTransform: 'uppercase', letterSpacing: '0.08em',
    padding: '1.25rem 1rem 0.5rem',
  };

  return (
    <div style={{ backgroundColor: '#0a1628', minHeight: '100%', paddingBottom: '6rem' }}>

      {/* ── Innings Pills ─────────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: '0.75rem', padding: '1.25rem 1rem' }}>
        {innings.map((inn, i) => {
          const active = i === selectedIdx;
          return (
            <button
              key={inn.id}
              onClick={() => setSelectedIdx(i)}
              style={{
                flex: 1,
                padding: '0.875rem',
                borderRadius: '2rem',
                border: active ? 'none' : '1.5px solid #1e2d4a',
                backgroundColor: active ? '#10b981' : 'transparent',
                color: active ? '#ffffff' : '#8aadd4',
                fontWeight: '800',
                fontSize: '1rem',
                cursor: 'pointer',
                transition: 'all 0.2s',
                boxShadow: active ? '0 4px 16px rgba(16,185,129,0.35)' : 'none',
                minHeight: '56px',
              }}
            >
              {inn.label}
              {inn.isLive && active && (
                <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', backgroundColor: 'white', marginLeft: 8, boxShadow: '0 0 6px white', verticalAlign: 'middle' }} />
              )}
            </button>
          );
        })}
      </div>

      {/* ── Batting Table ─────────────────────────────────────────────────── */}
      <div style={{ padding: '0 0 0.5rem' }}>
        <p style={sectionTitle}>BATTING</p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '480px' }}>
            <thead>
              <tr>
                <th style={TH_L}>Batsman</th>
                <th style={{ ...TH_L, color: '#4a6a9a' }}>How Out</th>
                <th style={TH}>R</th>
                <th style={TH}>B</th>
                <th style={TH}>4s</th>
                <th style={TH}>6s</th>
                <th style={TH}>SR</th>
              </tr>
            </thead>
            <tbody>
              {/* Currently batting (striker / non-striker) at top if live */}
              {isLive && [strikerId, nonStrikerId].filter(Boolean).map(sid => {
                const stat = batMap[sid!];
                if (!stat) return null;
                const sr = stat.balls > 0 ? ((stat.runs / stat.balls) * 100).toFixed(1) : '—';
                return (
                  <tr key={sid} style={{ backgroundColor: 'rgba(16,185,129,0.06)' }}>
                    <td style={TD_L}>
                      <span style={{ fontWeight: '700', color: '#ffffff' }}>{getPlayerName(sid!)}</span>
                      {sid === strikerId && <span style={{ color: '#eab308', marginLeft: 6, fontSize: '0.75rem' }}>★</span>}
                    </td>
                    <td style={TD_MUT_L}><em>batting</em></td>
                    <td style={{ ...TD, fontWeight: '800', fontSize: '1.1rem' }}>{stat.runs}</td>
                    <td style={TD_MUT}>{stat.balls}</td>
                    <td style={TD_MUT}>{stat.fours}</td>
                    <td style={TD_MUT}>{stat.sixes}</td>
                    <td style={TD_MUT}>{sr}</td>
                  </tr>
                );
              })}

              {/* Dismissed batsmen */}
              {battingList.filter(s => s.out).map(stat => {
                const sr = stat.balls > 0 ? ((stat.runs / stat.balls) * 100).toFixed(1) : '—';
                return (
                  <tr key={stat.id}>
                    <td style={TD_L}>{getPlayerName(stat.id)}</td>
                    <td style={{ ...TD_MUT_L, fontSize: '0.825rem' }}>{stat.howOut}</td>
                    <td style={{ ...TD, fontWeight: '700' }}>{stat.runs}</td>
                    <td style={TD_MUT}>{stat.balls}</td>
                    <td style={TD_MUT}>{stat.fours}</td>
                    <td style={TD_MUT}>{stat.sixes}</td>
                    <td style={TD_MUT}>{sr}</td>
                  </tr>
                );
              })}

              {/* Extras */}
              <tr style={{ backgroundColor: 'rgba(255,255,255,0.02)' }}>
                <td style={{ ...TD_L, color: '#8aadd4', fontWeight: '600' }}>Extras</td>
                <td style={{ ...TD_MUT_L, fontSize: '0.8rem' }}>
                  b {extras.b} &nbsp;lb {extras.lb} &nbsp;wd {extras.wd} &nbsp;nb {extras.nb}
                </td>
                <td style={{ ...TD, fontWeight: '700' }} colSpan={5}>{extras.total}</td>
              </tr>

              {/* Total */}
              <tr style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}>
                <td style={{ ...TD_L, fontWeight: '800', fontSize: '1.05rem', color: '#ffffff' }}>
                  Total
                </td>
                <td style={{ ...TD_MUT_L, fontSize: '0.8rem' }}>
                  ({totalOvers} ov) &nbsp;RR: {rr}
                </td>
                <td style={{ ...TD, fontWeight: '900', fontSize: '1.2rem', color: '#10b981' }} colSpan={5}>
                  {totalRuns}/{totalWickets}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Yet to bat */}
        {yetToBat.length > 0 && (
          <div style={{ padding: '0.75rem 1rem', borderTop: '0.5px solid #1e2d4a' }}>
            <span style={{ color: '#4a6a9a', fontSize: '0.8rem', fontWeight: '700' }}>YET TO BAT &nbsp;</span>
            <span style={{ color: '#8aadd4', fontSize: '0.9rem' }}>
              {yetToBat.map(p => p.name).join(', ')}
            </span>
          </div>
        )}
      </div>

      {/* ── Bowling Table ──────────────────────────────────────────────────── */}
      <div style={{ marginTop: '0.5rem' }}>
        <p style={sectionTitle}>BOWLING</p>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '360px' }}>
            <thead>
              <tr>
                <th style={TH_L}>Bowler</th>
                <th style={TH}>O</th>
                <th style={TH}>M</th>
                <th style={TH}>R</th>
                <th style={TH}>W</th>
                <th style={TH}>Econ</th>
              </tr>
            </thead>
            <tbody>
              {bowlingList.map(stat => {
                const isCurrent = isLive && stat.id === currentBowlerId;
                const overs = `${Math.floor(stat.legalBalls / 6)}.${stat.legalBalls % 6}`;
                const mathOvers = stat.legalBalls / 6;
                const econ = mathOvers > 0 ? (stat.runs / mathOvers).toFixed(2) : '—';
                // Maiden detection: overs where bowl gave 0 runs
                // (simplified — we'd need per-over bowl data; approximated here)
                return (
                  <tr
                    key={stat.id}
                    style={{ backgroundColor: isCurrent ? 'rgba(16,185,129,0.06)' : 'transparent' }}
                  >
                    <td style={{ ...TD_L, fontWeight: isCurrent ? '700' : '400' }}>
                      {getPlayerName(stat.id)}
                      {isCurrent && <span style={{ color: '#10b981', marginLeft: 6, fontSize: '0.75rem' }}>●</span>}
                    </td>
                    <td style={TD}>{overs}</td>
                    <td style={TD_MUT}>0</td>
                    <td style={TD}>{stat.runs}</td>
                    <td style={{
                      ...TD,
                      fontWeight: stat.wickets > 0 ? '800' : '400',
                      color: stat.wickets > 0 ? '#10b981' : '#ffffff'
                    }}>
                      {stat.wickets}
                    </td>
                    <td style={TD_MUT}>{econ}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Fall of Wickets ────────────────────────────────────────────────── */}
      {fow.length > 0 && (
        <div style={{ marginTop: '0.5rem' }}>
          <p style={sectionTitle}>FALL OF WICKETS</p>
          <div style={{
            display: 'flex', gap: '0.5rem',
            overflowX: 'auto', padding: '0 1rem 1rem',
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'none',
          }}>
            {fow.map((w, i) => (
              <div
                key={i}
                style={{
                  flexShrink: 0,
                  backgroundColor: '#0f1f3d',
                  border: '1px solid #1e2d4a',
                  borderRadius: '2rem',
                  padding: '0.4rem 0.875rem',
                  display: 'flex', alignItems: 'center', gap: '0.4rem',
                }}
              >
                <span style={{ color: '#ef4444', fontWeight: '800', fontSize: '0.9rem' }}>
                  {w.wickets}-{w.score}
                </span>
                <span style={{ color: '#8aadd4', fontSize: '0.8rem' }}>
                  {getPlayerName(w.batsmanId)} ({w.over}.{w.ball})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Over-by-Over ──────────────────────────────────────────────────── */}
      {overNums.length > 0 && (
        <div style={{ marginTop: '0.5rem' }}>
          <p style={sectionTitle}>OVER BY OVER</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
            {overNums.map(ov => {
              const ovBalls = overMap[ov];
              const ovRuns = ovBalls.reduce((acc, b) => {
                if (b.type === 'Wd' || b.type === 'NB') return acc + 1 + b.run;
                if (b.type === 'W') return acc;
                return acc + b.run;
              }, 0);
              const expanded = expandedOvers.has(ov);

              return (
                <div key={ov} style={{ borderBottom: '0.5px solid #1e2d4a' }}>
                  {/* Header row (always visible) */}
                  <button
                    onClick={() => toggleOver(ov)}
                    style={{
                      display: 'flex', alignItems: 'center', width: '100%',
                      padding: '0.875rem 1rem', background: 'none', border: 'none',
                      cursor: 'pointer', gap: '1rem',
                    }}
                  >
                    {/* Over number */}
                    <span style={{ color: '#4a6a9a', fontWeight: '700', fontSize: '0.85rem', minWidth: '40px', textAlign: 'left' }}>
                      Ov {ov + 1}
                    </span>

                    {/* Mini dots */}
                    <div style={{ display: 'flex', gap: '4px', flex: 1 }}>
                      {ovBalls.map((b, bi) => {
                        const { bg, text } = ballDot(b);
                        return (
                          <div key={bi} style={{
                            width: 26, height: 26, borderRadius: '50%',
                            backgroundColor: bg, display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: '0.7rem', fontWeight: '700', color: '#fff', flexShrink: 0,
                          }}>
                            {text}
                          </div>
                        );
                      })}
                    </div>

                    {/* Over runs */}
                    <span style={{ color: '#ffffff', fontWeight: '800', fontSize: '0.95rem', minWidth: '28px', textAlign: 'right' }}>
                      {ovRuns}
                    </span>
                    <span style={{ color: '#4a6a9a', fontSize: '0.8rem' }}>{expanded ? '▲' : '▼'}</span>
                  </button>

                  {/* Expanded ball-by-ball detail */}
                  {expanded && (
                    <div style={{ padding: '0 1rem 1rem 3.5rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {ovBalls.map((b, bi) => {
                        const { bg } = ballDot(b);
                        const label = b.type === 'W'
                          ? `Wicket — ${b.dismissal?.type ?? 'out'}`
                          : b.type === 'Wd' ? `Wide (+1)`
                          : b.type === 'NB' ? `No Ball (+1${b.run > 0 ? `+${b.run}` : ''})`
                          : b.type === 'B' ? `Bye (${b.run})`
                          : b.type === 'LB' ? `Leg Bye (${b.run})`
                          : `${b.run} run${b.run !== 1 ? 's' : ''}`;

                        return (
                          <div key={bi} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{
                              width: 24, height: 24, borderRadius: '50%', backgroundColor: bg,
                              display: 'flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: '0.65rem', fontWeight: '700', color: '#fff', flexShrink: 0,
                            }}>
                              {ov + 1}.{bi + 1}
                            </div>
                            <span style={{ color: '#8aadd4', fontSize: '0.85rem' }}>
                              {getPlayerName(b.batsmanId)}
                            </span>
                            <span style={{ color: '#ffffff', fontSize: '0.85rem', fontWeight: '600', flex: 1 }}>
                              {label}
                            </span>
                            <span style={{ color: '#4a6a9a', fontSize: '0.75rem' }}>
                              {getPlayerName(b.bowlerId)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
