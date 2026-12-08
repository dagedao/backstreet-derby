// Backstreet Derby — pitch, teams and tuning constants.
// One job: every number the rest of the game shares lives here.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

// The walled street court. The ball stays in off the side walls (cage
// football); only the goal mouths open the ends.
export const PITCH = {
  left: 150,
  top: 118,
  right: 1130,
  bottom: 672,
  get width() { return this.right - this.left; },
  get height() { return this.bottom - this.top; },
  get centerX() { return (this.left + this.right) / 2; },
  get centerY() { return (this.top + this.bottom) / 2; },
};

export const GOAL = {
  mouthHalf: 72,          // half the height of the goal mouth, in px
  depth: 34,              // how far the net sticks out past the line
  crossbarZ: 42,          // a ball higher than this sails over the bar
  postRadius: 6,
};

// Match length: two 60-second halves, 120 seconds of play.
export const MATCH_SECONDS = 120;
export const HALF_SECONDS = 60;

export const BALL_RADIUS = 9;
export const PLAYER_RADIUS = 13;

// Movement, in px per second.
export const WALK_SPEED = 235;
export const SPRINT_SPEED = 325;
export const DRIBBLE_SPEED = 215;

// Ball tuning.
export const BALL_FRICTION = 0.55;      // velocity kept per second on the ground
export const PASS_SPEED = 560;
export const SHOT_MIN_SPEED = 620;
export const SHOT_MAX_SPEED = 940;
export const SHOT_RISE_MIN = 140;       // vertical speed: a shot climbs off
export const SHOT_RISE_MAX = 210;       // the grass yet stays under the bar
export const GRAVITY_Z = 620;           // pulls a rising ball back down

export const TEAMS = {
  home: {
    key: 'home',
    name: 'EMBER ROVERS',
    short: 'EMB',
    kit: '#f59a1b',        // amber shirts
    kitDark: '#b96a00',
    socks: '#2b2b2b',
    attackDir: 1,          // attacks the right-hand goal
  },
  away: {
    key: 'away',
    name: 'HARBOUR BLUES',
    short: 'HAR',
    kit: '#2f7fd0',        // harbour blue shirts
    kitDark: '#1c4f86',
    socks: '#e8e8e8',
    attackDir: -1,         // attacks the left-hand goal
  },
};

export const PLAYER_NAMES = {
  home: ['Ash', 'Bram', 'Cole', 'Dex', 'Finn'],
  away: ['Gull', 'Hale', 'Ivo', 'Jem', 'Kip'],
};

// Formation spots, as fractions of the pitch, for the team attacking right.
// The away team mirrors them. Order: goalkeeper, defender, defender,
// midfielder, forward.
export const FORMATION = [
  { x: 0.04, y: 0.50 },
  { x: 0.26, y: 0.24 },
  { x: 0.26, y: 0.76 },
  { x: 0.46, y: 0.50 },
  { x: 0.62, y: 0.50 },
];

export const COLORS = {
  page: '#101613',
  stand: '#1d2620',
  standEdge: '#2c3a31',
  grassA: '#3f9e4d',
  grassB: '#379245',
  line: 'rgba(255,255,255,0.92)',
  board: 'rgba(12,18,14,0.88)',
  boardEdge: 'rgba(255,255,255,0.25)',
  text: '#f4f1e6',
  muted: '#b9c4b6',
  gold: '#ffd34d',
  ball: '#f7f5ee',
};
