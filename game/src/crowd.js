// Backstreet Derby — the crowd.
// One job: the people around the court. Spectators stand in the stands,
// bounce when the game excites them, and throw confetti when a goal goes in.
// The crowd is the game's applause meter.

import { CANVAS_HEIGHT, CANVAS_WIDTH, PITCH } from './config.js';

const CROWD_COLORS = [
  '#e8b64c', '#d94f3d', '#4f9ed9', '#e8e8e8', '#7fc97f',
  '#c96fb0', '#f2f2f2', '#8a6fd9', '#e07a2e', '#5ec4b6',
];

function randomCrowdColor() {
  return CROWD_COLORS[Math.floor(Math.random() * CROWD_COLORS.length)];
}

export function createCrowd() {
  const people = [];
  // Top and bottom stands: dense rows of dots above and below the court.
  for (let x = 60; x < CANVAS_WIDTH - 40; x += 26) {
    for (const y of [34, 58, 82]) {
      people.push(makePerson(x + (Math.random() * 10 - 5), y));
    }
    for (const y of [CANVAS_HEIGHT - 84, CANVAS_HEIGHT - 60, CANVAS_HEIGHT - 36]) {
      people.push(makePerson(x + (Math.random() * 10 - 5), y));
    }
  }
  // Side stands: a thinner row past each end wall.
  for (let y = PITCH.top + 30; y < PITCH.bottom; y += 26) {
    people.push(makePerson(46 + Math.random() * 8, y));
    people.push(makePerson(78 + Math.random() * 8, y));
    people.push(makePerson(CANVAS_WIDTH - 52 - Math.random() * 8, y));
    people.push(makePerson(CANVAS_WIDTH - 84 - Math.random() * 8, y));
  }
  return {
    people,
    excitement: 0.25,   // 0 calm, 1 roaring; goals spike it, time calms it
    confetti: [],
    shake: 0,           // screen shake left, in px, after a goal
  };
}

function makePerson(x, y) {
  return {
    x,
    y,
    baseY: y,
    color: randomCrowdColor(),
    phase: Math.random() * Math.PI * 2,
    speed: 6 + Math.random() * 4,
    size: 5 + Math.random() * 2.5,
  };
}

/** A goal goes in: the crowd erupts, confetti flies, the camera shakes. */
export function celebrateGoal(crowd, x, y) {
  crowd.excitement = 1;
  crowd.shake = 7;
  for (let i = 0; i < 140; i++) {
    crowd.confetti.push({
      x: x + (Math.random() * 360 - 180),
      y: y + (Math.random() * 120 - 60),
      vx: Math.random() * 120 - 60,
      vy: 40 + Math.random() * 120,
      size: 3 + Math.random() * 4,
      color: CROWD_COLORS[Math.floor(Math.random() * CROWD_COLORS.length)],
      spin: Math.random() * Math.PI * 2,
      spinSpeed: Math.random() * 8 - 4,
      life: 2.2 + Math.random() * 1.2,
    });
  }
}

/** A shot whistling past the post: a gasp, not a roar. */
export function gasp(crowd) {
  crowd.excitement = Math.max(crowd.excitement, 0.6);
}

export function updateCrowd(crowd, dt, ballNearGoal) {
  // Excitement decays; a ball camped near a goal keeps the crowd on its feet.
  const target = ballNearGoal ? 0.55 : 0.18;
  crowd.excitement += (target - crowd.excitement) * dt * 0.8;
  crowd.shake = Math.max(0, crowd.shake - dt * 14);
  for (const person of crowd.people) {
    person.phase += dt * person.speed * (0.5 + crowd.excitement);
  }
  for (let i = crowd.confetti.length - 1; i >= 0; i--) {
    const piece = crowd.confetti[i];
    piece.life -= dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    piece.vy += 160 * dt;
    piece.spin += piece.spinSpeed * dt;
    if (piece.life <= 0 || piece.y > CANVAS_HEIGHT + 10) crowd.confetti.splice(i, 1);
  }
}

export function drawCrowd(ctx, crowd, time) {
  void time;
  for (const person of crowd.people) {
    // Bounce height follows excitement: calm heads bob, a goal makes the
    // whole stand jump.
    const bounce = Math.abs(Math.sin(person.phase)) * (2 + crowd.excitement * 9);
    ctx.fillStyle = person.color;
    ctx.beginPath();
    ctx.arc(person.x, person.baseY - bounce, person.size, 0, Math.PI * 2);
    ctx.fill();
    // Shoulders under the head.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(person.x, person.baseY - bounce + person.size + 2, person.size * 0.9, 0, Math.PI);
    ctx.fill();
  }
  for (const piece of crowd.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.spin);
    ctx.fillStyle = piece.color;
    ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
    ctx.restore();
  }
}
