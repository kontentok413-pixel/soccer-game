// The pitch, the teams and the ball. One job: hold the match state and
// move the ball under simple physics (friction, post bounces, goals).
export const W = 960;
export const H = 600;
export const PITCH = { left: 34, top: 64, right: 926, bottom: 536 };
export const GOAL = { half: 62, depth: 26 }; // mouth is centre +/- 62
export const MATCH_SECONDS = 120;

export const TEAMS = [
  { name: 'TIGERS', short: 'TIG', color: '#e8483f', dark: '#a82c25', attack: 1 },
  { name: 'SHARKS', short: 'SHK', color: '#1f9db8', dark: '#146a7d', attack: -1 },
];

function formation(team, attack) {
  // 5v5: GK, 2 defenders, 1 midfielder, 1 forward. Spots are fractions
  // across the pitch measured from the team's own goal.
  const cx = PITCH.left + (PITCH.right - PITCH.left);
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const f = (fx, fy) => ({
    x: attack > 0 ? PITCH.left + fx * (PITCH.right - PITCH.left) : PITCH.right - fx * (PITCH.right - PITCH.left),
    y: PITCH.top + fy * (PITCH.bottom - PITCH.top),
  });
  return [
    { role: 'GK', home: f(0.04, 0.5) },
    { role: 'DF', home: f(0.24, 0.28) },
    { role: 'DF', home: f(0.24, 0.72) },
    { role: 'MF', home: f(0.46, 0.5) },
    { role: 'FW', home: f(0.66, 0.5) },
  ].map((p, i) => ({
    id: team * 10 + i, team, role: p.role, home: p.home,
    x: p.home.x, y: p.home.y, vx: 0, vy: 0,
    face: attack, stamina: 100, tackleTimer: 0, kickCooldown: 0,
  }));
}

export function newMatch() {
  const state = {
    players: [...formation(0, 1), ...formation(1, -1)],
    ball: { x: W / 2, y: H / 2, vx: 0, vy: 0, owner: null, lastTouch: 0 },
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'menu', // menu | playing | goal | fulltime | paused
    phaseTimer: 0,
    scorer: null,
    message: '',
    controlled: 4, // the human's player id (Tigers FW at kickoff)
    crowd: 0, // 0..1 excitement, decays
    goalFlash: 0,
  };
  kickoff(state, 0);
  return state;
}

export function kickoff(state, teamWithBall) {
  for (const p of state.players) {
    p.x = p.home.x; p.y = p.home.y; p.vx = 0; p.vy = 0; p.tackleTimer = 0;
  }
  const taker = state.players.find((p) => p.team === teamWithBall && p.role === 'FW');
  state.ball.x = W / 2; state.ball.y = H / 2;
  state.ball.vx = 0; state.ball.vy = 0;
  state.ball.owner = taker;
  state.ball.lastTouch = teamWithBall;
  state.controlled = taker.id;
  state.scorer = null;
}

export function teamPlayers(state, team) {
  return state.players.filter((p) => p.team === team);
}
export function playerById(state, id) {
  return state.players.find((p) => p.id === id);
}
export function controlledPlayer(state) {
  return playerById(state, state.controlled);
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

// Move a player, keeping them inside the pitch (goalkeepers stay near
// their own box; everyone else may run the full pitch).
export function movePlayer(p, dx, dy, dt, speed) {
  const len = Math.hypot(dx, dy);
  if (len < 0.001) { p.vx = 0; p.vy = 0; return; }
  const nx = dx / len, ny = dy / len;
  p.vx = nx * speed; p.vy = ny * speed;
  p.x = clamp(p.x + p.vx * dt, PITCH.left - 8, PITCH.right + 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.top - 8, PITCH.bottom + 8);
  if (Math.abs(nx) > 0.2) p.face = nx > 0 ? 1 : -1;
  if (p.role === 'GK') {
    const gx = p.team === 0 ? PITCH.left + 26 : PITCH.right - 26;
    p.x = clamp(p.x, gx - 46, gx + 46);
  }
}

// Ball physics for a free ball. Returns 'goal-left' | 'goal-right' | null.
export function stepBall(state, dt) {
  const b = state.ball;
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + o.face * 16;
    b.y = o.y + 4;
    b.vx = 0; b.vy = 0;
    return null;
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  const fr = Math.pow(0.42, dt); // friction: speed halves roughly every 1.6 s
  b.vx *= fr; b.vy *= fr;
  if (Math.hypot(b.vx, b.vy) < 6) { b.vx = 0; b.vy = 0; }

  const cy = (PITCH.top + PITCH.bottom) / 2;
  const inMouth = Math.abs(b.y - cy) < GOAL.half - 6;
  // Top / bottom walls always bounce.
  if (b.y < PITCH.top + 7) { b.y = PITCH.top + 7; b.vy = Math.abs(b.vy) * 0.7; }
  if (b.y > PITCH.bottom - 7) { b.y = PITCH.bottom - 7; b.vy = -Math.abs(b.vy) * 0.7; }
  // Goal posts: the two mouth corners bounce the ball back.
  for (const py of [cy - GOAL.half, cy + GOAL.half]) {
    for (const px of [PITCH.left, PITCH.right]) {
      const d = dist(b.x, b.y, px, py);
      if (d < 13 && d > 0.01) {
        const nx = (b.x - px) / d, ny = (b.y - py) / d;
        const dot = b.vx * nx + b.vy * ny;
        if (dot < 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; b.vx *= 0.8; b.vy *= 0.8; }
      }
    }
  }
  // Left / right walls, except inside the goal mouth where it is a goal.
  if (b.x < PITCH.left + 7) {
    if (inMouth && b.x < PITCH.left - GOAL.depth) return 'goal-left';
    b.x = PITCH.left + 7; b.vx = Math.abs(b.vx) * 0.7;
  }
  if (b.x > PITCH.right - 7) {
    if (inMouth && b.x > PITCH.right + GOAL.depth) return 'goal-right';
    b.x = PITCH.right - 7; b.vx = -Math.abs(b.vx) * 0.7;
  }
  return null;
}

// A free ball near a player is trapped by them (unless it is flying fast).
export function tryTrap(state) {
  const b = state.ball;
  if (b.owner) return null;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 520) return null; // too hot to control
  let best = null, bestD = 22;
  for (const p of state.players) {
    if (p.kickCooldown > 0) continue;
    const d = dist(b.x, b.y, p.x, p.y);
    if (d < bestD) { best = p; bestD = d; }
  }
  if (best) {
    b.owner = best; b.lastTouch = best.team;
    b.vx = 0; b.vy = 0;
    return best;
  }
  return null;
}

// Kick the ball from `from` toward a point, with the given power.
export function kickBall(state, from, tx, ty, power) {
  const b = state.ball;
  const dx = tx - b.x, dy = ty - b.y;
  const len = Math.hypot(dx, dy) || 1;
  b.owner = null;
  b.vx = (dx / len) * power;
  b.vy = (dy / len) * power;
  b.lastTouch = from.team;
  from.kickCooldown = 0.35;
}
