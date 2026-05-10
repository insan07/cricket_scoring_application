import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { Team, Player } from '../types';

interface Props {
  tournamentId: string;
}

type Tab = 'batting' | 'bowling' | 'fielding';

export default function TournamentStats({ tournamentId }: Props) {
  const [tab, setTab] = useState<Tab>('batting');
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState('all');
  
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [balls, setBalls] = useState<any[]>([]);
  const [inningsMap, setInningsMap] = useState<Record<string, string>>({}); // innings_id -> match_id
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [tournamentId]);

  const loadData = async () => {
    try {
      setIsLoading(true);
      // Fetch Teams & Players
      const { data: tms } = await supabase.from('teams').select('*').eq('tournament_id', tournamentId);
      const teamsData = tms || [];
      setTeams(teamsData);

      if (teamsData.length === 0) {
        setIsLoading(false);
        return;
      }

      const { data: pls } = await supabase.from('players').select('*').in('team_id', teamsData.map(t => t.id));
      setPlayers(pls || []);

      // Fetch Hierarchy: Fixtures -> Matches -> Innings -> Balls
      const { data: fix } = await supabase.from('fixtures').select('id').eq('tournament_id', tournamentId);
      if (!fix || fix.length === 0) return;

      const { data: mch } = await supabase.from('matches').select('id').in('fixture_id', fix.map(f => f.id));
      if (!mch || mch.length === 0) return;

      const { data: inn } = await supabase.from('innings').select('id, match_id').in('match_id', mch.map(m => m.id));
      if (!inn || inn.length === 0) return;

      const iMap: Record<string, string> = {};
      inn.forEach(i => iMap[i.id] = i.match_id);
      setInningsMap(iMap);

      // Fetch Balls
      // Note: For massive tournaments, this should be paginated or done via SQL View.
      // For this wizard/demo scale, fetching all balls is viable.
      const { data: bll } = await supabase.from('balls').select('*').in('innings_id', inn.map(i => i.id));
      setBalls(bll || []);

    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const battingStats = useMemo(() => {
    const stats: Record<string, any> = {};
    
    players.forEach(p => {
      stats[p.id] = {
        id: p.id,
        name: p.name,
        teamId: p.team_id, // ensure correct field from Supabase
        matches: new Set(),
        innings: new Set(),
        runs: 0,
        ballsFaced: 0,
        fours: 0,
        sixes: 0,
        outs: 0,
        runsPerInnings: {} as Record<string, number>
      };
    });

    balls.forEach(b => {
      if (!b.batsman_id || !stats[b.batsman_id]) return;
      const stat = stats[b.batsman_id];
      const matchId = inningsMap[b.innings_id];

      stat.matches.add(matchId);
      stat.innings.add(b.innings_id);
      
      stat.runs += b.runs;
      if (b.extras_type !== 'wide') {
        stat.ballsFaced += 1;
      }
      if (b.runs === 4) stat.fours += 1;
      if (b.runs === 6) stat.sixes += 1;
      
      if (!stat.runsPerInnings[b.innings_id]) stat.runsPerInnings[b.innings_id] = 0;
      stat.runsPerInnings[b.innings_id] += b.runs;

      if (b.is_wicket && b.wicket_type !== 'run_out' && b.wicket_type !== 'retired_hurt') {
        // Simple assumption: striker gets out unless run out (run out needs proper batsman logic, omitted for brevity)
        stat.outs += 1;
      }
    });

    return Object.values(stats).map(s => {
      const highestScore = Math.max(0, ...Object.values(s.runsPerInnings as number[]));
      const fifties = Object.values(s.runsPerInnings as number[]).filter(r => r >= 50 && r < 100).length;
      const hundreds = Object.values(s.runsPerInnings as number[]).filter(r => r >= 100).length;
      const average = s.outs > 0 ? (s.runs / s.outs) : s.runs; // If 0 outs, average is total runs (undefined mathematically but standard in cricket)
      const strikeRate = s.ballsFaced > 0 ? (s.runs / s.ballsFaced) * 100 : 0;

      return {
        ...s,
        matchesPlayed: s.matches.size,
        inningsPlayed: s.innings.size,
        highestScore,
        fifties,
        hundreds,
        average,
        strikeRate
      };
    }).filter(s => s.inningsPlayed > 0).sort((a, b) => b.runs - a.runs);
  }, [balls, players, inningsMap]);

  const bowlingStats = useMemo(() => {
    const stats: Record<string, any> = {};
    
    players.forEach(p => {
      stats[p.id] = {
        id: p.id,
        name: p.name,
        teamId: p.team_id,
        matches: new Set(),
        legalBalls: 0,
        runsConceded: 0,
        wickets: 0,
        statsPerMatch: {} as Record<string, { w: number, r: number }>
      };
    });

    balls.forEach(b => {
      if (!b.bowler_id || !stats[b.bowler_id]) return;
      const stat = stats[b.bowler_id];
      const matchId = inningsMap[b.innings_id];

      stat.matches.add(matchId);
      
      if (!stat.statsPerMatch[matchId]) stat.statsPerMatch[matchId] = { w: 0, r: 0 };

      // Runs conceded = runs off bat + wide + no ball extras (assuming extras_type dictates)
      const runs = b.runs + (b.extras_type === 'wide' || b.extras_type === 'no_ball' ? 1 : 0);
      stat.runsConceded += runs;
      stat.statsPerMatch[matchId].r += runs;

      if (b.extras_type !== 'wide' && b.extras_type !== 'no_ball') {
        stat.legalBalls += 1;
      }

      if (b.is_wicket && !['run_out', 'retired_hurt', 'obstructing', 'timed_out'].includes(b.wicket_type)) {
        stat.wickets += 1;
        stat.statsPerMatch[matchId].w += 1;
      }
    });

    return Object.values(stats).map(s => {
      const matchStats = Object.values(s.statsPerMatch as {w: number, r: number}[]);
      let bestWickets = -1;
      let bestRuns = 999;
      
      matchStats.forEach(m => {
        if (m.w > bestWickets || (m.w === bestWickets && m.r < bestRuns)) {
          bestWickets = m.w;
          bestRuns = m.r;
        }
      });

      const overs = Math.floor(s.legalBalls / 6) + ((s.legalBalls % 6) / 10);
      const mathOvers = s.legalBalls / 6;
      const average = s.wickets > 0 ? s.runsConceded / s.wickets : 0;
      const economy = mathOvers > 0 ? s.runsConceded / mathOvers : 0;
      const strikeRate = s.wickets > 0 ? s.legalBalls / s.wickets : 0;

      return {
        ...s,
        matchesPlayed: s.matches.size,
        overs: overs.toFixed(1),
        bestFigures: bestWickets >= 0 ? `${bestWickets}/${bestRuns}` : '-',
        average,
        economy,
        strikeRate
      };
    }).filter(s => s.legalBalls > 0).sort((a, b) => b.wickets - a.wickets);
  }, [balls, players, inningsMap]);

  const fieldingStats = useMemo(() => {
    const stats: Record<string, any> = {};
    
    players.forEach(p => {
      stats[p.id] = {
        id: p.id,
        name: p.name,
        teamId: p.team_id,
        catches: 0,
        stumpings: 0,
        runOuts: 0
      };
    });

    balls.forEach(b => {
      if (!b.is_wicket || !b.fielder_id || !stats[b.fielder_id]) return;
      const stat = stats[b.fielder_id];

      if (b.wicket_type === 'caught') stat.catches += 1;
      if (b.wicket_type === 'stumped') stat.stumpings += 1;
      if (b.wicket_type === 'run_out') stat.runOuts += 1;
    });

    return Object.values(stats)
      .filter(s => s.catches > 0 || s.stumpings > 0 || s.runOuts > 0)
      .sort((a, b) => (b.catches + b.stumpings + b.runOuts) - (a.catches + a.stumpings + a.runOuts));
  }, [balls, players]);

  const getTeamName = (teamId: string) => teams.find(t => t.id === teamId)?.shortCode || 'UNK';

  const filterData = (data: any[]) => {
    return data.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase());
      const matchesTeam = teamFilter === 'all' || item.teamId === teamFilter;
      return matchesSearch && matchesTeam;
    });
  };

  if (isLoading) {
    return <div style={{ color: 'var(--text-secondary)', padding: '2rem', textAlign: 'center' }}>Loading Tournament Stats...</div>;
  }

  return (
    <div className="card">
      <h2 style={{ color: 'white', marginBottom: '1.5rem' }}>Tournament Leaderboard</h2>
      
      {/* Filters */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', flexWrap: 'wrap' }}>
        <input 
          type="text" 
          className="input-field" 
          style={{ maxWidth: '250px' }} 
          placeholder="Search player..." 
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        <select 
          className="input-field" 
          style={{ maxWidth: '200px' }}
          value={teamFilter}
          onChange={e => setTeamFilter(e.target.value)}
        >
          <option value="all">All Teams</option>
          {teams.map(t => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
        {(['batting', 'bowling', 'fielding'] as Tab[]).map(t => (
          <button 
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '0.5rem 1.5rem',
              background: 'none',
              border: 'none',
              color: tab === t ? 'var(--primary-color)' : 'var(--text-secondary)',
              fontWeight: tab === t ? 'bold' : 'normal',
              borderBottom: tab === t ? '2px solid var(--primary-color)' : '2px solid transparent',
              cursor: 'pointer',
              textTransform: 'capitalize',
              fontSize: '1rem'
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Tables */}
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '0.75rem', textAlign: 'left' }}>Player</th>
              <th style={{ padding: '0.75rem', textAlign: 'left' }}>Team</th>
              {tab === 'batting' && (
                <>
                  <th>Mat</th><th>Inn</th><th>Runs</th><th>HS</th><th>Ave</th><th>SR</th><th>100</th><th>50</th><th>4s</th><th>6s</th>
                </>
              )}
              {tab === 'bowling' && (
                <>
                  <th>Mat</th><th>Ovs</th><th>Wkts</th><th>BBI</th><th>Ave</th><th>Econ</th><th>SR</th>
                </>
              )}
              {tab === 'fielding' && (
                <>
                  <th>Catches</th><th>Stumpings</th><th>Run Outs</th><th>Total</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {tab === 'batting' && filterData(battingStats).map((row, index) => (
              <tr key={row.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <td style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 'bold' }}>
                  {row.name} {index === 0 && search === '' && teamFilter === 'all' && <span title="Orange Cap">🏆</span>}
                </td>
                <td style={{ padding: '0.75rem', textAlign: 'left' }}>{getTeamName(row.teamId)}</td>
                <td>{row.matchesPlayed}</td>
                <td>{row.inningsPlayed}</td>
                <td style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{row.runs}</td>
                <td>{row.highestScore}</td>
                <td>{row.average.toFixed(2)}</td>
                <td>{row.strikeRate.toFixed(2)}</td>
                <td>{row.hundreds}</td>
                <td>{row.fifties}</td>
                <td>{row.fours}</td>
                <td>{row.sixes}</td>
              </tr>
            ))}

            {tab === 'bowling' && filterData(bowlingStats).map((row, index) => (
              <tr key={row.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <td style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 'bold' }}>
                  {row.name} {index === 0 && search === '' && teamFilter === 'all' && <span title="Purple Cap">🏆</span>}
                </td>
                <td style={{ padding: '0.75rem', textAlign: 'left' }}>{getTeamName(row.teamId)}</td>
                <td>{row.matchesPlayed}</td>
                <td>{row.overs}</td>
                <td style={{ fontWeight: 'bold', color: 'var(--text-primary)' }}>{row.wickets}</td>
                <td>{row.bestFigures}</td>
                <td>{row.average.toFixed(2)}</td>
                <td>{row.economy.toFixed(2)}</td>
                <td>{row.strikeRate.toFixed(2)}</td>
              </tr>
            ))}

            {tab === 'fielding' && filterData(fieldingStats).map((row) => (
              <tr key={row.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                <td style={{ padding: '0.75rem', textAlign: 'left', fontWeight: 'bold' }}>{row.name}</td>
                <td style={{ padding: '0.75rem', textAlign: 'left' }}>{getTeamName(row.teamId)}</td>
                <td>{row.catches}</td>
                <td>{row.stumpings}</td>
                <td>{row.runOuts}</td>
                <td style={{ fontWeight: 'bold', color: 'var(--primary-color)' }}>{row.catches + row.stumpings + row.runOuts}</td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Empty States */}
        {tab === 'batting' && filterData(battingStats).length === 0 && <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>No batting stats found.</p>}
        {tab === 'bowling' && filterData(bowlingStats).length === 0 && <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>No bowling stats found.</p>}
        {tab === 'fielding' && filterData(fieldingStats).length === 0 && <p style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-secondary)' }}>No fielding stats found.</p>}
      </div>
    </div>
  );
}
