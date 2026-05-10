export interface TournamentBasicInfo {
  name: string;
  shortName: string;
  startDate: string;
  endDate: string;
  format: 'Round Robin' | 'Group + Knockout' | 'Knockout' | 'Double Elimination';
  oversPerMatch: number;
}

export type PlayerRole = 'batsman' | 'bowler' | 'all-rounder' | 'wicketkeeper';

export interface Player {
  id: string;
  name: string;
  role: PlayerRole;
}

export interface Team {
  id: string;
  name: string;
  shortCode: string;
  color: string;
  players: Player[];
  playerCount?: number;
}

export interface TournamentState {
  basicInfo: TournamentBasicInfo;
  teams: Team[];
}

export interface Fixture {
  team_a_id: string | null;
  team_b_id: string | null;
  venue: string;
  scheduled_at: string;
  round: string;
  group_name: string | null;
  status: string;
}
