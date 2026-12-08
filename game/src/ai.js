// Opponent and teammate brains for Kickoff. One job: decide where each
// non-human player runs and when they pass, shoot or tackle.
import { PITCH, W, H, teamPlayers, kickBall, controlledPlayer } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

function seek(p, tx, ty, dt, speed) {
  const dx = tx - p.x, dy = ty - p.y;
  const len = Math.hypot(dx, dy);
  if (len < 4) { p.vx = 0; p.vy = 0; return; }
  const s = Math.min(speed, len / dt);
  p.vx = (dx / len) * s; p.vy = (dy / len) * s;
  p.x = clamp(p.x + p.vx * dt, PITCH.left - 8, PITCH.right + 8);
  p.y = clamp(p.y + p.vy * dt, PITCH.top - 8, PITCH.bottom + 8);
  if (Math.abs(dx) > 0.2) p.face = dx > 0 ? 1 : -1;
}

function goalTarget(team) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  return team === 0 ? { x: PITCH.right + 10, y: cy } : { x: PITCH.left - 10, y: cy };
}

function bestPassTarget(state, p) {
  const mates = teamPlayers(state, p.team).filter((m) => m !== p);
  let best = null, bestScore = -1;
  for (const m of mates) {
    const fwd = (m.x - p.x) * TEAMS_ATTACK[p.team];
    const d = dist(p.x, p.y, m.x, m.y);
    const score = fwd * 1.5 - d * 0.4 + (m.role === 'FW' ? 60 : 0);
    if (score > bestScore) { best = m; bestScore = score; }
  }
  return best;
}
const TEAMS_ATTACK = [1, -1];

// The human's teammates: hold shape, drift toward the ball when it is
// loose, and call for the ball by moving into space.
function teammateBrain(state, p, dt) {
  const b = state.ball;
  const home = p.home;
  const bx = clamp(home.x + (b.x - W / 2) * 0.28, PITCH.left, PITCH.right);
  const by = clamp(home.y + (b.y - H / 2) * 0.34, PITCH.top, PITCH.bottom);
  if (!b.owner && dist(b.x, b.y, p.x, p.y) < 130 && p.role !== 'GK') {
    seek(p, b.x, b.y, dt, 165);
  } else if (p.role === 'GK') {
    const gx = p.team === 0 ? PITCH.left + 26 : PITCH.right - 26;
    seek(p, gx, clamp(b.y, PITCH.top + 90, PITCH.bottom - 90), dt, 150);
  } else {
    seek(p, bx, by, dt, 120);
  }
}

// Opponents: the nearest presses the ball, the carrier dribbles upfield
// and shoots in range, the rest mark and cover.
function opponentBrain(state, p, dt) {
  const b = state.ball;
  const foes = teamPlayers(state, 1 - p.team);
  const carrier = b.owner;
  if (carrier && carrier.team === p.team) {
    // We have the ball: dribble toward goal, shoot when close.
    const g = goalTarget(p.team);
    const dGoal = dist(p.x, p.y, g.x, g.y);
    if (p.role === 'GK') { seek(p, p.home.x, clamp(b.y, PITCH.top + 90, PITCH.bottom - 90), dt, 130); return; }
    if (dGoal < 260) {
      const jitter = (Math.random() - 0.5) * 44;
      kickBall(state, p, g.x, g.y + jitter, 560 + Math.random() * 90);
      return;
    }
    const mates = teamPlayers(state, p.team).filter((m) => m !== p && m.role === 'FW');
    if (mates.length && Math.random() < 0.006) {
      const m = mates[0];
      kickBall(state, p, m.x, m.y, 380);
      return;
    }
    seek(p, g.x, g.y + (p.role === 'FW' ? 0 : (p.id % 2 ? 60 : -60)), dt, 175);
    return;
  }
  if (p.role === 'GK') {
    const gx = p.team === 0 ? PITCH.left + 26 : PITCH.right - 26;
    seek(p, gx, clamp(b.y, PITCH.top + 90, PITCH.bottom - 90), dt, 165);
    return;
  }
  const nearest = foes.reduce((a, f) => (dist(f.x, f.y, b.x, b.y) < dist(a.x, a.y, b.x, b.y) ? f : a), foes[0]);
  const iAmNearest = teamPlayers(state, p.team)
    .filter((q) => q.role !== 'GK')
    .every((q) => dist(q.x, q.y, b.x, b.y) >= dist(p.x, p.y, b.x, b.y));
  if (iAmNearest) {
    seek(p, b.x, b.y, dt, 185);
  } else {
    const mark = nearest;
    seek(p, clamp(mark.x - TEAMS_ATTACK[p.team] * 46, PITCH.left, PITCH.right), mark.y, dt, 140);
  }
}

// Tackles: an opponent close to the carrier for a moment wins the ball.
export function stepTackles(state, dt, onSteal) {
  const b = state.ball;
  if (!b.owner) return;
  const carrier = b.owner;
  for (const p of state.players) {
    if (p.team === carrier.team || p.role === 'GK') continue;
    if (dist(p.x, p.y, carrier.x, carrier.y) < 20) {
      p.tackleTimer += dt;
      if (p.tackleTimer > 0.45) {
        p.tackleTimer = 0;
        b.owner = p; b.lastTouch = p.team;
        onSteal(p);
        return;
      }
    } else {
      p.tackleTimer = Math.max(0, p.tackleTimer - dt * 2);
    }
  }
}

export function stepAI(state, dt) {
  const human = controlledPlayer(state);
  for (const p of state.players) {
    if (p === human) continue;
    if (p.kickCooldown > 0) p.kickCooldown -= dt;
    if (p.team === 0) teammateBrain(state, p, dt);
    else opponentBrain(state, p, dt);
  }
}
