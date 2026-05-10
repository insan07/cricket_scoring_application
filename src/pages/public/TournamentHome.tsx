import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Helmet } from 'react-helmet-async';

interface Props {
  slug: string;
}

export default function TournamentHome({ slug }: Props) {
  const [tournament, setTournament] = useState<any>(null);
  const [liveMatches, setLiveMatches] = useState<any[]>([]);
  const [todaysFixtures, setTodaysFixtures] = useState<any[]>([]);
  const [topBatsmen, setTopBatsmen] = useState<any[]>([]);
  const [topBowlers, setTopBowlers] = useState<any[]>([]);
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();

    const channel = supabase
      .channel('home_live_scores')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, loadData)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'innings' }, loadData)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [slug]);

  const loadData = async () => {
    try {
      // 1. Tournament Details
      const { data: trn } = await supabase.from('tournaments').select('*').eq('slug', slug).single();
      if (!trn) return;
      setTournament(trn);

      const { data: tms } = await supabase.from('teams').select('*').eq('tournament_id', trn.id);
      setTeams(tms || []);

      // 2. Fixtures & Matches
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const { data: fixtures } = await supabase
        .from('fixtures')
        .select('*, matches(*)')
        .eq('tournament_id', trn.id)
        .order('scheduled_at', { ascending: true });

      if (fixtures) {
        // Live matches: Status is 'ongoing' in matches
        const live = fixtures.filter(f => f.matches && f.matches.length > 0 && f.matches[0].status === 'ongoing');
        
        // Today's fixtures: scheduled_at is between today and tomorrow, and not completed
        const todayFix = fixtures.filter(f => {
          const date = new Date(f.scheduled_at);
          return date >= today && date < tomorrow && (!f.matches || f.matches[0]?.status !== 'completed');
        });

        setLiveMatches(live);
        setTodaysFixtures(todayFix);
      }

      // 3. Top Performers (from Views)
      const { data: bats } = await supabase
        .from('top_batsmen')
        .select('*')
        .eq('tournament_id', trn.id)
        .order('total_runs', { ascending: false })
        .limit(3);
      setTopBatsmen(bats || []);

      const { data: bowls } = await supabase
        .from('top_bowlers')
        .select('*')
        .eq('tournament_id', trn.id)
        .order('wickets', { ascending: false })
        .limit(3);
      setTopBowlers(bowls || []);

    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getTeam = (id: string) => teams.find(t => t.id === id) || { short_name: 'TBD', color: '#64748b' };

  if (loading) return <div style={{ padding: '2rem', color: 'white', textAlign: 'center' }}>Loading Tournament...</div>;
  if (!tournament) return <div style={{ padding: '2rem', color: 'white', textAlign: 'center' }}>Tournament not found.</div>;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '1rem' }}>
      <Helmet>
        <title>{tournament.name} - Live Cricket Scores</title>
        <meta property="og:title" content={`${tournament.name} - Live Cricket`} />
        <meta property="og:description" content={`Follow live scores, points table, and stats for ${tournament.name}.`} />
        <meta property="og:type" content="website" />
      </Helmet>

      {/* Hero Section */}
      <div style={{ textAlign: 'center', marginBottom: '3rem', padding: '3rem 1rem', backgroundColor: '#0f172a', borderRadius: '1rem', border: '1px solid var(--border-color)' }}>
        <h1 style={{ color: 'var(--primary-color)', fontSize: '3rem', marginBottom: '0.5rem', fontWeight: 'bold' }}>
          {tournament.name}
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '1.25rem' }}>
          Format: {tournament.format} • Status: <span style={{ textTransform: 'capitalize' }}>{tournament.status}</span>
        </p>
        <div style={{ marginTop: '2rem', display: 'flex', gap: '1rem', justifyContent: 'center' }}>
          <a href={`/t/${slug}/fixtures`} className="btn btn-secondary">All Fixtures</a>
          <a href={`/t/${slug}/standings`} className="btn btn-secondary">Points Table</a>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '2rem' }}>
        
        {/* Left Column: Matches */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          <section>
            <h2 style={{ color: 'white', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span style={{ width: '10px', height: '10px', backgroundColor: 'var(--danger)', borderRadius: '50%', display: 'inline-block', animation: 'pulse-opacity 2s infinite' }}></span>
              Live Matches
            </h2>
            {liveMatches.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>No matches currently live.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {liveMatches.map(f => {
                  const tA = getTeam(f.team_a_id);
                  const tB = getTeam(f.team_b_id);
                  return (
                    <a key={f.id} href={`/t/${slug}/match/${f.matches[0].id}`} style={{ textDecoration: 'none' }}>
                      <div className="card match-slot" style={{ borderColor: 'var(--danger)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{f.round}</span>
                          <span className="badge" style={{ backgroundColor: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)' }}>LIVE</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'white', fontWeight: 'bold' }}>
                            <span style={{ width: '12px', height: '12px', backgroundColor: tA.color, borderRadius: '50%' }}></span>
                            {tA.short_name}
                          </div>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'white', fontWeight: 'bold' }}>
                            <span style={{ width: '12px', height: '12px', backgroundColor: tB.color, borderRadius: '50%' }}></span>
                            {tB.short_name}
                          </div>
                        </div>
                        <p style={{ color: 'var(--primary-color)', fontSize: '0.875rem', marginTop: '1rem', textAlign: 'center' }}>
                          Click to view live scorecard →
                        </p>
                      </div>
                    </a>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <h2 style={{ color: 'white', marginBottom: '1rem' }}>Today's Fixtures</h2>
            {todaysFixtures.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>No more matches scheduled for today.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {todaysFixtures.map(f => {
                  const tA = getTeam(f.team_a_id);
                  const tB = getTeam(f.team_b_id);
                  return (
                    <div key={f.id} className="card match-slot">
                       <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>{f.round}</span>
                          <span style={{ color: 'white', fontSize: '0.875rem' }}>
                            {new Date(f.scheduled_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                          </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', color: 'white', fontWeight: 'bold', marginBottom: '0.5rem' }}>
                          <span>{tA.short_name}</span>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', fontWeight: 'normal' }}>vs</span>
                          <span>{tB.short_name}</span>
                        </div>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', textAlign: 'center', marginTop: '0.5rem' }}>📍 {f.venue}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

        </div>

        {/* Right Column: Stats */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          <section className="card">
            <h2 style={{ color: 'white', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Top Scorer</span>
              <span>🏏</span>
            </h2>
            {topBatsmen.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>No stats available.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {topBatsmen.map((b, i) => (
                  <div key={b.player_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: i < 2 ? '1px solid var(--border-color)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span style={{ color: i === 0 ? 'var(--primary-color)' : 'var(--text-secondary)', fontWeight: 'bold', fontSize: '1.25rem', width: '20px' }}>{i + 1}</span>
                      <div>
                        <p style={{ color: 'white', fontWeight: 'bold', margin: 0 }}>{b.player_name}</p>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: 0 }}>{b.team_name}</p>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ color: 'white', fontWeight: 'bold', margin: 0, fontSize: '1.25rem' }}>{b.total_runs}</p>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: 0 }}>Runs</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <h2 style={{ color: 'white', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span>Top Bowler</span>
              <span>🥎</span>
            </h2>
            {topBowlers.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)' }}>No stats available.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {topBowlers.map((b, i) => (
                  <div key={b.player_id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: i < 2 ? '1px solid var(--border-color)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <span style={{ color: i === 0 ? 'var(--primary-color)' : 'var(--text-secondary)', fontWeight: 'bold', fontSize: '1.25rem', width: '20px' }}>{i + 1}</span>
                      <div>
                        <p style={{ color: 'white', fontWeight: 'bold', margin: 0 }}>{b.player_name}</p>
                        <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: 0 }}>{b.team_name}</p>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <p style={{ color: 'white', fontWeight: 'bold', margin: 0, fontSize: '1.25rem' }}>{b.wickets}</p>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.75rem', margin: 0 }}>Wickets</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      </div>
    </div>
  );
}
