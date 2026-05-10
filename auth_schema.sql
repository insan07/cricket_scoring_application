-- 1. Modify Tables to support Auth mapping
ALTER TABLE tournaments ADD COLUMN admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- We attach the scorer to the fixture since it represents the scheduled event
ALTER TABLE fixtures ADD COLUMN scorer_email TEXT;
ALTER TABLE fixtures ADD COLUMN scorer_id UUID REFERENCES auth.users(id) ON DELETE SET NULL;

-- 2. Scorer Auto-Linking Trigger
-- When a scorer accepts an invite and signs up, automatically map their auth.id to assigned fixtures
CREATE OR REPLACE FUNCTION public.link_scorer_on_signup()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.fixtures 
  SET scorer_id = NEW.id 
  WHERE scorer_email = NEW.email;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.link_scorer_on_signup();

-- 3. Row Level Security (RLS) WRITE Policies

-- Admins get full CRUD on Tournaments they own
CREATE POLICY "Admin Full Access: Tournaments" ON tournaments
  FOR ALL USING (auth.uid() = admin_id);

-- Admins get full CRUD on Teams in their Tournaments
CREATE POLICY "Admin Full Access: Teams" ON teams
  FOR ALL USING (
    auth.uid() IN (SELECT admin_id FROM tournaments WHERE id = teams.tournament_id)
  );

-- Admins get full CRUD on Players
CREATE POLICY "Admin Full Access: Players" ON players
  FOR ALL USING (
    auth.uid() IN (
      SELECT t.admin_id FROM tournaments t
      JOIN teams tm ON tm.tournament_id = t.id
      WHERE tm.id = players.team_id
    )
  );

-- Fixtures: Admins get full access. Scorers can UPDATE their assigned fixtures.
CREATE POLICY "Admin Full Access: Fixtures" ON fixtures
  FOR ALL USING (
    auth.uid() IN (SELECT admin_id FROM tournaments WHERE id = fixtures.tournament_id)
  );

CREATE POLICY "Scorer Update Access: Fixtures" ON fixtures
  FOR UPDATE USING (auth.uid() = scorer_id);

-- Matches: Admins get full access. Scorers get full access to their assigned match.
CREATE POLICY "Admin Full Access: Matches" ON matches
  FOR ALL USING (
    auth.uid() IN (
      SELECT t.admin_id FROM tournaments t
      JOIN fixtures f ON f.tournament_id = t.id
      WHERE f.id = matches.fixture_id
    )
  );

CREATE POLICY "Scorer Full Access: Matches" ON matches
  FOR ALL USING (
    auth.uid() IN (SELECT scorer_id FROM fixtures WHERE id = matches.fixture_id)
  );

-- Innings: Same logic
CREATE POLICY "Admin Full Access: Innings" ON innings
  FOR ALL USING (
    auth.uid() IN (
      SELECT t.admin_id FROM tournaments t
      JOIN fixtures f ON f.tournament_id = t.id
      JOIN matches m ON m.fixture_id = f.id
      WHERE m.id = innings.match_id
    )
  );

CREATE POLICY "Scorer Full Access: Innings" ON innings
  FOR ALL USING (
    auth.uid() IN (
      SELECT f.scorer_id FROM fixtures f
      JOIN matches m ON m.fixture_id = f.id
      WHERE m.id = innings.match_id
    )
  );

-- Balls: Same logic
CREATE POLICY "Admin Full Access: Balls" ON balls
  FOR ALL USING (
    auth.uid() IN (
      SELECT t.admin_id FROM tournaments t
      JOIN fixtures f ON f.tournament_id = t.id
      JOIN matches m ON m.fixture_id = f.id
      JOIN innings i ON i.match_id = m.id
      WHERE i.id = balls.innings_id
    )
  );

CREATE POLICY "Scorer Full Access: Balls" ON balls
  FOR ALL USING (
    auth.uid() IN (
      SELECT f.scorer_id FROM fixtures f
      JOIN matches m ON m.fixture_id = f.id
      JOIN innings i ON i.match_id = m.id
      WHERE i.id = balls.innings_id
    )
  );
