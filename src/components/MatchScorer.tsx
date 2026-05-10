import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import PointsTable from './PointsTable';
import { Team } from '../types';
import WicketModal, { WicketInfo } from './WicketModal';
import ScorecardTab, { ScorecardInnings, BallEntry } from './ScorecardTab';
import StatsTab from './StatsTab';
import ShareTab from './ShareTab';

interface Props {
  fixtureId?: string;
  isSingleMatch?: boolean;
}

export default function MatchScorer({ fixtureId, isSingleMatch }: Props) {
  const { matchId: singleMatchId } = useParams<{ matchId: string }>();
  const [fixture, setFixture] = useState<any>(null);
  const [match, setMatch] = useState<any>(null);
  const [tournament, setTournament] = useState<any>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  
  const [showSidebar, setShowSidebar] = useState(false);
  const [isMatchEnded, setIsMatchEnded] = useState(false);
  const [summaryData, setSummaryData] = useState<any>(null);
  const [singleMatchData, setSingleMatchData] = useState<any>(null);

  // Offline & WakeLock State
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);
  const [syncQueue, setSyncQueue] = useState<any[]>([]);
  const [showSyncFlash, setShowSyncFlash] = useState(false);

  // Simulated scoring state
  const [runs, setRuns] = useState(0);
  const [wickets, setWickets] = useState(0);
  const [legalBalls, setLegalBalls] = useState(0);
  const [currentOverBalls, setCurrentOverBalls] = useState<string[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  
  const [gameStarted, setGameStarted] = useState(false);
  const [tempStrikerId, setTempStrikerId] = useState('');
  const [tempNonStrikerId, setTempNonStrikerId] = useState('');
  const [tempBowlerId, setTempBowlerId] = useState('');
  const [showBowlerPrompt, setShowBowlerPrompt] = useState(false);
  const [currentInnings, setCurrentInnings] = useState<1 | 2>(1);
  const [firstInningsRuns, setFirstInningsRuns] = useState(0);
  const [target, setTarget] = useState(0);
  const [showInningsBreak, setShowInningsBreak] = useState(false);

  const [playersA, setPlayersA] = useState<any[]>([]);
  const [playersB, setPlayersB] = useState<any[]>([]);
  const [battedIds, setBattedIds] = useState<string[]>([]);
  
  const [strikerId, setStrikerId] = useState<string>('');
  const [nonStrikerId, setNonStrikerId] = useState<string>('');
  const [bowlerId, setBowlerId] = useState<string>('');
  const [showWicketModal, setShowWicketModal] = useState(false);
  // Per-batter run & ball tracking for modal display
  const [batterStats, setBatterStats] = useState<Record<string, { runs: number; balls: number }>>({});
  // Ball log for scorecard tab
  const [ballLog, setBallLog] = useState<BallEntry[]>([]);
  // Active bottom tab
  const [activeTab, setActiveTab] = useState<'score' | 'scorecard' | 'stats' | 'share'>('score');
  // Edge-case state
  const [isFreeHit, setIsFreeHit] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);

  useEffect(() => {
    if (isSingleMatch) {
      loadSingleMatchData();
    } else {
      loadData();
    }
  }, [fixtureId, isSingleMatch, singleMatchId]);

  const loadSingleMatchData = () => {
    try {
      const matchesJson = localStorage.getItem('single_matches');
      if (matchesJson) {
        const matches = JSON.parse(matchesJson);
        const m = matches.find((x: any) => x.id === singleMatchId);
        if (m) {
          setSingleMatchData(m);
          setTournament({ name: 'Single Match' });
          setFixture({ 
            round: 'Exhibition', 
            venue: 'Local Ground',
            team_a_id: 'a',
            team_b_id: 'b'
          });
          setTeams([
            { id: 'a', name: m.teamA, shortCode: m.teamA.substring(0, 3).toUpperCase(), color: '#10b981' } as Team,
            { id: 'b', name: m.teamB, shortCode: m.teamB.substring(0, 3).toUpperCase(), color: '#ef4444' } as Team
          ]);
          const pCountA = m.playerCountA || m.playerCount || 11;
          const pCountB = m.playerCountB || m.playerCount || 11;
          const pA = Array.from({ length: pCountA }, (_, i) => ({
            id: `pA_${i}`,
            name: m.playersA?.[i]?.trim() || `Player ${i + 1}`,
            team_id: 'a'
          }));
          const pB = Array.from({ length: pCountB }, (_, i) => ({
            id: `pB_${i}`,
            name: m.playersB?.[i]?.trim() || `Player ${i + 1}`,
            team_id: 'b'
          }));
          setPlayersA(pA);
          setPlayersB(pB);
          
          if (m.status === 'completed') setIsMatchEnded(true);

          // Check for saved state
          const savedStateJson = localStorage.getItem(`match_state_${singleMatchId}`);
          if (savedStateJson) {
            const savedState = JSON.parse(savedStateJson);
            const confirmResume = window.confirm(`Resume from ball ${savedState.legalBalls}?`);
            if (confirmResume) {
              setRuns(savedState.runs);
              setWickets(savedState.wickets);
              setLegalBalls(savedState.legalBalls);
              setCurrentInnings(savedState.currentInnings);
              setFirstInningsRuns(savedState.firstInningsRuns);
              setBatterStats(savedState.batterStats);
              setBallLog(savedState.ballLog);
              setStrikerId(savedState.strikerId);
              setNonStrikerId(savedState.nonStrikerId);
              setBowlerId(savedState.bowlerId);
              setBattedIds(savedState.battedIds);
              setCurrentOverBalls(savedState.currentOverBalls);
              setGameStarted(true);
            }
          }
        }
      }
    } catch (e) { console.error(e); }
  };

  const loadData = async () => {
    try {
      const { data: fix } = await supabase.from('fixtures').select('*').eq('id', fixtureId).single();
      if (!fix) return;
      setFixture(fix);

      const { data: trn } = await supabase.from('tournaments').select('*').eq('id', fix.tournament_id).single();
      setTournament(trn);

      const { data: tms } = await supabase.from('teams').select('*').eq('tournament_id', fix.tournament_id);
      setTeams(tms || []);

      const { data: pls } = await supabase.from('players').select('*').in('team_id', [fix.team_a_id, fix.team_b_id]);
      if (pls) {
        setPlayersA(pls.filter(p => p.team_id === fix.team_a_id));
        setPlayersB(pls.filter(p => p.team_id === fix.team_b_id));
      }

      const { data: mData } = await supabase.from('matches').select('*').eq('fixture_id', fixtureId).maybeSingle();
      if (mData) {
        setMatch(mData);
        if (mData.status === 'completed') {
          setIsMatchEnded(true);
          // Load summary if completed
        }
      } else {
        // Create match if not exists
        const { data: newMatch } = await supabase.from('matches').insert({
          fixture_id: fixtureId,
          status: 'ongoing'
        }).select().single();
        setMatch(newMatch);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // WakeLock Effect
  useEffect(() => {
    let wakeLock: any = null;
    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator) {
          wakeLock = await (navigator as any).wakeLock.request('screen');
          setIsWakeLockActive(true);
          wakeLock.addEventListener('release', () => setIsWakeLockActive(false));
        }
      } catch (err) {
        console.warn('WakeLock failed:', err);
      }
    };

    requestWakeLock();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') requestWakeLock();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (wakeLock !== null) wakeLock.release().catch(() => {});
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Offline/Online Sync Effect
  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => {
      setIsOffline(false);
      setShowSyncFlash(true);
      setTimeout(() => setShowSyncFlash(false), 3000);
      
      // Load and flush offline queue
      try {
        const storedQueue = localStorage.getItem('scorer_offline_queue');
        if (storedQueue) {
          const queue = JSON.parse(storedQueue);
          if (queue.length > 0) {
            console.log(`Flushing ${queue.length} items to Supabase...`);
            (async () => {
              let success = true;
              for (const item of queue) {
                const { error } = await supabase.from('balls').insert(item);
                if (error) {
                  console.error('Error syncing item:', error);
                  success = false;
                  break;
                }
              }
              if (success) {
                localStorage.removeItem('scorer_offline_queue');
                setSyncQueue([]);
                console.log('Sync completed successfully.');
              } else {
                console.warn('Sync failed for some items. Queue preserved.');
              }
            })();
          }
        }
      } catch(e) {}
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleScore = (run: number, type: string) => {
    // Save history for undo
    setHistory(prev => [...prev, { runs, wickets, legalBalls, currentOverBalls, batterStats, ballLog }]);

    if (type === 'W') {
      // Wicket: open the modal instead of instantly recording — let user fill details
      if (isFreeHit) {
        // On free hit, only run-out is valid — alert user
        alert('🟡 FREE HIT — Only Run Outs count on a free hit ball!');
        return;
      }
      setShowWicketModal(true);
      return;
    } else if (type === 'Wd' || type === 'NB') {
      setRuns(r => r + 1 + run);
      setCurrentOverBalls(prev => [...prev, type]);
      if (type === 'NB') setIsFreeHit(true); // next ball is free hit
      // Extra doesn't count as a legal ball
      try { navigator.vibrate?.(30); } catch (_) {}
      return; 
    } else {
      setRuns(r => r + run);
      setCurrentOverBalls(prev => [...prev, run === 0 ? '0' : run.toString()]);
      // Track striker stats
      if (strikerId) {
        setBatterStats(prev => ({
          ...prev,
          [strikerId]: {
            runs: (prev[strikerId]?.runs ?? 0) + run,
            balls: (prev[strikerId]?.balls ?? 0) + 1,
          }
        }));
        setBallLog(prev => [...prev, {
          type: type === 'B' || type === 'LB' ? type : 'run',
          run,
          batsmanId: strikerId,
          bowlerId: bowlerId || 'bowler',
          over: Math.floor(legalBalls / 6),
          ball: (legalBalls % 6) + 1,
        }]);
      }
      setIsFreeHit(false); // consumed
      // Haptic feedback on run
      try { navigator.vibrate?.(run === 4 || run === 6 ? [50, 30, 50] : 30); } catch (_) {}
      // Swap striker/non-striker on odd runs
      if (run % 2 === 1) {
        setStrikerId(prev => {
          setNonStrikerId(prev);
          return nonStrikerId;
        });
      }
    }

    // Legal ball logic
    setLegalBalls(prev => {
      const newVal = prev + 1;
      if (newVal % 6 === 0) {
        setTimeout(() => setCurrentOverBalls([]), 2000);
        setShowBowlerPrompt(true);
        // Swap ends at end of over
        setStrikerId(s => { setNonStrikerId(s); return nonStrikerId; });
      }
      return newVal;
    });

    // Queue for sync if offline
    if (isOffline) {
      const payload = { run, type, timestamp: Date.now() };
      setSyncQueue(prev => {
        const nq = [...prev, payload];
        localStorage.setItem('scorer_offline_queue', JSON.stringify(nq));
        return nq;
      });
    } else {
      // Direct push to supabase (omitted for MVP)
    }
  };

  const handleWicket = () => {
    // Opens the WicketModal — actual state updates happen in confirmWicket
    setShowWicketModal(true);
  };

  const confirmWicket = (info: WicketInfo) => {
    setShowWicketModal(false);
    // Wicket haptic: long-short-long pattern
    try { navigator.vibrate?.([100, 50, 100]); } catch (_) {}

    // Record the W ball
    setWickets(w => w + 1);
    setCurrentOverBalls(prev => [...prev, 'W']);
    setHistory(prev => [...prev, { runs, wickets, legalBalls, currentOverBalls, batterStats }]);

    // Record the W ball in log
    setBallLog(prev => [...prev, {
      type: 'W', run: 0,
      batsmanId: info.dismissedPlayerId,
      bowlerId: bowlerId || 'bowler',
      over: Math.floor(legalBalls / 6),
      ball: (legalBalls % 6) + 1,
      dismissal: { type: info.dismissalType, fielderId: info.fielderId },
    }]);

    // Mark dismissed batter as having batted
    setBattedIds(prev => [...prev, info.dismissedPlayerId]);

    // Update striker
    if (info.dismissedPlayerId === strikerId) {
      setStrikerId(info.newBatsmanId || '');
    } else {
      // non-striker was run-out → swap them in
      setNonStrikerId(info.newBatsmanId || '');
    }

    // Advance over count (legal ball)
    setLegalBalls(prev => {
      const newVal = prev + 1;
      if (newVal % 6 === 0) {
        setTimeout(() => setCurrentOverBalls([]), 2000);
        setShowBowlerPrompt(true);
      }
      return newVal;
    });

    // Check last-man-standing
    const maxWickets = playersA.length - 1;
    if (wickets + 1 >= maxWickets || !info.newBatsmanId) {
      if (currentInnings === 1) {
        endFirstInnings();
      } else {
        endSecondInnings();
      }
    }
  };

  const undo = () => {
    if (history.length === 0) return;
    const lastState = history[history.length - 1];
    setRuns(lastState.runs);
    setWickets(lastState.wickets);
    setLegalBalls(lastState.legalBalls);
    setCurrentOverBalls(lastState.currentOverBalls);
    if (lastState.batterStats) setBatterStats(lastState.batterStats);
    if (lastState.ballLog) setBallLog(lastState.ballLog);
    setHistory(prev => prev.slice(0, -1));
  };

  const endFirstInnings = () => {
    setFirstInningsRuns(runs);
    setShowInningsBreak(true);
    setTimeout(() => {
      setShowInningsBreak(false);
      setRuns(0);
      setWickets(0);
      setLegalBalls(0);
      setCurrentOverBalls([]);
      setBallLog([]);
      setCurrentInnings(2);
      setTarget(runs + 1);
      
      // Swap teams
      const temp = playersA;
      setPlayersA(playersB);
      setPlayersB(temp);
      
      setGameStarted(false); // Show setup modal again!
      setTempStrikerId('');
      setTempNonStrikerId('');
      setTempBowlerId('');
    }, 5000);
  };

  const endSecondInnings = () => {
    setIsMatchEnded(true);
    const maxWickets = playersA.length - 1;
    let resultText = '';
    const battingTeamName = teams.find(t => t.id === fixture.team_b_id)?.name ?? 'Batting Team';
    const bowlingTeamName = teams.find(t => t.id === fixture.team_a_id)?.name ?? 'Bowling Team';
    
    if (runs >= target) {
      resultText = `${battingTeamName} won by ${maxWickets - wickets} wickets`;
    } else {
      resultText = `${bowlingTeamName} won by ${target - runs - 1} runs`;
    }
    
    setSummaryData({
      result_text: resultText,
      topScorer: 'N/A',
      topBowler: 'N/A'
    });
  };

  // Check end of innings and win condition
  useEffect(() => {
    const totalOvers = singleMatchData?.overs ?? 20;
    const maxWickets = playersA.length - 1;
    
    if (gameStarted && (legalBalls === totalOvers * 6 || wickets >= maxWickets)) {
      if (currentInnings === 1) {
        endFirstInnings();
      } else if (currentInnings === 2) {
        endSecondInnings();
      }
    }
  }, [legalBalls, wickets, currentInnings, playersA.length, gameStarted]);

  useEffect(() => {
    if (currentInnings === 2 && runs >= target && target > 0) {
      endSecondInnings();
    }
  }, [runs, currentInnings, target]);

  useEffect(() => {
    if (isSingleMatch && gameStarted) {
      const state = {
        runs, wickets, legalBalls, currentInnings, firstInningsRuns,
        batterStats, ballLog, strikerId, nonStrikerId, bowlerId,
        battedIds, currentOverBalls, lastUpdated: Date.now()
      };
      localStorage.setItem(`match_state_${singleMatchId}`, JSON.stringify(state));
    }
  }, [runs, wickets, legalBalls, currentInnings, firstInningsRuns, batterStats, ballLog, strikerId, nonStrikerId, bowlerId, battedIds, currentOverBalls, gameStarted, isSingleMatch, singleMatchId]);

  const handlePostResult = async () => {
    if (!summaryData || !match) return;

    if (isSingleMatch) {
      try {
        const matchesJson = localStorage.getItem('single_matches');
        if (matchesJson) {
          const matches = JSON.parse(matchesJson);
          const updated = matches.map((m: any) => {
            if (m.id === singleMatchId) return { ...m, status: 'completed', lastUpdated: Date.now() };
            return m;
          });
          localStorage.setItem('single_matches', JSON.stringify(updated));
        }
        alert('Match result saved locally!');
        window.location.href = '/';
      } catch (e) {
        console.error(e);
      }
      return;
    }

    try {
      // 1. Update Match Status
      await supabase.from('matches').update({
        status: 'completed',
        winner_id: summaryData.winner_id,
        result_text: summaryData.result_text
      }).eq('id', match.id);

      // 2. Auto-advance bracket if Knockout
      const isKnockout = ['Round of 16', 'Quarter Final', 'Semi Final'].includes(fixture.round);
      if (isKnockout) {
        // Find next round
        let nextRound = '';
        if (fixture.round === 'Round of 16') nextRound = 'Quarter Final';
        if (fixture.round === 'Quarter Final') nextRound = 'Semi Final';
        if (fixture.round === 'Semi Final') nextRound = 'Final';

        if (nextRound) {
          // Find earliest fixture in next round with an empty slot
          const { data: nextFixtures } = await supabase
            .from('fixtures')
            .select('*')
            .eq('tournament_id', fixture.tournament_id)
            .eq('round', nextRound)
            .order('scheduled_at', { ascending: true });

          const targetFixture = nextFixtures?.find(f => !f.team_a_id || !f.team_b_id);
          
          if (targetFixture) {
            const updateField = !targetFixture.team_a_id ? { team_a_id: summaryData.winner_id } : { team_b_id: summaryData.winner_id };
            await supabase.from('fixtures').update(updateField).eq('id', targetFixture.id);
          }
        }
      }

      alert('Result Posted and Bracket Updated Successfully!');
      window.location.reload(); // Quick refresh to show completed state
    } catch (err) {
      console.error('Error posting result', err);
      alert('Failed to post result.');
    }
  };

  if (!fixture || !tournament) return <div style={{ color: 'white', padding: '2rem' }}>Loading Match...</div>;

  const getTeamCode = (id: string) => teams.find(t => t.id === id)?.shortCode || 'TBD';

  // Derived data for the WicketModal
  const currentBattingPlayers = playersA; // simplified: Team A bats first
  const fieldingPlayers = playersB;
  const availableNewBatsmen = currentBattingPlayers.filter(
    p => !battedIds.includes(p.id) && p.id !== strikerId && p.id !== nonStrikerId
  );
  const strikerPlayer = currentBattingPlayers.find(p => p.id === strikerId) || null;
  const nonStrikerPlayer = currentBattingPlayers.find(p => p.id === nonStrikerId) || null;

  // Build innings prop for ScorecardTab
  const scorecardInnings: ScorecardInnings[] = [{
    id: 'inn1',
    label: '1st Innings',
    battingTeamId: fixture?.team_a_id ?? 'a',
    bowlingTeamId: fixture?.team_b_id ?? 'b',
    balls: ballLog,
    allPlayers: [
      ...playersA.map(p => ({ id: p.id, name: p.name, teamId: p.team_id ?? fixture?.team_a_id ?? 'a' })),
      ...playersB.map(p => ({ id: p.id, name: p.name, teamId: p.team_id ?? fixture?.team_b_id ?? 'b' })),
    ],
    strikerId,
    nonStrikerId,
    currentBowlerId: bowlerId,
    isLive: !isMatchEnded,
  }];

  const bowlerLegalBalls = ballLog.filter(b => b.bowlerId === bowlerId).length;
  const bowlerRunsConceded = ballLog.filter(b => b.bowlerId === bowlerId).reduce((acc, b) => acc + (b.run || 0), 0);
  const bowlerWickets = ballLog.filter(b => b.bowlerId === bowlerId && b.type === 'W').length;

  return (
    <div className="scorer-layout" style={{ display: 'flex', minHeight: '100vh', position: 'relative' }}>
      
      {/* Wicket Entry Modal */}
      {showWicketModal && (
        <WicketModal
          striker={strikerPlayer}
          nonStriker={nonStrikerPlayer}
          fieldingTeamPlayers={fieldingPlayers}
          availableBatsmen={availableNewBatsmen}
          strikerRuns={batterStats[strikerId]?.runs ?? 0}
          strikerBalls={batterStats[strikerId]?.balls ?? 0}
          nonStrikerRuns={batterStats[nonStrikerId]?.runs ?? 0}
          nonStrikerBalls={batterStats[nonStrikerId]?.balls ?? 0}
          onConfirm={confirmWicket}
          onCancel={() => setShowWicketModal(false)}
        />
      )}

      {/* Bowler Selection Prompt */}
      {showBowlerPrompt && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(10, 22, 40, 0.8)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '2rem'
        }}>
          <div className="card" style={{ maxWidth: '400px', width: '100%', padding: '1.5rem' }}>
            <h3 style={{ color: 'white', marginBottom: '1rem', textAlign: 'center' }}>Select Next Bowler</h3>
            <select 
              value={bowlerId} 
              onChange={(e) => {
                setBowlerId(e.target.value);
                setShowBowlerPrompt(false);
              }}
              style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', backgroundColor: '#1e293b', color: 'white', border: '1px solid var(--border-color)', marginBottom: '1rem' }}
            >
              <option value="">Select Bowler</option>
              {playersB.filter(p => p.id !== bowlerId).map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button 
              className="btn btn-primary" 
              style={{ width: '100%' }}
              disabled={!bowlerId}
              onClick={() => setShowBowlerPrompt(false)}
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {/* Innings Break Screen */}
      {showInningsBreak && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(10, 22, 40, 0.95)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 1000, padding: '2rem'
        }}>
          <div className="card" style={{ maxWidth: '500px', width: '100%', padding: '2rem', textAlign: 'center' }}>
            <h2 style={{ color: 'white', marginBottom: '1rem' }}>Innings Break</h2>
            <h3 style={{ color: 'var(--primary-color)', fontSize: '2rem', marginBottom: '1.5rem' }}>
              1st Innings: {firstInningsRuns}/{wickets}
            </h3>
            <h1 style={{ color: 'white', fontSize: '3rem', fontWeight: 'bold' }}>
              Target: {firstInningsRuns + 1}
            </h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: '1rem' }}>Starting 2nd Innings in 5 seconds...</p>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {isOffline && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, backgroundColor: '#f97316', color: 'white', textAlign: 'center', padding: '0.5rem', fontWeight: 'bold', zIndex: 1000, fontSize: '0.875rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.3)' }}>
          ⚠️ No internet — scores saving locally
        </div>
      )}
      {/* Online Sync Flash */}
      {showSyncFlash && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, backgroundColor: '#10b981', color: 'white', textAlign: 'center', padding: '0.5rem', fontWeight: 'bold', zIndex: 1000, fontSize: '0.875rem', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.3)', animation: 'fadeInOut 3s forwards' }}>
          ✅ Back online — syncing {syncQueue.length > 0 ? syncQueue.length + ' queued items...' : '...'}
        </div>
      )}

      {/* Main Scoring Area */}
      <div style={{ flex: 1, padding: '2rem', paddingTop: isOffline || showSyncFlash ? '3.5rem' : '2rem', position: 'relative' }}>
        
        {/* Context Header */}
        <div style={{ marginBottom: '1.5rem', textAlign: 'center', position: 'relative' }}>
          {isWakeLockActive && (
            <div style={{ position: 'absolute', top: 0, left: 0, color: '#eab308', fontSize: '1.25rem' }} title="Screen WakeLock Active">
              🌙
            </div>
          )}
          <p style={{ color: 'var(--text-muted)', margin: '0 0 0.5rem 0', fontSize: '0.875rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            {tournament.name} • {fixture.round}
          </p>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '1rem' }}>
            <h2 style={{ color: 'var(--text-primary)', margin: 0, fontSize: '2.5rem', fontWeight: '800' }}>
              {getTeamCode(fixture.team_a_id)}
            </h2>
            <div style={{ color: 'var(--text-secondary)', fontWeight: 'bold' }}>VS</div>
            <h2 style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '2.5rem', fontWeight: '800', opacity: 0.5 }}>
              {getTeamCode(fixture.team_b_id)}
            </h2>
          </div>
        </div>

        {/* Scoring UI */}
        {!isMatchEnded ? (
          !gameStarted ? (
            <div style={{
              position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: 'rgba(10, 22, 40, 0.95)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              zIndex: 1000, padding: '2rem'
            }}>
              <div className="card" style={{ maxWidth: '500px', width: '100%', padding: '2rem' }}>
                <h2 style={{ color: 'white', marginBottom: '1.5rem', textAlign: 'center' }}>Match Setup</h2>
                
                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>Striker</label>
                  <select 
                    value={tempStrikerId} 
                    onChange={(e) => setTempStrikerId(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', backgroundColor: '#1e293b', color: 'white', border: '1px solid var(--border-color)' }}
                  >
                    <option value="">Select Striker</option>
                    {playersA.filter(p => p.id !== tempNonStrikerId).map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: '1.5rem' }}>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>Non-Striker</label>
                  <select 
                    value={tempNonStrikerId} 
                    onChange={(e) => setTempNonStrikerId(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', backgroundColor: '#1e293b', color: 'white', border: '1px solid var(--border-color)' }}
                  >
                    <option value="">Select Non-Striker</option>
                    {playersA.filter(p => p.id !== tempStrikerId).map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <div style={{ marginBottom: '2rem' }}>
                  <label style={{ color: 'var(--text-secondary)', display: 'block', marginBottom: '0.5rem' }}>Opening Bowler</label>
                  <select 
                    value={tempBowlerId} 
                    onChange={(e) => setTempBowlerId(e.target.value)}
                    style={{ width: '100%', padding: '0.75rem', borderRadius: '0.5rem', backgroundColor: '#1e293b', color: 'white', border: '1px solid var(--border-color)' }}
                  >
                    <option value="">Select Bowler</option>
                    {playersB.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>

                <button 
                  className="btn btn-primary" 
                  style={{ width: '100%', minHeight: '48px', fontSize: '1rem' }}
                  disabled={!tempStrikerId || !tempNonStrikerId || !tempBowlerId}
                  onClick={() => {
                    setStrikerId(tempStrikerId);
                    setNonStrikerId(tempNonStrikerId);
                    setBowlerId(tempBowlerId);
                    setGameStarted(true);
                  }}
                >
                  Start Scoring
                </button>
              </div>
            </div>
          ) : (
            <div className="card" style={{ maxWidth: '600px', margin: '0 auto', position: 'relative', padding: '0', overflow: 'hidden' }}>
            
            {/* FREE HIT Banner */}
            {isFreeHit && (
              <div style={{
                backgroundColor: '#eab308', color: 'black', textAlign: 'center',
                padding: '0.75rem', fontWeight: '900', fontSize: '1.1rem',
                letterSpacing: '0.1em', animation: 'pulse-yellow 1s ease-in-out infinite',
              }}>
                🟡 FREE HIT — No wicket except Run Out!
              </div>
            )}

            {/* Top Hero Score Banner */}
            <div style={{ backgroundColor: isFreeHit ? '#1a1500' : '#1e2d4a', padding: '1.5rem', textAlign: 'center', position: 'relative' }}>

              <button 
                onClick={undo}
                disabled={history.length === 0}
                style={{
                  position: 'absolute', top: '1rem', right: '1rem',
                  backgroundColor: 'rgba(0,0,0,0.2)', color: 'white', border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '2rem', padding: '0.5rem 1rem', cursor: history.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: history.length === 0 ? 0.5 : 1, fontWeight: 'bold', fontSize: '0.875rem'
                }}
              >
                ↩ UNDO
              </button>

              <div style={{ display: 'inline-block', backgroundColor: 'var(--primary-color)', color: 'white', padding: '0.25rem 0.75rem', borderRadius: '1rem', fontSize: '0.75rem', fontWeight: 'bold', marginBottom: '1rem', letterSpacing: '0.05em' }}>
                {currentInnings === 1 ? '1ST INNINGS • BATTING' : '2ND INNINGS • CHASING'}
              </div>
              
              <h1 style={{ fontSize: '5rem', margin: '0', color: 'white', lineHeight: '1', fontWeight: '900' }}>
                {runs}<span style={{ color: 'var(--danger)' }}>/{wickets}</span>
              </h1>

              {currentInnings === 2 && (
                <div style={{ color: 'white', fontSize: '1.25rem', marginTop: '0.5rem', fontWeight: 'bold' }}>
                  Need: {target - runs} runs ({((singleMatchData?.overs ?? 20) * 6) - legalBalls} balls)
                  <br />
                  <span style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>
                    Req. RR: {(((singleMatchData?.overs ?? 20) * 6) - legalBalls) > 0 ? (((target - runs) / ((((singleMatchData?.overs ?? 20) * 6) - legalBalls) / 6))).toFixed(2) : '—'}
                  </span>
                </div>
              )}
              
              <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1rem' }}>
                <span style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '0.5rem 1rem', borderRadius: '0.5rem', fontSize: '1rem', color: 'white', fontWeight: '600' }}>
                  OVERS <span style={{ color: 'var(--text-secondary)' }}>{`${Math.floor(legalBalls / 6)}.${legalBalls % 6}`}</span>
                </span>
                <span style={{ backgroundColor: 'rgba(0,0,0,0.3)', padding: '0.5rem 1rem', borderRadius: '0.5rem', fontSize: '1rem', color: 'white', fontWeight: '600' }}>
                  CRR <span style={{ color: 'var(--text-secondary)' }}>{legalBalls > 0 ? (runs / (legalBalls / 6)).toFixed(2) : '0.00'}</span>
                </span>
              </div>
            </div>

            {/* Batters & Bowler Section */}
            <div style={{ padding: '1rem', borderBottom: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                <div style={{ color: 'white', fontWeight: 'bold', fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#eab308' }}>🏏</span> {playersA.find(p => p.id === strikerId)?.name ?? 'Select Batsman'}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ color: 'white', fontWeight: 'bold' }}>{batterStats[strikerId]?.runs ?? 0}</span> <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>({batterStats[strikerId]?.balls ?? 0})</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginLeft: '0.5rem' }}>SR: {batterStats[strikerId]?.balls > 0 ? (((batterStats[strikerId]?.runs ?? 0) / batterStats[strikerId]?.balls) * 100).toFixed(1) : '0.0'}</span>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <div style={{ color: 'var(--text-secondary)', fontSize: '1rem', paddingLeft: '1.75rem' }}>
                  {playersA.find(p => p.id === nonStrikerId)?.name ?? '—'}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 'bold' }}>{batterStats[nonStrikerId]?.runs ?? 0}</span> <span style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>({batterStats[nonStrikerId]?.balls ?? 0})</span>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '1rem', borderTop: '1px dashed var(--border-color)' }}>
                <div style={{ color: 'white', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ color: '#eab308' }}>🥎</span> {playersB.find(p => p.id === bowlerId)?.name ?? 'Select Bowler'}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <span style={{ color: 'white', fontWeight: 'bold' }}>{bowlerWickets}-{bowlerRunsConceded}</span> <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>({Math.floor(bowlerLegalBalls / 6)}.{bowlerLegalBalls % 6})</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', marginLeft: '0.5rem' }}>ECO: {bowlerLegalBalls > 0 ? ((bowlerRunsConceded / (bowlerLegalBalls / 6))).toFixed(2) : '0.00'}</span>
                </div>
              </div>
            </div>
            
            {/* This Over Strip */}
            <div style={{ padding: '1rem', backgroundColor: '#0a1628', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <span style={{ color: 'var(--text-muted)', fontWeight: 'bold', fontSize: '0.875rem' }}>THIS OVER</span>
              <div style={{ display: 'flex', gap: '0.5rem', flex: 1 }}>
                {Array.from({ length: 6 }).map((_, i) => {
                  const b = currentOverBalls[i];
                  let bgColor = 'transparent';
                  let color = 'white';
                  let border = '2px solid var(--border-color)';
                  let text = '';
                  
                  if (b) {
                    text = b;
                    border = 'none';
                    if (b === '0') { bgColor = '#4b5563'; } // Gray
                    else if (b === '1') { bgColor = '#10b981'; } // Green
                    else if (b === '2' || b === '3') { bgColor = '#14b8a6'; } // Teal
                    else if (b === '4') { bgColor = '#3b82f6'; } // Blue
                    else if (b === '5' || b === '6') { bgColor = '#a855f7'; } // Purple
                    else if (b === 'W') { bgColor = '#ef4444'; } // Red
                    else if (b === 'Wd' || b === 'NB') { bgColor = '#f97316'; } // Orange
                  }
                  
                  return (
                    <div key={i} style={{ 
                      width: '36px', height: '36px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      backgroundColor: bgColor, color, fontWeight: 'bold', fontSize: '1rem', border
                    }}>
                      {text}
                    </div>
                  )
                })}
              </div>
            </div>
            
            {/* Scoring Buttons (4 Column Grid) */}
            <div style={{ padding: '1.5rem', backgroundColor: 'var(--panel-bg)' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '0.5rem' }}>
                <button className="btn" style={{ backgroundColor: '#1e3a8a', color: 'white', minHeight: '64px', fontSize: '1.5rem' }} onClick={() => handleScore(0, 'run')}>0</button>
                <button className="btn" style={{ backgroundColor: '#1e3a8a', color: 'white', minHeight: '64px', fontSize: '1.5rem' }} onClick={() => handleScore(1, 'run')}>1</button>
                <button className="btn" style={{ backgroundColor: '#1e3a8a', color: 'white', minHeight: '64px', fontSize: '1.5rem' }} onClick={() => handleScore(2, 'run')}>2</button>
                <button className="btn" style={{ backgroundColor: '#1e3a8a', color: 'white', minHeight: '64px', fontSize: '1.5rem' }} onClick={() => handleScore(3, 'run')}>3</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem', marginBottom: '1rem' }}>
                <button className="btn" style={{ backgroundColor: '#2563eb', color: 'white', minHeight: '64px', fontSize: '1.5rem' }} onClick={() => handleScore(4, 'run')}>4</button>
                <button className="btn" style={{ backgroundColor: '#10b981', color: 'white', minHeight: '64px', fontSize: '1.5rem' }} onClick={() => handleScore(5, 'run')}>5</button>
                <button className="btn" style={{ backgroundColor: '#a855f7', color: 'white', minHeight: '64px', fontSize: '1.5rem' }} onClick={() => handleScore(6, 'run')}>6</button>
                <button className="btn" style={{ backgroundColor: '#ef4444', color: 'white', minHeight: '64px', fontSize: '1.5rem', fontWeight: '900', boxShadow: '0 0 16px rgba(239,68,68,0.4)' }} onClick={handleWicket}>W</button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.5rem' }}>
                <button className="btn btn-secondary" style={{ minHeight: '48px', fontSize: '0.875rem', padding: '0' }} onClick={() => handleScore(0, 'Wd')}>WD</button>
                <button className="btn btn-secondary" style={{ minHeight: '48px', fontSize: '0.875rem', padding: '0' }} onClick={() => handleScore(0, 'NB')}>NB</button>
                <button className="btn btn-secondary" style={{ minHeight: '48px', fontSize: '0.875rem', padding: '0' }} onClick={() => handleScore(0, 'B')}>BYE</button>
                <button className="btn btn-secondary" style={{ minHeight: '48px', fontSize: '0.875rem', padding: '0' }} onClick={() => handleScore(0, 'LB')}>LB</button>
              </div>
              <div style={{ marginTop: '1rem' }}>
                <button className="btn btn-secondary" style={{ width: '100%', minHeight: '48px', fontSize: '0.9rem', color: 'var(--text-secondary)' }} onClick={endSecondInnings}>
                  End Match & Generate Summary
                </button>
              </div>
            </div>
          </div>
          )
        ) : (
          <div className="card animate-fade-in" style={{ maxWidth: '600px', margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <span className="badge badge-success" style={{ fontSize: '1rem', padding: '0.5rem 1rem' }}>Match Completed</span>
            </div>
            
            {summaryData ? (
              <div style={{ backgroundColor: '#0f172a', padding: '1.5rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', marginBottom: '2rem' }}>
                <h3 style={{ color: 'white', textAlign: 'center', marginBottom: '1rem' }}>Match Summary</h3>
                <h2 style={{ color: 'var(--primary-color)', textAlign: 'center', marginBottom: '2rem' }}>
                  {summaryData.result_text}
                </h2>
                
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color)', paddingTop: '1rem' }}>
                  <div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Top Scorer</p>
                    <p style={{ fontWeight: 'bold' }}>🏏 {summaryData.topScorer}</p>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '0.25rem' }}>Top Bowler</p>
                    <p style={{ fontWeight: 'bold' }}>🥎 {summaryData.topBowler}</p>
                  </div>
                </div>
              </div>
            ) : (
              <p style={{ textAlign: 'center' }}>{match?.result_text || 'Result pending...'}</p>
            )}

            {summaryData && match?.status !== 'completed' && (
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={handlePostResult}>
                Confirm & Post Result
              </button>
            )}
          </div>
        )}
      </div>

      {/* Tab Overlays */}
      {activeTab === 'scorecard' && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: '72px', backgroundColor: '#0a1628', overflowY: 'auto', zIndex: 90 }}>
          <ScorecardTab innings={scorecardInnings} />
        </div>
      )}
      {activeTab === 'stats' && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: '72px', backgroundColor: '#0a1628', overflowY: 'auto', zIndex: 90 }}>
          <StatsTab innings={scorecardInnings} totalOvers={singleMatchData?.overs ?? 20} />
        </div>
      )}
      {activeTab === 'share' && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: '72px', backgroundColor: '#0a1628', overflowY: 'auto', zIndex: 90 }}>
          <ShareTab
            matchId={singleMatchId ?? fixtureId ?? 'match'}
            teamA={singleMatchData?.teamA ?? getTeamCode(fixture?.team_a_id ?? '')}
            teamB={singleMatchData?.teamB ?? getTeamCode(fixture?.team_b_id ?? '')}
            scoreA={`${runs}/${wickets}`}
            scoreB={''}
            scorecardText={`${singleMatchData?.teamA ?? 'Team A'} ${runs}/${wickets} (${Math.floor(legalBalls / 6)}.${legalBalls % 6} ov)`}
          />
        </div>
      )}
      <style>{`
        @keyframes pulse-yellow {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.75; }
        }
      `}</style>

      {/* Bottom Tab Bar */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        backgroundColor: '#0a1628',
        borderTop: '1px solid var(--border-color)',
        display: 'flex', justifyContent: 'space-around',
        padding: '0.75rem 0 0.5rem', zIndex: 100,
      }}>
        {(
          [['score','📊','Score'], ['scorecard','📋','Scorecard'], ['stats','📈','Stats'], ['share','🔗','Share']] as const
        ).map(([tab, icon, label]) => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                background: 'none', border: 'none',
                color: active ? '#10b981' : '#8aadd4',
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                gap: '0.2rem', cursor: 'pointer', flex: 1, paddingBottom: 0,
              }}
            >
              <span style={{ fontSize: '1.25rem' }}>{icon}</span>
              <span style={{ fontSize: '0.7rem', fontWeight: active ? '800' : '600' }}>{label}</span>
              {active && <div style={{ width: '20px', height: '2px', backgroundColor: '#10b981', borderRadius: '1px', marginTop: '1px' }} />}
            </button>
          );
        })}
      </div>


      {/* Collapsible Sidebar - Only for Tournaments */}
      {!isSingleMatch && (
        <>
          <div className="scorer-sidebar" style={{ 
            width: showSidebar ? '400px' : '0px', 
            borderLeft: showSidebar ? '1px solid var(--border-color)' : 'none',
            backgroundColor: 'var(--panel-bg)',
            transition: 'all 0.3s ease',
            overflowX: 'hidden',
            overflowY: 'auto',
            position: 'relative'
          }}>
            <div className="scorer-sidebar-content" style={{ width: '400px', padding: '2rem' }}>
              <PointsTable tournamentId={fixture.tournament_id} teams={teams} topQualifiersCount={4} />
            </div>
          </div>

          <button 
            style={{
              position: 'fixed',
              bottom: '2rem',
              right: '2rem',
              borderRadius: '50%',
              width: '56px',
              height: '56px',
              backgroundColor: 'var(--primary-color)',
              color: 'white',
              border: 'none',
              boxShadow: 'var(--shadow)',
              cursor: 'pointer',
              zIndex: 50,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.5rem'
            }}
            onClick={() => setShowSidebar(!showSidebar)}
            title="Toggle Standings"
          >
            {showSidebar ? '→' : '←'}
          </button>
        </>
      )}

    </div>
  );
}
