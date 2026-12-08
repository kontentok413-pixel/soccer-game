// Drawing for Kickoff. One job: paint the pitch, the players, the ball,
// the crowd, the scoreboard and every screen state onto the canvas.
import { W, H, PITCH, GOAL, TEAMS, MATCH_SECONDS } from './world.js';

const CROWDS = [];
for (let i = 0; i < 220; i++) {
  CROWDS.push({
    x: Math.random(), y: Math.random(),
    c: ['#ffd166', '#ef476f', '#8ecae6', '#f4f1de', '#90be6d'][i % 5],
    ph: Math.random() * Math.PI * 2,
  });
}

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
  const { left, top, right, bottom } = PITCH;
  ctx.fillStyle = '#2f9e44';
  ctx.fillRect(0, 0, W, H);
  // Mowing stripes.
  ctx.fillStyle = '#2b8f3d';
  const stripeW = (right - left) / 10;
  for (let i = 0; i < 10; i += 2) ctx.fillRect(left + i * stripeW, top, stripeW, bottom - top);
  // Surround + crowd.
  ctx.fillStyle = '#123f22';
  ctx.fillRect(0, 0, W, top - 8);
  ctx.fillRect(0, bottom + 8, W, H - bottom - 8);
  ctx.fillRect(0, top - 8, left - 8, bottom - top + 16);
  ctx.fillRect(right + 8, top - 8, W - right - 8, bottom - top + 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(left, top, right - left, bottom - top);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(W / 2, top); ctx.lineTo(W / 2, bottom); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, (top + bottom) / 2, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, (top + bottom) / 2, 4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  // Penalty boxes + six-yard boxes + spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? left : right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? left : right - 132, top + 96, 132, bottom - top - 192);
    ctx.strokeRect(side === 0 ? left : right - 52, top + 168, 52, bottom - top - 336);
    ctx.beginPath(); ctx.arc(x0 + dir * 92, (top + bottom) / 2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x0, (top + bottom) / 2, 46, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3); ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [left, top, 0, Math.PI / 2], [right, top, Math.PI / 2, Math.PI],
    [right, bottom, Math.PI, Math.PI * 1.5], [left, bottom, Math.PI * 1.5, Math.PI * 2],
  ]) { ctx.beginPath(); ctx.arc(cx, cy, 12, a0, a1); ctx.stroke(); }
  // Goals (white frames outside the pitch).
  const cy = (top + bottom) / 2;
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 4;
  for (const side of [0, 1]) {
    const gx = side === 0 ? left - GOAL.depth : right;
    ctx.strokeRect(gx, cy - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(gx, cy - GOAL.half + i * (GOAL.half * 2 / 5)); ctx.lineTo(gx + GOAL.depth, cy - GOAL.half + i * (GOAL.half * 2 / 5)); ctx.stroke();
    }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
  }
}

function drawCrowd(ctx, excitement, t) {
  for (const d of CROWDS) {
    const jump = excitement * Math.abs(Math.sin(t * 9 + d.ph)) * 7;
    const topArea = d.y < 0.5;
    const x = d.x * W;
    const y = topArea ? 8 + d.y * 34 - jump : H - 42 + d.y * 34 - jump;
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayers(ctx, state, t) {
  const human = state.players.find((p) => p.id === state.controlled);
  for (const p of state.players) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 11, 12, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    // Kit circle + number.
    ctx.fillStyle = team.color;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.role === 'GK' ? 14 : 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.id % 10 + 1), p.x, p.y + 0.5);
    // Goalkeeper gloves: yellow ring.
    if (p.role === 'GK') {
      ctx.strokeStyle = '#ffd60a'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y, 17, 0, Math.PI * 2); ctx.stroke();
    }
    // Human control ring (pulsing).
    if (p === human) {
      ctx.strokeStyle = '#ffd60a';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, 20 + Math.sin(t * 5) * 2, 0, Math.PI * 2); ctx.stroke();
    }
    // Stamina arc under the controlled player.
    if (p === human) {
      ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(p.x, p.y + 24, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = p.stamina > 30 ? '#7CFC00' : '#ff5a3c';
      ctx.beginPath(); ctx.arc(p.x, p.y + 24, 12, -Math.PI / 2, -Math.PI / 2 + (p.stamina / 100) * Math.PI * 2); ctx.stroke();
    }
  }
}

function drawBall(ctx, state, t) {
  const b = state.ball;
  const speed = Math.hypot(b.vx, b.vy);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 8, 8, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(b.x, b.y, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(b.x - 2, b.y - 1, 2.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x + 3, b.y + 2, 1.6, 0, Math.PI * 2); ctx.fill();
  // Speed trail so the ball reads at pace.
  if (speed > 260) {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - (b.vx / speed) * 26, b.y - (b.vy / speed) * 26);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function fmtClock(sec) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  // Centre bar: team names and the score.
  ctx.fillStyle = 'rgba(8, 20, 12, 0.88)';
  roundRect(ctx, W / 2 - 190, 8, 380, 44, 10);
  ctx.fill();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].color;
  ctx.fillText('TIGERS', W / 2 - 132, 31);
  ctx.fillStyle = '#fff';
  ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, W / 2, 31);
  ctx.fillStyle = TEAMS[1].color;
  ctx.fillText('SHARKS', W / 2 + 132, 31);
  // Clock in its own pill at the top right, always readable.
  ctx.fillStyle = 'rgba(8, 20, 12, 0.88)';
  roundRect(ctx, W - 128, 8, 118, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(fmtClock(state.clock), W - 69, 31);
}

function drawBanner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(5, 15, 9, 0.72)';
  ctx.fillRect(0, H / 2 - 74, W, 148);
  ctx.fillStyle = '#ffd60a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(title, W / 2, H / 2 - 22);
  ctx.fillStyle = '#fff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, W / 2, H / 2 + 28);
}

export function render(ctx, state, t) {
  ctx.clearRect(0, 0, W, H);
  drawPitch(ctx);
  drawCrowd(ctx, state.crowd, t);
  drawPlayers(ctx, state, t);
  drawBall(ctx, state, t);
  drawScoreboard(ctx, state);

  if (state.phase === 'menu') {
    ctx.fillStyle = 'rgba(5, 20, 10, 0.78)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('KICKOFF!', W / 2, H / 2 - 108);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('TIGERS  vs  SHARKS  ·  5-a-side  ·  2:00 match', W / 2, H / 2 - 52);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#cfe8d4';
    ctx.fillText('WASD / arrows — move      Space — pass      Click — shoot at cursor', W / 2, H / 2 + 2);
    ctx.fillText('Hold Shift — sprint (uses stamina)      P — pause', W / 2, H / 2 + 30);
    ctx.fillStyle = '#ffd60a';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press ENTER to kick off', W / 2, H / 2 + 92);
  } else if (state.phase === 'goal') {
    const name = state.scorer === 0 ? 'TIGERS' : 'SHARKS';
    drawBanner(ctx, 'GOAL!', `${name} score — ${state.score[0]} : ${state.score[1]}`);
  } else if (state.phase === 'fulltime') {
    const winner = state.score[0] > state.score[1] ? 'TIGERS WIN!' : state.score[1] > state.score[0] ? 'SHARKS WIN!' : 'DRAW!';
    drawBanner(ctx, `FULL TIME — ${winner}`, `Tigers ${state.score[0]} : ${state.score[1]} Sharks   ·   Press R to play again`);
  } else if (state.phase === 'paused') {
    drawBanner(ctx, 'PAUSED', 'Press P to resume');
  }
}
