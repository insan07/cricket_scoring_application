import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../lib/supabase';
import { Team } from '../types';
import PointsTable from './PointsTable';

interface FixtureData {
  id: string;
  team_a_id: string | null;
  team_b_id: string | null;
  venue: string;
  scheduled_at: string;
  round: string;
  group_name: string | null;
  status: string;
  match?: MatchData;
}

interface MatchData {
  id: string;
  winner_id: string | null;
  status: string;
  result_text: string | null;
}

interface Props {
  tournamentId: string;
  format: string;
  teams: Team[];
}

const KNOCKOUT_ROUNDS_ORDER = [
  'Round of 64', 'Round of 32', 'Round of 16', 
  'Quarter Final', 'Semi Final', 'Final'
];

export default function TournamentBracket({ tournamentId, format, teams }: Props) {
  const [fixtures, setFixtures] = useState<FixtureData[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel('bracket_updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'fixtures' }, fetchData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, fetchData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [tournamentId]);

  const fetchData = async () => {
    try {
      const { data: fixData, error: fError } = await supabase
        .from('fixtures')
        .select('*')
        .eq('tournament_id', tournamentId)
        .order('scheduled_at', { ascending: true });
        
      if (fError) throw fError;

      if (!fixData || fixData.length === 0) {
        setFixtures([]);
        setIsLoading(false);
        return;
      }

      const { data: mData, error: mError } = await supabase
        .from('matches')
        .select('*')
        .in('fixture_id', fixData.map(f => f.id));

      if (mError) throw mError;

      const merged = fixData.map(f => ({
        ...f,
        match: (mData || []).find(m => m.fixture_id === f.id)
      }));

      setFixtures(merged);
    } catch (err) {
      console.error('Error loading bracket data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const getTeam = (id: string | null) => {
    if (!id) return { name: 'TBD', shortCode: 'TBD', color: '#64748b' };
    return teams.find(t => t.id === id) || { name: 'Unknown', shortCode: 'UNK', color: '#64748b' };
  };

  const renderStatusBadge = (fixtureStatus: string, matchStatus?: string) => {
    const status = matchStatus || fixtureStatus;
    
    if (status === 'completed') return <span className="badge badge-success">Completed</span>;
    if (status === 'ongoing') return <span className="badge badge-warning pulse-anim">Live</span>;
    if (status === 'abandoned' || status === 'tied') return <span className="badge badge-neutral">{status}</span>;
    
    return <span className="badge badge-neutral">Upcoming</span>;
  };

  const renderMatchSlot = (f: FixtureData) => {
    const teamA = getTeam(f.team_a_id);
    const teamB = getTeam(f.team_b_id);
    const isCompleted = f.match?.status === 'completed';
    const winnerId = f.match?.winner_id;

    return (
      <div key={f.id} className="match-slot">
        <div className="match-header">
          <span className="match-date">
            {new Date(f.scheduled_at).toLocaleDateString()} • {new Date(f.scheduled_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
          </span>
          {renderStatusBadge(f.status, f.match?.status)}
        </div>
        
        <div className="match-teams">
          <div className={`match-team ${winnerId === f.team_a_id ? 'winner' : ''} ${isCompleted && winnerId !== f.team_a_id ? 'loser' : ''}`}>
            <div className="team-info">
              <span className="team-color" style={{ backgroundColor: teamA.color }}></span>
              <span className="team-name">{teamA.name}</span>
            </div>
          </div>
          
          <div className={`match-team ${winnerId === f.team_b_id ? 'winner' : ''} ${isCompleted && winnerId !== f.team_b_id ? 'loser' : ''}`}>
            <div className="team-info">
              <span className="team-color" style={{ backgroundColor: teamB.color }}></span>
              <span className="team-name">{teamB.name}</span>
            </div>
          </div>
        </div>

        <div className="match-footer">
          <span className="match-venue">📍 {f.venue}</span>
          {f.match?.result_text && <span className="match-result">{f.match.result_text}</span>}
        </div>
      </div>
    );
  };

  const renderRoundRobin = () => {
    // Group by round
    const grouped = fixtures.reduce((acc, curr) => {
      if (!acc[curr.round]) acc[curr.round] = [];
      acc[curr.round].push(curr);
      return acc;
    }, {} as Record<string, FixtureData[]>);

    return (
      <div className="round-robin-container">
        {Object.keys(grouped).sort().map(round => (
          <div key={round} className="round-section">
            <h3 className="round-title">{round}</h3>
            <div className="fixtures-grid">
              {grouped[round].map(f => renderMatchSlot(f))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderKnockoutBracket = (knockoutFixtures: FixtureData[]) => {
    const roundsMap = knockoutFixtures.reduce((acc, curr) => {
      if (!acc[curr.round]) acc[curr.round] = [];
      acc[curr.round].push(curr);
      return acc;
    }, {} as Record<string, FixtureData[]>);

    // Sort rounds logically
    const availableRounds = Object.keys(roundsMap).sort((a, b) => {
      const idxA = KNOCKOUT_ROUNDS_ORDER.indexOf(a);
      const idxB = KNOCKOUT_ROUNDS_ORDER.indexOf(b);
      // If round is not in order list (e.g. Double Elim custom rounds), just sort alphabetically or keep original
      if (idxA === -1 || idxB === -1) return a.localeCompare(b);
      return idxA - idxB;
    });

    return (
      <div className="bracket-container">
        {availableRounds.map(round => (
          <div key={round} className="bracket-round">
            <h4 className="bracket-round-title">{round}</h4>
            <div className="bracket-matches">
              {roundsMap[round].map(f => renderMatchSlot(f))}
            </div>
          </div>
        ))}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="card">
        <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ color: 'var(--text-secondary)' }}>Loading bracket...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="tournament-visualizer">
      <style>{`
        .tournament-visualizer {
          width: 100%;
        }
        .badge {
          font-size: 0.75rem;
          padding: 0.25rem 0.5rem;
          border-radius: 9999px;
          font-weight: 600;
          text-transform: uppercase;
        }
        .badge-success { background: rgba(16, 185, 129, 0.2); color: #10b981; }
        .badge-warning { background: rgba(245, 158, 11, 0.2); color: #f59e0b; }
        .badge-neutral { background: rgba(148, 163, 184, 0.2); color: #94a3b8; }
        
        .pulse-anim { animation: pulse-opacity 2s infinite; }
        @keyframes pulse-opacity { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }

        .match-slot {
          background-color: var(--panel-bg);
          border: 1px solid var(--border-color);
          border-radius: 0.5rem;
          padding: 1rem;
          min-width: 280px;
          box-shadow: var(--shadow);
          transition: transform 0.2s;
        }
        .match-slot:hover {
          transform: translateY(-2px);
          border-color: rgba(16, 185, 129, 0.5);
        }

        .match-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
          border-bottom: 1px solid rgba(255,255,255,0.05);
          padding-bottom: 0.5rem;
        }
        .match-date {
          font-size: 0.75rem;
          color: var(--text-secondary);
        }

        .match-teams {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          margin-bottom: 1rem;
        }
        .match-team {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0.5rem;
          border-radius: 0.25rem;
          background: rgba(0,0,0,0.2);
        }
        .match-team.winner {
          background: rgba(16, 185, 129, 0.1);
          border-left: 3px solid var(--primary-color);
          font-weight: bold;
        }
        .match-team.loser {
          opacity: 0.5;
        }
        .team-info {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }
        .team-color {
          display: inline-block;
          width: 12px;
          height: 12px;
          border-radius: 50%;
        }

        .match-footer {
          display: flex;
          flex-direction: column;
          gap: 0.25rem;
          font-size: 0.75rem;
          color: var(--text-secondary);
        }
        .match-result {
          color: var(--primary-color);
          font-weight: 500;
        }

        /* Round Robin Grid */
        .round-section {
          margin-bottom: 2rem;
        }
        .round-title {
          font-size: 1.25rem;
          color: white;
          margin-bottom: 1rem;
          border-bottom: 1px solid var(--border-color);
          padding-bottom: 0.5rem;
        }
        .fixtures-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
          gap: 1.5rem;
        }

        /* Bracket Layout */
        .bracket-container {
          display: flex;
          flex-direction: row;
          overflow-x: auto;
          gap: 3rem;
          padding: 1rem 0;
          min-height: 500px;
        }
        .bracket-round {
          display: flex;
          flex-direction: column;
          justify-content: space-around;
          min-width: 300px;
        }
        .bracket-round-title {
          text-align: center;
          color: var(--text-secondary);
          margin-bottom: 2rem;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        .bracket-matches {
          display: flex;
          flex-direction: column;
          justify-content: space-around;
          flex-grow: 1;
          gap: 2rem;
        }

        /* Mobile Adjustments */
        @media (max-width: 768px) {
          .bracket-container {
            flex-direction: column;
            gap: 2rem;
          }
          .bracket-matches {
            gap: 1rem;
          }
        }
      `}</style>

      {format === 'Round Robin' && renderRoundRobin()}
      
      {format === 'Knockout' && renderKnockoutBracket(fixtures)}

      {(format === 'Group + Knockout' || format === 'Double Elimination') && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
          {format === 'Group + Knockout' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
              <div>
                <h3 style={{ color: 'white', marginBottom: '1rem' }}>Group A</h3>
                <PointsTable tournamentId={tournamentId} teams={teams.filter(t => fixtures.some(f => f.group_name === 'A' && (f.team_a_id === t.id || f.team_b_id === t.id)))} />
              </div>
              <div>
                <h3 style={{ color: 'white', marginBottom: '1rem' }}>Group B</h3>
                <PointsTable tournamentId={tournamentId} teams={teams.filter(t => fixtures.some(f => f.group_name === 'B' && (f.team_a_id === t.id || f.team_b_id === t.id)))} />
              </div>
            </div>
          )}
          
          <div>
            <h3 style={{ color: 'white', marginBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
              Bracket Stage
            </h3>
            {renderKnockoutBracket(fixtures.filter(f => !f.group_name))}
          </div>
        </div>
      )}
    </div>
  );
}
