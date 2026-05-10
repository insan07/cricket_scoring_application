import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

export interface StoredMatch {
  id: string;
  teamA: string;
  teamB: string;
  overs: number;
  playerCount?: number;
  playerCountA?: number;
  playerCountB?: number;
  status: 'in_progress' | 'completed' | 'abandoned';
  currentScore?: number;
  currentWickets?: number;
  currentOvers?: number;
  result?: string;
  lastUpdated: number;
}

const STORAGE_KEY = 'single_matches';
const STORAGE_WARNING_BYTES = 3.5 * 1024 * 1024; // 3.5 MB

function formatDate(ts: number) {
  const d = new Date(ts);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function getLocalStorageSize() {
  let total = 0;
  for (const key in localStorage) {
    if (Object.prototype.hasOwnProperty.call(localStorage, key)) {
      total += (localStorage.getItem(key)?.length ?? 0) * 2; // UTF-16
    }
  }
  return total;
}

export default function MatchHistory() {
  const navigate = useNavigate();
  const [matches, setMatches] = useState<StoredMatch[]>([]);
  const [storageWarning, setStorageWarning] = useState(false);
  const [filter, setFilter] = useState<'all' | 'in_progress' | 'completed' | 'abandoned'>('all');

  useEffect(() => {
    loadMatches();
    if (getLocalStorageSize() > STORAGE_WARNING_BYTES) setStorageWarning(true);
  }, []);

  const loadMatches = () => {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as StoredMatch[];
      setMatches(data.sort((a, b) => b.lastUpdated - a.lastUpdated));
    } catch (_) {}
  };

  const abandonMatch = (id: string) => {
    const updated = matches.map(m => m.id === id ? { ...m, status: 'abandoned' as const, lastUpdated: Date.now() } : m);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setMatches(updated);
  };

  const deleteMatch = (id: string) => {
    const updated = matches.filter(m => m.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setMatches(updated);
  };

  const exportAndClear = () => {
    const blob = new Blob([JSON.stringify(matches, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `cricscore_history_${Date.now()}.json`; a.click();
    const old = matches.filter(m => m.status !== 'in_progress');
    const keep = matches.filter(m => m.status === 'in_progress');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keep));
    setMatches(keep);
    setStorageWarning(false);
  };

  const statusConfig = {
    in_progress: { label: 'Live', color: '#10b981', bg: 'rgba(16,185,129,0.1)', border: '#10b981' },
    completed:   { label: 'Completed', color: '#3b82f6', bg: 'rgba(59,130,246,0.1)', border: '#3b82f6' },
    abandoned:   { label: 'Abandoned', color: '#6b7280', bg: 'rgba(107,114,128,0.1)', border: '#374151' },
  };

  const filtered = filter === 'all' ? matches : matches.filter(m => m.status === filter);

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a1628', color: 'white', paddingBottom: '2rem' }}>

      {/* Header */}
      <div style={{ backgroundColor: '#0f1f3d', borderBottom: '1px solid #1e2d4a', padding: '1.25rem 1.5rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button onClick={() => navigate('/')} style={{ background: 'none', border: '1px solid #1e2d4a', borderRadius: '50%', width: 40, height: 40, color: '#8aadd4', fontSize: '1.25rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>←</button>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.25rem', fontWeight: '900' }}>📋 Match History</h1>
          <p style={{ margin: 0, color: '#8aadd4', fontSize: '0.8rem' }}>{matches.length} match{matches.length !== 1 ? 'es' : ''} stored</p>
        </div>
      </div>

      {/* Storage Warning */}
      {storageWarning && (
        <div style={{ margin: '1rem', padding: '1rem', backgroundColor: 'rgba(234,179,8,0.1)', border: '1px solid #eab308', borderRadius: '0.75rem' }}>
          <p style={{ margin: '0 0 0.75rem', color: '#eab308', fontWeight: '700' }}>⚠️ Storage Nearly Full</p>
          <p style={{ margin: '0 0 0.75rem', color: '#8aadd4', fontSize: '0.875rem' }}>Your match history is close to the 4MB browser storage limit.</p>
          <button onClick={exportAndClear} style={{ minHeight: 48, backgroundColor: '#eab308', border: 'none', borderRadius: '0.5rem', color: 'black', fontWeight: '800', padding: '0 1.25rem', cursor: 'pointer', fontSize: '0.9rem' }}>
            ⬇️ Export & Clear Old Matches
          </button>
        </div>
      )}

      {/* Filter Pills */}
      <div style={{ display: 'flex', gap: '0.5rem', padding: '1rem 1rem 0', overflowX: 'auto' }}>
        {(['all', 'in_progress', 'completed', 'abandoned'] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)} style={{
            flexShrink: 0,
            padding: '0.5rem 1rem', borderRadius: '2rem', border: 'none',
            backgroundColor: filter === f ? '#10b981' : '#0f1f3d',
            color: filter === f ? 'white' : '#8aadd4',
            fontWeight: '700', fontSize: '0.85rem', cursor: 'pointer',
            minHeight: 40,
          }}>
            {f === 'all' ? 'All' : f === 'in_progress' ? '🟢 Live' : f === 'completed' ? '✅ Done' : '⬛ Abandoned'}
          </button>
        ))}
      </div>

      {/* Match List */}
      <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        {filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', color: '#4a6a9a' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>🏏</div>
            <p>No matches found. Start your first match!</p>
          </div>
        )}
        {filtered.map(m => {
          const cfg = statusConfig[m.status];
          return (
            <div key={m.id} style={{ backgroundColor: '#0f1f3d', border: `1px solid ${m.status === 'in_progress' ? '#10b981' : '#1e2d4a'}`, borderRadius: '1rem', padding: '1.25rem', transition: 'border-color 0.2s' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                <div>
                  <h3 style={{ margin: '0 0 0.25rem', fontSize: '1.1rem', fontWeight: '800' }}>
                    {m.teamA} <span style={{ color: '#4a6a9a' }}>vs</span> {m.teamB}
                  </h3>
                  <p style={{ margin: 0, color: '#4a6a9a', fontSize: '0.8rem' }}>{formatDate(m.lastUpdated)} • {m.overs} overs</p>
                </div>
                <div style={{ backgroundColor: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: '1rem', padding: '0.25rem 0.75rem', color: cfg.color, fontSize: '0.75rem', fontWeight: '800', flexShrink: 0 }}>
                  {cfg.label}
                </div>
              </div>

              {/* Score preview */}
              {m.status === 'in_progress' && m.currentScore !== undefined && (
                <div style={{ backgroundColor: '#0a1628', borderRadius: '0.5rem', padding: '0.75rem', marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: '#8aadd4', fontSize: '0.85rem' }}>{m.teamA}</span>
                  <span style={{ color: 'white', fontWeight: '900', fontSize: '1.25rem' }}>
                    {m.currentScore}/{m.currentWickets ?? 0}
                    <span style={{ color: '#4a6a9a', fontSize: '0.85rem', fontWeight: '400', marginLeft: 6 }}>({(m.currentOvers ?? 0).toFixed(1)} ov)</span>
                  </span>
                </div>
              )}

              {m.result && <p style={{ margin: '0 0 0.75rem', color: '#10b981', fontSize: '0.875rem', fontWeight: '700' }}>{m.result}</p>}

              {/* Action Buttons */}
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                {m.status === 'in_progress' && (
                  <button onClick={() => navigate(`/score/single/${m.id}`)} style={{ flex: 1, minHeight: 48, backgroundColor: '#10b981', border: 'none', borderRadius: '0.75rem', color: 'white', fontWeight: '800', cursor: 'pointer', fontSize: '0.9rem' }}>
                    ▶ Resume
                  </button>
                )}
                {m.status === 'in_progress' && (
                  <button onClick={() => { if (confirm('Mark this match as abandoned?')) abandonMatch(m.id); }} style={{ minWidth: 48, minHeight: 48, backgroundColor: 'transparent', border: '1px solid #374151', borderRadius: '0.75rem', color: '#6b7280', cursor: 'pointer', fontSize: '0.9rem' }}>
                    Abandon
                  </button>
                )}
                {m.status === 'completed' && (
                  <button onClick={() => navigate(`/score/single/${m.id}`)} style={{ flex: 1, minHeight: 48, backgroundColor: 'rgba(59,130,246,0.1)', border: '1px solid #3b82f6', borderRadius: '0.75rem', color: '#3b82f6', fontWeight: '700', cursor: 'pointer', fontSize: '0.9rem' }}>
                    📋 View Scorecard
                  </button>
                )}
                <button onClick={() => { if (confirm('Delete this match?')) deleteMatch(m.id); }} style={{ minWidth: 48, minHeight: 48, backgroundColor: 'transparent', border: '1px solid #1e2d4a', borderRadius: '0.75rem', color: '#4a6a9a', cursor: 'pointer', fontSize: '1rem' }}>
                  🗑
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
