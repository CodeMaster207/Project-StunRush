import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame, applyAction, visibleCells, wallCells, key } from '../src/game.js';
import { chooseAction } from '../src/ai.js';
import { CONFIG } from '../src/config.js';

// A game with the flag parked somewhere harmless so tests control the board.
function setup(flag = { x: 6, y: 0 }) {
  const s = createGame({ seed: 7 });
  s.flag = flag;
  return s;
}

test('same seed gives the same flag position', () => {
  assert.deepEqual(createGame({ seed: 42 }).flag, createGame({ seed: 42 }).flag);
});

test('players alternate turns', () => {
  const s = setup();
  assert.equal(s.turn, 'A');
  applyAction(s, { type: 'move', dx: 1, dy: 0 });
  assert.equal(s.turn, 'B');
});

test('cannot move off the map or into a wall', () => {
  const s = setup();
  assert.equal(applyAction(s, { type: 'move', dx: -1, dy: 0 }).ok, false);
  s.walls.set(key(1, 0), 'B');
  assert.equal(applyAction(s, { type: 'move', dx: 1, dy: 0 }).ok, false);
  assert.equal(s.turn, 'A', 'a rejected action must not end the turn');
});

test('reaching the flag wins', () => {
  const s = setup({ x: 1, y: 0 });
  assert.equal(applyAction(s, { type: 'move', dx: 1, dy: 0 }).ok, true);
  assert.equal(s.winner, 'A');
  assert.equal(applyAction(s, { type: 'pass' }).ok, false);
});

test('the flag relocates after 6 moves and the counter resets', () => {
  const s = setup();
  const before = { ...s.flag };
  for (let i = 0; i < CONFIG.FLAG_MOVE_EVERY; i++) applyAction(s, { type: 'pass' });
  assert.equal(s.movesLeft, CONFIG.FLAG_MOVE_EVERY);
  assert.notDeepEqual(s.flag, before);
});

test('walls need at least one visible block', () => {
  const s = setup();
  // Far corner is out of sight for A at (0,0).
  assert.equal(applyAction(s, { type: 'wall', shape: 'I', rot: 0, x: 3, y: 5 }).ok, false);
  // Overlapping A's 3x3 vision is fine.
  assert.equal(applyAction(s, { type: 'wall', shape: 'I', rot: 0, x: 1, y: 1 }).ok, true);
  assert.ok(s.walls.has(key(1, 1)) && s.walls.has(key(4, 1)));
});

test('scout reveals a 3x3 area anywhere', () => {
  const s = setup();
  applyAction(s, { type: 'scout', x: 3, y: 4 });
  const vis = visibleCells(s, 'A');
  assert.ok(vis.has(key(2, 3)) && vis.has(key(4, 5)));
  assert.ok(!vis.has(key(5, 4)));
});

test('tank destroys a wall within 2 taxicab cells, not beyond', () => {
  const s = setup();
  s.walls.set(key(1, 1), 'B');
  s.walls.set(key(3, 0), 'B');
  assert.equal(applyAction(s, { type: 'tank', x: 3, y: 0 }).ok, false); // distance 3
  assert.equal(applyAction(s, { type: 'tank', x: 1, y: 1 }).ok, true);  // distance 2
  assert.ok(!s.walls.has(key(1, 1)));
});

test('walls cannot cover the flag or a player', () => {
  const s = setup({ x: 1, y: 1 });
  assert.equal(applyAction(s, { type: 'wall', shape: 'I', rot: 0, x: 1, y: 1 }).ok, false);
});

test('rotated shapes stay anchored at the requested corner', () => {
  const cells = wallCells('L', 1, 2, 2);
  assert.equal(Math.min(...cells.map((c) => c.x)), 2);
  assert.equal(Math.min(...cells.map((c) => c.y)), 2);
  assert.equal(cells.length, 4);
});

test('helpers expire after their owner has had enough turns', () => {
  const s = setup();
  applyAction(s, { type: 'tank', x: 1, y: 0 });
  assert.equal(s.devices.length, 1);
  applyAction(s, { type: 'pass' }); // B
  applyAction(s, { type: 'pass' }); // A: ttl hits 0
  assert.equal(s.devices.length, 0);
});

test('AI vs AI only ever plays legal actions and the game terminates or keeps running cleanly', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = createGame({ seed });
    for (let i = 0; i < 300 && !s.winner; i++) {
      const action = chooseAction(s, s.turn);
      const r = applyAction(s, action);
      assert.equal(r.ok, true, `seed ${seed} turn ${i}: ${JSON.stringify(action)} -> ${r.error}`);
    }
  }
});
