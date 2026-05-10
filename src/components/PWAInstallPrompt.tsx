import { useState, useEffect } from 'react';

const DISMISSED_KEY = 'pwa_install_dismissed';
const DISMISS_DAYS = 7;

export default function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    // Check dismissal
    const dismissed = localStorage.getItem(DISMISSED_KEY);
    if (dismissed) {
      const daysAgo = (Date.now() - parseInt(dismissed)) / (1000 * 60 * 60 * 24);
      if (daysAgo < DISMISS_DAYS) return;
    }

    // Capture install event
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      // Show after 30 seconds
      setTimeout(() => setShow(true), 30000);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setShow(false);
    }
    setDeferredPrompt(null);
  };

  const handleDismiss = () => {
    localStorage.setItem(DISMISSED_KEY, Date.now().toString());
    setShow(false);
  };

  if (!show) return null;

  return (
    <div style={{
      position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 9999,
      backgroundColor: '#0f1f3d',
      borderTop: '1px solid #1e2d4a',
      padding: '1.25rem 1.5rem',
      display: 'flex', flexDirection: 'column', gap: '1rem',
      boxShadow: '0 -8px 32px rgba(0,0,0,0.4)',
      animation: 'slideUp 0.3s ease',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <div style={{
          width: 52, height: 52, borderRadius: '12px', flexShrink: 0,
          backgroundColor: '#10b981',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '1.75rem',
        }}>🏏</div>
        <div>
          <h3 style={{ margin: '0 0 0.25rem', color: 'white', fontSize: '1.05rem', fontWeight: '800' }}>Install CricScore</h3>
          <p style={{ margin: 0, color: '#8aadd4', fontSize: '0.85rem' }}>Score offline. Works without internet.</p>
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
        <button onClick={handleDismiss} style={{ minHeight: 56, backgroundColor: 'transparent', border: '1px solid #1e2d4a', borderRadius: '0.75rem', color: '#8aadd4', fontWeight: '700', fontSize: '1rem', cursor: 'pointer' }}>
          Maybe Later
        </button>
        <button onClick={handleInstall} style={{ minHeight: 56, backgroundColor: '#10b981', border: 'none', borderRadius: '0.75rem', color: 'white', fontWeight: '800', fontSize: '1rem', cursor: 'pointer', boxShadow: '0 0 20px rgba(16,185,129,0.4)' }}>
          ⬇️ Install
        </button>
      </div>
      <style>{`@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }`}</style>
    </div>
  );
}
