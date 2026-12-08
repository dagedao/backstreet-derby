// Backstreet Derby — boot and game loop.
// One job: wire the pieces together, run the frame, and expose a small debug
// handle (window.__derby) so the game can be play-tested from a browser.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { createMatch, doPass, doShoot, handleBallEvents, PHASES, refreshControlled, startMatch, updateHuman, updateMatchClock, ballNearGoal } from './match.js';
import { clampToPitch, separatePlayers, stepBall, stepChallenges } from './physics.js';
import { allPlayers } from './players.js';
import { updateTeamAI } from './team-ai.js';
import { updateCrowd } from './crowd.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sounds = new SoundBank();
const state = createMatch();

const actions = {
  pass: (matchState, passer, target) => {
    if (doPass(matchState, passer, target)) sounds.kick(0.6);
  },
  shoot: (matchState, shooter, power) => {
    if (doShoot(matchState, shooter, power)) sounds.kick(0.9);
  },
};

function update(dt) {
  state.time += dt;

  // Menu and full-time keys.
  if (state.phase === PHASES.MENU) {
    if (input.justPressed('Enter', 'Space') || input.justClicked()) {
      sounds.unlock();
      sounds.click();
      startMatch(state);
      sounds.whistle(1);
    }
    input.endFrame();
    return;
  }
  if (state.phase === PHASES.FULLTIME) {
    if (input.justPressed('KeyR', 'Enter')) {
      sounds.click();
      startMatch(state);
      sounds.whistle(1);
    }
    updateCrowd(state.crowd, dt, false);
    input.endFrame();
    return;
  }

  // Pause toggles anywhere in a live match.
  if (input.justPressed('KeyP')) {
    if (state.phase === PHASES.PAUSED) {
      state.phase = state.pausedFrom || PHASES.PLAY;
      state.pausedFrom = null;
    } else if (state.phase !== PHASES.MENU && state.phase !== PHASES.FULLTIME) {
      state.pausedFrom = state.phase;
      state.phase = PHASES.PAUSED;
    }
  }
  if (input.justPressed('KeyM')) {
    state.muted = sounds.toggleMute();
  }
  if (input.anyKey) sounds.unlock();

  if (state.phase === PHASES.PAUSED) {
    input.endFrame();
    return;
  }

  const live = state.phase === PHASES.PLAY ||
    state.phase === PHASES.KICKOFF ||
    state.phase === PHASES.GOAL ||
    state.phase === PHASES.HALFTIME;

  if (live) {
    // Only live play moves players: during the kickoff countdown, the goal
    // celebration and half time everybody holds still, so nobody can steal
    // a kickoff before the whistle or chase a ball that is already in.
    let tackler = null;
    if (state.phase === PHASES.PLAY) {
      updateHuman(state, input, dt, sounds);
      updateTeamAI(state, 'away', dt, actions, null);
      updateTeamAI(state, 'home', dt, actions, state.controlled);
      // The kickoff grace: the taker gets a first touch before anyone can
      // shoulder them off the ball.
      state.grace = Math.max(0, state.grace - dt);
      if (state.grace <= 0) {
        tackler = stepChallenges(state.ball, allPlayers(state.players), dt);
      }
    }

    // The ball: dribble, fly, bounce, trap, or get poked loose.
    const events = stepBall(state.ball, allPlayers(state.players), dt);
    if (tackler) events.push({ type: 'tackle', player: tackler });
    handleBallEvents(state, events, sounds);

    // Keep everyone on the court and out of each other's pockets.
    for (const player of allPlayers(state.players)) clampToPitch(player);
    separatePlayers(allPlayers(state.players));

    updateCrowd(state.crowd, dt, ballNearGoal(state));
    updateMatchClock(state, dt, sounds);
  }
  input.endFrame();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  render(ctx, state, input);
  requestAnimationFrame(frame);
}

// Play-test handle: lets a browser script drive the match (start it, place
// the ball, jump the clock) and read the state back. Part of the game, not a
// cheat: it only reaches what the game itself can do.
window.__derby = {
  state,
  PHASES,
  start: () => startMatch(state),
  score: () => ({ ...state.score }),
  phase: () => state.phase,
  clock: () => state.clock,
  setClock: (seconds) => { state.clock = seconds; },
  placeBallAt: (x, y, team = 'home', idx = 4) => {
    const ball = state.ball;
    ball.owner = null;
    ball.x = x;
    ball.y = y;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    const carrier = state.players[team][idx];
    carrier.x = x - 20;
    carrier.y = y;
    ball.owner = carrier;
    refreshControlled(state);
  },
  shootNow: (power = 1) => {
    const carrier = state.ball.owner;
    if (carrier) doShoot(state, carrier, power);
  },
};

refreshControlled(state);
requestAnimationFrame(frame);
