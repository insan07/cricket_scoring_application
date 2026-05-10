-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ENUMS
CREATE TYPE player_role AS ENUM ('batsman', 'bowler', 'all-rounder', 'wicketkeeper');
CREATE TYPE match_status AS ENUM ('scheduled', 'ongoing', 'completed', 'abandoned', 'tied');
CREATE TYPE extras_type AS ENUM ('wide', 'no_ball', 'bye', 'leg_bye', 'penalty');
CREATE TYPE wicket_type AS ENUM ('bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket', 'obstructing', 'retired_hurt', 'timed_out');

-- TOURNAMENTS
CREATE TABLE tournaments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    format TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'upcoming',
    dates DATERANGE, -- Alternatively start_date DATE, end_date DATE
    settings JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- TEAMS
CREATE TABLE teams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    color TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PLAYERS
CREATE TABLE players (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    role player_role NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- FIXTURES
CREATE TABLE fixtures (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tournament_id UUID NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
    team_a_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    team_b_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    venue TEXT NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    round TEXT,
    group_name TEXT,
    status TEXT NOT NULL DEFAULT 'scheduled',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- MATCHES
CREATE TABLE matches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fixture_id UUID NOT NULL UNIQUE REFERENCES fixtures(id) ON DELETE CASCADE,
    toss_winner_id UUID REFERENCES teams(id) ON DELETE SET NULL,
    batting_first_id UUID REFERENCES teams(id) ON DELETE SET NULL,
    winner_id UUID REFERENCES teams(id) ON DELETE SET NULL,
    status match_status NOT NULL DEFAULT 'scheduled',
    result_text TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INNINGS
CREATE TABLE innings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    batting_team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    bowling_team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    total_runs INT NOT NULL DEFAULT 0,
    wickets INT NOT NULL DEFAULT 0,
    overs_completed NUMERIC(5,2) NOT NULL DEFAULT 0.0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(match_id, batting_team_id)
);

-- BALLS
CREATE TABLE balls (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    innings_id UUID NOT NULL REFERENCES innings(id) ON DELETE CASCADE,
    over_number INT NOT NULL,
    ball_number INT NOT NULL,
    runs INT NOT NULL DEFAULT 0,
    extras_type extras_type,
    is_wicket BOOLEAN NOT NULL DEFAULT FALSE,
    wicket_type wicket_type,
    batsman_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    bowler_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
    fielder_id UUID REFERENCES players(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ROW LEVEL SECURITY (RLS)
ALTER TABLE tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE players ENABLE ROW LEVEL SECURITY;
ALTER TABLE fixtures ENABLE ROW LEVEL SECURITY;
ALTER TABLE matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE innings ENABLE ROW LEVEL SECURITY;
ALTER TABLE balls ENABLE ROW LEVEL SECURITY;

-- Default Read-Only Policies (Assuming public read access is desired for the app)
CREATE POLICY "Public Read Access: Tournaments" ON tournaments FOR SELECT USING (true);
CREATE POLICY "Public Read Access: Teams" ON teams FOR SELECT USING (true);
CREATE POLICY "Public Read Access: Players" ON players FOR SELECT USING (true);
CREATE POLICY "Public Read Access: Fixtures" ON fixtures FOR SELECT USING (true);
CREATE POLICY "Public Read Access: Matches" ON matches FOR SELECT USING (true);
CREATE POLICY "Public Read Access: Innings" ON innings FOR SELECT USING (true);
CREATE POLICY "Public Read Access: Balls" ON balls FOR SELECT USING (true);


-- VIEWS

-- 1. Top Batsmen
CREATE OR REPLACE VIEW top_batsmen AS
SELECT
    t.id AS tournament_id,
    p.id AS player_id,
    p.name AS player_name,
    tm.id AS team_id,
    tm.name AS team_name,
    COUNT(DISTINCT i.match_id) AS matches_played,
    SUM(b.runs) AS total_runs,
    SUM(CASE WHEN b.runs = 4 THEN 1 ELSE 0 END) AS fours,
    SUM(CASE WHEN b.runs = 6 THEN 1 ELSE 0 END) AS sixes,
    COUNT(b.id) FILTER (WHERE b.extras_type IS NULL OR b.extras_type IN ('no_ball', 'penalty')) AS balls_faced,
    ROUND((SUM(b.runs)::numeric / NULLIF(COUNT(b.id) FILTER (WHERE b.extras_type IS NULL OR b.extras_type IN ('no_ball', 'penalty')), 0)) * 100, 2) AS strike_rate
FROM players p
JOIN teams tm ON p.team_id = tm.id
JOIN tournaments t ON tm.tournament_id = t.id
JOIN balls b ON b.batsman_id = p.id
JOIN innings i ON b.innings_id = i.id
GROUP BY t.id, p.id, p.name, tm.id, tm.name;

-- 2. Top Bowlers
CREATE OR REPLACE VIEW top_bowlers AS
SELECT
    t.id AS tournament_id,
    p.id AS player_id,
    p.name AS player_name,
    tm.id AS team_id,
    tm.name AS team_name,
    COUNT(DISTINCT i.match_id) AS matches_played,
    SUM(CASE WHEN b.is_wicket AND b.wicket_type NOT IN ('run_out', 'obstructing', 'retired_hurt', 'timed_out') THEN 1 ELSE 0 END) AS wickets,
    SUM(b.runs) + SUM(CASE WHEN b.extras_type IN ('wide', 'no_ball') THEN 1 ELSE 0 END) AS runs_conceded,
    COUNT(b.id) FILTER (WHERE b.extras_type IS NULL OR b.extras_type NOT IN ('wide', 'no_ball')) AS legal_deliveries,
    ROUND((COUNT(b.id) FILTER (WHERE b.extras_type IS NULL OR b.extras_type NOT IN ('wide', 'no_ball')) / 6) + 
          (MOD(COUNT(b.id) FILTER (WHERE b.extras_type IS NULL OR b.extras_type NOT IN ('wide', 'no_ball')), 6) / 10.0), 1) AS overs_bowled
FROM players p
JOIN teams tm ON p.team_id = tm.id
JOIN tournaments t ON tm.tournament_id = t.id
JOIN balls b ON b.bowler_id = p.id
JOIN innings i ON b.innings_id = i.id
GROUP BY t.id, p.id, p.name, tm.id, tm.name;

-- 3. Points Table
CREATE OR REPLACE VIEW points_table AS
WITH team_match_stats AS (
    SELECT 
        tm.tournament_id,
        tm.id AS team_id,
        tm.name AS team_name,
        COUNT(m.id) AS played,
        COUNT(m.id) FILTER (WHERE m.winner_id = tm.id) AS won,
        COUNT(m.id) FILTER (WHERE m.status = 'completed' AND m.winner_id IS NOT NULL AND m.winner_id != tm.id) AS lost,
        COUNT(m.id) FILTER (WHERE m.status = 'tied') AS tied,
        COUNT(m.id) FILTER (WHERE m.status = 'abandoned') AS no_result
    FROM teams tm
    LEFT JOIN fixtures f ON f.team_a_id = tm.id OR f.team_b_id = tm.id
    LEFT JOIN matches m ON m.fixture_id = f.id AND m.status IN ('completed', 'tied', 'abandoned')
    GROUP BY tm.tournament_id, tm.id, tm.name
),
team_nrr_stats AS (
    SELECT
        t.id AS team_id,
        COALESCE(SUM(i_bat.total_runs), 0) AS runs_scored,
        -- Convert standard overs representation (e.g., 19.3) to mathematical overs (19.5) for NRR accuracy
        COALESCE(SUM(FLOOR(i_bat.overs_completed) + (MOD(i_bat.overs_completed, 1) * 10 / 6)), 0) AS overs_faced_math,
        COALESCE(SUM(i_bowl.total_runs), 0) AS runs_conceded,
        COALESCE(SUM(FLOOR(i_bowl.overs_completed) + (MOD(i_bowl.overs_completed, 1) * 10 / 6)), 0) AS overs_bowled_math
    FROM teams t
    LEFT JOIN innings i_bat ON i_bat.batting_team_id = t.id
    LEFT JOIN innings i_bowl ON i_bowl.bowling_team_id = t.id
    GROUP BY t.id
)
SELECT 
    tms.tournament_id,
    tms.team_id,
    tms.team_name,
    tms.played,
    tms.won,
    tms.lost,
    tms.tied,
    tms.no_result,
    (tms.won * 2) + (tms.tied * 1) + (tms.no_result * 1) AS points,
    CASE 
        WHEN nrr.overs_faced_math > 0 AND nrr.overs_bowled_math > 0 THEN 
            ROUND(((nrr.runs_scored / nrr.overs_faced_math) - (nrr.runs_conceded / nrr.overs_bowled_math))::numeric, 3)
        ELSE 0.000
    END AS nrr
FROM team_match_stats tms
LEFT JOIN team_nrr_stats nrr ON tms.team_id = nrr.team_id;
