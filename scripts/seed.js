import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import ws from 'ws';

// Load .env
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Missing Supabase keys in .env!");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  realtime: {
    transport: ws
  }
});

async function seed() {
  console.log("Creating test user...");
  const email = `admin${Math.floor(Math.random() * 10000)}@gmail.com`;
  const password = "password123";
  
  const { data: authData, error: authErr } = await supabase.auth.signUp({
    email,
    password
  });

  if (authErr) {
    console.error("Failed to sign up test user:", authErr.message);
    console.error("Make sure you ran the SQL migrations in Supabase SQL editor!");
    process.exit(1);
  }
  
  console.log("Logged in as:", email);
  const adminId = authData.user.id;

  console.log("Inserting Sample Tournament...");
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

  if (tErr) {
    console.error("Failed to insert tournament. Did you run the SQL migrations? Error:", tErr.message);
    process.exit(1);
  }

  const tournamentId = trn.id;

  console.log("Inserting Teams...");
  const teamsData = [
    { name: 'Chennai Super Kings', short_name: 'CSK', color: '#FACC15', tournament_id: tournamentId },
    { name: 'Mumbai Indians', short_name: 'MI', color: '#0284C7', tournament_id: tournamentId },
    { name: 'Royal Challengers Bengaluru', short_name: 'RCB', color: '#DC2626', tournament_id: tournamentId },
    { name: 'Kolkata Knight Riders', short_name: 'KKR', color: '#9333EA', tournament_id: tournamentId }
  ];

  const { data: savedTeams, error: tmErr } = await supabase.from('teams').insert(teamsData).select();
  if (tmErr) throw tmErr;

  console.log("Inserting Players...");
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

  const { error: plErr } = await supabase.from('players').insert(players);
  if (plErr) throw plErr;

  console.log("Generating Fixtures...");
  const fixturesToInsert = [];
  // Simple round robin (everyone plays everyone once)
  for (let i = 0; i < savedTeams.length; i++) {
    for (let j = i + 1; j < savedTeams.length; j++) {
      const scheduledDate = new Date();
      scheduledDate.setDate(scheduledDate.getDate() + fixturesToInsert.length + 1);
      
      fixturesToInsert.push({
        tournament_id: tournamentId,
        team_a_id: savedTeams[i].id,
        team_b_id: savedTeams[j].id,
        venue: 'Main Stadium',
        scheduled_at: scheduledDate.toISOString(),
        round: 'Group Stage'
      });
    }
  }

  const { error: fErr } = await supabase.from('fixtures').insert(fixturesToInsert);
  if (fErr) throw fErr;

  console.log("=========================================");
  console.log("✅ Success! Sample Tournament Created!");
  console.log(`Public URL: http://localhost:5173/t/${slug}`);
  console.log("Admin Email:", email);
  console.log("Admin Password:", password);
  console.log("=========================================");
}

seed().catch(console.error);
