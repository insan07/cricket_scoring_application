import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export default function AdminDashboard() {
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [selectedFixtureId, setSelectedFixtureId] = useState('');
  const [allFixtures, setAllFixtures] = useState<any[]>([]);

  useEffect(() => {
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const { data: userResp } = await supabase.auth.getUser();
      if (!userResp.user) return;

      // Fetch tournaments where this user is admin
      const { data: trns } = await supabase
        .from('tournaments')
        .select('*')
        .eq('admin_id', userResp.user.id);
      
      setTournaments(trns || []);

      if (trns && trns.length > 0) {
        // Fetch all fixtures for these tournaments to manage scorer invites
        const { data: fixs } = await supabase
          .from('fixtures')
          .select('id, round, group_name, team_a_id, team_b_id, scheduled_at, scorer_email, scorer_id, tournament_id')
          .in('tournament_id', trns.map(t => t.id));
        
        setAllFixtures(fixs || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleSeedSample = async () => {
    try {
      setLoading(true);
      const { data: userResp } = await supabase.auth.getUser();
      if (!userResp.user) {
        alert("You must be logged in to seed data!");
        return;
      }
      const adminId = userResp.user.id;
      
      const slug = 'sample-ipl-' + Math.floor(Math.random() * 1000);
      const { data: trn, error: tErr } = await supabase.from('tournaments').insert({
        name: 'Sample IPL 2026',
        slug,
        format: 'Round Robin',
        status: 'upcoming',
        dates: `[2026-05-10,2026-06-10)`,
        settings: { oversPerMatch: 20 },
        admin_id: adminId
      }).select().single();

      if (tErr) throw tErr;

      const teamsData = [
        { name: 'Chennai Super Kings', short_name: 'CSK', color: '#FACC15', tournament_id: trn.id },
        { name: 'Mumbai Indians', short_name: 'MI', color: '#0284C7', tournament_id: trn.id },
        { name: 'Royal Challengers Bengaluru', short_name: 'RCB', color: '#DC2626', tournament_id: trn.id },
        { name: 'Kolkata Knight Riders', short_name: 'KKR', color: '#9333EA', tournament_id: trn.id }
      ];

      const { data: savedTeams, error: tmErr } = await supabase.from('teams').insert(teamsData).select();
      if (tmErr) throw tmErr;

      const players = [];
      savedTeams.forEach(team => {
        for (let i = 1; i <= 11; i++) {
          players.push({
            team_id: team.id,
            name: `${team.short_name} Player ${i}`,
            role: i <= 5 ? 'batsman' : i === 6 ? 'wicketkeeper' : i <= 8 ? 'all-rounder' : 'bowler'
          });
        }
      });
      await supabase.from('players').insert(players);

      const fixturesToInsert = [];
      for (let i = 0; i < savedTeams.length; i++) {
        for (let j = i + 1; j < savedTeams.length; j++) {
          const scheduledDate = new Date();
          scheduledDate.setDate(scheduledDate.getDate() + fixturesToInsert.length + 1);
          fixturesToInsert.push({
            tournament_id: trn.id,
            team_a_id: savedTeams[i].id,
            team_b_id: savedTeams[j].id,
            venue: 'Main Stadium',
            scheduled_at: scheduledDate.toISOString(),
            round: 'Group Stage'
          });
        }
      }
      await supabase.from('fixtures').insert(fixturesToInsert);
      
      alert(`Sample Tournament Created! Shareable URL: http://localhost:5173/t/${slug}`);
      fetchAdminData();
    } catch (err: any) {
      console.error(err);
      alert("Error seeding: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInviteScorer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail || !selectedFixtureId) return;

    try {
      // Update the fixture with the scorer's email
      const { error } = await supabase
        .from('fixtures')
        .update({ scorer_email: inviteEmail })
        .eq('id', selectedFixtureId);

      if (error) throw error;
      
      alert(`Scorer invite linked to ${inviteEmail}! They will have access to this match once they sign up.`);
      setInviteEmail('');
      setSelectedFixtureId('');
      fetchAdminData(); // Refresh to show assignment
    } catch (err: any) {
      alert('Error inviting scorer: ' + err.message);
    }
  };

  if (loading) return <div style={{ color: 'white', padding: '2rem' }}>Loading Dashboard...</div>;

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <h1 style={{ color: 'white' }}>Admin Dashboard</h1>
        <button className="btn btn-secondary" onClick={() => supabase.auth.signOut().then(() => window.location.reload())}>
          Sign Out
        </button>
      </div>

      <div className="grid-2-col">
        {/* Left Column: Tournaments */}
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
            <h2 style={{ color: 'white', margin: 0 }}>My Tournaments</h2>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button className="btn btn-secondary" onClick={handleSeedSample}>Generate Sample</button>
              <button className="btn btn-primary" onClick={() => window.location.href = '/create'}>+ New</button>
            </div>
          </div>

          {tournaments.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)' }}>You haven't created any tournaments yet.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {tournaments.map(t => (
                <div key={t.id} style={{ padding: '1rem', backgroundColor: '#0f172a', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>
                  <h3 style={{ color: 'white', marginBottom: '0.25rem' }}>{t.name}</h3>
                  <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1rem' }}>
                    Format: {t.format} • Status: {t.status}
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <a href={`/t/${t.slug}`} className="btn btn-secondary" style={{ padding: '0.5rem 1rem', fontSize: '0.875rem' }}>View Public Page</a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Scorer Invites */}
        <div className="card">
          <h2 style={{ color: 'white', marginBottom: '1.5rem' }}>Manage Match Scorers</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            Assign a scorer's email to a specific match. When they sign up with that email, they will automatically gain access to score that match.
          </p>

          <form onSubmit={handleInviteScorer} style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '2rem' }}>
            <div>
              <label className="label">Select Match</label>
              <select 
                className="input-field" 
                value={selectedFixtureId} 
                onChange={e => setSelectedFixtureId(e.target.value)}
                required
              >
                <option value="">-- Choose a Match --</option>
                {allFixtures.map(f => {
                  const t = tournaments.find(trn => trn.id === f.tournament_id);
                  return (
                    <option key={f.id} value={f.id}>
                      {t?.shortName} - {f.round} {f.group_name ? `(${f.group_name})` : ''} 
                      {f.scorer_email ? ` [Assigned: ${f.scorer_email}]` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="label">Scorer Email Address</label>
              <input
                type="email"
                className="input-field"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                placeholder="scorer@example.com"
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={!selectedFixtureId || !inviteEmail}>
              Send Invite Assignment
            </button>
          </form>

          <h3 style={{ color: 'white', marginBottom: '1rem', fontSize: '1rem' }}>Current Assignments</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '300px', overflowY: 'auto' }}>
            {allFixtures.filter(f => f.scorer_email).length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>No scorers assigned yet.</p>
            ) : (
              allFixtures.filter(f => f.scorer_email).map(f => (
                <div key={f.id} style={{ padding: '0.75rem', backgroundColor: '#0f172a', borderRadius: '0.5rem', border: '1px solid var(--border-color)', fontSize: '0.875rem' }}>
                  <div style={{ color: 'white', fontWeight: 'bold' }}>{f.round} {f.group_name ? `(${f.group_name})` : ''}</div>
                  <div style={{ color: 'var(--primary-color)' }}>{f.scorer_email} {f.scorer_id ? '✅ (Registered)' : '⏳ (Pending)'}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
