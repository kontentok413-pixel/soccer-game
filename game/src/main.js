// Kickoff's game loop. One job: run the match — menu, play, goal,
// full time — and wire the human's keyboard and mouse into the world.
import { W, H, PITCH, MATCH_SECONDS, newMatch, kickoff, stepBall, tryTrap, kickBall, movePlayer, controlledPlayer, playerById } from './world.js';
import { stepAI, stepTackles } from './ai.js';
import { render } from './render.js';
import { keys, mouse, bindInput, pressed, consumeClick } from './input.js';
import { sfx, ensureAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

function fitCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(canvas.clientWidth * dpr);
  canvas.height = Math.floor(canvas.clientHeight * dpr);
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let scale = 1, ox = 0, oy = 0;
function toLogical(cx, cy) {
  const r = canvas.getBoundingClientRect();
  return { x: (cx - r.left - ox) / scale, y: (cy - r.top - oy) / scale };
}
bindInput(canvas, toLogical);

const state = newMatch();
let last = performance.now();
let elapsed = 0;

// ---- screenshot modes (?shot=start|play|end) ----
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot === 'play') {
  state.phase = 'playing';
  state.staged = true; // tableau: render only, never simulate
  state.clock = 77; // 1:17 on the clock, mid-match
  state.score = [1, 0];
  const me = controlledPlayer(state);
  me.x = W / 2 - 40; me.y = H / 2 + 30;
  const b = state.ball;
  b.owner = null; b.x = W / 2 + 10; b.y = H / 2 - 10; b.vx = 340; b.vy = -120;
  state.players[6].x = W / 2 + 120; state.players[6].y = H / 2 - 60; // Shark DF chasing
  state.players[8].x = W / 2 + 260; state.players[8].y = H / 2 + 80; // Shark MF covering
  state.players[3].x = W / 2 - 190; state.players[3].y = H / 2 - 80; // Tiger MF in support
  state.players[9].x = W / 2 + 180; state.players[9].y = H / 2 - 120; // Shark FW making a run
} else if (shot === 'end') {
  state.phase = 'fulltime';
  state.staged = true;
  state.clock = 0;
  state.score = [3, 2];
  state.ball.owner = null;
  state.ball.x = W / 2; state.ball.y = H / 2;
}

function humanStep(dt) {
  const me = controlledPlayer(state);
  if (!me) return;
  let dx = 0, dy = 0;
  if (keys['ArrowLeft'] || keys['a'] || keys['A']) dx -= 1;
  if (keys['ArrowRight'] || keys['d'] || keys['D']) dx += 1;
  if (keys['ArrowUp'] || keys['w'] || keys['W']) dy -= 1;
  if (keys['ArrowDown'] || keys['s'] || keys['S']) dy += 1;
  const sprinting = !!keys['Shift'] && (dx || dy) && me.stamina > 1;
  const speed = sprinting ? 235 : 165;
  if (sprinting) me.stamina = Math.max(0, me.stamina - 34 * dt);
  else me.stamina = Math.min(100, me.stamina + 16 * dt);
  movePlayer(me, dx, dy, dt, speed);

  const b = state.ball;
  if (b.owner === me) {
    // Space: pass to the best-placed teammate ahead; near their goal it
    // becomes a shot instead.
    if (pressed('Space') || pressed(' ')) {
      const goalX = PITCH.right;
      const dGoal = Math.hypot(goalX - me.x, (PITCH.top + PITCH.bottom) / 2 - me.y);
      if (dGoal < 300) {
        const gy = (PITCH.top + PITCH.bottom) / 2 + (Math.random() - 0.5) * 60;
        kickBall(state, me, goalX + 10, gy, 620);
        sfx.kick();
      } else {
        const mates = state.players.filter((p) => p.team === 0 && p !== me);
        let best = null, bestScore = -1;
        for (const m of mates) {
          const score = (m.x - me.x) * 1.4 - Math.hypot(m.x - me.x, m.y - me.y) * 0.35 + (m.role === 'FW' ? 50 : 0);
          if (score > bestScore) { best = m; bestScore = score; }
        }
        if (best) { kickBall(state, me, best.x, best.y, 420); sfx.pass(); }
      }
    }
    // Click: shoot toward the cursor.
    if (consumeClick()) {
      ensureAudio();
      kickBall(state, me, mouse.clickX, mouse.clickY, 640);
      sfx.kick();
    }
  } else if (consumeClick()) {
    ensureAudio();
  }
}

function switchControl() {
  const b = state.ball;
  if (b.owner && b.owner.team === 0) {
    if (state.controlled !== b.owner.id) state.controlled = b.owner.id;
    return;
  }
  if (!b.owner) {
    // Loose ball: control the Tiger nearest to it.
    let best = null, bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 0 || p.role === 'GK') continue;
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      if (d < bestD) { best = p; bestD = d; }
    }
    if (best && state.controlled !== best.id) state.controlled = best.id;
  }
}

function onGoal(side) {
  // side 'goal-right' means the ball entered the right goal: Tigers score.
  const scoringTeam = side === 'goal-right' ? 0 : 1;
  state.score[scoringTeam] += 1;
  state.scorer = scoringTeam;
  state.phase = 'goal';
  state.phaseTimer = 2.6;
  state.crowd = 1;
  state.goalFlash = 1;
  sfx.goal();
  statusEl.textContent = `Goal! ${scoringTeam === 0 ? 'Tigers' : 'Sharks'} score. ${state.score[0]} - ${state.score[1]}`;
}

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;
  state.crowd = Math.max(0, state.crowd - dt * 0.25);
  state.goalFlash = Math.max(0, state.goalFlash - dt * 0.5);

  // Staged screenshot tableaus render but never simulate.
  if (!state.staged) {
  if (state.phase === 'menu') {
    if (pressed('Enter')) {
      ensureAudio();
      state.phase = 'playing';
      state.clock = MATCH_SECONDS;
      sfx.whistle();
    }
  } else if (state.phase === 'playing') {
    if (pressed('p') || pressed('P')) { state.phase = 'paused'; }
    else {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'fulltime';
        sfx.whistle(true);
        statusEl.textContent = `Full time. Tigers ${state.score[0]}, Sharks ${state.score[1]}`;
      } else {
        humanStep(dt);
        stepAI(state, dt);
        stepTackles(state, dt, (thief) => {
          if (thief.team === 0) state.controlled = thief.id;
          sfx.tackle();
        });
        const goal = stepBall(state, dt);
        if (goal) onGoal(goal);
        else tryTrap(state);
        switchControl();
      }
    }
  } else if (state.phase === 'goal') {
    state.phaseTimer -= dt;
    stepBall(state, dt);
    if (state.phaseTimer <= 0) {
      kickoff(state, state.scorer === 0 ? 1 : 0);
      state.phase = 'playing';
      sfx.whistle();
    }
  } else if (state.phase === 'paused') {
    if (pressed('p') || pressed('P')) state.phase = 'playing';
  } else if (state.phase === 'fulltime') {
    if (pressed('r') || pressed('R') || pressed('Enter')) {
      const fresh = newMatch();
      Object.assign(state, fresh);
      state.phase = 'playing';
      state.clock = MATCH_SECONDS;
      sfx.whistle();
    }
  }
  } // end staged guard

  // Draw, letterboxed to the pitch's 960x600 aspect.
  const cw = canvas.width, ch = canvas.height;
  scale = Math.min(cw / W, ch / H);
  ox = (cw - W * scale) / 2;
  oy = (ch - H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#07130c';
  ctx.fillRect(0, 0, cw, ch);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  render(ctx, state, elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
