// Wires screens, input, the turn timer, the AI and the network room together.
import { CONFIG } from './config.js';
import { createGame, applyAction, wallCells } from './game.js';
import { chooseAction } from './ai.js';
import { generateCode, normaliseCode, openRoom } from './net.js';
import { $, showScreen, buildBoard, render } from './ui.js';

const app = {
  state: null,
  myId: 'A',
  mode: 'single',      // 'single' | 'net'
  room: null,          // network room while pairing / playing
  tool: 'move',
  rot: 0,
  hover: null,
  timeLeft: CONFIG.TURN_SECONDS,
  timer: null,
  aiTimer: null,
  message: '',
};

// ---------- game lifecycle ----------

function startGame({ seed, myId, mode }) {
  Object.assign(app, { state: createGame({ seed }), myId, mode, tool: 'move', rot: 0, hover: null, message: '' });
  buildBoard(app.state.cols, app.state.rows, {
    onClick: onCell,
    onHover: (x, y) => { app.hover = { x, y }; draw(); },
    onLeave: () => { app.hover = null; draw(); },
  });
  showScreen('game');
  resetTimer();
  clearInterval(app.timer);
  app.timer = setInterval(tick, 1000);
  draw();
}

function leaveGame() {
  clearInterval(app.timer);
  clearTimeout(app.aiTimer);
  app.room?.close();
  app.room = null;
  app.state = null;
  showScreen('menu');
}

const myTurn = () => app.state && !app.state.winner && app.state.turn === app.myId;
const resetTimer = () => { app.timeLeft = CONFIG.TURN_SECONDS; };

function tick() {
  if (!app.state || app.state.winner) return;
  app.timeLeft = Math.max(0, app.timeLeft - 1);
  if (app.timeLeft === 0 && myTurn()) {
    app.message = 'Out of time - turn skipped.';
    perform({ type: 'pass' });
    return;
  }
  draw();
}

/** A local player action: validate, apply, tell the other side. */
function perform(action) {
  if (!myTurn()) return;
  const result = applyAction(app.state, action);
  if (!result.ok) { app.message = result.error; draw(); return; }
  app.room?.send({ t: 'action', action });
  afterAction();
}

function afterAction() {
  app.message = app.message === 'Out of time - turn skipped.' ? app.message : '';
  resetTimer();
  draw();
  if (app.mode === 'single' && !app.state.winner && app.state.turn !== app.myId) {
    app.aiTimer = setTimeout(() => {
      applyAction(app.state, chooseAction(app.state, app.state.turn));
      afterAction();
    }, 700);
  }
}

function draw() {
  if (!app.state) return;
  render(app.state, {
    myId: app.myId,
    tool: app.tool,
    timeLeft: app.timeLeft,
    message: app.message,
    preview: previewCells(),
  });
}

// ---------- input ----------

function previewCells() {
  if (!app.hover || !myTurn() || !app.tool.startsWith('wall')) return null;
  return wallCells(app.tool.slice(4), app.rot, app.hover.x, app.hover.y);
}

function onCell(x, y) {
  if (!myTurn()) return;
  const me = app.state.players[app.myId];
  switch (app.tool) {
    case 'move': return perform({ type: 'move', dx: x - me.x, dy: y - me.y });
    case 'tank': return perform({ type: 'tank', x, y });
    case 'scout': return perform({ type: 'scout', x, y });
    default: return perform({ type: 'wall', shape: app.tool.slice(4), rot: app.rot, x, y });
  }
}

document.querySelector('.toolbar').addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  if (btn.dataset.tool) { app.tool = btn.dataset.tool; app.message = ''; }
  else if (btn.id === 'btn-rotate') app.rot = (app.rot + 1) % 4;
  else if (btn.id === 'btn-pass') return perform({ type: 'pass' });
  draw();
});

const KEY_MOVES = {
  ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
};
document.addEventListener('keydown', (e) => {
  if (!app.state || $('screen-game').hidden || e.target.tagName === 'INPUT') return;
  if (e.key === 'r' || e.key === 'R') { app.rot = (app.rot + 1) % 4; draw(); return; }
  const m = KEY_MOVES[e.key];
  if (m) { e.preventDefault(); app.tool = 'move'; perform({ type: 'move', dx: m[0], dy: m[1] }); }
});

// ---------- menus & pairing ----------

$('btn-single').addEventListener('click', () =>
  startGame({ seed: (Math.random() * 2 ** 32) >>> 0, myId: 'A', mode: 'single' }));

$('btn-multi').addEventListener('click', () => {
  const code = generateCode();
  $('room-code').textContent = code;
  $('pair-status').textContent = 'Waiting for a friend to join…';
  $('join-code').value = '';
  showScreen('pair');

  // Host: wait for a joiner, then send the shared seed and start as Player A.
  app.room = openRoom(code);
  app.room.onmessage = (msg) => {
    if (msg.t !== 'join') return;
    const seed = (Math.random() * 2 ** 32) >>> 0;
    app.room.send({ t: 'start', seed });
    attachGameMessages();
    startGame({ seed, myId: 'A', mode: 'net' });
  };
});

$('btn-join').addEventListener('click', () => {
  const code = normaliseCode($('join-code').value);
  if (code.length < 4) { $('pair-status').textContent = 'Type a room code first.'; return; }
  app.room?.close();
  app.room = openRoom(code);
  $('pair-status').textContent = `Joining ${code}…`;
  app.room.onmessage = (msg) => {
    if (msg.t !== 'start') return;
    attachGameMessages();
    startGame({ seed: msg.seed, myId: 'B', mode: 'net' });
  };
  app.room.send({ t: 'join' });
});

function attachGameMessages() {
  app.room.onmessage = (msg) => {
    if (msg.t !== 'action' || !app.state) return;
    if (applyAction(app.state, msg.action).ok) afterAction();
  };
}

// Installable / offline: needs http(s) or localhost.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

$('btn-pair-back').addEventListener('click', leaveGame);
$('btn-quit').addEventListener('click', leaveGame);
