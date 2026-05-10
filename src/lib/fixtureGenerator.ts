import { Team, Fixture } from '../types';

export function generateFixtures(teams: Team[], format: string, startDateStr: string, venues: string[]): Fixture[] {
  const teamIds = teams.map(t => t.id);
  let matchups: any[] = [];
  
  if (format === 'Round Robin') {
    matchups = generateRoundRobinMatchups(teamIds, 'League', null);
  } else if (format === 'Group + Knockout') {
    // Split random
    const shuffled = [...teamIds].sort(() => Math.random() - 0.5);
    const half = Math.ceil(shuffled.length / 2);
    const groupA = shuffled.slice(0, half);
    const groupB = shuffled.slice(half);
    
    matchups = [
      ...generateRoundRobinMatchups(groupA, 'Group A', 'A'),
      ...generateRoundRobinMatchups(groupB, 'Group B', 'B')
    ];
    
    // Knockout placeholders
    matchups.push({ team_a_id: null, team_b_id: null, round: 'Semi Final 1', group_name: null });
    matchups.push({ team_a_id: null, team_b_id: null, round: 'Semi Final 2', group_name: null });
    matchups.push({ team_a_id: null, team_b_id: null, round: 'Final', group_name: null });
    
  } else if (format === 'Knockout') {
    matchups = generateKnockout(teamIds);
  } else if (format === 'Double Elimination') {
    matchups = generateDoubleElimination(teamIds);
  } else {
    matchups = generateRoundRobinMatchups(teamIds, 'Match', null);
  }
  
  // Assign Dates and Venues
  // "Spread fixtures across available dates (one or two matches per day). Assign venues round-robin."
  let currentDate = new Date(startDateStr);
  if (isNaN(currentDate.getTime())) {
    currentDate = new Date(); // Fallback if invalid
  }
  
  const vList = venues && venues.length > 0 ? venues : ['Main Stadium'];
  let vIndex = 0;
  let matchesOnCurrentDay = 0;
  
  const fixtures: Fixture[] = [];
  
  for (const m of matchups) {
    if (m.team_a_id === null && m.team_b_id === null) {
      // Placeholder for future round, schedule sequentially
    } else if (m.team_a_id === null || m.team_b_id === null) {
      // It's a bye, no fixture needed
      continue;
    }
    
    // Time assignment: 10:00 AM for match 1, 14:00 PM for match 2
    const scheduledAt = new Date(currentDate);
    if (matchesOnCurrentDay === 0) {
      scheduledAt.setHours(10, 0, 0, 0);
    } else {
      scheduledAt.setHours(14, 0, 0, 0);
    }
    
    fixtures.push({
      team_a_id: m.team_a_id,
      team_b_id: m.team_b_id,
      venue: vList[vIndex % vList.length],
      scheduled_at: scheduledAt.toISOString(),
      round: m.round,
      group_name: m.group_name || null,
      status: 'scheduled'
    });
    
    vIndex++;
    matchesOnCurrentDay++;
    
    // Move to next day if we've scheduled 2 matches
    if (matchesOnCurrentDay >= 2) {
      currentDate.setDate(currentDate.getDate() + 1);
      matchesOnCurrentDay = 0;
    }
  }
  
  return fixtures;
}

function generateRoundRobinMatchups(teamIds: (string | null)[], roundPrefix: string, groupName: string | null) {
  const matchups = [];
  let tIds = [...teamIds];
  if (tIds.length % 2 !== 0) {
    tIds.push(null); // null represents a bye
  }
  const numRounds = tIds.length - 1;
  const halfSize = tIds.length / 2;
  
  for (let round = 0; round < numRounds; round++) {
    for (let i = 0; i < halfSize; i++) {
      const t1 = tIds[i];
      const t2 = tIds[tIds.length - 1 - i];
      if (t1 !== null && t2 !== null) {
        matchups.push({
          team_a_id: t1,
          team_b_id: t2,
          round: `${roundPrefix} R${round + 1}`,
          group_name: groupName
        });
      }
    }
    // Rotate array: keep first element, shift the rest
    tIds.splice(1, 0, tIds.pop()!);
  }
  return matchups;
}

function generateKnockout(teamIds: (string | null)[]) {
  const matchups = [];
  let targetSize = 2;
  while (targetSize < teamIds.length) targetSize *= 2;
  
  let padded = [...teamIds].sort(() => Math.random() - 0.5);
  while(padded.length < targetSize) padded.push(null);
  
  // First round 
  let roundPower = Math.log2(targetSize);
  let roundName = getKnockoutRoundName(roundPower);
  
  for (let i = 0; i < padded.length; i += 2) {
    matchups.push({
      team_a_id: padded[i],
      team_b_id: padded[i+1],
      round: roundName,
      group_name: null
    });
  }
  
  // Generate placeholders for subsequent rounds
  let remainingMatches = targetSize / 4;
  while (remainingMatches >= 1) {
    roundName = getKnockoutRoundName(Math.log2(remainingMatches * 2));
    for (let i = 0; i < remainingMatches; i++) {
      matchups.push({ team_a_id: null, team_b_id: null, round: roundName, group_name: null });
    }
    remainingMatches /= 2;
  }
  
  return matchups;
}

function getKnockoutRoundName(power: number) {
  if (power === 1) return 'Final';
  if (power === 2) return 'Semi Final';
  if (power === 3) return 'Quarter Final';
  if (power === 4) return 'Round of 16';
  return `Round of ${Math.pow(2, power)}`;
}

function generateDoubleElimination(teamIds: (string | null)[]) {
  const matchups = [];
  let targetSize = 2;
  while (targetSize < teamIds.length) targetSize *= 2;
  
  let padded = [...teamIds].sort(() => Math.random() - 0.5);
  while(padded.length < targetSize) padded.push(null);
  
  for (let i = 0; i < padded.length; i += 2) {
    matchups.push({
      team_a_id: padded[i],
      team_b_id: padded[i+1],
      round: 'Upper Bracket R1',
      group_name: null
    });
  }
  
  // Placeholders
  matchups.push({ team_a_id: null, team_b_id: null, round: 'Upper Bracket R2', group_name: null });
  matchups.push({ team_a_id: null, team_b_id: null, round: 'Lower Bracket R1', group_name: null });
  matchups.push({ team_a_id: null, team_b_id: null, round: 'Lower Bracket R2', group_name: null });
  matchups.push({ team_a_id: null, team_b_id: null, round: 'Upper Bracket Final', group_name: null });
  matchups.push({ team_a_id: null, team_b_id: null, round: 'Lower Bracket Final', group_name: null });
  matchups.push({ team_a_id: null, team_b_id: null, round: 'Grand Final', group_name: null });
  
  return matchups;
}
