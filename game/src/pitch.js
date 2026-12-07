// The pitch: geometry helpers and the drawing of the grass, the stripes and
// every marked line (boundary, halfway line, centre circle, penalty boxes and
// arcs, corner arcs) plus the two goals with their nets.
import { PITCH, VIEW } from './config.js';

export function pitchCentre() {
  return { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };
}

export function goalMouthY() {
  return {
    top: PITCH.y + (PITCH.height - PITCH.goalMouth) / 2,
    bottom: PITCH.y + (PITCH.height + PITCH.goalMouth) / 2,
  };
}

/** Is `y` inside the goal mouth? */
export function inGoalMouth(y) {
  const mouth = goalMouthY();
  return y > mouth.top && y < mouth.bottom;
}

function drawGoal(ctx, side) {
  const mouth = goalMouthY();
  const gx = side < 0 ? PITCH.x - PITCH.goalDepth : PITCH.x + PITCH.width;
  // Net, drawn as a fine mesh.
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(gx, mouth.top, PITCH.goalDepth * side, mouth.bottom - mouth.top);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= PITCH.goalDepth; x += 6) {
    ctx.beginPath();
    ctx.moveTo(gx + x * side, mouth.top);
    ctx.lineTo(gx + x * side, mouth.bottom);
    ctx.stroke();
  }
  for (let y = mouth.top; y <= mouth.bottom; y += 6) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx + PITCH.goalDepth * side, y);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx, mouth.top);
  ctx.lineTo(gx, mouth.bottom);
  ctx.stroke();
  ctx.restore();
}

/** Draw the whole pitch: grass stripes, lines, spots and both goals. */
export function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  const centre = pitchCentre();
  // Mowing stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#3f9e4d' : '#379148';
    ctx.fillRect(x + (width / stripes) * i, y, width / stripes + 1, height);
  }
  // A darker apron around the grass.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x - 1, y - 1, width + 2, height + 2);

  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(centre.x, y);
  ctx.lineTo(centre.x, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centre.x, centre.y, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [-1, 1]) {
    const bx = side < 0 ? x : x + width;
    const dir = side < 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + 130 * dir), y + 90, 130, height - 180);
    ctx.strokeRect(Math.min(bx, bx + 52 * dir), y + 170, 52, height - 340);
    ctx.beginPath();
    ctx.arc(
      bx + 130 * dir,
      centre.y,
      62,
      side < 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3,
      side < 0 ? Math.PI / 3 : Math.PI + Math.PI / 3,
    );
    ctx.stroke();
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(bx + 92 * dir, centre.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [y, y + height]) {
      ctx.beginPath();
      ctx.arc(side < 0 ? x : x + width, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawGoal(ctx, -1);
  drawGoal(ctx, 1);
}

/** Draw the stands frame around the pitch (called before the crowd dots). */
export function drawStands(ctx) {
  ctx.fillStyle = '#20242e';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#2a2f3c';
  ctx.fillRect(0, 0, VIEW.width, 108);
  ctx.fillRect(0, 692, VIEW.width, 108);
}
