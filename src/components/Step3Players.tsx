import { useState } from 'react';
import { Team, Player, PlayerRole } from '../types';

interface Props {
  teams: Team[];
  onUpdate: (teams: Team[]) => void;
  onNext: () => void;
  onBack: () => void;
}

export default function Step3Players({ teams, onUpdate, onNext, onBack }: Props) {
  const [activeTeamId, setActiveTeamId] = useState<string>(teams[0]?.id || '');
  const [playerName, setPlayerName] = useState('');
  const [playerRole, setPlayerRole] = useState<PlayerRole>('batsman');

  const activeTeam = teams.find(t => t.id === activeTeamId);

  const handleAddPlayer = () => {
    if (!playerName || !activeTeamId) return;

    const newPlayer: Player = {
      id: crypto.randomUUID(),
      name: playerName,
      role: playerRole
    };

    onUpdate(teams.map(t => {
      if (t.id === activeTeamId) {
        return { ...t, players: [...t.players, newPlayer] };
      }
      return t;
    }));

    setPlayerName('');
  };

  const handleRemovePlayer = (teamId: string, playerId: string) => {
    onUpdate(teams.map(t => {
      if (t.id === teamId) {
        return { ...t, players: t.players.filter(p => p.id !== playerId) };
      }
      return t;
    }));
  };

  const handleNextIntercept = () => {
    // Auto-generate missing players
    const updatedTeams = teams.map(t => {
      const required = t.playerCount || 11;
      if (t.players.length < required) {
        const newPlayers = [...t.players];
        for (let i = t.players.length + 1; i <= required; i++) {
          newPlayers.push({
            id: crypto.randomUUID(),
            name: `Player ${i}`,
            role: i <= 5 ? 'batsman' : i === 6 ? 'wicketkeeper' : i <= 8 ? 'all-rounder' : 'bowler'
          });
        }
        return { ...t, players: newPlayers };
      }
      return t;
    });
    onUpdate(updatedTeams);
    onNext();
  };

  const isValid = true;

  return (
    <div>
      <h2 style={{ marginBottom: '0.5rem', color: 'white' }}>Add Players</h2>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.875rem' }}>
        Add players or click Next to auto-generate remaining slots.
      </p>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', overflowX: 'auto', paddingBottom: '0.5rem' }}>
        {teams.map(team => (
          <button
            key={team.id}
            className={`btn ${activeTeamId === team.id ? 'btn-primary' : 'btn-secondary'}`}
            style={{ 
              borderColor: activeTeamId === team.id ? team.color : 'var(--border-color)',
              backgroundColor: activeTeamId === team.id ? team.color : 'transparent',
              whiteSpace: 'nowrap'
            }}
            onClick={() => setActiveTeamId(team.id)}
          >
            {team.shortCode} ({team.players.length}/{team.playerCount || 11})
          </button>
        ))}
      </div>

      {activeTeam && (
        <div style={{ backgroundColor: '#0f172a', padding: '1.5rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>
          <h3 style={{ marginBottom: '1rem', color: activeTeam.color }}>{activeTeam.name} Squad</h3>
          
          <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: '1fr auto auto', alignItems: 'end', marginBottom: '2rem' }}>
            <div>
              <label className="label">Player Name</label>
              <input
                className="input-field"
                value={playerName}
                onChange={e => setPlayerName(e.target.value)}
                placeholder="e.g. Virat Kohli"
              />
            </div>
            <div>
              <label className="label">Role</label>
              <select 
                className="input-field"
                value={playerRole}
                onChange={e => setPlayerRole(e.target.value as PlayerRole)}
              >
                <option value="batsman">Batsman</option>
                <option value="bowler">Bowler</option>
                <option value="all-rounder">All-Rounder</option>
                <option value="wicketkeeper">Wicketkeeper</option>
              </select>
            </div>
            <button 
              className="btn btn-secondary" 
              style={{ height: '42px' }}
              onClick={handleAddPlayer}
              disabled={!playerName}
            >
              Add
            </button>
          </div>

          <div style={{ display: 'grid', gap: '0.5rem', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))' }}>
            {activeTeam.players.map(player => (
              <div key={player.id} style={{
                padding: '0.75rem',
                backgroundColor: 'var(--panel-bg)',
                border: '1px solid var(--border-color)',
                borderRadius: '0.25rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
              }}>
                <div>
                  <span style={{ fontWeight: '500' }}>{player.name}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginLeft: '0.5rem', textTransform: 'capitalize' }}>
                    • {player.role}
                  </span>
                </div>
                <button 
                  style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer' }}
                  onClick={() => handleRemovePlayer(activeTeam.id, player.id)}
                >
                  ✕
                </button>
              </div>
            ))}
            {activeTeam.players.length === 0 && (
              <div style={{ color: 'var(--text-secondary)', gridColumn: '1 / -1', textAlign: 'center', padding: '1rem' }}>
                No players added yet.
              </div>
            )}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2rem' }}>
        <button className="btn btn-secondary" onClick={onBack}>← Back</button>
        <button className="btn btn-primary" onClick={handleNextIntercept} disabled={!isValid}>
          Review & Create →
        </button>
      </div>
    </div>
  );
}
