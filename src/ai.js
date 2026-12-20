// Placeholder opponent for singleplayer. Plays fair: it only uses what it can see.
import { CONFIG } from './config.js';
import { key, inBounds, visibleCells } from './game.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** First step of a shortest path (walls block) to the nearest cell where goal(x, y) is true. */
function firstStep(s, from, goal) {
  const foe = (id) => s.players[id];
  const blocked = (x, y) =>
    !inBounds(s, x, y) || s.walls.has(key(x, y)) ||
    ['A', 'B'].some((id) => foe(id) !== from && foe(id).x === x && foe(id).y === y);
  const seen = new Set([key(from.x, from.y)]);
  const queue = DIRS.map(([dx, dy]) => ({ x: from.x + dx, y: from.y + dy, dx, dy }));
  while (queue.length) {
    const n = queue.shift();
    const k = key(n.x, n.y);
    if (seen.has(k) || blocked(n.x, n.y)) continue;
    seen.add(k);
    if (goal(n.x, n.y)) return { dx: n.dx, dy: n.dy };
    for (const [dx, dy] of DIRS) queue.push({ x: n.x + dx, y: n.y + dy, dx: n.dx, dy: n.dy });
  }
  return null;
}

export function chooseAction(s, me = s.turn) {
  const p = s.players[me];
  const vis = visibleCells(s, me);
  const flagSeen = vis.has(key(s.flag.x, s.flag.y));

  if (flagSeen) {
    const step = firstStep(s, p, (x, y) => x === s.flag.x && y === s.flag.y);
    if (step) return { type: 'move', ...step };
    // Boxed in: blast the reachable wall closest to the flag.
    let best = null;
    for (const k of s.walls.keys()) {
      const [x, y] = k.split(',').map(Number);
      if (Math.abs(x - p.x) + Math.abs(y - p.y) > CONFIG.TANK_RANGE) continue;
      const d = Math.abs(x - s.flag.x) + Math.abs(y - s.flag.y);
      if (!best || d < best.d) best = { x, y, d };
    }
    if (best) return { type: 'tank', x: best.x, y: best.y };
  }

  // Flag unseen: occasionally drop a scout on a random unseen cell, otherwise explore.
  const myScouts = s.devices.filter((d) => d.owner === me && d.type === 'scout').length;
  if (myScouts === 0 && s.turnCount % 4 < 2) {
    const unseen = [];
    for (let y = 0; y < s.rows; y++)
      for (let x = 0; x < s.cols; x++) if (!vis.has(key(x, y))) unseen.push({ x, y });
    if (unseen.length) {
      const c = unseen[Math.floor(Math.random() * unseen.length)];
      return { type: 'scout', x: c.x, y: c.y };
    }
  }
  const step = firstStep(s, p, (x, y) => !vis.has(key(x, y)));
  if (step) return { type: 'move', ...step };
  return { type: 'pass' };
}
