import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

interface StoredMatch {
  id: string; teamA: string; teamB: string; overs: number;
  status: 'in_progress' | 'completed' | 'abandoned';
  currentScore?: number; currentWickets?: number; currentOvers?: number;
  lastUpdated: number;
}

export default function Home() {
  const navigate = useNavigate();
  const [resumeMatch, setResumeMatch] = useState<StoredMatch | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      const data: StoredMatch[] = JSON.parse(localStorage.getItem('single_matches') ?? '[]');
      const live = data.find(m => m.status === 'in_progress');
      if (live) setResumeMatch(live);
    } catch (_) {}
  }, []);

  const card: React.CSSProperties = {
    backgroundColor: '#0f1f3d', border: '1.5px solid #1e2d4a', borderRadius: '1.25rem',
    padding: '2rem 1.5rem', cursor: 'pointer', transition: 'all 0.2s', textAlign: 'center',
    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem',
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#0a1628', color: 'white', padding: '1.5rem', paddingBottom: '3rem' }}>

      {/* Header */}
      <div style={{ textAlign: 'center', padding: '2.5rem 0 2rem' }}>
        <div style={{ fontSize: '3.5rem', marginBottom: '0.75rem' }}>🏏</div>
        <h1 style={{ margin: 0, fontSize: '2.5rem', fontWeight: '900', letterSpacing: '-0.02em' }}>
          Cric<span style={{ color: '#10b981' }}>Score</span>
        </h1>
        <p style={{ color: '#8aadd4', margin: '0.5rem 0 0', fontSize: '1rem' }}>Professional Scoring & Tournament Management</p>
      </div>

      {/* Resume Banner */}
      {resumeMatch && !dismissed && (
        <div style={{
          backgroundColor: 'rgba(16,185,129,0.08)', border: '1.5px solid #10b981',
          borderRadius: '1rem', padding: '1.25rem', marginBottom: '1.5rem',
          display: 'flex', flexDirection: 'column', gap: '0.875rem',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ color: '#10b981', fontSize: '0.75rem', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '0.25rem' }}>● In Progress</div>
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: '800' }}>{resumeMatch.teamA} vs {resumeMatch.teamB}</h3>
              <p style={{ margin: '0.25rem 0 0', color: '#8aadd4', fontSize: '0.85rem' }}>{resumeMatch.overs} overs</p>
            </div>
            <button onClick={() => setDismissed(true)} style={{ background: 'none', border: 'none', color: '#4a6a9a', fontSize: '1.25rem', cursor: 'pointer', padding: 0 }}>✕</button>
          </div>
          {resumeMatch.currentScore !== undefined && (
            <div style={{ backgroundColor: '#0a1628', borderRadius: '0.75rem', padding: '0.875rem 1rem', display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: '#8aadd4' }}>{resumeMatch.teamA}</span>
              <span style={{ color: 'white', fontWeight: '900', fontSize: '1.2rem' }}>
                {resumeMatch.currentScore}/{resumeMatch.currentWickets ?? 0}
                <span style={{ color: '#4a6a9a', fontSize: '0.85rem', fontWeight: '400', marginLeft: 6 }}>({(resumeMatch.currentOvers ?? 0).toFixed(1)} ov)</span>
              </span>
            </div>
          )}
          <button
            onClick={() => navigate(`/score/single/${resumeMatch.id}`)}
            style={{ width: '100%', minHeight: '56px', backgroundColor: '#10b981', border: 'none', borderRadius: '0.875rem', color: 'white', fontWeight: '800', fontSize: '1.1rem', cursor: 'pointer', boxShadow: '0 0 20px rgba(16,185,129,0.3)' }}
          >▶ Resume Match</button>
        </div>
      )}

      {/* Mode Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
        <div style={card} onClick={() => navigate('/setup')}
          onMouseOver={e => (e.currentTarget.style.borderColor = '#10b981')}
          onMouseOut={e => (e.currentTarget.style.borderColor = '#1e2d4a')}
        >
          <span style={{ fontSize: '2.5rem' }}>⚡</span>
          <div>
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem', fontWeight: '800' }}>Quick Match</h2>
            <p style={{ margin: 0, color: '#8aadd4', fontSize: '0.85rem' }}>Start scoring in under 30 seconds. No sign-in needed.</p>
          </div>
        </div>
        <div style={card} onClick={() => navigate('/admin')}
          onMouseOver={e => (e.currentTarget.style.borderColor = '#10b981')}
          onMouseOut={e => (e.currentTarget.style.borderColor = '#1e2d4a')}
        >
          <span style={{ fontSize: '2.5rem' }}>🏆</span>
          <div>
            <h2 style={{ margin: '0 0 0.5rem', fontSize: '1.1rem', fontWeight: '800' }}>Tournament</h2>
            <p style={{ margin: 0, color: '#8aadd4', fontSize: '0.85rem' }}>Fixtures, brackets, live leaderboards.</p>
          </div>
        </div>
      </div>

      {/* History Link */}
      <button
        onClick={() => navigate('/history')}
        style={{ width: '100%', minHeight: '52px', backgroundColor: 'transparent', border: '1.5px solid #1e2d4a', borderRadius: '1rem', color: '#8aadd4', fontWeight: '700', fontSize: '1rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
      >
        📋 Match History
      </button>
    </div>
  );
}

