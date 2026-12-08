// Backstreet Derby — rendering.
// One job: draw everything on the canvas — stands and crowd, the marked
// pitch, both goals, the teams, the ball with its shadow, the scoreboard and
// clock, and the menu, goal, half-time and full-time screens.

import {
  BALL_RADIUS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  COLORS,
  GOAL,
  MATCH_SECONDS,
  PITCH,
  TEAMS,
} from './config.js';
import { drawCrowd } from './crowd.js';
import { clockText, halfText, PHASES } from './match.js';
import { staminaFraction } from './stamina.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  const stripeW = PITCH.width / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? COLORS.grassA : COLORS.grassB;
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.height);
  }
  ctx.strokeStyle = COLORS.line;
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = COLORS.line;
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [-1, 1]) {
    const boxX = side === -1 ? PITCH.left : PITCH.right - 150;
    ctx.strokeRect(boxX, PITCH.centerY - 130, 150, 260);
    const sixX = side === -1 ? PITCH.left : PITCH.right - 62;
    ctx.strokeRect(sixX, PITCH.centerY - 78, 62, 156);
    // Penalty spot.
    const spotX = side === -1 ? PITCH.left + 104 : PITCH.right - 104;
    ctx.beginPath();
    ctx.arc(spotX, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(spotX, PITCH.centerY, 62, side === -1 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === -1 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0] of [
    [PITCH.left, PITCH.top, 0],
    [PITCH.right, PITCH.top, Math.PI / 2],
    [PITCH.right, PITCH.bottom, Math.PI],
    [PITCH.left, PITCH.bottom, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [-1, 1]) {
    const lineX = side === -1 ? PITCH.left : PITCH.right;
    const netX = side === -1 ? lineX - GOAL.depth : lineX;
    // Net: a pale box behind the line with a mesh.
    ctx.fillStyle = 'rgba(240,240,230,0.16)';
    ctx.fillRect(netX, PITCH.centerY - GOAL.mouthHalf, GOAL.depth, GOAL.mouthHalf * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let y = PITCH.centerY - GOAL.mouthHalf; y <= PITCH.centerY + GOAL.mouthHalf; y += 12) {
      ctx.beginPath();
      ctx.moveTo(netX, y);
      ctx.lineTo(netX + GOAL.depth, y);
      ctx.stroke();
    }
    for (let x = netX; x <= netX + GOAL.depth; x += 12) {
      ctx.beginPath();
      ctx.moveTo(x, PITCH.centerY - GOAL.mouthHalf);
      ctx.lineTo(x, PITCH.centerY + GOAL.mouthHalf);
      ctx.stroke();
    }
    // Posts and crossbar edge, bright white so the mouth reads at a glance.
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(lineX - 4, PITCH.centerY - GOAL.mouthHalf - 4, 8, 8);
    ctx.fillRect(lineX - 4, PITCH.centerY + GOAL.mouthHalf - 4, 8, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(lineX - 2, PITCH.centerY - GOAL.mouthHalf, 4, GOAL.mouthHalf * 2);
  }
}

function drawPlayer(ctx, player, isControlled, time) {
  const team = TEAMS[player.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 2, player.y + player.radius * 0.8, player.radius * 0.95, player.radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled ring: a gold halo so the eye finds its player instantly.
  if (isControlled) {
    const pulse = 3 + Math.sin(time * 5) * 1.2;
    ctx.strokeStyle = COLORS.gold;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 5 + pulse * 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Kit: a shirt circle, darker shorts arc, head.
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.kitDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = team.socks;
  ctx.beginPath();
  ctx.arc(player.x, player.y + player.radius * 0.55, player.radius * 0.45, 0, Math.PI);
  ctx.fill();
  // Face direction tick.
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.facing * (player.radius + 5), player.y);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y - 1);
  // Stamina arc over the controlled player: green to red as legs tire.
  if (isControlled) {
    const frac = staminaFraction(player);
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 10, -Math.PI / 2, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffb02e' : '#ff5a4e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.radius + 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
    ctx.stroke();
  }
}

function drawBall(ctx, ball) {
  // The shadow stays on the grass; the ball rises above it on a shot, so a
  // rising shot reads as rising even in a still screenshot.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 4, BALL_RADIUS * (1 - ball.z / 300), BALL_RADIUS * 0.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed streak.
  for (let i = 0; i < ball.trail.length; i++) {
    const point = ball.trail[i];
    ctx.fillStyle = `rgba(255,255,255,${0.12 + (i / ball.trail.length) * 0.25})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y - point.z, BALL_RADIUS * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  const bx = ball.x;
  const by = ball.y - ball.z;
  ctx.fillStyle = COLORS.ball;
  ctx.beginPath();
  ctx.arc(bx, by, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches so the ball reads at speed.
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(bx, by, 3, 0, Math.PI * 2);
  ctx.fill();
  for (const angle of [0.3, 2.4, 4.4]) {
    ctx.beginPath();
    ctx.arc(bx + Math.cos(angle) * 6.5, by + Math.sin(angle) * 6.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, state) {
  const boardW = 560;
  const boardH = 64;
  const x = (CANVAS_WIDTH - boardW) / 2;
  const y = 18;
  ctx.save();
  ctx.fillStyle = COLORS.board;
  ctx.strokeStyle = COLORS.boardEdge;
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, boardW, boardH, 12);
  ctx.fill();
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Home name left, away name right, score in the middle.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.home.name, x + 196, y + 24);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.away.name, x + boardW - 196, y + 24);
  ctx.fillStyle = COLORS.text;
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.home}  :  ${state.score.away}`, x + boardW / 2, y + 26);
  // Clock and half under the score.
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = state.clock <= 10 && state.phase === PHASES.PLAY ? '#ff6b5e' : COLORS.text;
  ctx.fillText(`${clockText(state)}   ·   ${halfText(state)}`, x + boardW / 2, y + 52);
  ctx.restore();
}

function drawHud(ctx, state, input) {
  // Controlled player's stamina bar, bottom left.
  const player = state.controlled;
  if (player && state.phase !== PHASES.MENU) {
    const x = 24;
    const y = CANVAS_HEIGHT - 52;
    ctx.save();
    ctx.fillStyle = 'rgba(12,18,14,0.85)';
    roundRect(ctx, x, y, 250, 36, 8);
    ctx.fill();
    ctx.fillStyle = COLORS.muted;
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`STAMINA  ${player.name.toUpperCase()} #${player.number}`, x + 12, y + 11);
    const frac = staminaFraction(player);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 12, y + 22, 226, 7);
    ctx.fillStyle = frac > 0.5 ? '#7ed957' : frac > 0.25 ? '#ffb02e' : '#ff5a4e';
    ctx.fillRect(x + 12, y + 22, 226 * frac, 7);
    ctx.restore();
  }
  // Controls hint, bottom right.
  ctx.save();
  ctx.fillStyle = 'rgba(12,18,14,0.7)';
  roundRect(ctx, CANVAS_WIDTH - 484, CANVAS_HEIGHT - 52, 460, 36, 8);
  ctx.fill();
  ctx.fillStyle = COLORS.muted;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('WASD move · Shift sprint · Space/Click pass · Hold K shoot · P pause · M mute', CANVAS_WIDTH - 254, CANVAS_HEIGHT - 34);
  ctx.restore();
  void input;
}

function centerBanner(ctx, title, subtitle, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,14,11,0.72)';
  ctx.fillRect(0, CANVAS_HEIGHT / 2 - 92, CANVAS_WIDTH, 184);
  ctx.fillStyle = color || COLORS.gold;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(title, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 28);
  if (subtitle) {
    ctx.fillStyle = COLORS.text;
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(subtitle, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 34);
  }
  ctx.restore();
}

