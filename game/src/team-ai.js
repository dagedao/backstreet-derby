// Backstreet Derby — team AI.
// One job: decide where every player who is not human-controlled should run,
// and when the AI side should pass, shoot or press. The human's teammates use
// the same brain, so the shape of a move comes from the team, not one star.

import { GOAL, PITCH, TEAMS } from './config.js';
import { canSprint, speedFactor } from './stamina.js';
import { goalkeeper, nearestTo, opponents, teammates } from './players.js';

// How far a shot has to be before the AI even thinks about it.
const SHOOT_RANGE = 330;
const PRESS_RANGE = 260;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Where this player should stand when the shape resets, shifted with play. */
function shapeSpot(player, ball, attacking) {
  const dir = TEAMS[player.team].attackDir;
  // The whole shape slides toward the ball and leans upfield when attacking.
  const lean = attacking ? 0.14 : -0.05;
  const x = clamp(
    player.homeX + (ball.x - PITCH.centerX) * 0.28 + lean * PITCH.width * dir,
    PITCH.left + 30,
    PITCH.right - 30,
  );
  const y = clamp(
    player.homeY + (ball.y - PITCH.centerY) * 0.22,
    PITCH.top + 30,
    PITCH.bottom - 30,
  );
  return { x, y };
}

/** Pick the teammate with the most space ahead of the passer. */
function pickPassTarget(passer, mates, foes) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    if (mate === passer) continue;
    const forward = (mate.x - passer.x) * TEAMS[passer.team].attackDir;
    const nearestFoe = nearestTo(foes, mate.x, mate.y);
    const foeDist = nearestFoe ? Math.hypot(nearestFoe.x - mate.x, nearestFoe.y - mate.y) : 999;
    const space = 1 / (1 + foeDist / 120);
    const score = forward * 1.4 + space * 160 - Math.hypot(mate.x - passer.x, mate.y - passer.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

/**
 * Move a player toward a target at up to `speed`, with a little easing so
 * the run reads as a run, not a slide. Returns whether it is moving.
 */
export function runToward(player, tx, ty, speed, dt) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    player.vx *= 0.5;
    player.vy *= 0.5;
    return false;
  }
  const step = Math.min(d, speed * dt);
  player.vx = (dx / d) * speed;
  player.vy = (dy / d) * speed;
  player.x += (dx / d) * step;
  player.y += (dy / d) * step;
  if (Math.abs(dx) > 6) player.facing = dx > 0 ? 1 : -1;
  return true;
}

/**
 * One AI tick for a whole team. `actions` is the match's pass/shoot kit so
 * the AI shoots and passes through the same code as the human.
 * `controlled` is the human's player (or null); the AI never moves them.
 */
export function updateTeamAI(state, teamKey, dt, actions, controlled) {
  const { players, ball } = state;
  const mates = teammates(players, teamKey);
  const foes = opponents(players, teamKey);
  const hasBall = ball.owner && ball.owner.team === teamKey;
  const carrier = hasBall ? ball.owner : null;
  const gk = goalkeeper(players, teamKey);
  const goalX = teamKey === 'home' ? PITCH.left : PITCH.right;
  const attackGoalX = teamKey === 'home' ? PITCH.right : PITCH.left;
  const dir = TEAMS[teamKey].attackDir;

  // The keeper always minds the goal: between the ball and the centre of the
  // mouth, a few steps off the line, diving at a shot headed for the net.
  const gkBaseX = goalX + (teamKey === 'home' ? 26 : -26);
  const ballToGoal = Math.hypot(ball.x - goalX, ball.y - PITCH.centerY);
  const t = clamp(1 - ballToGoal / 700, 0, 1);
  const gkTargetX = gkBaseX;
  const gkTargetY = clamp(
    PITCH.centerY + (ball.y - PITCH.centerY) * 0.45 * t,
    PITCH.centerY - GOAL.mouthHalf - 10,
    PITCH.centerY + GOAL.mouthHalf + 10,
  );
  if (gk !== controlled) {
    if (gk.diving > 0) {
      gk.diving -= dt;
      gk.x += gk.diveX * dt;
      gk.y += gk.diveY * dt;
    } else {
      runToward(gk, gkTargetX, gkTargetY, 250 * speedFactor(gk), dt);
    }
    // A dive: the ball is flying at our goal and close enough to reach.
    if (!ball.owner && ball.z < 40) {
      const headingHere = (attackGoalX === PITCH.right && ball.vx > 300) ||
        (attackGoalX === PITCH.left && ball.vx < -300);
      const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 1));
      const reachY = ball.y + ball.vy * timeToLine;
      if (headingHere && timeToLine < 0.55 && Math.abs(reachY - gk.y) < 130 && Math.abs(ball.y - PITCH.centerY) < GOAL.mouthHalf + 90) {
        gk.diving = 0.5;
        const dy = reachY - gk.y;
        const dist = Math.hypot(goalX - gk.x, dy) || 1;
        const diveSpeed = 620;
        gk.diveX = ((goalX - gk.x) / dist) * diveSpeed;
        gk.diveY = (dy / dist) * diveSpeed;
      }
    }
  }

  for (const player of mates) {
    if (player === gk || player === controlled) continue;
    const moving = updateOutfieldAI(state, player, carrier, foes, dt, actions, dir);
    // Stamina bookkeeping lives with the player: the AI sprints only when it
    // is chasing or breaking, never all game.
    void moving;
  }
}

