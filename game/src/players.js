// Backstreet Derby — the players.
// One job: build the two teams, hold their formation spots, and reset them
// for a kickoff. No decisions here; the AI and the human drive them.

import { FORMATION, PITCH, PLAYER_NAMES, PLAYER_RADIUS, TEAMS } from './config.js';
import { createStamina } from './stamina.js';

export function createTeam(teamKey) {
  const team = TEAMS[teamKey];
  const names = PLAYER_NAMES[teamKey];
  const players = [];
  for (let i = 0; i < 5; i++) {
    const spot = FORMATION[i];
    // The away team mirrors the formation so both sides face their goal.
    const fx = team.attackDir === 1 ? spot.x : 1 - spot.x;
    const homeX = PITCH.left + fx * PITCH.width;
    const homeY = PITCH.top + spot.y * PITCH.height;
    players.push({
      id: `${teamKey}-${i}`,
      team: teamKey,
      number: i + 1,
      name: names[i],
      role: i === 0 ? 'goalkeeper' : i < 3 ? 'defender' : i === 3 ? 'midfielder' : 'forward',
      x: homeX,
      y: homeY,
      homeX,
      homeY,
      vx: 0,
      vy: 0,
      facing: team.attackDir,   // -1 faces left, 1 faces right
      radius: PLAYER_RADIUS,
      stamina: createStamina(),
      // Pressing state: how long this player has been shoulder to shoulder
      // with the ball carrier. A completed press pokes the ball loose.
      pressTime: 0,
      // AI state, refreshed each frame.
      targetX: homeX,
      targetY: homeY,
      wantBall: false,
      diveX: 0,
      diveY: 0,
      diving: 0,
    });
  }
  return players;
}

export function createPlayers() {
  return {
    home: createTeam('home'),
    away: createTeam('away'),
  };
}

/** Line both teams up for a kickoff; the team named kicks off from the spot. */
export function resetForKickoff(players, kickingOffTeam) {
  for (const teamKey of ['home', 'away']) {
    for (const player of players[teamKey]) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.pressTime = 0;
      player.diving = 0;
      player.facing = TEAMS[teamKey].attackDir;
    }
  }
  // The kickoff taker stands over the ball at the centre spot.
  const taker = players[kickingOffTeam][4];
  taker.x = PITCH.centerX - 26 * TEAMS[kickingOffTeam].attackDir;
  taker.y = PITCH.centerY;
  return taker;
}

export function allPlayers(players) {
  return [...players.home, ...players.away];
}

export function teammates(players, teamKey) {
  return players[teamKey];
}

export function opponents(players, teamKey) {
  return players[teamKey === 'home' ? 'away' : 'home'];
}

export function goalkeeper(players, teamKey) {
  return players[teamKey][0];
}

/** The nearest player of a team to a point, optionally skipping one player. */
export function nearestTo(teamPlayers, x, y, skip = null) {
  let best = null;
  let bestDist = Infinity;
  for (const player of teamPlayers) {
    if (player === skip) continue;
    const d = Math.hypot(player.x - x, player.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}
