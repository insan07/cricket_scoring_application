import { useMemo } from 'react';
import { BallEntry, ScorecardInnings } from './ScorecardTab';

interface Props {
  innings: ScorecardInnings[];
  totalOvers: number;
}

/* ── helpers ──────────────────────────────────────────────────── */
function MetricCard({ label, value, sub, accent }: { label: string; value: string | number; sub?: string; accent?: string }) {
  return (
    <div style={{
      backgroundColor: '#0f1f3d', borderRadius: '0.875rem',
      border: '1px solid #1e2d4a', padding: '1rem',
      display: 'flex', flexDirection: 'column', gap: '0.25rem',
    }}>
      <span style={{ color: '#4a6a9a', fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.07em' }}>{label}</span>
      <span style={{ color: accent ?? '#ffffff', fontSize: '1.75rem', fontWeight: '900', lineHeight: '1' }}>{value}</span>
      {sub && <span style={{ color: '#8aadd4', fontSize: '0.75rem' }}>{sub}</span>}
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ color: '#4a6a9a', fontSize: '0.72rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.08em', padding: '1.25rem 0 0.5rem 0', margin: 0 }}>
      {children}
    </p>
  );
}

/* ── derive stats from ball log ───────────────────────────────── */
function deriveStats(balls: BallEntry[], players: { id: string; name: string; teamId: string }[], strikerId?: string, nonStrikerId?: string, bowlerId?: string) {
  const batMap: Record<string, { name: string; runs: number; balls: number; fours: number; sixes: number; out: boolean }> = {};
  const bowlMap: Record<string, { name: string; legalBalls: number; runs: number; wickets: number }> = {};
  const partnerships: { runs: number; balls: number; ids: string[]; current: boolean }[] = [];

  let currentPship = { runs: 0, balls: 0, ids: [] as string[] };
  let totalRuns = 0; let totalWickets = 0;

  balls.forEach(b => {
    const bname = players.find(p => p.id === b.batsmanId)?.name ?? b.batsmanId;
    const bowling = players.find(p => p.id === b.bowlerId)?.name ?? b.bowlerId;

    if (!batMap[b.batsmanId]) batMap[b.batsmanId] = { name: bname, runs: 0, balls: 0, fours: 0, sixes: 0, out: false };
    if (!bowlMap[b.bowlerId]) bowlMap[b.bowlerId] = { name: bowling, legalBalls: 0, runs: 0, wickets: 0 };

    const bat = batMap[b.batsmanId];
    const bowl = bowlMap[b.bowlerId];

    if (b.type === 'W') {
      bowl.wickets++;
      bat.out = true;
      totalWickets++;
      partnerships.push({ ...currentPship, current: false });
      currentPship = { runs: 0, balls: 0, ids: [] };
    } else if (b.type === 'Wd') {
      bowl.runs++; totalRuns++;
    } else if (b.type === 'NB') {
      bowl.runs++; totalRuns++;
      bat.runs += b.run; bat.balls++; bowl.runs += b.run; totalRuns += b.run;
    } else {
      bat.balls++;
      bowl.legalBalls++;
      bat.runs += b.run;
      bowl.runs += b.run;
      totalRuns += b.run;
      if (b.run === 4) bat.fours++;
      if (b.run === 6) bat.sixes++;
      currentPship.runs += b.run;
      currentPship.balls++;
      if (!currentPship.ids.includes(b.batsmanId)) currentPship.ids.push(b.batsmanId);
    }
  });

  // current partnership
  const livePship = { ...currentPship, current: true };

  const legalBalls = balls.filter(b => b.type !== 'Wd' && b.type !== 'NB').length;
  const oversFrac = Math.floor(legalBalls / 6) + (legalBalls % 6) / 10;
  const rr = legalBalls > 0 ? (totalRuns / (legalBalls / 6)).toFixed(2) : '0.00';

  return { batMap, bowlMap, partnerships, livePship, totalRuns, totalWickets, oversFrac, rr };
}