function updateOutfieldAI(state, player, carrier, foes, dt, actions, dir) {
  const { ball } = state;
  const mates = teammates(state.players, player.team);
  const hasBall = carrier !== null && carrier.team === player.team;

  // A pass is on its way to this player: meet the ball, don't run the shape.
  if (!carrier && ball.passTarget === player) {
    return runToward(player, ball.x, ball.y, 300 * speedFactor(player), dt);
  }

  if (carrier === player) {
    // With the ball: dribble upfield, and choose the moment. Close to goal
    // with a lane, shoot; a teammate free ahead, pass; else keep carrying.
    const goalX = player.team === 'home' ? PITCH.right : PITCH.left;
    const distToGoal = Math.hypot(goalX - player.x, PITCH.centerY - player.y);
    const nearestFoe = nearestTo(foes, player.x, player.y);
    const foeDist = nearestFoe ? Math.hypot(nearestFoe.x - player.x, nearestFoe.y - player.y) : 999;
    const shooting = distToGoal < SHOOT_RANGE && foeDist > 34;
    if (shooting && Math.random() < dt * 2.2) {
      actions.shoot(state, player, 0.55 + Math.random() * 0.45);
      return false;
    }
    const target = pickPassTarget(player, mates, foes);
    if (target && foeDist < 55 && Math.random() < dt * 1.6) {
      actions.pass(state, player, target);
      return false;
    }
    // Dribble: toward the goal, bending away from the nearest defender.
    let tx = player.x + dir * 220;
    let ty = PITCH.centerY + (player.y - PITCH.centerY) * 0.6;
    if (nearestFoe && foeDist < 90) {
      ty += (player.y > nearestFoe.y ? 1 : -1) * 70;
    }
    tx = clamp(tx, PITCH.left + 30, PITCH.right - 30);
    ty = clamp(ty, PITCH.top + 30, PITCH.bottom - 30);
    const sprint = canSprint(player) && foeDist > 70;
    return runToward(player, tx, ty, (sprint ? 300 : 215) * speedFactor(player), dt);
  }

  if (hasBall) {
    // Teammates off the ball: make runs. The forward stretches the line,
    // the midfielder offers, the defenders hold the shape.
    const spot = shapeSpot(player, ball, true);
    let tx = spot.x;
    let ty = spot.y;
    if (player.role === 'forward') {
      tx = clamp(player.homeX + dir * 150, PITCH.left + 40, PITCH.right - 40);
      ty = player.y < PITCH.centerY ? PITCH.top + 130 : PITCH.bottom - 130;
    } else if (player.role === 'midfielder') {
      tx = clamp(ball.x + dir * 90, PITCH.left + 40, PITCH.right - 40);
      ty = clamp(ball.y + (ball.y > PITCH.centerY ? -90 : 90), PITCH.top + 40, PITCH.bottom - 40);
    }
    const sprint = player.role === 'forward' && canSprint(player);
    return runToward(player, tx, ty, (sprint ? 290 : 225) * speedFactor(player), dt);
  }

  // Defending: the closest outfield player presses the carrier; the next
  // closest cuts the passing lane; the rest drop goal-side.
  const ballOwner = ball.owner;
  const distToBall = Math.hypot(ball.x - player.x, ball.y - player.y);
  const closest = nearestTo(mates.filter((m) => m.role !== 'goalkeeper'), ball.x, ball.y);
  const second = nearestTo(
    mates.filter((m) => m.role !== 'goalkeeper' && m !== closest),
    ball.x, ball.y,
  );
  if (player === closest && ballOwner) {
    const sprint = canSprint(player) && distToBall < PRESS_RANGE;
    return runToward(player, ballOwner.x, ballOwner.y, (sprint ? 315 : 245) * speedFactor(player), dt);
  }
  if (player === second && ballOwner) {
    const laneX = (ballOwner.x + (player.team === 'home' ? PITCH.right : PITCH.left)) / 2;
    return runToward(player, laneX, ballOwner.y, 230 * speedFactor(player), dt);
  }
  if (!ballOwner) {
    // A loose ball is everyone's ball: the closest chases it.
    if (player === closest) {
      return runToward(player, ball.x, ball.y, 290 * speedFactor(player), dt);
    }
  }
  const spot = shapeSpot(player, ball, false);
  return runToward(player, spot.x, spot.y, 220 * speedFactor(player), dt);
}
