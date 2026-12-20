// DOM rendering only. All game decisions stay in game.js / main.js.
import { key, visibleCells } from './game.js';

export const $ = (id) => document.getElementById(id);

export function showScreen(name) {
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== `screen-${name}`;
}

let cells = [];

export function buildBoard(cols, rows, { onClick, onHover, onLeave }) {
  const board = $('board');
  board.style.setProperty('--cols', cols);
  board.replaceChildren();
  cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const el = document.createElement('button');
      el.className = 'cell';
      el.setAttribute('role', 'gridcell');
      el.addEventListener('click', () => onClick(x, y));
      el.addEventListener('mouseenter', () => onHover(x, y));
      el.addEventListener('mouseleave', onLeave);
      board.append(el);
      cells.push(el);
    }
  }
}

/**
 * view = { myId, tool, preview: [{x,y}] | null, timeLeft, message }
 * Fog of war: opponent pieces, walls and the flag only show inside areas `myId` can see.
 */
export function render(s, view) {
  const vis = visibleCells(s, view.myId);
  const previewKeys = new Set((view.preview || []).map((c) => key(c.x, c.y)));
  const me = s.players[view.myId];
  const foeId = view.myId === 'A' ? 'B' : 'A';
  const foe = s.players[foeId];

  for (let y = 0; y < s.rows; y++) {
    for (let x = 0; x < s.cols; x++) {
      const k = key(x, y);
      const el = cells[y * s.cols + x];
      const seen = vis.has(k);
      let cls = 'cell';
      let html = '';

      if (seen) cls += ' vis';
      if (seen && s.walls.has(k)) cls += ' wall';
      if (seen && s.flag.x === x && s.flag.y === y) { cls += ' flag'; html = '&#9873;'; }
      if (previewKeys.has(k)) cls += ' preview';

      const dev = s.devices.find((d) => d.x === x && d.y === y && (d.owner === view.myId || seen));
      if (dev) html += `<span class="dev">${dev.type === 'tank' ? '&#9632;' : '&#9679;'}</span>`;
      if (me.x === x && me.y === y) html = '<span class="me">&#9823;</span>';
      else if (seen && foe.x === x && foe.y === y) html = '<span class="foe">&#9823;</span>';

      el.className = cls;
      el.innerHTML = html;
    }
  }

  $('time').textContent = `Time: ${view.timeLeft}s`;
  $('turn').textContent = s.winner
    ? `Player ${s.winner} captured the flag!`
    : `Current Turn: Player ${s.turn}${s.turn === view.myId ? ' (you)' : ''}`;
  $('flag-counter').innerHTML = `Moves remaining until the flag moves: <b>${s.movesLeft} moves</b>`;
  $('msg').textContent = s.winner
    ? (s.winner === view.myId ? 'You win!' : 'You lose.')
    : view.message || '';

  for (const b of document.querySelectorAll('[data-tool]')) b.classList.toggle('active', b.dataset.tool === view.tool);
  const frozen = !!s.winner || s.turn !== view.myId;
  for (const b of document.querySelectorAll('.toolbar button')) b.disabled = frozen && b.id !== 'btn-rotate';
}
