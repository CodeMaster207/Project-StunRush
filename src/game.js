// Pure rules engine: no DOM, no timers, no network. Deterministic given a seed,
// so two clients that apply the same actions in the same order stay in sync.
import { CONFIG, WALL_SHAPES } from './config.js';

export const key = (x, y) => `${x},${y}`;
export const otherPlayer = (id) => (id === 'A' ? 'B' : 'A');

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame({ seed = 1, cols = CONFIG.COLS, rows = CONFIG.ROWS } = {}) {
  const s = {
    cols,
    rows,
    rng: mulberry32(seed),
    players: { A: { x: 0, y: 0 }, B: { x: cols - 1, y: rows - 1 } },
    walls: new Map(),   // "x,y" -> owner id
    devices: [],        // { type: 'tank' | 'scout', owner, x, y, ttl }
    flag: { x: 0, y: 0 },
    turn: 'A',
    movesLeft: CONFIG.FLAG_MOVE_EVERY,
    turnCount: 0,
    winner: null,
  };
  s.flag = pickFlagCell(s);
  return s;
}

export const inBounds = (s, x, y) => x >= 0 && y >= 0 && x < s.cols && y < s.rows;

function pickFlagCell(s) {
  const free = [];
  for (let y = 0; y < s.rows; y++) {
    for (let x = 0; x < s.cols; x++) {
      const taken =
        s.walls.has(key(x, y)) ||
        (s.players.A.x === x && s.players.A.y === y) ||
        (s.players.B.x === x && s.players.B.y === y) ||
        (s.flag && s.flag.x === x && s.flag.y === y);
      if (!taken) free.push({ x, y });
    }
  }
  return free[Math.floor(s.rng() * free.length)];
}

function addSquare(set, cx, cy, r, s) {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++)
      if (inBounds(s, x, y)) set.add(key(x, y));
}

/** Set of "x,y" keys this player can currently see. */
export function visibleCells(s, id) {
  const seen = new Set();
  const p = s.players[id];
  addSquare(seen, p.x, p.y, CONFIG.PLAYER_VISION_RADIUS, s);
  for (const d of s.devices) {
    if (d.owner !== id) continue;
    const r = d.type === 'scout' ? CONFIG.SCOUT_VISION_RADIUS : CONFIG.TANK_VISION_RADIUS;
    addSquare(seen, d.x, d.y, r, s);
  }
  return seen;
}

/** Rotate a shape `rot` quarter-turns clockwise and anchor it at (x, y). */
export function wallCells(shape, rot, x, y) {
  let cells = WALL_SHAPES[shape].map(([dx, dy]) => [dx, dy]);
  for (let i = 0; i < ((rot % 4) + 4) % 4; i++) cells = cells.map(([dx, dy]) => [-dy, dx]);
  const minX = Math.min(...cells.map((c) => c[0]));
  const minY = Math.min(...cells.map((c) => c[1]));
  return cells.map(([dx, dy]) => ({ x: x + dx - minX, y: y + dy - minY }));
}

const fail = (error) => ({ ok: false, error });

/**
 * Apply one action for the player whose turn it is.
 *   { type: 'move', dx, dy }
 *   { type: 'tank', x, y }
 *   { type: 'scout', x, y }
 *   { type: 'wall', shape: 'L' | 'I', rot, x, y }
 *   { type: 'pass' }
 */
export function applyAction(s, a) {
  if (s.winner) return fail('The game is over.');
  const me = s.turn;
  const p = s.players[me];
  const foe = s.players[otherPlayer(me)];

  switch (a.type) {
    case 'move': {
      if (Math.abs(a.dx) + Math.abs(a.dy) !== 1) return fail('Move one cell at a time.');
      const nx = p.x + a.dx;
      const ny = p.y + a.dy;
      if (!inBounds(s, nx, ny)) return fail('That is off the map.');
      if (s.walls.has(key(nx, ny))) return fail('A wall is in the way.');
      if (foe.x === nx && foe.y === ny) return fail('The other player is there.');
      p.x = nx;
      p.y = ny;
      if (nx === s.flag.x && ny === s.flag.y) {
        s.winner = me;
        return { ok: true };
      }
      break;
    }
    case 'tank': {
      if (!inBounds(s, a.x, a.y)) return fail('That is off the map.');
      if (Math.abs(a.x - p.x) + Math.abs(a.y - p.y) > CONFIG.TANK_RANGE)
        return fail(`Tanks deploy at most ${CONFIG.TANK_RANGE} cells away.`);
      s.walls.delete(key(a.x, a.y)); // destroys a wall if one is there
      s.devices.push({ type: 'tank', owner: me, x: a.x, y: a.y, ttl: CONFIG.TANK_TURNS });
      break;
    }
    case 'scout': {
      if (!inBounds(s, a.x, a.y)) return fail('That is off the map.');
      s.devices.push({ type: 'scout', owner: me, x: a.x, y: a.y, ttl: CONFIG.SCOUT_TURNS });
      break;
    }
    case 'wall': {
      if (!WALL_SHAPES[a.shape]) return fail('Unknown wall shape.');
      const cells = wallCells(a.shape, a.rot || 0, a.x, a.y);
      const vis = visibleCells(s, me);
      for (const c of cells) {
        if (!inBounds(s, c.x, c.y)) return fail('The wall does not fit on the map.');
        const k = key(c.x, c.y);
        if (s.walls.has(k)) return fail('There is already a wall there.');
        if (
          (p.x === c.x && p.y === c.y) ||
          (foe.x === c.x && foe.y === c.y) ||
          (s.flag.x === c.x && s.flag.y === c.y)
        )
          return fail('A wall cannot cover a player or the flag.');
      }
      if (!cells.some((c) => vis.has(key(c.x, c.y))))
        return fail('At least one wall block must be in a visible area.');
      for (const c of cells) s.walls.set(key(c.x, c.y), me);
      break;
    }
    case 'pass':
      break;
    default:
      return fail('Unknown action.');
  }

  endTurn(s);
  return { ok: true };
}

function endTurn(s) {
  const me = s.turn;
  for (const d of s.devices) if (d.owner === me) d.ttl -= 1;
  s.devices = s.devices.filter((d) => d.ttl > 0);

  s.movesLeft -= 1;
  if (s.movesLeft <= 0) {
    s.flag = pickFlagCell(s);
    s.movesLeft = CONFIG.FLAG_MOVE_EVERY;
  }
  s.turn = otherPlayer(me);
  s.turnCount += 1;
}
