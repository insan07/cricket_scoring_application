import { useState, useMemo } from 'react';
import { TournamentState } from '../types';
import { generateFixtures } from '../lib/fixtureGenerator';
import { supabase } from '../lib/supabase';

interface Props {
  state: TournamentState;
  onBack: () => void;
}

export default function Step4Review({ state, onBack }: Props) {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [successUrl, setSuccessUrl] = useState('');

  const fixtures = useMemo(() => generateFixtures(state.teams, state.basicInfo.format, state.basicInfo.startDate, ['Main Stadium']), [state]);

  const handleCreate = async () => {
    setIsSaving(true);
    setError('');

    try {
      // 1. Create Tournament
      const slug = state.basicInfo.shortName.toLowerCase().replace(/[^a-z0-9]/g, '-') + '-' + Math.floor(Math.random() * 1000);
      
      const { data: tournament, error: tError } = await supabase
        .from('tournaments')
        .insert({
          name: state.basicInfo.name,
          slug,
          format: state.basicInfo.format,
          dates: `[${state.basicInfo.startDate},${state.basicInfo.endDate})`,
          settings: { oversPerMatch: state.basicInfo.oversPerMatch }
        })
        .select()
        .single();

      if (tError) throw tError;

      // 2. Create Teams
      const teamMappings: Record<string, string> = {}; // UI ID -> Supabase ID
      for (const t of state.teams) {
        const { data: savedTeam, error: teamErr } = await supabase
          .from('teams')
          .insert({
            tournament_id: tournament.id,
            name: t.name,
            short_name: t.shortCode,
            color: t.color
          })
          .select()
          .single();
          
        if (teamErr) throw teamErr;
        teamMappings[t.id] = savedTeam.id;

        // 3. Create Players for Team
        const playersToInsert = t.players.map(p => ({
          team_id: savedTeam.id,
          name: p.name,
          role: p.role
        }));

        const { error: pErr } = await supabase.from('players').insert(playersToInsert);
        if (pErr) throw pErr;
      }

      // 4. Create Fixtures
      const fixturesToInsert = fixtures.map(f => {
        // Ensure a valid future date for demo purposes
        const scheduledAt = new Date(state.basicInfo.startDate);
        scheduledAt.setHours(14, 0, 0, 0); // Default to 2 PM
        
        return {
          tournament_id: tournament.id,
          team_a_id: teamMappings[f.team_a_id || ''],
          team_b_id: teamMappings[f.team_b_id || ''],
          venue: 'Main Stadium', // Default venue
          scheduled_at: scheduledAt.toISOString(),
          round: f.round,
          group_name: f.round.startsWith('Group') ? f.round : null
        };
      });

      if (fixturesToInsert.length > 0) {
        const { error: fErr } = await supabase.from('fixtures').insert(fixturesToInsert);
        if (fErr) throw fErr;
      }

      setSuccessUrl(`${window.location.origin}/t/${slug}`);

    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An error occurred while saving.');
    } finally {
      setIsSaving(false);
    }
  };

  const getTeamCode = (id: string) => state.teams.find(t => t.id === id)?.shortCode || 'UNK';

  if (successUrl) {
    return (
      <div style={{ textAlign: 'center', padding: '2rem' }}>
        <h2 style={{ color: 'var(--primary-color)', marginBottom: '1rem', fontSize: '2rem' }}>🎉 Tournament Created!</h2>
        <p style={{ marginBottom: '2rem', color: 'var(--text-secondary)' }}>
          Your tournament has been successfully created and fixtures generated.
        </p>
        
        <div style={{ backgroundColor: '#0f172a', padding: '1.5rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', marginBottom: '2rem' }}>
          <p style={{ fontWeight: '500', marginBottom: '0.5rem' }}>Shareable URL</p>
          <a href={successUrl} style={{ color: 'var(--primary-color)', wordBreak: 'break-all', fontSize: '1.25rem' }}>
            {successUrl}
          </a>
        </div>
        
        <button className="btn btn-primary" onClick={() => window.location.reload()}>
          Create Another
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2 style={{ marginBottom: '1.5rem', color: 'white' }}>Review & Create</h2>
      
      {error && (
        <div style={{ backgroundColor: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', padding: '1rem', borderRadius: '0.5rem', marginBottom: '1.5rem', border: '1px solid var(--danger)' }}>
          {error}
        </div>
      )}

      <div className="grid-2-col">
        <div>
          <h3 style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem', fontSize: '1rem' }}>Basic Info</h3>
          <div style={{ backgroundColor: '#0f172a', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)' }}>
            <p><strong>Name:</strong> {state.basicInfo.name} ({state.basicInfo.shortName})</p>
            <p><strong>Format:</strong> {state.basicInfo.format}</p>
            <p><strong>Overs:</strong> {state.basicInfo.oversPerMatch}</p>
            <p><strong>Dates:</strong> {state.basicInfo.startDate} to {state.basicInfo.endDate}</p>
          </div>
        </div>

        <div>
          <h3 style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem', fontSize: '1rem' }}>Teams ({state.teams.length})</h3>
          <div style={{ backgroundColor: '#0f172a', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', maxHeight: '150px', overflowY: 'auto' }}>
            {state.teams.map(t => (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                <span style={{ display: 'inline-block', width: '12px', height: '12px', backgroundColor: t.color, borderRadius: '50%' }}></span>
                <span>{t.name}</span>
                <span style={{ color: 'var(--text-secondary)', fontSize: '0.875rem' }}>({t.players.length} players)</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ marginTop: '2rem' }}>
        <h3 style={{ color: 'var(--text-secondary)', marginBottom: '0.5rem', fontSize: '1rem' }}>
          Generated Fixtures ({fixtures.length})
        </h3>
        <div style={{ backgroundColor: '#0f172a', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--border-color)', maxHeight: '200px', overflowY: 'auto' }}>
          {fixtures.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)' }}>No fixtures generated for this configuration.</p>
          ) : (
            <div style={{ display: 'grid', gap: '0.5rem' }}>
              {fixtures.map((f, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem', backgroundColor: 'var(--panel-bg)', borderRadius: '0.25rem' }}>
                  <span>{f.round}</span>
                  <span style={{ fontWeight: '600' }}>{getTeamCode(f.team_a_id || '')} vs {getTeamCode(f.team_b_id || '')}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2rem' }}>
        <button className="btn btn-secondary" onClick={onBack} disabled={isSaving}>← Back</button>
        <button className="btn btn-primary" onClick={handleCreate} disabled={isSaving}>
          {isSaving ? 'Saving to Supabase...' : 'Create Tournament'}
        </button>
      </div>
    </div>
  );
}