/* ── Over bar chart ───────────────────────────────────────────── */
function OverChart({ balls }: { balls: BallEntry[] }) {
  const overMap: Record<number, { runs: number; wicket: boolean }> = {};
  balls.forEach(b => {
    if (!overMap[b.over]) overMap[b.over] = { runs: 0, wicket: false };
    if (b.type === 'W') overMap[b.over].wicket = true;
    else overMap[b.over].runs += b.run + (b.type === 'Wd' || b.type === 'NB' ? 1 : 0);
  });

  const overs = Object.entries(overMap).sort((a, b) => +a[0] - +b[0]);
  const maxRuns = Math.max(...overs.map(([, v]) => v.runs), 1);

  return (
    <div style={{ display: 'flex', gap: '4px', alignItems: 'flex-end', height: '80px', padding: '0' }}>
      {overs.map(([ov, data]) => {
        const pct = (data.runs / maxRuns) * 100;
        const barColor = data.runs >= 9 ? '#f59e0b' : data.runs >= 5 ? '#10b981' : '#4b5563';
        return (
          <div key={ov} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '2px', position: 'relative' }}>
            {data.wicket && <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#ef4444', flexShrink: 0 }} title="Wicket" />}
            {!data.wicket && <div style={{ height: 8 }} />}
            <div style={{ width: '100%', backgroundColor: barColor, borderRadius: '3px 3px 0 0', height: `${Math.max(pct, 4)}%`, minHeight: 3, transition: 'height 0.4s ease' }} />
            <span style={{ color: '#4a6a9a', fontSize: '0.55rem', fontWeight: '700' }}>{+ov + 1}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ── Main Component ───────────────────────────────────────────── */
export default function StatsTab({ innings, totalOvers }: Props) {
  const inn = innings[innings.length - 1];

  const { batMap, bowlMap, partnerships, livePship, totalRuns, totalWickets, oversFrac, rr } = useMemo(
    () => (inn ? deriveStats(inn.balls, inn.allPlayers, inn.strikerId, inn.nonStrikerId, inn.currentBowlerId) : {
      batMap: {}, bowlMap: {}, partnerships: [], livePship: { runs: 0, balls: 0, ids: [], current: true },
      totalRuns: 0, totalWickets: 0, oversFrac: 0, rr: '0.00',
    }),
    [inn]
  );

  const getPlayerName = (id: string) => inn?.allPlayers.find(p => p.id === id)?.name ?? id;

  const batList = Object.entries(batMap).sort((a, b) => b[1].runs - a[1].runs);
  const bowlList = Object.entries(bowlMap).sort((a, b) => b[1].wickets - a[1].wickets || a[1].runs - b[1].runs);
  const maxPshipRuns = Math.max(...partnerships.map(p => p.runs), livePship.runs, 1);

  const TH: React.CSSProperties = { padding: '0.5rem 0.6rem', textAlign: 'right', color: '#4a6a9a', fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', borderBottom: '0.5px solid #1e2d4a', whiteSpace: 'nowrap' };
  const THL: React.CSSProperties = { ...TH, textAlign: 'left' };
  const TD: React.CSSProperties = { padding: '0.7rem 0.6rem', textAlign: 'right', color: 'white', fontSize: '0.9rem', borderBottom: '0.5px solid rgba(255,255,255,0.04)' };
  const TDL: React.CSSProperties = { ...TD, textAlign: 'left' };

  return (
    <div style={{ backgroundColor: '#0a1628', minHeight: '100%', padding: '0 1rem 5rem', color: 'white' }}>

      {/* ── 1. Summary Pills ── */}
      <SectionTitle>Match Summary</SectionTitle>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <MetricCard label="Total Runs" value={totalRuns} accent="#10b981" />
        <MetricCard label="Wickets" value={totalWickets} accent="#ef4444" />
        <MetricCard label="Overs" value={oversFrac.toFixed(1)} />
        <MetricCard label="Run Rate" value={rr} sub="runs per over" accent="#3b82f6" />
      </div>

      {/* ── 2. Batting ── */}
      <SectionTitle>Batting</SectionTitle>
      <div style={{ overflowX: 'auto', backgroundColor: '#0f1f3d', borderRadius: '0.875rem', border: '1px solid #1e2d4a' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '340px' }}>
          <thead>
            <tr><th style={THL}>Batsman</th><th style={TH}>R</th><th style={TH}>B</th><th style={TH}>4s</th><th style={TH}>6s</th><th style={TH}>SR</th></tr>
          </thead>
          <tbody>
            {batList.map(([id, s]) => {
              const isCurrent = (id === inn?.strikerId || id === inn?.nonStrikerId) && inn?.isLive;
              const sr = s.balls > 0 ? ((s.runs / s.balls) * 100).toFixed(1) : '—';
              return (
                <tr key={id} style={{ backgroundColor: isCurrent ? 'rgba(16,185,129,0.06)' : 'transparent' }}>
                  <td style={TDL}>
                    {isCurrent && <span style={{ color: '#eab308', marginRight: 6 }}>🏏</span>}
                    {s.name}
                    {!s.out && !isCurrent && <span style={{ color: '#4a6a9a', fontSize: '0.75rem', marginLeft: 4 }}> not out</span>}
                  </td>
                  <td style={{ ...TD, fontWeight: '800' }}>{s.runs}</td>
                  <td style={{ ...TD, color: '#8aadd4' }}>{s.balls}</td>
                  <td style={{ ...TD, color: '#8aadd4' }}>{s.fours}</td>
                  <td style={{ ...TD, color: '#8aadd4' }}>{s.sixes}</td>
                  <td style={{ ...TD, color: '#8aadd4' }}>{sr}</td>
                </tr>
              );
            })}
            {batList.length === 0 && (
              <tr><td colSpan={6} style={{ padding: '1.5rem', textAlign: 'center', color: '#4a6a9a' }}>No batting data yet</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── 3. Bowling ── */}
      <SectionTitle>Bowling</SectionTitle>
      <div style={{ overflowX: 'auto', backgroundColor: '#0f1f3d', borderRadius: '0.875rem', border: '1px solid #1e2d4a' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '300px' }}>
          <thead>
            <tr><th style={THL}>Bowler</th><th style={TH}>O</th><th style={TH}>R</th><th style={TH}>W</th><th style={TH}>Econ</th></tr>
          </thead>
          <tbody>
            {bowlList.map(([id, s]) => {
              const isCurrent = id === inn?.currentBowlerId && inn?.isLive;
              const overs = `${Math.floor(s.legalBalls / 6)}.${s.legalBalls % 6}`;
              const econ = s.legalBalls > 0 ? (s.runs / (s.legalBalls / 6)).toFixed(2) : '—';
              return (
                <tr key={id} style={{ backgroundColor: isCurrent ? 'rgba(16,185,129,0.06)' : 'transparent' }}>
                  <td style={TDL}>
                    {isCurrent && <span style={{ color: '#10b981', marginRight: 6 }}>●</span>}
                    {s.name}
                  </td>
                  <td style={TD}>{overs}</td>
                  <td style={TD}>{s.runs}</td>
                  <td style={{ ...TD, fontWeight: '800', color: s.wickets > 0 ? '#10b981' : 'white' }}>{s.wickets}</td>
                  <td style={{ ...TD, color: '#8aadd4' }}>{econ}</td>
                </tr>
              );
            })}
            {bowlList.length === 0 && (
              <tr><td colSpan={5} style={{ padding: '1.5rem', textAlign: 'center', color: '#4a6a9a' }}>No bowling data yet</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* ── 4. Partnership Tracker ── */}
      <SectionTitle>Partnership Tracker</SectionTitle>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {[...partnerships, livePship].filter(p => p.balls > 0 || p.runs > 0).map((p, i) => {
          const barPct = (p.runs / maxPshipRuns) * 100;
          const isLive = p.current && inn?.isLive;
          return (
            <div key={i} style={{ backgroundColor: '#0f1f3d', borderRadius: '0.75rem', border: `1px solid ${isLive ? '#10b981' : '#1e2d4a'}`, padding: '0.75rem 1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ color: isLive ? '#10b981' : '#8aadd4', fontSize: '0.85rem', fontWeight: '700' }}>
                  {isLive ? '● ' : ''}{p.ids.map(id => getPlayerName(id)).join(' & ') || `Pship ${i + 1}`}
                </span>
                <span style={{ color: 'white', fontWeight: '800' }}>{p.runs} <span style={{ color: '#4a6a9a', fontWeight: '400', fontSize: '0.8rem' }}>({p.balls}b)</span></span>
              </div>
              <div style={{ height: 8, backgroundColor: '#0a1628', borderRadius: 4 }}>
                <div style={{
                  height: '100%', borderRadius: 4,
                  width: `${Math.max(barPct, 2)}%`,
                  backgroundColor: isLive ? '#10b981' : '#3b82f6',
                  boxShadow: isLive ? '0 0 8px rgba(16,185,129,0.5)' : 'none',
                  animation: isLive ? 'pulse-bar 2s ease-in-out infinite' : 'none',
                  transition: 'width 0.5s ease',
                }} />
              </div>
            </div>
          );
        })}
        {partnerships.length === 0 && livePship.balls === 0 && (
          <p style={{ color: '#4a6a9a', textAlign: 'center', padding: '1rem' }}>No partnership data yet</p>
        )}
      </div>

      {/* ── 5. Over Chart ── */}
      <SectionTitle>Runs Per Over</SectionTitle>
      <div style={{ backgroundColor: '#0f1f3d', borderRadius: '0.875rem', border: '1px solid #1e2d4a', padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.5rem', fontSize: '0.7rem', color: '#4a6a9a' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, backgroundColor: '#4b5563' }} />0–4</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, backgroundColor: '#10b981' }} />5–8</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: 2, backgroundColor: '#f59e0b' }} />9+</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', backgroundColor: '#ef4444' }} />W</span>
        </div>
        {inn?.balls.length ? <OverChart balls={inn.balls} /> : (
          <p style={{ color: '#4a6a9a', textAlign: 'center', padding: '1rem 0', margin: 0 }}>Score some balls to see the chart</p>
        )}
      </div>

      <style>{`
        @keyframes pulse-bar {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.7; }
        }
      `}</style>
    </div>
  );
}
