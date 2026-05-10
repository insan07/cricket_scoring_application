import { useState } from 'react';
import { Team } from '../types';

interface Props {
  teams: Team[];
  onUpdate: (teams: Team[]) => void;
  onNext: () => void;
  onBack: () => void;
}

export default function Step2Teams({ teams, onUpdate, onNext, onBack }: Props) {
  const [name, setName] = useState('');
  const [shortCode, setShortCode] = useState('');
  const [color, setColor] = useState('#10b981');

  const handleAddTeam = () => {
    if (!name || shortCode.length !== 3) return;
    
    const newTeam: Team = {
      id: crypto.randomUUID(),
      name,
      shortCode: shortCode.toUpperCase(),
      color,
      players: [],
      playerCount: 11
    };
    
    onUpdate([...teams, newTeam]);
    setName('');
    setShortCode('');
  };

  const handleRemove = (id: string) => {
    onUpdate(teams.filter(t => t.id !== id));
  };

  const handleUpdatePlayerCount = (id: string, delta: number) => {
    onUpdate(teams.map(t => {
      if (t.id === id) {
        const current = t.playerCount || 11;
        const newCount = Math.max(2, Math.min(15, current + delta));
        return { ...t, playerCount: newCount };
      }
      return t;
    }));
  };

  const isValid = teams.length >= 2 && teams.length <= 16;

  return (
    <div>
      <h2 style={{ marginBottom: '0.5rem', color: 'white' }}>Add Teams</h2>
      <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', fontSize: '0.875rem' }}>
        Add between 2 and 16 teams. Current: {teams.length}
      </p>

      <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: '1fr 100px 80px auto', alignItems: 'end', marginBottom: '2rem' }}>
        <div>
          <label className="label">Team Name</label>
          <input
            className="input-field"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="e.g. Royal Challengers"
          />
        </div>
        <div>
          <label className="label">Code (3 letters)</label>
          <input
            className="input-field"
            value={shortCode}
            onChange={e => setShortCode(e.target.value.substring(0, 3).toUpperCase())}
            placeholder="RCB"
            maxLength={3}
          />
        </div>
        <div>
          <label className="label">Color</label>
          <input
            type="color"
            className="input-field"
            style={{ padding: '0.25rem', height: '42px' }}
            value={color}
            onChange={e => setColor(e.target.value)}
          />
        </div>
        <button 
          className="btn btn-secondary" 
          style={{ height: '42px' }}
          onClick={handleAddTeam}
          disabled={!name || shortCode.length !== 3 || teams.length >= 16}
        >
          Add
        </button>
      </div>

      <div style={{ display: 'grid', gap: '1rem', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))' }}>
        {teams.map(team => (
          <div key={team.id} style={{
            padding: '1rem',
            backgroundColor: '#0f172a',
            border: `1px solid var(--border-color)`,
            borderLeft: `4px solid ${team.color}`,
            borderRadius: '0.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div>
              <div style={{ fontWeight: 'bold' }}>{team.shortCode}</div>
              <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>{team.name}</div>
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', backgroundColor: 'var(--bg-color)', borderRadius: '0.25rem', overflow: 'hidden' }}>
                <button 
                  style={{ border: 'none', background: 'none', color: 'white', padding: '0.25rem 0.5rem', cursor: 'pointer' }}
                  onClick={() => handleUpdatePlayerCount(team.id, -1)}
                  disabled={(team.playerCount || 11) <= 2}
                >−</button>
                <span style={{ padding: '0 0.5rem', fontSize: '0.875rem' }}>{(team.playerCount || 11)} plyrs</span>
                <button 
                  style={{ border: 'none', background: 'none', color: 'white', padding: '0.25rem 0.5rem', cursor: 'pointer' }}
                  onClick={() => handleUpdatePlayerCount(team.id, 1)}
                  disabled={(team.playerCount || 11) >= 15}
                >+</button>
              </div>
              <button
                style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: '0.25rem' }}
                onClick={() => handleRemove(team.id)}
              >✕</button>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2rem' }}>
        <button className="btn btn-secondary" onClick={onBack}>← Back</button>
        <button className="btn btn-primary" onClick={onNext} disabled={!isValid}>
          Next Step →
        </button>
      </div>
    </div>
  );
}
