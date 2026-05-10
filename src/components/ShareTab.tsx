import { useState, useRef, useEffect } from 'react';

interface Props {
  matchId: string;
  teamA: string;
  teamB: string;
  scoreA: string;
  scoreB: string;
  result?: string;
  scorecardText: string; // plain text scorecard passed from scorer
}

/* ── QR code via cdnjs qrcode.js ─────────────────────────────── */
declare const QRCode: any;

function QRCodeDisplay({ url }: { url: string }) {
  const divRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!divRef.current) return;
    divRef.current.innerHTML = '';

    // Dynamically load if not available
    const load = () => {
      try {
        new QRCode(divRef.current, {
          text: url,
          width: 180,
          height: 180,
          colorDark: '#ffffff',
          colorLight: '#0f1f3d',
          correctLevel: (QRCode as any).CorrectLevel?.H ?? 3,
        });
      } catch (_) {}
    };

    if (typeof QRCode !== 'undefined') {
      load();
    } else {
      const script = document.createElement('script');
      script.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
      script.onload = load;
      document.head.appendChild(script);
    }
  }, [url]);

  return <div ref={divRef} style={{ display: 'flex', justifyContent: 'center' }} />;
}

/* ── Plain-text scorecard generator ─────────────────────────── */
function generateText(teamA: string, teamB: string, scoreA: string, scoreB: string, result?: string, scorecardText?: string) {
  return [
    `🏏 ${teamA} vs ${teamB}`,
    `─────────────────────`,
    scoreA && `${teamA}: ${scoreA}`,
    scoreB && `${teamB}: ${scoreB}`,
    result && `Result: ${result}`,
    scorecardText && `\n${scorecardText}`,
    `\n📲 Powered by CricScore`,
  ].filter(Boolean).join('\n');
}