function drawMenu(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,14,11,0.55)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('BACKSTREET DERBY', CANVAS_WIDTH / 2, 250);
  ctx.fillStyle = COLORS.text;
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Five-a-side street soccer under the lanterns', CANVAS_WIDTH / 2, 306);
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.kit;
  ctx.fillText('EMBER ROVERS', CANVAS_WIDTH / 2 - 190, 380);
  ctx.fillStyle = COLORS.text;
  ctx.fillText('vs', CANVAS_WIDTH / 2, 380);
  ctx.fillStyle = TEAMS.away.kit;
  ctx.fillText('HARBOUR BLUES', CANVAS_WIDTH / 2 + 190, 380);
  ctx.fillStyle = COLORS.text;
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Two 60-second halves · First to the most goals takes the street', CANVAS_WIDTH / 2, 440);
  ctx.fillStyle = COLORS.muted;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Move WASD or Arrows · Sprint Shift · Pass Space or Click · Hold K, release to shoot', CANVAS_WIDTH / 2, 500);
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER TO KICK OFF', CANVAS_WIDTH / 2, 566);
  }
  ctx.restore();
}

function drawFullTime(ctx, state) {
  const home = state.score.home;
  const away = state.score.away;
  const result = home > away
    ? 'EMBER ROVERS TAKE THE STREET!'
    : away > home
      ? 'HARBOUR BLUES TAKE THE STREET!'
      : 'DEAD LEVEL — THE STREET SHARES IT';
  centerBanner(ctx, 'FULL TIME', `${home} — ${away}   ·   ${result}`, COLORS.text);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.muted;
  ctx.font = '18px system-ui, sans-serif';
  // The feed can grow long in a goal fest; show the last four, oldest first.
  const recent = state.goalFeed.slice(-4);
  const feed = state.goalFeed.length > 0
    ? (state.goalFeed.length > 4 ? '…  ' : '') + recent.join('    ')
    : 'No goals — a goalless derby under the lanterns.';
  ctx.fillText(`Goals: ${feed}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 76);
  ctx.fillStyle = COLORS.gold;
  ctx.font = 'bold 22px system-ui, sans-serif';
  if (Math.sin(state.time * 4) > -0.2) {
    ctx.fillText('Press R to play again', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 116);
  }
  ctx.restore();
}

// The court never changes, so it is painted once onto an offscreen canvas
// and blitted each frame. That keeps the frame cheap even on software
// rendering: only the crowd, players, ball and HUD are redrawn.
let staticLayer = null;

function getStaticLayer() {
  if (staticLayer) return staticLayer;
  staticLayer = document.createElement('canvas');
  staticLayer.width = CANVAS_WIDTH;
  staticLayer.height = CANVAS_HEIGHT;
  const layer = staticLayer.getContext('2d');
  // Backdrop and stands.
  layer.fillStyle = COLORS.page;
  layer.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  layer.fillStyle = COLORS.stand;
  layer.fillRect(0, 0, CANVAS_WIDTH, PITCH.top - 14);
  layer.fillRect(0, PITCH.bottom + 14, CANVAS_WIDTH, CANVAS_HEIGHT - PITCH.bottom - 14);
  layer.fillRect(0, PITCH.top - 14, PITCH.left - 52, PITCH.height + 28);
  layer.fillRect(PITCH.right + 52, PITCH.top - 14, CANVAS_WIDTH - PITCH.right - 52, PITCH.height + 28);
  // Floodlight glow, faint, so the court feels lit at night.
  const glow = layer.createRadialGradient(PITCH.centerX, PITCH.centerY, 200, PITCH.centerX, PITCH.centerY, 800);
  glow.addColorStop(0, 'rgba(255,244,200,0.06)');
  glow.addColorStop(1, 'rgba(255,244,200,0)');
  layer.fillStyle = glow;
  layer.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  drawPitch(layer);
  drawGoals(layer);
  return staticLayer;
}

/** Draw one frame of the whole game. */
export function render(ctx, state, input) {
  const crowd = state.crowd;
  ctx.save();
  // Screen shake after a goal, shrinking as it settles.
  if (crowd.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * crowd.shake, (Math.random() - 0.5) * crowd.shake);
  }
  ctx.drawImage(getStaticLayer(), 0, 0);
  drawCrowd(ctx, crowd, state.time);

  // Players, away first so the home team draws on top in a pile-up.
  for (const player of state.players.away) drawPlayer(ctx, player, player === state.controlled, state.time);
  for (const player of state.players.home) drawPlayer(ctx, player, player === state.controlled, state.time);
  drawBall(ctx, state.ball);

  // A charging shot shows its power over the shooter.
  if (state.charging && state.controlled && state.ball.owner === state.controlled) {
    const player = state.controlled;
    const w = 64;
    const x = player.x - w / 2;
    const y = player.y - player.radius - 30;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 2, y - 2, w + 4, 10);
    ctx.fillStyle = state.shotCharge > 0.66 ? '#ff5a4e' : COLORS.gold;
    ctx.fillRect(x, y, w * state.shotCharge, 6);
  }

  drawScoreboard(ctx, state);
  if (state.phase !== PHASES.MENU) drawHud(ctx, state, input);
  ctx.restore();

  // Full-screen phases draw over the top, unshaken.
  if (state.phase === PHASES.MENU) {
    drawMenu(ctx, state);
  } else if (state.phase === PHASES.GOAL) {
    const team = TEAMS[state.lastGoalTeam];
    centerBanner(ctx, 'GOAL!', `${team.name} — ${state.score.home} : ${state.score.away}`, team.kit);
  } else if (state.phase === PHASES.KICKOFF) {
    const countdown = state.phaseTime < 0.55 ? 'READY…' : 'KICK OFF!';
    centerBanner(ctx, countdown, state.kickoffTeam === 'home' ? 'Ember Rovers to start' : 'Harbour Blues to start', COLORS.text);
  } else if (state.phase === PHASES.HALFTIME) {
    centerBanner(ctx, 'HALF TIME', `${TEAMS.home.short} ${state.score.home} : ${state.score.away} ${TEAMS.away.short} — catch your breath`, COLORS.text);
  } else if (state.phase === PHASES.FULLTIME) {
    drawFullTime(ctx, state);
  } else if (state.phase === PHASES.PAUSED) {
    centerBanner(ctx, 'PAUSED', 'Press P to carry on', COLORS.text);
  }
}

export { MATCH_SECONDS };
