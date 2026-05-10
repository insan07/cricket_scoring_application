import { useEffect, useState, useRef } from 'react';
import html2canvas from 'html2canvas';

interface Props {
  matchInfo: any; // e.g. { round, venue, result_text }
  teams: any[]; // [teamA, teamB]
  innings: any[]; // [innA, innB]
  summary: any; // { topScorer, topBowler }
  isOpen: boolean;
  onClose: () => void;
}

export default function ShareScorecard({ matchInfo, teams, innings, summary, isOpen, onClose }: Props) {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && canvasRef.current && !imageUri) {
      generateImage();
    }
  }, [isOpen]);

  const generateImage = async () => {
    if (!canvasRef.current) return;
    setIsGenerating(true);
    
    try {
      // Add a small delay to ensure fonts/CSS are fully rendered
      await new Promise(r => setTimeout(r, 100));
      
      const canvas = await html2canvas(canvasRef.current, {
        scale: 2, // Higher resolution
        useCORS: true,
        backgroundColor: '#0b0f19', // Match our dark theme
      });
      
      const uri = canvas.toDataURL('image/png');
      setImageUri(uri);
    } catch (err) {
      console.error('Failed to generate image:', err);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!imageUri) return;
    const link = document.createElement('a');
    link.download = `scorecard-${Date.now()}.png`;
    link.href = imageUri;
    link.click();
  };

  const handleShare = async () => {
    if (!imageUri) return;
    
    try {
      const blob = await (await fetch(imageUri)).blob();
      const file = new File([blob], 'scorecard.png', { type: 'image/png' });
      
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Match Scorecard',
          text: matchInfo.result_text,
          files: [file]
        });
      } else {
        alert("Your browser doesn't support direct image sharing. Please use the download button.");
      }
    } catch (err) {
      console.error('Share failed:', err);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Hidden DOM element strictly for html2canvas generation */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
        <div 
          ref={canvasRef} 
          style={{ 
            width: '1080px', 
            height: '1080px', 
            backgroundColor: '#0b0f19',
            fontFamily: "'Inter', sans-serif",
            color: 'white',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '60px',
            boxSizing: 'border-box',
            position: 'relative',
            overflow: 'hidden'
          }}
        >
          {/* Background graphical accent */}
          <div style={{ position: 'absolute', top: '-20%', left: '-10%', width: '150%', height: '50%', background: 'radial-gradient(ellipse at bottom, rgba(16, 185, 129, 0.15) 0%, rgba(11, 15, 25, 0) 70%)', transform: 'rotate(-10deg)', zIndex: 0 }}></div>
          
          {/* Header */}
          <div style={{ zIndex: 1, textAlign: 'center' }}>
            <p style={{ fontSize: '24px', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '2px', marginBottom: '10px' }}>
              {matchInfo.round} • {matchInfo.venue}
            </p>
            <h1 style={{ fontSize: '48px', color: '#10b981', margin: 0, fontWeight: 'bold' }}>
              {matchInfo.result_text}
            </h1>
          </div>

          {/* Scores Area */}
          <div style={{ zIndex: 1, display: 'flex', flexDirection: 'column', gap: '40px', alignItems: 'center' }}>
            {teams.map((t, index) => {
              const inn = innings.find(i => i.batting_team_id === t.id);
              const isWinner = summary?.winner_id === t.id;
              
              return (
                <div key={t.id} style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center', 
                  width: '80%', 
                  backgroundColor: 'rgba(15, 23, 42, 0.8)',
                  padding: '40px',
                  borderRadius: '24px',
                  border: isWinner ? `2px solid ${t.color}` : '1px solid #1e293b',
                  boxShadow: isWinner ? `0 0 40px rgba(${parseInt(t.color.slice(1,3), 16)}, ${parseInt(t.color.slice(3,5), 16)}, ${parseInt(t.color.slice(5,7), 16)}, 0.2)` : 'none'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: t.color }}></div>
                    <span style={{ fontSize: '48px', fontWeight: 'bold' }}>{t.shortCode}</span>
                  </div>
                  
                  {inn ? (
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '64px', fontWeight: 'bold', color: 'white', lineHeight: '1' }}>
                        {inn.total_runs}<span style={{ fontSize: '48px', color: '#94a3b8' }}>/{inn.wickets}</span>
                      </div>
                      <div style={{ fontSize: '24px', color: '#94a3b8', marginTop: '10px' }}>
                        ({inn.overs_completed} ov)
                      </div>
                    </div>
                  ) : (
                    <div style={{ fontSize: '48px', color: '#94a3b8', fontWeight: 'bold' }}>DNB</div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Top Performers */}
          <div style={{ zIndex: 1, display: 'flex', justifyContent: 'space-between', width: '80%', margin: '0 auto', padding: '30px', backgroundColor: 'rgba(15, 23, 42, 0.5)', borderRadius: '16px', border: '1px solid #1e293b' }}>
            <div>
              <p style={{ fontSize: '20px', color: '#94a3b8', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}>Top Scorer</p>
              <p style={{ fontSize: '32px', fontWeight: 'bold', margin: 0 }}>🏏 {summary?.topScorer || 'N/A'}</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p style={{ fontSize: '20px', color: '#94a3b8', marginBottom: '10px', textTransform: 'uppercase', letterSpacing: '1px' }}>Top Bowler</p>
              <p style={{ fontSize: '32px', fontWeight: 'bold', margin: 0 }}>🥎 {summary?.topBowler || 'N/A'}</p>
            </div>
          </div>

          {/* Footer Branding */}
          <div style={{ zIndex: 1, textAlign: 'center', borderTop: '2px solid rgba(255,255,255,0.1)', paddingTop: '30px' }}>
            <p style={{ fontSize: '24px', fontWeight: 'bold', color: 'white', margin: 0, letterSpacing: '2px' }}>
              CRICKET<span style={{ color: '#10b981' }}>APP</span>
            </p>
            <p style={{ fontSize: '18px', color: '#64748b', marginTop: '10px' }}>Live Stats & Tournament Management</p>
          </div>
        </div>
      </div>

      {/* Actual Modal UI shown to user */}
      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.8)',
        zIndex: 9999,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        padding: '1rem'
      }}>
        <div style={{ maxWidth: '500px', width: '100%', backgroundColor: 'var(--panel-bg)', borderRadius: '1rem', padding: '1.5rem', border: '1px solid var(--border-color)', position: 'relative' }}>
          
          <button 
            onClick={onClose}
            style={{ position: 'absolute', top: '1rem', right: '1rem', background: 'none', border: 'none', color: 'var(--text-secondary)', fontSize: '1.5rem', cursor: 'pointer' }}
          >
            ✕
          </button>
          
          <h2 style={{ color: 'white', marginBottom: '1.5rem', textAlign: 'center' }}>Share Scorecard</h2>

          {isGenerating || !imageUri ? (
            <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0f172a', borderRadius: '0.5rem', marginBottom: '1.5rem' }}>
              <span style={{ color: 'var(--primary-color)', animation: 'pulse-opacity 1.5s infinite' }}>Generating graphic...</span>
            </div>
          ) : (
            <div style={{ marginBottom: '1.5rem', borderRadius: '0.5rem', overflow: 'hidden', border: '1px solid var(--border-color)' }}>
              <img src={imageUri} alt="Scorecard Preview" style={{ width: '100%', height: 'auto', display: 'block' }} />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <button 
              className="btn btn-secondary" 
              onClick={handleDownload}
              disabled={!imageUri}
            >
              📥 Download
            </button>
            <button 
              className="btn btn-primary" 
              onClick={handleShare}
              disabled={!imageUri}
            >
              🚀 Share
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
