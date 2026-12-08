// Backstreet Derby — the match.
// One job: the state machine and the rules. Kickoff, the clock, goals, half
// time and full time live here, plus the two verbs every player shares —
// pass and shoot — so the human and the AI play by the same physics.

import {
  BALL_RADIUS,
  DRIBBLE_SPEED,
  GOAL,
  HALF_SECONDS,
  MATCH_SECONDS,
  PASS_SPEED,
  PITCH,
  SHOT_MAX_SPEED,
  SHOT_MIN_SPEED,
  SHOT_RISE_MAX,
  SHOT_RISE_MIN,
  SPRINT_SPEED,
  TEAMS,
  WALK_SPEED,
} from './config.js';
import { createBall, resetBall } from './physics.js';
import { allPlayers, createPlayers, goalkeeper, nearestTo, resetForKickoff } from './players.js';
import { canSprint, payPass, payShot, shotFactor, speedFactor, updateStamina } from './stamina.js';
import { celebrateGoal, createCrowd, gasp } from './crowd.js';

export const PHASES = {
  MENU: 'menu',
  KICKOFF: 'kickoff',
  PLAY: 'play',
  GOAL: 'goal',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
  PAUSED: 'paused',
};

export function createMatch() {
  const players = createPlayers();
  const ball = createBall();
  return {
    phase: PHASES.MENU,
    phaseTime: 0,          // seconds spent in this phase
    clock: MATCH_SECONDS,  // seconds left in the match
    half: 1,
    score: { home: 0, away: 0 },
    players,
    ball,
    crowd: createCrowd(),
    controlled: null,      // the human's player (home team)
    lastGoalTeam: null,
    lastGoalScorer: null,
    goalFeed: [],          // strings for the full-time screen ("12' Ash")
    kickoffTeam: 'home',
    shotCharge: 0,         // how long the human has held shoot, 0..1
    charging: false,
    grace: 0,              // seconds after a kickoff during which nobody can
                           // be dispossessed — the taker gets a first touch
    time: 0,
    muted: false,
  };
}

/** (Re)start from the menu: fresh score, fresh clock, home kicks off. */
export function startMatch(state) {
  state.score.home = 0;
  state.score.away = 0;
  state.clock = MATCH_SECONDS;
  state.half = 1;
  state.goalFeed = [];
  state.lastGoalTeam = null;
  state.lastGoalScorer = null;
  state.kickoffTeam = 'home';
  state.shotCharge = 0;
  state.charging = false;
  setupKickoff(state, 'home');
}

function setupKickoff(state, team) {
  state.kickoffTeam = team;
  resetBall(state.ball);
  const taker = resetForKickoff(state.players, team);
  state.ball.owner = taker;
  state.ball.lastTouch = team;
  state.controlled = taker;
  state.grace = 1.2;
  state.phase = PHASES.KICKOFF;
  state.phaseTime = 0;
}

