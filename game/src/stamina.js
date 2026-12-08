// Backstreet Derby — stamina.
// One job: the energy model. Sprinting, passing and shooting spend it;
// standing off and jogging win it back. Tired legs are slower and shoot
// softer, so shaping a move beats chasing the ball all game.

export const STAMINA_MAX = 100;
const SPRINT_DRAIN_PER_SECOND = 24;
const PASS_COST = 4;
const SHOT_COST = 9;
const TACKLE_COST = 6;
const REGEN_PER_SECOND = 11;
const REGEN_WHILE_MOVING = 6;
const TIRED_BELOW = 30;

export function createStamina() {
  return { value: STAMINA_MAX };
}

/** Drain while sprinting, recover otherwise. Called every frame per player. */
export function updateStamina(player, dt, sprinting, moving) {
  const s = player.stamina;
  if (sprinting && moving && s.value > 0) {
    s.value = Math.max(0, s.value - SPRINT_DRAIN_PER_SECOND * dt);
  } else if (moving) {
    s.value = Math.min(STAMINA_MAX, s.value + REGEN_WHILE_MOVING * dt);
  } else {
    s.value = Math.min(STAMINA_MAX, s.value + REGEN_PER_SECOND * dt);
  }
}

export function spendStamina(player, amount) {
  player.stamina.value = Math.max(0, player.stamina.value - amount);
}

export function payPass(player) {
  spendStamina(player, PASS_COST);
}

export function payShot(player) {
  spendStamina(player, SHOT_COST);
}

export function payTackle(player) {
  spendStamina(player, TACKLE_COST);
}

export function isTired(player) {
  return player.stamina.value < TIRED_BELOW;
}

export function canSprint(player) {
  return player.stamina.value > 12;
}

/** 1.0 fresh, down to 0.72 exhausted: multiplies top speed. */
export function speedFactor(player) {
  return 0.72 + 0.28 * (player.stamina.value / STAMINA_MAX);
}

/** 1.0 fresh, down to 0.7 exhausted: multiplies shot power. */
export function shotFactor(player) {
  return 0.7 + 0.3 * (player.stamina.value / STAMINA_MAX);
}

/** 0..1 for the stamina bar. */
export function staminaFraction(player) {
  return player.stamina.value / STAMINA_MAX;
}
