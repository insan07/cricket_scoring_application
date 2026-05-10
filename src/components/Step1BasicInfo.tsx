import { TournamentBasicInfo } from '../types';

interface Props {
  data: TournamentBasicInfo;
  onUpdate: (data: Partial<TournamentBasicInfo>) => void;
  onNext: () => void;
}

export default function Step1BasicInfo({ data, onUpdate, onNext }: Props) {
  const isComplete = data.name && data.shortName && data.startDate && data.endDate && data.format && data.oversPerMatch > 0;

  return (
    <div>
      <h2 style={{ marginBottom: '1.5rem', color: 'white' }}>Tournament Details</h2>
      
      <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: '1fr 1fr' }}>
        <div style={{ gridColumn: 'span 2' }}>
          <label className="label">Tournament Name</label>
          <input
            className="input-field"
            value={data.name}
            onChange={e => onUpdate({ name: e.target.value })}
            placeholder="e.g. World Cup 2024"
          />
        </div>
        
        <div>
          <label className="label">Short Name</label>
          <input
            className="input-field"
            value={data.shortName}
            onChange={e => onUpdate({ shortName: e.target.value })}
            placeholder="e.g. WC24"
          />
        </div>
        
        <div>
          <label className="label">Overs per Match</label>
          <input
            type="number"
            className="input-field"
            value={data.oversPerMatch}
            onChange={e => onUpdate({ oversPerMatch: parseInt(e.target.value) || 20 })}
          />
        </div>

        <div>
          <label className="label">Start Date</label>
          <input
            type="date"
            className="input-field"
            value={data.startDate}
            onChange={e => onUpdate({ startDate: e.target.value })}
          />
        </div>
        
        <div>
          <label className="label">End Date</label>
          <input
            type="date"
            className="input-field"
            value={data.endDate}
            onChange={e => onUpdate({ endDate: e.target.value })}
          />
        </div>

        <div style={{ gridColumn: 'span 2' }}>
          <label className="label">Tournament Format</label>
          <select 
            className="input-field"
            value={data.format}
            onChange={e => onUpdate({ format: e.target.value as any })}
          >
            <option value="Round Robin">Round Robin</option>
            <option value="Group + Knockout">Group + Knockout</option>
            <option value="Knockout">Knockout</option>
            <option value="Double Elimination">Double Elimination</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '2rem' }}>
        <button 
          className="btn btn-primary" 
          onClick={onNext}
          disabled={!isComplete}
        >
          Next Step →
        </button>
      </div>
    </div>
  );
}