export function clockText(state) {
  const total = Math.max(0, Math.ceil(state.clock));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function halfText(state) {
  if (state.phase === PHASES.FULLTIME) return 'FULL TIME';
  return state.half === 1 ? '1ST HALF' : '2ND HALF';
}

export function matchMinute(state) {
  return Math.max(1, Math.floor(MATCH_SECONDS - state.clock) + 1);
}

/** The pass every player uses: the ball travels to a teammate's feet. */
export function doPass(state, passer, target) {
  const ball = state.ball;
  if (ball.owner !== passer || !target) return false;
  payPass(passer);
  const lead = 0.28; // meet them where they are going, not where they are
  const tx = target.x + (target.vx || 0) * lead;
  const ty = target.y + (target.vy || 0) * lead;
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.passTarget = target;
  ball.lastTouch = passer.team;
  ball.vx = (dx / d) * PASS_SPEED;
  ball.vy = (dy / d) * PASS_SPEED;
  ball.vz = 0;
  ball.z = 0;
  passer.facing = dx > 0 ? 1 : -1;
  return true;
}

/**
 * The shot every player uses. `power` 0..1 sets speed and lift; tired legs
 * blunt it. The aim bends toward the far post from where the shooter stands.
 */
export function doShoot(state, shooter, power) {
  const ball = state.ball;
  if (ball.owner !== shooter) return false;
  payShot(shooter);
  const dir = TEAMS[shooter.team].attackDir;
  const goalX = dir === 1 ? PITCH.right : PITCH.left;
  const powerClamped = Math.max(0.15, Math.min(1, power)) * shotFactor(shooter);
  const speed = SHOT_MIN_SPEED + (SHOT_MAX_SPEED - SHOT_MIN_SPEED) * powerClamped;
  // Aim: mostly at the far post, with a little spread when rushed.
  const farPost = PITCH.centerY + (shooter.y > PITCH.centerY ? -1 : 1) * (GOAL.mouthHalf - 14);
  const nearPost = PITCH.centerY + (shooter.y > PITCH.centerY ? 1 : -1) * (GOAL.mouthHalf - 14);
  const aimY = farPost * 0.7 + nearPost * 0.3 + (Math.random() * 26 - 13) * (1 - powerClamped * 0.5);
  const dx = goalX - ball.x;
  const dy = aimY - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.passTarget = null;
  ball.lastTouch = shooter.team;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = SHOT_RISE_MIN + (SHOT_RISE_MAX - SHOT_RISE_MIN) * powerClamped;
  ball.z = 2;
  shooter.facing = dir;
  return true;
}

/** Pick the best teammate to pass to in a direction (or toward the mouse). */
export function pickPassReceiver(state, passer, dirX, dirY) {
  const mates = state.players[passer.team];
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy) || 1;
    const alignment = (dx * dirX + dy * dirY) / d; // 1 = straight that way
    const score = alignment * 2 - d / 400;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * The human's player: the ball carrier when we have it, else the teammate
 * nearest the ball. Called whenever possession changes.
 */
export function refreshControlled(state) {
  const ball = state.ball;
  if (ball.owner && ball.owner.team === 'home') {
    state.controlled = ball.owner;
    return;
  }
  if (ball.owner && ball.owner.team === 'away') {
    // Defending: take the home player nearest the ball.
    state.controlled = nearestTo(state.players.home, ball.x, ball.y);
    return;
  }
  // Loose ball: nearest home player chases it.
  state.controlled = nearestTo(state.players.home, ball.x, ball.y);
}

function onGoal(state, team, scorer) {
  state.score[team] += 1;
  state.lastGoalTeam = team;
  state.lastGoalScorer = scorer;
  state.goalFeed.push(`${matchMinute(state)}' ${scorer ? scorer.name : 'Unknown'} (${TEAMS[team].short})`);
  celebrateGoal(state.crowd, team === 'home' ? PITCH.right : PITCH.left, PITCH.centerY);
  state.phase = PHASES.GOAL;
  state.phaseTime = 0;
  state.charging = false;
  state.shotCharge = 0;
}

/** Feed physics events into the match: goals, traps, tackles, bounces. */
export function handleBallEvents(state, events, sounds) {
  for (const event of events) {
    if (event.type === 'goal') {
      const scorer = state.ball.lastTouch === event.team
        ? nearestTo(state.players[event.team], state.ball.x, state.ball.y)
        : null;
      onGoal(state, event.team, scorer);
      sounds.cheer();
      sounds.whistle(1);
      return;
    }
    if (event.type === 'bounce' || event.type === 'post') {
      sounds.bounce();
      // A shot that rattles the woodwork makes the crowd gasp.
      if (event.type === 'post') gasp(state.crowd);
    }
    if (event.type === 'save') {
      // The keeper got a hand to it: the crowd gasps, then settles.
      sounds.ooh();
      gasp(state.crowd);
    }
    if (event.type === 'trap') {
      refreshControlled(state);
    }
    if (event.type === 'tackle') {
      refreshControlled(state);
    }
  }
}

/** Move the human's player with the keys; pass, shoot and charge live here. */
export function updateHuman(state, input, dt, sounds) {
  const player = state.controlled;
  if (!player) return;
  const move = input.moveVector();
  const moving = move.x !== 0 || move.y !== 0;
  const wantSprint = input.sprinting() && canSprint(player);
  const hasBall = state.ball.owner === player;
  const base = hasBall ? DRIBBLE_SPEED : wantSprint ? SPRINT_SPEED : WALK_SPEED;
  const speed = base * speedFactor(player);
  if (moving) {
    player.x += move.x * speed * dt;
    player.y += move.y * speed * dt;
    player.vx = move.x * speed;
    player.vy = move.y * speed;
    if (Math.abs(move.x) > 0.1) player.facing = move.x > 0 ? 1 : -1;
  } else {
    player.vx = 0;
    player.vy = 0;
  }
  updateStamina(player, dt, wantSprint, moving);

  if (!hasBall) {
    state.charging = false;
    state.shotCharge = 0;
    return;
  }
  // Pass: Space / J, toward the way the player is steering, or toward the
  // mouse when the player clicks on the court.
  if (input.justPressed('Space', 'KeyJ')) {
    const dir = moving ? move : { x: player.facing, y: 0 };
    const receiver = pickPassReceiver(state, player, dir.x, dir.y);
    if (doPass(state, player, receiver)) sounds.kick(0.6);
  }
  if (input.justClicked()) {
    const dx = input.mouseX - player.x;
    const dy = input.mouseY - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const receiver = pickPassReceiver(state, player, dx / d, dy / d);
    if (doPass(state, player, receiver)) sounds.kick(0.6);
  }
  // Shoot: hold K / X to charge, release to strike. Holding costs nothing;
  // the strike costs stamina, so a charged shot is a commitment.
  if (input.isDown('KeyK', 'KeyX')) {
    state.charging = true;
    state.shotCharge = Math.min(1, state.shotCharge + dt * 1.4);
  } else if (state.charging) {
    const power = 0.35 + state.shotCharge * 0.65;
    if (doShoot(state, player, power)) sounds.kick(0.5 + power * 0.5);
    state.charging = false;
    state.shotCharge = 0;
  }
}

/** Tick the clock and the phase machine. Call after the ball and players. */
export function updateMatchClock(state, dt, sounds) {
  state.phaseTime += dt;
  if (state.phase === PHASES.PLAY) {
    state.clock -= dt;
    if (state.clock <= HALF_SECONDS && state.half === 1) {
      state.half = 2;
      state.phase = PHASES.HALFTIME;
      state.phaseTime = 0;
      sounds.whistle(2);
      return;
    }
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = PHASES.FULLTIME;
      state.phaseTime = 0;
      state.charging = false;
      sounds.whistle(3);
    }
  } else if (state.phase === PHASES.KICKOFF && state.phaseTime > 1.1) {
    state.phase = PHASES.PLAY;
    state.phaseTime = 0;
  } else if (state.phase === PHASES.GOAL && state.phaseTime > 3.0) {
    // The team that conceded kicks off.
    setupKickoff(state, state.lastGoalTeam === 'home' ? 'away' : 'home');
  } else if (state.phase === PHASES.HALFTIME && state.phaseTime > 4.0) {
    setupKickoff(state, 'away');
  }
}

/** Is the ball threatening a goal right now? Feeds crowd excitement. */
export function ballNearGoal(state) {
  const ball = state.ball;
  const nearRight = ball.x > PITCH.right - 260;
  const nearLeft = ball.x < PITCH.left + 260;
  return (nearRight || nearLeft) && ball.z < 60;
}

export { allPlayers, goalkeeper };
