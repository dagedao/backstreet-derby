// Backstreet Derby — ball physics.
// One job: move the ball, bounce it off the cage walls and the posts, spot a
// goal, and decide who traps a loose ball or pokes one free in a challenge.
// It reports events; the match decides what they mean.

import {
  BALL_FRICTION,
  BALL_RADIUS,
  GOAL,
  GRAVITY_Z,
  PITCH,
} from './config.js';
import { payTackle } from './stamina.js';

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0,               // height above the court; a shot climbs, then falls
    vx: 0,
    vy: 0,
    vz: 0,
    owner: null,        // the player dribbling it, or null when it is loose
    lastTouch: null,    // team that last touched it (for kickoff decisions)
    passTarget: null,   // the player a pass is meant for, if any
    trail: [],          // recent positions, drawn as a speed streak
  };
}

export function resetBall(ball) {
  ball.x = PITCH.centerX;
  ball.y = PITCH.centerY;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.lastTouch = null;
  ball.passTarget = null;
  ball.trail.length = 0;
}

/**
 * Step the ball one frame. Returns an array of events:
 *  { type: 'goal', team } | { type: 'bounce' } | { type: 'post' } |
 *  { type: 'trap', player } | { type: 'tackle', player } | { type: 'save', player }
 */
export function stepBall(ball, players, dt) {
  const events = [];

  if (ball.owner) {
    // Dribbled: the ball rides at the carrier's feet, just ahead of them.
    const carrier = ball.owner;
    const ahead = 16;
    ball.x = carrier.x + carrier.facing * ahead;
    ball.y = carrier.y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.trail.length = 0;
    return events;
  }

  ball.vx *= Math.pow(BALL_FRICTION, dt);
  ball.vy *= Math.pow(BALL_FRICTION, dt);
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= GRAVITY_Z * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }

  // Speed streak for the render: only when the ball is really travelling.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 420) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
    if (ball.trail.length > 7) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }

  // The cage: top and bottom walls always bounce the ball back.
  if (ball.y < PITCH.top + BALL_RADIUS) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.72;
    events.push({ type: 'bounce' });
  } else if (ball.y > PITCH.bottom - BALL_RADIUS) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.72;
    events.push({ type: 'bounce' });
  }

  // The ends: a ball inside the goal mouth may cross the line; anywhere else
  // it bounces off the end wall. Above the crossbar it bounces too.
  const inMouth = Math.abs(ball.y - PITCH.centerY) < GOAL.mouthHalf;
  if (ball.x < PITCH.left + BALL_RADIUS) {
    if (inMouth && ball.z < GOAL.crossbarZ) {
      events.push({ type: 'goal', team: 'away' });
      return events;
    }
    ball.x = PITCH.left + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.72;
    events.push({ type: 'bounce' });
  } else if (ball.x > PITCH.right - BALL_RADIUS) {
    if (inMouth && ball.z < GOAL.crossbarZ) {
      events.push({ type: 'goal', team: 'home' });
      return events;
    }
    ball.x = PITCH.right - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.72;
    events.push({ type: 'bounce' });
  }

  // The posts: two hard little circles at each mouth. A square hit pings off.
  for (const gx of [PITCH.left, PITCH.right]) {
    for (const gy of [PITCH.centerY - GOAL.mouthHalf, PITCH.centerY + GOAL.mouthHalf]) {
      const dx = ball.x - gx;
      const dy = ball.y - gy;
      const d = Math.hypot(dx, dy);
      const min = BALL_RADIUS + GOAL.postRadius;
      if (d < min && d > 0.01 && ball.z < GOAL.crossbarZ) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = gx + nx * min;
        ball.y = gy + ny * min;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.8;
          ball.vy *= 0.8;
          events.push({ type: 'post' });
        }
      }
    }
  }

  // A goalkeeper's parry: a fast ball into the keeper's reach is pushed away,
  // not trapped. Without this a keeper could never stop a real shot, since
  // trapping only works on a ball under 640 px/s and shots fly faster.
  for (const player of players) {
    if (player.role !== 'goalkeeper') continue;
    const d = Math.hypot(player.x - ball.x, player.y - ball.y);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (d < 26 && ball.z < 30 && ballSpeed >= 640) {
      const out = player.team === 'home' ? 1 : -1; // parry back up the field
      ball.vx = Math.abs(ball.vx) * 0.45 * out + (Math.random() * 120 - 60);
      ball.vy = (Math.random() * 2 - 1) * 280;
      ball.vz = 150;
      ball.z = 2;
      ball.x = player.x + out * 28;
      ball.lastTouch = player.team;
      events.push({ type: 'save', player });
      return events;
    }
  }

  // Trapping a loose ball: the nearest player inside reach takes it, as long
  // as it is low and not flying too fast. A pass's intended receiver traps
  // from further out, which is what makes a pass travel to feet.
  if (ball.z < 26) {
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      const reach = ball.passTarget === player ? 30 : 21;
      if (d < reach && ballSpeed < 640 && d < bestDist) {
        best = player;
        bestDist = d;
      }
    }
    if (best) {
      ball.owner = best;
      ball.lastTouch = best.team;
      ball.passTarget = null;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      events.push({ type: 'trap', player: best });
    }
  }
  return events;
}

/**
 * Shoulder challenges: a defender glued to the carrier for a beat pokes the
 * ball loose in front of them. Returns the tackler, or null.
 */
export function stepChallenges(ball, players, dt) {
  if (!ball.owner) return null;
  const carrier = ball.owner;
  for (const player of players) {
    if (player.team === carrier.team || player === carrier) continue;
    const d = Math.hypot(player.x - carrier.x, player.y - carrier.y);
    if (d < carrier.radius + player.radius + 3) {
      player.pressTime += dt;
      if (player.pressTime > 0.65) {
        player.pressTime = 0;
        payTackle(player);
        ball.owner = null;
        ball.lastTouch = player.team;
        const dir = Math.atan2(carrier.y - player.y, carrier.x - player.x);
        ball.vx = Math.cos(dir) * 260;
        ball.vy = Math.sin(dir) * 260;
        ball.x = carrier.x + Math.cos(dir) * 24;
        ball.y = carrier.y + Math.sin(dir) * 24;
        return player;
      }
    } else {
      player.pressTime = Math.max(0, player.pressTime - dt * 2);
    }
  }
  return null;
}

/** Keep a player inside the court, sliding along the walls. */
export function clampToPitch(player) {
  const r = player.radius;
  player.x = Math.max(PITCH.left + r, Math.min(PITCH.right - r, player.x));
  player.y = Math.max(PITCH.top + r, Math.min(PITCH.bottom - r, player.y));
}

/** Push two overlapping players apart so the pack never piles into one dot. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.radius + b.radius - 2;
      if (d < min && d > 0.01) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}
