import { useState, useEffect } from 'react';
import { Routes, Route, useParams, useNavigate } from 'react-router-dom';
import { supabase } from './lib/supabase';

// Components
import Step1BasicInfo from './components/Step1BasicInfo';
import Step2Teams from './components/Step2Teams';
import Step3Players from './components/Step3Players';
import Step4Review from './components/Step4Review';
import Auth from './components/Auth';
import AdminDashboard from './components/AdminDashboard';
import MatchScorer from './components/MatchScorer';
import TournamentBracket from './components/TournamentBracket';
import PointsTable from './components/PointsTable';
import TournamentStats from './components/TournamentStats';

import Home from './pages/Home';
import SingleMatchSetup from './pages/SingleMatchSetup';
import MatchHistory from './pages/MatchHistory';
import PWAInstallPrompt from './components/PWAInstallPrompt';

// Pages
import TournamentHome from './pages/public/TournamentHome';
import MatchScorecard from './pages/public/MatchScorecard';

import { TournamentState } from './types';

const INITIAL_STATE: TournamentState = {
  basicInfo: {
    name: '',
    shortName: '',
    startDate: '',
    endDate: '',
    format: 'Round Robin',
    oversPerMatch: 20,
  },
  teams: [],
};

// Wizard Component
function TournamentWizard() {
  const [step, setStep] = useState(1);
  const [state, setState] = useState<TournamentState>(INITIAL_STATE);

  const handleNext = () => setStep((s) => Math.min(s + 1, 4));
  const handleBack = () => setStep((s) => Math.max(s - 1, 1));

  const updateBasicInfo = (info: Partial<TournamentState['basicInfo']>) => {
    setState((prev) => ({ ...prev, basicInfo: { ...prev.basicInfo, ...info } }));
  };

  const updateTeams = (teams: TournamentState['teams']) => {
    setState((prev) => ({ ...prev, teams }));
  };

  return (
    <div className="container" style={{ padding: '2rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <h1 style={{ color: 'var(--primary-color)', fontSize: '2.5rem', marginBottom: '0.5rem' }}>Tournament Wizard</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Set up your tournament in minutes</p>
      </div>

      <div className="stepper" style={{ marginBottom: '2rem' }}>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={`step ${step === i ? 'active' : ''} ${step > i ? 'completed' : ''}`}>
            {i}
          </div>
        ))}
      </div>

      <div className="card animate-fade-in">
        {step === 1 && <Step1BasicInfo data={state.basicInfo} onUpdate={updateBasicInfo} onNext={handleNext} />}
        {step === 2 && <Step2Teams teams={state.teams} onUpdate={updateTeams} onNext={handleNext} onBack={handleBack} />}
        {step === 3 && <Step3Players teams={state.teams} onUpdate={updateTeams} onNext={handleNext} onBack={handleBack} />}
        {step === 4 && <Step4Review state={state} onBack={handleBack} />}
      </div>
    </div>
  );
}

// Wrapper for public routes needing Tournament context
function PublicTournamentRoute({ element: Element }: { element: any }) {
  const { slug } = useParams();
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (slug) {
      supabase.from('tournaments').select('id, format').eq('slug', slug).single().then(res => {
        if (res.data) {
          supabase.from('teams').select('*').eq('tournament_id', res.data.id).then(teamRes => {
            setData({ tournamentId: res.data.id, format: res.data.format, teams: teamRes.data || [] });
          });
        }
      });
    }
  }, [slug]);

  if (!data) return <div style={{ padding: '2rem', color: 'white' }}>Loading...</div>;
  
  return (
    <div style={{ padding: '2rem' }}>
      <Element tournamentId={data.tournamentId} format={data.format} teams={data.teams} />
    </div>
  );
}

// Wrapper for match scorer
function MatchScorerWrapper({ isSingleMatch }: { isSingleMatch?: boolean }) {
  const { fixtureId } = useParams();
  return <MatchScorer fixtureId={fixtureId} isSingleMatch={isSingleMatch} />;
}

// Wrapper for match scorecard
function MatchScorecardWrapper() {
  const { matchId } = useParams();
  return matchId ? <MatchScorecard matchId={matchId} /> : null;
}

// Wrapper for Tournament Home
function TournamentHomeWrapper() {
  const { slug } = useParams();
  return slug ? <TournamentHome slug={slug} /> : null;
}

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    // Prevent screen dimming (WakeLock API)
    let wakeLock: any = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await (navigator as any).wakeLock.request('screen');
        }
      } catch (err: any) {
        console.warn(`${err.name}, ${err.message}`);
      }
    };

    requestWakeLock();
    
    const handleVisibilityChange = () => {
      if (wakeLock !== null && document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Lock screen orientation to portrait only on mobile devices
    const isMobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
    if (isMobile) {
      try {
        if (screen.orientation && 'lock' in screen.orientation) {
          (screen.orientation as any).lock('portrait').catch(() => {
            // Silently ignore — not supported on this device
          });
        }
      } catch (e) {}
    }

    return () => {
      if (wakeLock !== null) wakeLock.release().catch(() => {});
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  if (loading) return null;

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg-color)', color: 'white' }}>
      <Routes>
        {/* Home & Modes */}
        <Route path="/" element={<Home />} />
        <Route path="/setup" element={<SingleMatchSetup />} />
        <Route path="/history" element={<MatchHistory />} />
        
        {/* Admin / Auth Routes */}
        <Route path="/admin" element={session ? <AdminDashboard /> : <Auth />} />
        <Route path="/create" element={session ? <TournamentWizard /> : <Auth />} />
        
        {/* Scoring */}
        <Route path="/score/:fixtureId" element={session ? <MatchScorerWrapper /> : <Auth />} />
        <Route path="/score/single/:matchId" element={<MatchScorerWrapper isSingleMatch={true} />} />

        {/* Public Routes */}
        <Route path="/t/:slug" element={<TournamentHomeWrapper />} />
        <Route path="/t/:slug/fixtures" element={<PublicTournamentRoute element={TournamentBracket} />} />
        <Route path="/t/:slug/standings" element={<PublicTournamentRoute element={PointsTable} />} />
        <Route path="/t/:slug/stats" element={<PublicTournamentRoute element={TournamentStats} />} />
        <Route path="/t/:slug/match/:matchId" element={<MatchScorecardWrapper />} />
        <Route path="/live/:matchId" element={<MatchScorecardWrapper />} />
      </Routes>
      <PWAInstallPrompt />
    </div>
  );
}
