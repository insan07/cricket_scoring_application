import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { Team } from '../types';

interface MatchInfo {
  id: string;
  fixture_id: string;
  winner_id: string | null;
  status: 'scheduled' | 'ongoing' | 'completed' | 'abandoned' | 'tied';
  fixture: {
    team_a_id: string;
    team_b_id: string;
  };
}

interface InningsInfo {
  match_id: string;
  batting_team_id: string;
  bowling_team_id: string;
  total_runs: number;
  overs_completed: number;
}

interface PointsTableRow {
  teamId: string;
  teamName: string;
  shortName: string;
  color: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
  noResult: number;
  points: number;
  nrr: number;
  runsScored: number;
  oversFacedMath: number;
  runsConceded: number;
  oversBowledMath: number;
}

interface Props {
  tournamentId: string;
  teams: Team[];
  topQualifiersCount?: number;
}

// Convert cricket over format (e.g., 19.3) to math format (e.g., 19.5)
const toMathOvers = (overs: number): number => {
  const o = Math.floor(overs);
  const b = Math.round((overs - o) * 10);
  return o + (b / 6);
};

export default function PointsTable({ tournamentId, teams, topQualifiersCount = 4 }: Props) {
  const [matches, setMatches] = useState<MatchInfo[]>([]);
  const [innings, setInnings] = useState<InningsInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sortConfig, setSortConfig] = useState<{ key: keyof PointsTableRow, direction: 'asc' | 'desc' }>({ key: 'points', direction: 'desc' });

  const fetchData = async () => {
    try {
      // Fetch matches linked to this tournament's fixtures
      const { data: fixtures } = await supabase
        .from('fixtures')
        .select('id, team_a_id, team_b_id')
        .eq('tournament_id', tournamentId);
        
      if (!fixtures || fixtures.length === 0) {
        setIsLoading(false);
        return;
      }

      const fixtureIds = fixtures.map(f => f.id);

      const { data: mData } = await supabase
        .from('matches')
        .select('id, fixture_id, winner_id, status')
        .in('fixture_id', fixtureIds);

      // Join matches with their fixture team info manually for calculation
      const matchesWithTeams = (mData || []).map(m => {
        const fix = fixtures.find(f => f.id === m.fixture_id);
        return { ...m, fixture: { team_a_id: fix?.team_a_id, team_b_id: fix?.team_b_id } };
      }) as MatchInfo[];

      const matchIds = matchesWithTeams.map(m => m.id);
      
      let iData: InningsInfo[] = [];
      if (matchIds.length > 0) {
        const { data } = await supabase
          .from('innings')
          .select('match_id, batting_team_id, bowling_team_id, total_runs, overs_completed')
          .in('match_id', matchIds);
        iData = data || [];
      }

      setMatches(matchesWithTeams);
      setInnings(iData);
    } catch (err) {
      console.error("Error fetching points table data:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!tournamentId) return;
    fetchData();

    // Subscribe to realtime changes
    const channel = supabase
      .channel('points_table_updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, () => fetchData())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'innings' }, () => fetchData())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId]);

  const tableData = useMemo(() => {
    const stats: Record<string, PointsTableRow> = {};
    
    teams.forEach(t => {
      stats[t.id] = {
        teamId: t.id,
        teamName: t.name,
        shortName: t.shortCode || t.name.substring(0, 3).toUpperCase(),
        color: t.color || '#10b981',
        played: 0, won: 0, lost: 0, tied: 0, noResult: 0, points: 0,
        nrr: 0, runsScored: 0, oversFacedMath: 0, runsConceded: 0, oversBowledMath: 0
      };
    });

    // Calculate W/L/T/NR and Points
    matches.forEach(m => {
      if (!m.fixture.team_a_id || !m.fixture.team_b_id) return;
      const teamA = stats[m.fixture.team_a_id];
      const teamB = stats[m.fixture.team_b_id];
      
      if (!teamA || !teamB) return;

      if (m.status === 'completed' || m.status === 'tied' || m.status === 'abandoned') {
        teamA.played += 1;
        teamB.played += 1;

        if (m.status === 'abandoned') {
          teamA.noResult += 1;
          teamB.noResult += 1;
          teamA.points += 1;
          teamB.points += 1;
        } else if (m.status === 'tied') {
          teamA.tied += 1;
          teamB.tied += 1;
          teamA.points += 1;
          teamB.points += 1;
        } else if (m.status === 'completed') {
          if (m.winner_id === teamA.teamId) {
            teamA.won += 1;
            teamA.points += 2;
            teamB.lost += 1;
          } else if (m.winner_id === teamB.teamId) {
            teamB.won += 1;
            teamB.points += 2;
            teamA.lost += 1;
          }
        }
      }
    });

    // Calculate NRR components from Innings
    innings.forEach(inn => {
      const batting = stats[inn.batting_team_id];
      const bowling = stats[inn.bowling_team_id];
      
      if (batting) {
        batting.runsScored += inn.total_runs;
        batting.oversFacedMath += toMathOvers(inn.overs_completed);
      }
      if (bowling) {
        bowling.runsConceded += inn.total_runs;
        bowling.oversBowledMath += toMathOvers(inn.overs_completed);
      }
    });

    // Finalize NRR
    Object.values(stats).forEach(team => {
      const scoredRate = team.oversFacedMath > 0 ? (team.runsScored / team.oversFacedMath) : 0;
      const concededRate = team.oversBowledMath > 0 ? (team.runsConceded / team.oversBowledMath) : 0;
      team.nrr = scoredRate - concededRate;
    });

    // Sort data
    const sorted = Object.values(stats).sort((a, b) => {
      let aVal = a[sortConfig.key];
      let bVal = b[sortConfig.key];
      
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return sortConfig.direction === 'asc' ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      
      // Fallback tie-breaker for points is NRR
      if (sortConfig.key === 'points' && aVal === bVal) {
        return sortConfig.direction === 'asc' ? a.nrr - b.nrr : b.nrr - a.nrr;
      }

      return sortConfig.direction === 'asc' ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });

    return sorted;
  }, [teams, matches, innings, sortConfig]);

  const requestSort = (key: keyof PointsTableRow) => {
    let direction: 'asc' | 'desc' = 'desc';
    if (sortConfig.key === key && sortConfig.direction === 'desc') {
      direction = 'asc';
    }
    setSortConfig({ key, direction });
  };

  if (isLoading) {
    return (
      <div className="card">
        <h3 style={{ marginBottom: '1rem', color: 'white' }}>Points Table</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {[...Array(6)].map((_, i) => (
            <div key={i} style={{ height: '40px', backgroundColor: 'var(--border-color)', borderRadius: '0.25rem', animation: 'pulse 1.5s infinite' }} />
          ))}
        </div>
        <style>{`@keyframes pulse { 0% { opacity: 0.6; } 50% { opacity: 0.3; } 100% { opacity: 0.6; } }`}</style>
      </div>
    );
  }

  return (
    <div className="card" style={{ overflowX: 'auto' }}>
      <h3 style={{ marginBottom: '1.5rem', color: 'white' }}>Points Table</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'center' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)', fontSize: '0.875rem' }}>
            <th style={{ padding: '0.75rem', textAlign: 'left' }}>Pos</th>
            <th style={{ padding: '0.75rem', textAlign: 'left', cursor: 'pointer' }} onClick={() => requestSort('teamName')}>Team</th>
            <th style={{ padding: '0.75rem', cursor: 'pointer' }} onClick={() => requestSort('played')}>P</th>
            <th style={{ padding: '0.75rem', cursor: 'pointer' }} onClick={() => requestSort('won')}>W</th>
            <th style={{ padding: '0.75rem', cursor: 'pointer' }} onClick={() => requestSort('lost')}>L</th>
            <th style={{ padding: '0.75rem', cursor: 'pointer' }} onClick={() => requestSort('tied')}>T</th>
            <th style={{ padding: '0.75rem', cursor: 'pointer' }} onClick={() => requestSort('noResult')}>NR</th>
            <th style={{ padding: '0.75rem', cursor: 'pointer', color: sortConfig.key === 'points' ? 'var(--primary-color)' : 'inherit' }} onClick={() => requestSort('points')}>Pts</th>
            <th style={{ padding: '0.75rem', cursor: 'pointer' }} onClick={() => requestSort('nrr')}>NRR</th>
          </tr>
        </thead>
        <tbody>
          {tableData.map((row, index) => {
            const isTopQualifier = index < topQualifiersCount;
            return (
              <tr 
                key={row.teamId} 
                style={{ 
                  borderBottom: '1px solid rgba(30, 41, 59, 0.5)',
                  backgroundColor: isTopQualifier ? 'rgba(16, 185, 129, 0.05)' : 'transparent',
                  borderLeft: isTopQualifier ? `3px solid var(--primary-color)` : '3px solid transparent'
                }}
              >
                <td style={{ padding: '1rem', textAlign: 'left', fontWeight: 'bold' }}>{index + 1}</td>
                <td style={{ padding: '1rem', textAlign: 'left' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: row.color }}></span>
                    <span style={{ fontWeight: '500' }}>{row.shortName}</span>
                  </div>
                </td>
                <td style={{ padding: '1rem' }}>{row.played}</td>
                <td style={{ padding: '1rem' }}>{row.won}</td>
                <td style={{ padding: '1rem' }}>{row.lost}</td>
                <td style={{ padding: '1rem' }}>{row.tied}</td>
                <td style={{ padding: '1rem' }}>{row.noResult}</td>
                <td style={{ padding: '1rem', fontWeight: 'bold', color: 'var(--text-primary)' }}>{row.points}</td>
                <td style={{ padding: '1rem', fontFamily: 'monospace' }}>
                  {row.nrr > 0 ? '+' : ''}{row.nrr.toFixed(3)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
