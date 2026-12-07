// The renderer: everything the player sees — the stands and crowd, the pitch,
// the players and the ball, the scoreboard and clock, the stamina bar, the
// goal and full-time banners, and the title screen. Pure drawing: it never
// changes the match state.
import {
  BALL_RADIUS, MATCH_SECONDS, PITCH, PLAYER_RADIUS, SCREEN_END, SCREEN_GOAL,
  SCREEN_PLAY, SCREEN_TITLE, SHOT_CHARGE_SECONDS, STAMINA_MAX, TEAMS, VIEW,
} from './config.js';
import { drawCrowd } from './crowd.js';
import { drawPitch, drawStands } from './pitch.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/** The scoreboard bar across the top: teams, score, clock and match name. */
export function drawScoreboard(ctx, match) {
  const barW = 640;
  const barX = (VIEW.width - barW) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(12,14,20,0.88)';
  roundRect(ctx, barX, 14, barW, 64, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, barX, 14, barW, 64, 12);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText('★ KAMPUNG CUP — 5-A-SIDE ★', VIEW.width / 2, 28);

  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.textAlign = 'right';
  ctx.fillText(TEAMS.home.short, VIEW.width / 2 - 92, 56);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(`${match.scoreHome} — ${match.scoreAway}`, VIEW.width / 2, 56);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.textAlign = 'left';
  ctx.fillText(TEAMS.away.short, VIEW.width / 2 + 92, 56);

  ctx.fillStyle = '#ffd166';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(clockText(match.clock), barX + barW - 18, 56);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('2:00 MATCH', barX + 18, 56);
  ctx.restore();
}

function drawPlayer(ctx, player, isControlled, time) {
  const team = TEAMS[player.team];
  const bob = player.sprinting ? Math.sin(time * 18 + player.id) * 1.5 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS * 0.75, PLAYER_RADIUS * 0.95, PLAYER_RADIUS * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Control ring under the human's player.
  if (isControlled) {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - PLAYER_RADIUS - 16);
    ctx.lineTo(player.x - 7, player.y - PLAYER_RADIUS - 26);
    ctx.lineTo(player.x + 7, player.y - PLAYER_RADIUS - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Body: shirt circle, shorts stripe, head.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(player.x, player.y + bob + 5, PLAYER_RADIUS * 0.55, 0, Math.PI);
  ctx.fill();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y + bob);
  ctx.lineTo(player.x + player.faceX * (PLAYER_RADIUS + 5), player.y + bob + player.faceY * (PLAYER_RADIUS + 5));
  ctx.stroke();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + bob - 1);
}

function drawBall(ctx, ball) {
  const lift = ball.z;
  const groundY = ball.y;
  const drawY = groundY - lift;
  // Shadow on the grass, shrinking as the ball rises.
  const shadowScale = Math.max(0.35, 1 - lift / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, groundY + 6, BALL_RADIUS * shadowScale, BALL_RADIUS * 0.45 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Trail for a fast ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 380) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const tail = ball.trail[ball.trail.length - 1];
    if (tail) {
      ctx.moveTo(tail.x, tail.y - lift * 0.4);
      ctx.lineTo(ball.x, drawY);
      ctx.stroke();
    }
  }
  // The ball: white with dark patches, spinning.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c2733';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(ball.x, drawY, BALL_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, 3.2, 0, Math.PI * 2);
  ctx.fill();
  const a = ball.spin;
  for (let i = 0; i < 3; i += 1) {
    const px = ball.x + Math.cos(a + (i * Math.PI * 2) / 3) * 6;
    const py = drawY + Math.sin(a + (i * Math.PI * 2) / 3) * 6;
    ctx.beginPath();
    ctx.arc(px, py, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The stamina bar and shot-charge bar under the controlled player. */
function drawPlayerHud(ctx, match, input) {
  const controlled = match.players.find((p) => p.id === match.controlledId);
  if (!controlled) return;
  const w = 64;
  const x = controlled.x - w / 2;
  const y = controlled.y + PLAYER_RADIUS + 12;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x - 2, y - 2, w + 4, 9, 4);
  ctx.fill();
  const staminaFrac = controlled.stamina / STAMINA_MAX;
  ctx.fillStyle = staminaFrac > 0.35 ? '#37b24d' : '#e8590c';
  roundRect(ctx, x, y, w * staminaFrac, 5, 2);
  ctx.fill();
  if (input.shootCharge > 0.05) {
    const power = Math.min(1, input.shootCharge / SHOT_CHARGE_SECONDS);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 2, y + 10, w + 4, 9, 4);
    ctx.fill();
    ctx.fillStyle = power > 0.75 ? '#e8483f' : '#ffd166';
    roundRect(ctx, x, y + 12, w * power, 5, 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT POWER', controlled.x, y + 28);
  }
}

/** The controls hint along the bottom of the screen. */
function drawControlsHint(ctx) {
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / Arrows — move    SHIFT — sprint    SPACE — pass    Hold K or CLICK — charge shot, release to shoot    R — restart',
    VIEW.width / 2,
    VIEW.height - 22,
  );
}