/* ── Main ─────────────────────────────────────────────────────── */
export default function ShareTab({ matchId, teamA, teamB, scoreA, scoreB, result, scorecardText }: Props) {
  const liveUrl = `${window.location.origin}/live/${matchId}`;
  const [copied, setCopied] = useState<'link' | 'text' | null>(null);
  const [shareError, setShareError] = useState('');

  const copyToClipboard = async (text: string, type: 'link' | 'text') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(type);
      setTimeout(() => setCopied(null), 2000);
      try { navigator.vibrate?.(50); } catch (_) {}
    } catch (_) {
      setShareError('Copy failed. Please copy manually.');
    }
  };

  const shareViaWebAPI = async (text: string, title: string) => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url: liveUrl });
      } catch (_) {}
    } else {
      setShareError('Web Share not supported on this browser.');
    }
  };

  const cardStyle: React.CSSProperties = {
    backgroundColor: '#0f1f3d',
    border: '1px solid #1e2d4a',
    borderRadius: '1rem',
    padding: '1.5rem',
    display: 'flex',
    flexDirection: 'column',
    gap: '1rem',
  };
  const cardTitle: React.CSSProperties = {
    margin: 0, color: 'white', fontSize: '1.1rem', fontWeight: '800',
  };
  const cardSub: React.CSSProperties = {
    margin: 0, color: '#8aadd4', fontSize: '0.875rem', lineHeight: '1.4',
  };
  const btn = (active: boolean, color = '#10b981'): React.CSSProperties => ({
    minHeight: '56px', borderRadius: '0.75rem', border: 'none',
    backgroundColor: active ? color : 'rgba(255,255,255,0.06)',
    color: 'white', fontWeight: '700', fontSize: '1rem', cursor: 'pointer',
    boxShadow: active ? `0 0 16px ${color}66` : 'none',
    transition: 'all 0.2s',
  });

  const plainText = generateText(teamA, teamB, scoreA, scoreB, result, scorecardText);

  return (
    <div style={{ backgroundColor: '#0a1628', minHeight: '100%', padding: '1rem 1rem 6rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>

      {shareError && (
        <div style={{ backgroundColor: '#ef444422', border: '1px solid #ef4444', borderRadius: '0.5rem', padding: '0.75rem', color: '#ef4444', fontSize: '0.875rem' }}>
          {shareError}
        </div>
      )}

      {/* ── Card 1: Live Link ── */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ fontSize: '2rem' }}>🔗</span>
          <div>
            <h3 style={cardTitle}>Share Live Link</h3>
            <p style={cardSub}>Viewers see live score updated every ball</p>
          </div>
        </div>

        <div style={{ backgroundColor: '#0a1628', borderRadius: '0.5rem', padding: '0.75rem', border: '1px solid #1e2d4a' }}>
          <code style={{ color: '#10b981', fontSize: '0.8rem', wordBreak: 'break-all' }}>{liveUrl}</code>
        </div>

        <QRCodeDisplay url={liveUrl} />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <button style={btn(copied === 'link')} onClick={() => copyToClipboard(liveUrl, 'link')}>
            {copied === 'link' ? '✅ Copied!' : '📋 Copy Link'}
          </button>
          <button style={btn(false, '#3b82f6')} onClick={() => shareViaWebAPI(liveUrl, `Watch ${teamA} vs ${teamB} Live`)}>
            📤 Share
          </button>
        </div>
      </div>

      {/* ── Card 2: Scorecard Image ── */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ fontSize: '2rem' }}>🖼️</span>
          <div>
            <h3 style={cardTitle}>Share Scorecard Image</h3>
            <p style={cardSub}>1080×1080px graphic, WhatsApp-ready</p>
          </div>
        </div>

        {/* Scorecard graphic preview — rendered inline for preview */}
        <div id="scorecard-graphic" style={{
          backgroundColor: '#0a1628',
          border: '2px solid #1e2d4a',
          borderRadius: '0.75rem',
          padding: '1.5rem',
          textAlign: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}>
          <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at top, #0f1f3d 0%, #0a1628 70%)', pointerEvents: 'none' }} />
          <p style={{ color: '#8aadd4', fontSize: '0.75rem', margin: '0 0 0.75rem', letterSpacing: '0.1em', position: 'relative' }}>CRICKET SCORECARD</p>
          <h2 style={{ color: 'white', margin: '0 0 1rem', fontSize: '1.25rem', fontWeight: '900', position: 'relative' }}>{teamA} vs {teamB}</h2>
          <div style={{ display: 'flex', justifyContent: 'space-around', marginBottom: '1rem', position: 'relative' }}>
            <div>
              <div style={{ color: '#8aadd4', fontSize: '0.75rem' }}>{teamA}</div>
              <div style={{ color: 'white', fontSize: '1.75rem', fontWeight: '900' }}>{scoreA || '—'}</div>
            </div>
            <div style={{ color: '#4a6a9a', alignSelf: 'center', fontWeight: '800' }}>VS</div>
            <div>
              <div style={{ color: '#8aadd4', fontSize: '0.75rem' }}>{teamB}</div>
              <div style={{ color: 'white', fontSize: '1.75rem', fontWeight: '900' }}>{scoreB || '—'}</div>
            </div>
          </div>
          {result && <div style={{ color: '#10b981', fontWeight: '700', fontSize: '0.9rem', position: 'relative' }}>{result}</div>}
          <div style={{ marginTop: '0.75rem', color: '#4a6a9a', fontSize: '0.65rem', position: 'relative' }}>CricScore • cricscore.app</div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <button style={btn(false)} onClick={() => {
            const el = document.getElementById('scorecard-graphic');
            if (!el) return;
            // Use html2canvas if available, else show message
            if (typeof (window as any).html2canvas !== 'undefined') {
              (window as any).html2canvas(el, { scale: 2, backgroundColor: '#0a1628' }).then((canvas: HTMLCanvasElement) => {
                const a = document.createElement('a');
                a.href = canvas.toDataURL('image/png');
                a.download = `scorecard_${teamA}_vs_${teamB}.png`;
                a.click();
              });
            } else {
              const s = document.createElement('script');
              s.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
              s.onload = () => {
                (window as any).html2canvas(el, { scale: 2, backgroundColor: '#0a1628' }).then((canvas: HTMLCanvasElement) => {
                  const a = document.createElement('a');
                  a.href = canvas.toDataURL('image/png');
                  a.download = `scorecard_${teamA}_vs_${teamB}.png`;
                  a.click();
                });
              };
              document.head.appendChild(s);
            }
          }}>
            ⬇️ Download PNG
          </button>
          <button style={btn(false, '#25d366')} onClick={() => {
            const url = `https://wa.me/?text=${encodeURIComponent(`${teamA} vs ${teamB}\n${liveUrl}`)}`;
            window.open(url, '_blank');
          }}>
            📱 WhatsApp
          </button>
        </div>
      </div>

      {/* ── Card 3: Share as Text ── */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <span style={{ fontSize: '2rem' }}>📝</span>
          <div>
            <h3 style={cardTitle}>Share as Text</h3>
            <p style={cardSub}>Cricket.com-style scorecard for WhatsApp groups</p>
          </div>
        </div>

        <pre style={{
          backgroundColor: '#0a1628', border: '1px solid #1e2d4a',
          borderRadius: '0.5rem', padding: '0.75rem',
          color: '#8aadd4', fontSize: '0.78rem',
          overflowX: 'auto', whiteSpace: 'pre-wrap',
          maxHeight: '120px', overflow: 'hidden',
          fontFamily: 'monospace', margin: 0,
        }}>
          {plainText}
        </pre>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
          <button style={btn(copied === 'text')} onClick={() => copyToClipboard(plainText, 'text')}>
            {copied === 'text' ? '✅ Copied!' : '📋 Copy Text'}
          </button>
          <button style={btn(false, '#3b82f6')} onClick={() => shareViaWebAPI(plainText, `${teamA} vs ${teamB} Scorecard`)}>
            📤 Share
          </button>
        </div>
      </div>

    </div>
  );
}
