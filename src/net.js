// Network layer for the "Pairing page (network)" screen.
//
// SCAFFOLD: rooms use BroadcastChannel, so two tabs/windows of the same browser
// can play each other. To go online, replace `openRoom` with a WebSocket (or
// WebRTC) client that exposes the same { send, onmessage, close } shape.
//
// Protocol (all messages are JSON):
//   joiner -> host : { t: 'join' }
//   host   -> joiner: { t: 'start', seed }
//   either -> other : { t: 'action', action }   // applied by both sides' engines
//
// Both clients run the same deterministic engine, so every client holds the full
// state. A real server should become authoritative and send each player only
// what they can see, otherwise fog of war is cosmetic.

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** Room codes look like the blueprint's "XD2832": two letters + four digits. */
export function generateCode() {
  const letter = () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  const digits = String(Math.floor(Math.random() * 10000)).padStart(4, '0');
  return letter() + letter() + digits;
}

export const normaliseCode = (raw) => raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

export function openRoom(code) {
  const channel = new BroadcastChannel(`tankrush-${normaliseCode(code)}`);
  const room = {
    onmessage: null,
    send: (msg) => channel.postMessage(msg),
    close: () => channel.close(),
  };
  channel.onmessage = (e) => room.onmessage?.(e.data);
  return room;
}
