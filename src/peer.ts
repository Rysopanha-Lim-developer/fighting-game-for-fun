// PeerJS transport: the free PeerJS cloud server only introduces the two devices;
// after that, game data flows directly between them (WebRTC data channel).
import { Peer, type DataConnection } from 'peerjs';
import { game } from './game';
import { Net, PROTOCOL } from './net';

const PREFIX = 'lantern-fist-room-';
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I mix-ups
const newCode = () => Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

function describe(type: string): string {
  switch (type) {
    case 'peer-unavailable': return 'ROOM NOT FOUND. CHECK THE CODE';
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
      return 'CANNOT REACH THE MATCHMAKING SERVER. CHECK THE INTERNET';
    case 'browser-incompatible': return 'THIS BROWSER CANNOT PLAY ONLINE';
    default: return `CONNECTION ERROR (${type.toUpperCase()})`;
  }
}

function wire(net: Net, peer: Peer, conn: DataConnection) {
  let ping: ReturnType<typeof setInterval> | undefined;
  net.send = (m) => { if (conn.open) void conn.send(m); };
  net.close = () => { clearInterval(ping); conn.close(); peer.destroy(); net.status = 'closed'; };
  conn.on('open', () => {
    net.status = 'open';
    net.lastHeard = Date.now();
    net.send({ t: 'hello', name: game.profile?.username ?? 'PLAYER', v: PROTOCOL });
    ping = setInterval(() => net.send({ t: 'ping' }), 1000); // lets the other side notice a dead link
  });
  conn.on('data', (d) => net.receive(d));
  conn.on('close', () => { clearInterval(ping); net.status = 'closed'; });
  conn.on('error', () => { clearInterval(ping); net.status = 'closed'; });
}

/** Host: register a room code with the broker and wait for one guest. */
export function hostGame(): Net {
  const net = new Net(true);
  const open = () => {
    net.code = newCode();
    const peer = new Peer(PREFIX + net.code, { debug: 0 });
    net.close = () => { peer.destroy(); net.status = 'closed'; };
    peer.on('open', () => { net.status = 'waiting'; });
    peer.on('connection', (conn) => {
      if (net.status === 'open') { conn.close(); return; } // room is full
      wire(net, peer, conn);
    });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id') { peer.destroy(); open(); return; } // code taken: pick another
      if (net.status !== 'open') { net.status = 'error'; net.error = describe(e.type); }
    });
  };
  open();
  return net;
}

/** Guest: connect to the host's room code. */
export function joinGame(code: string): Net {
  const net = new Net(false);
  net.code = code;
  const peer = new Peer({ debug: 0 });
  net.close = () => { peer.destroy(); net.status = 'closed'; };
  peer.on('open', () => wire(net, peer, peer.connect(PREFIX + code, { reliable: true, serialization: 'json' })));
  peer.on('error', (e) => {
    if (net.status !== 'open') { net.status = 'error'; net.error = describe(e.type); }
  });
  return net;
}
