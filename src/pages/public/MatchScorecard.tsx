import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { Helmet } from 'react-helmet-async';

interface Props {
  matchId: string;
}

/* ── Single-match live view (localStorage) ─────────────────── */
function SingleMatchLive({ matchId }: { matchId: string }) {
  const [state, setState] = useState<any>(null);
  const [matchMeta, setMatchMeta] = useState<any>(null);

  const load = useCallback(() => {
    try {
      const savedState = localStorage.getItem(`match_state_${matchId}`);
      const matchesJson = localStorage.getItem('single_matches');
      if (matchesJson) {
        const matches = JSON.parse(matchesJson);
        const m = matches.find((x: any) => x.id === matchId);
        setMatchMeta(m ?? null);
      }
      if (savedState) setState(JSON.parse(savedState));
    } catch (e) { console.error(e); }
  }, [matchId]);

  useEffect(() => {
    load();
    // Poll every 5 s so spectators see live updates
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [load]);

  if (!matchMeta) return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a1628', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ fontSize: '3rem' }}>🏏</div>
      <p style={{ color: '#8aadd4', fontSize: '1.25rem' }}>Match not found</p>
      <p style={{ color: '#4a6a9a', fontSize: '0.875rem' }}>ID: {matchId}</p>
    </div>
  );

  const teamA = matchMeta.teamA ?? 'Team A';
  const teamB = matchMeta.teamB ?? 'Team B';
  const overs = matchMeta.overs ?? 20;

  if (!state) return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a1628', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ fontSize: '3rem' }}>⏳</div>
      <h2 style={{ color: 'white', margin: 0 }}>{teamA} vs {teamB}</h2>
      <p style={{ color: '#8aadd4' }}>Waiting for match to start...</p>
      <p style={{ color: '#4a6a9a', fontSize: '0.75rem' }}>Refreshing every 5 seconds</p>
    </div>
  );

  const {
    runs = 0, wickets = 0, legalBalls = 0,
    currentInnings = 1, target = 0,
    batterStats = {}, ballLog = [],
    strikerId = '', nonStrikerId = '', bowlerId = '',
    currentOverBalls = [], lastUpdated
  } = state;

  const oversStr = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  const crr = legalBalls > 0 ? (runs / (legalBalls / 6)).toFixed(2) : '0.00';
  const remainingBalls = (overs * 6) - legalBalls;
  const rrr = currentInnings === 2 && remainingBalls > 0
    ? ((target - runs) / (remainingBalls / 6)).toFixed(2) : null;

  // Build player name map from matchMeta
  const pCount = matchMeta.playerCount || 11;
  const playersA: Record<string, string> = {};
  const playersB: Record<string, string> = {};
  // Use custom names if provided
  if (matchMeta.playersA) {
    matchMeta.playersA.forEach((name: string, i: number) => { playersA[`pA_${i}`] = name; });
  } else {
    for (let i = 0; i < pCount; i++) playersA[`pA_${i}`] = `Player ${i + 1}`;
  }
  if (matchMeta.playersB) {
    matchMeta.playersB.forEach((name: string, i: number) => { playersB[`pB_${i}`] = name; });
  } else {
    for (let i = 0; i < pCount; i++) playersB[`pB_${i}`] = `Player ${i + 1}`;
  }

  const getName = (id: string) => {
    if (id.startsWith('pA_')) return playersA[id] ?? id;
    if (id.startsWith('pB_')) return playersB[id] ?? id;
    return id;
  };

  // Bowler stats from ballLog
  const bowlerBalls = (ballLog as any[]).filter((b: any) => b.bowlerId === bowlerId && b.type !== 'Wd' && b.type !== 'NB').length;
  const bowlerRuns = (ballLog as any[]).filter((b: any) => b.bowlerId === bowlerId).reduce((a: number, b: any) => a + (b.run || 0), 0);
  const bowlerWkts = (ballLog as any[]).filter((b: any) => b.bowlerId === bowlerId && b.type === 'W').length;

  const strikerSt = batterStats[strikerId] ?? { runs: 0, balls: 0 };
  const nonSt = batterStats[nonStrikerId] ?? { runs: 0, balls: 0 };

  const timeAgo = lastUpdated
    ? (() => {
        const s = Math.floor((Date.now() - lastUpdated) / 1000);
        if (s < 10) return 'Just now';
        if (s < 60) return `${s}s ago`;
        return `${Math.floor(s / 60)}m ago`;
      })()
    : '—';

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a1628', color: 'white' }}>
      <Helmet>
        <title>{teamA} vs {teamB} — Live Score</title>
      </Helmet>

      {/* LIVE badge */}
      <div style={{ backgroundColor: '#0f1f3d', padding: '0.75rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid #1e2d4a' }}>
        <div>
          <span style={{ color: '#8aadd4', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>CricScore Live</span>
          <h2 style={{ margin: 0, fontSize: '1rem', color: 'white' }}>{teamA} vs {teamB}</h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'rgba(16,185,129,0.1)', padding: '0.4rem 0.9rem', borderRadius: '2rem', border: '1px solid rgba(16,185,129,0.3)' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: '#10b981', animation: 'livePulse 2s infinite' }} />
          <span style={{ color: '#10b981', fontWeight: 'bold', fontSize: '0.8rem' }}>LIVE</span>
        </div>
      </div>

      {/* Score Hero */}
      <div style={{ background: 'linear-gradient(to bottom, #0f1f3d, #0a1628)', padding: '2rem 1.5rem', textAlign: 'center', borderBottom: '1px solid #1e2d4a' }}>
        <div style={{ display: 'inline-block', backgroundColor: 'var(--primary-color, #10b981)', color: 'white', padding: '0.2rem 0.8rem', borderRadius: '1rem', fontSize: '0.7rem', fontWeight: 'bold', marginBottom: '1rem', letterSpacing: '0.05em' }}>
          {currentInnings === 1 ? '1ST INNINGS' : '2ND INNINGS • CHASING'}
        </div>
        <h1 style={{ fontSize: '5.5rem', margin: '0 0 0.5rem', color: 'white', lineHeight: 1, fontWeight: 900 }}>
          {runs}<span style={{ color: '#ef4444' }}>/{wickets}</span>
        </h1>
        {currentInnings === 2 && (
          <div style={{ color: '#fbbf24', fontSize: '1.1rem', fontWeight: 'bold', marginBottom: '0.75rem' }}>
            Need {target - runs} runs in {remainingBalls} balls
          </div>
        )}
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          {[
            ['OVERS', oversStr],
            ['CRR', crr],
            ...(rrr ? [['RRR', rrr]] : []),
            ...(currentInnings === 2 ? [['TARGET', String(target)]] : []),
          ].map(([lbl, val]) => (
            <div key={lbl} style={{ backgroundColor: 'rgba(255,255,255,0.06)', padding: '0.6rem 1rem', borderRadius: '0.5rem' }}>
              <div style={{ color: '#8aadd4', fontSize: '0.65rem', fontWeight: 700 }}>{lbl}</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Batters */}
      <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #1e2d4a' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ color: '#eab308' }}>🏏</span>
            <span style={{ color: 'white', fontWeight: 'bold' }}>{getName(strikerId) || '—'}</span>
            <span style={{ color: '#eab308', fontSize: '0.7rem' }}>★</span>
          </div>
          <div style={{ textAlign: 'right', color: 'white' }}>
            <span style={{ fontWeight: 'bold' }}>{strikerSt.runs}</span>
            <span style={{ color: '#8aadd4', fontSize: '0.85rem' }}> ({strikerSt.balls})</span>
            <span style={{ color: '#8aadd4', fontSize: '0.75rem', marginLeft: '0.4rem' }}>
              SR: {strikerSt.balls > 0 ? ((strikerSt.runs / strikerSt.balls) * 100).toFixed(1) : '0.0'}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ color: '#8aadd4', paddingLeft: '1.5rem' }}>{getName(nonStrikerId) || '—'}</div>
          <div style={{ color: '#8aadd4', fontSize: '0.85rem' }}>
            {nonSt.runs} ({nonSt.balls})
          </div>
        </div>
        <div style={{ marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px dashed #1e2d4a', display: 'flex', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span>🥎</span>
            <span style={{ color: 'white', fontWeight: 'bold' }}>{getName(bowlerId) || '—'}</span>
          </div>
          <div style={{ color: '#8aadd4', fontSize: '0.85rem' }}>
            {bowlerWkts}-{bowlerRuns} ({Math.floor(bowlerBalls / 6)}.{bowlerBalls % 6})
          </div>
        </div>
      </div>

      {/* This Over */}
      <div style={{ padding: '1rem 1.5rem', backgroundColor: '#0f1f3d', borderBottom: '1px solid #1e2d4a' }}>
        <p style={{ color: '#8aadd4', margin: '0 0 0.75rem', fontSize: '0.75rem', fontWeight: 700 }}>THIS OVER</p>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {Array.from({ length: 6 }).map((_, i) => {
            const b = currentOverBalls[i];
            let bg = 'transparent', border = '2px solid #1e2d4a', text = '';
            if (b) {
              text = b;
              border = 'none';
              if (b === '0') bg = '#4b5563';
              else if (b === '1') bg = '#10b981';
              else if (b === '2' || b === '3') bg = '#14b8a6';
              else if (b === '4') bg = '#3b82f6';
              else if (b === '5' || b === '6') bg = '#a855f7';
              else if (b === 'W') bg = '#ef4444';
              else if (b === 'Wd' || b === 'NB') bg = '#f97316';
            }
            return (
              <div key={i} style={{ width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: bg, color: 'white', fontWeight: 'bold', fontSize: '0.95rem', border }}>
                {text}
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div style={{ padding: '1rem 1.5rem', textAlign: 'center', color: '#4a6a9a', fontSize: '0.75rem' }}>
        Updated {timeAgo} • Refreshes every 5s
      </div>

      <style>{`
        @keyframes livePulse {
          0%,100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(1.3); }
        }
      `}</style>
    </div>
  );
}

/* ── Tournament match live view (Supabase) ─────────────────── */
function TournamentMatchLive({ matchId }: { matchId: string }) {
  const [match, setMatch] = useState<any>(null);
  const [innings, setInnings] = useState<any[]>([]);
  const [balls, setBalls] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [players, setPlayers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInningsId, setSelectedInningsId] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    loadData();
    const channel = supabase
      .channel(`match_${matchId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, loadData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'innings', filter: `match_id=eq.${matchId}` }, loadData)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'balls' }, loadData)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [matchId]);

  const loadData = async () => {
    try {
      const { data: mData } = await supabase.from('matches').select('*, fixture:fixtures(*)').eq('id', matchId).single();
      if (!mData) return;
      setMatch(mData);
      const { data: tms } = await supabase.from('teams').select('*').in('id', [mData.fixture.team_a_id, mData.fixture.team_b_id]);
      setTeams(tms || []);
      const { data: pls } = await supabase.from('players').select('*').in('team_id', tms?.map((t: any) => t.id) || []);
      setPlayers(pls || []);
      const { data: inn } = await supabase.from('innings').select('*').eq('match_id', matchId).order('created_at', { ascending: true });
      setInnings(inn || []);
      if (inn && inn.length > 0 && !selectedInningsId) setSelectedInningsId(inn[inn.length - 1].id);
      if (inn && inn.length > 0) {
        const { data: bll } = await supabase.from('balls').select('*').in('innings_id', inn.map((i: any) => i.id)).order('created_at', { ascending: true });
        setBalls(bll || []);
      }
      setLastUpdated(new Date());
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const getPlayerName = (id: string) => players.find(p => p.id === id)?.name || 'Unknown';
  const getTeamCode = (id: string) => teams.find(t => t.id === id)?.shortCode || 'UNK';
  const getTeamName = (id: string) => teams.find(t => t.id === id)?.name || 'Unknown';

  if (loading) return <div style={{ padding: '2rem', color: 'white', textAlign: 'center' }}>Loading Scorecard...</div>;
  if (!match) return <div style={{ padding: '2rem', color: 'white', textAlign: 'center' }}>Match not found.</div>;

  const currentInnings = innings.find(i => i.id === selectedInningsId) || innings[0];
  if (!currentInnings) return <div style={{ padding: '2rem', color: 'white', textAlign: 'center' }}>No innings data yet.</div>;

  const innBalls = balls.filter(b => b.innings_id === currentInnings.id);
  const isSecondInnings = innings.findIndex(i => i.id === currentInnings.id) > 0;
  const firstInnings = isSecondInnings ? innings[0] : null;
  const targetRuns = firstInnings ? firstInnings.total_runs + 1 : null;
  const lastBall = innBalls.length > 0 ? innBalls[innBalls.length - 1] : null;
  const timeAgo = (() => {
    const s = Math.floor((new Date().getTime() - lastUpdated.getTime()) / 1000);
    if (s < 10) return 'Just now';
    if (s < 60) return `${s}s ago`;
    return `${Math.floor(s / 60)}m ago`;
  })();

  const oversData: Record<number, { balls: any[], runs: number }> = {};
  innBalls.forEach(b => {
    if (!oversData[b.over_number]) oversData[b.over_number] = { balls: [], runs: 0 };
    oversData[b.over_number].balls.push(b);
    oversData[b.over_number].runs += b.runs + (b.extras_type ? 1 : 0);
  });
  const allOversSorted = Object.entries(oversData).map(([ov, data]) => ({ over: parseInt(ov), ...data })).sort((a, b) => b.over - a.over);
  const currentOver = allOversSorted[0] ?? null;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a1628', color: 'white' }}>
      <Helmet>
        <title>{getTeamCode(match.fixture.team_a_id)} vs {getTeamCode(match.fixture.team_b_id)} — Live Score</title>
      </Helmet>
      <div style={{ padding: '2rem 1.5rem', background: 'linear-gradient(to bottom, #0f1f3d, #0a1628)', borderBottom: '1px solid #1e2d4a' }}>
        <p style={{ color: '#8aadd4', margin: '0 0 0.5rem', fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {match.fixture.round} • {match.fixture.venue}
        </p>
        <h2 style={{ margin: '0 0 1rem' }}>{getTeamName(match.fixture.team_a_id)} vs {getTeamName(match.fixture.team_b_id)}</h2>
        <h1 style={{ fontSize: '5rem', margin: 0, lineHeight: 1, fontWeight: 900 }}>
          {currentInnings.total_runs}<span style={{ color: '#ef4444' }}>/{currentInnings.wickets}</span>
        </h1>
        <div style={{ display: 'flex', gap: '0.75rem', marginTop: '1rem', flexWrap: 'wrap' }}>
          {[
            ['OVERS', currentInnings.overs_completed],
            ['CRR', currentInnings.overs_completed > 0 ? (currentInnings.total_runs / currentInnings.overs_completed).toFixed(2) : '0.00'],
            ...(isSecondInnings && targetRuns ? [['TARGET', targetRuns]] : []),
          ].map(([lbl, val]) => (
            <div key={String(lbl)} style={{ backgroundColor: 'rgba(255,255,255,0.06)', padding: '0.6rem 1rem', borderRadius: '0.5rem' }}>
              <div style={{ color: '#8aadd4', fontSize: '0.65rem', fontWeight: 700 }}>{lbl}</div>
              <div style={{ fontSize: '1.1rem', fontWeight: 700 }}>{val}</div>
            </div>
          ))}
        </div>
      </div>
      {currentOver && (
        <div style={{ padding: '1rem 1.5rem', backgroundColor: '#0f1f3d', borderBottom: '1px solid #1e2d4a' }}>
          <p style={{ color: '#8aadd4', margin: '0 0 0.75rem', fontSize: '0.75rem', fontWeight: 700 }}>THIS OVER</p>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {Array.from({ length: 6 }).map((_, i) => {
              const b = currentOver.balls[i];
              let bg = 'transparent', border = '2px solid #1e2d4a'; let text: any = '';
              if (b) {
                text = b.is_wicket ? 'W' : (b.extras_type ? b.extras_type[0].toUpperCase() : b.runs);
                border = 'none';
                if (text === 'W') bg = '#ef4444';
                else if (String(text) === '6' || String(text) === '5') bg = '#a855f7';
                else if (String(text) === '4') bg = '#3b82f6';
                else if (['1','2','3'].includes(String(text))) bg = '#10b981';
                else if (String(text) === '0') bg = '#4b5563';
                else bg = '#f97316';
              }
              return <div key={i} style={{ width: 38, height: 38, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: bg, color: 'white', fontWeight: 'bold', fontSize: '0.95rem', border }}>{text}</div>;
            })}
          </div>
        </div>
      )}
      {lastBall && (
        <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid #1e2d4a' }}>
          <p style={{ color: '#8aadd4', margin: '0 0 0.5rem', fontSize: '0.75rem', fontWeight: 700 }}>LAST BALL</p>
          <p style={{ margin: 0, color: 'white' }}>{getPlayerName(lastBall.batsman_id)} — {lastBall.is_wicket ? '⚡ WICKET' : `${lastBall.runs} run${lastBall.runs !== 1 ? 's' : ''}`}</p>
        </div>
      )}
      <div style={{ padding: '1rem 1.5rem', textAlign: 'center', color: '#4a6a9a', fontSize: '0.75rem' }}>
        Updated {timeAgo}
      </div>
      <style>{`@keyframes livePulse { 0%,100%{opacity:1} 50%{opacity:0.5} }`}</style>
    </div>
  );
}

/* ── Router: single vs tournament ──────────────────────────── */
export default function MatchScorecard({ matchId }: Props) {
  const isSingle = matchId.startsWith('sm_');
  return isSingle
    ? <SingleMatchLive matchId={matchId} />
    : <TournamentMatchLive matchId={matchId} />;
}