function drawBanner(ctx, title, subtitle, color) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,12,18,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = color;
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  ctx.fillText(title, VIEW.width / 2, VIEW.height / 2 - 30);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText(subtitle, VIEW.width / 2, VIEW.height / 2 + 44);
  ctx.restore();
}

/** The title screen: game name, teams, controls and kick-off prompt. */
function drawTitle(ctx, match, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(8,10,16,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const bob = Math.sin(time * 2) * 6;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 8;
  ctx.fillText('KAMPUNG', VIEW.width / 2, 240 + bob);
  ctx.fillText('KICKOFF', VIEW.width / 2, 330 + bob);
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px system-ui, sans-serif';
  ctx.fillText('5-a-side sunset soccer — first to the final whistle wins', VIEW.width / 2, 420);
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('SUNSET STRIKERS', VIEW.width / 2 - 210, 480);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('vs', VIEW.width / 2, 480);
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('HARBOUR BLUES', VIEW.width / 2 + 210, 480);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Move: WASD / Arrows      Sprint: SHIFT      Pass: SPACE      Shoot: hold K or CLICK, release to shoot', VIEW.width / 2, 548);
  ctx.fillStyle = '#ffd166';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText('▶  Press ENTER or CLICK to kick off', VIEW.width / 2, 610);
  ctx.restore();
}

/** The full-time screen: result, scorers and the restart prompt. */
function drawEnd(ctx, match) {
  const homeWon = match.scoreHome > match.scoreAway;
  const draw = match.scoreHome === match.scoreAway;
  const title = draw ? 'DRAW!' : homeWon ? 'STRIKERS WIN!' : 'BLUES WIN!';
  const color = draw ? '#ffd166' : homeWon ? TEAMS.home.shirt : TEAMS.away.shirt;
  drawBanner(
    ctx,
    title,
    `${TEAMS.home.short} ${match.scoreHome} — ${match.scoreAway} ${TEAMS.away.short}    •    Shots ${match.shotCount}   Passes ${match.passCount}   Saves ${match.saves}`,
    color,
  );
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Press R or CLICK to play again', VIEW.width / 2, VIEW.height / 2 + 92);
}

/** Draw one frame of the game. `time` is seconds since the page loaded. */
export function render(ctx, match, crowd, input, time) {
  drawStands(ctx);
  drawCrowd(ctx, crowd, time);
  drawPitch(ctx);
  // Players, sorted so lower ones draw last (a hint of depth).
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, p, p.id === match.controlledId && match.screen === SCREEN_PLAY, time);
  drawBall(ctx, match.ball);
  drawPlayerHud(ctx, match, input);
  drawScoreboard(ctx, match);
  if (match.messageTimer > 0 && match.message) {
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(match.message, VIEW.width / 2, 130);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  }
  if (match.screen === SCREEN_PLAY) drawControlsHint(ctx);
  if (match.screen === SCREEN_GOAL) {
    const scorer = TEAMS[match.goalScorer ?? 'home'];
    drawBanner(ctx, 'GOAL!', `${scorer.name} score — ${match.scoreHome} : ${match.scoreAway}`, scorer.shirt);
  }
  if (match.screen === SCREEN_TITLE) drawTitle(ctx, match, time);
  if (match.screen === SCREEN_END) drawEnd(ctx, match);
  if (match.screen === SCREEN_PLAY && match.clock <= 10.5 && match.clock > 0) {
    ctx.fillStyle = '#ff6b6b';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FINAL MINUTE — almost full time!', VIEW.width / 2, 108);
  }
}

export { MATCH_SECONDS, SCREEN_END, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE };
