import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ServerMsg } from '../shared/protocol';
import { validateClientMsg } from '../shared/validate';
import { Room, type Client } from './Room';

const PORT = Number(process.env.PORT ?? 8080);
const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../../dist/client');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
};

export function startServer(port = PORT) {
  const http = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x');
    if (url.pathname === '/health') { res.writeHead(200).end('ok'); return; }
    // The game lives at /jogo/ and loads its assets relatively, so it needs the trailing slash.
    if (url.pathname === '/jogo') { res.writeHead(301, { Location: '/jogo/' + url.search }).end(); return; }
    let pathname: string;
    try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
    let path = normalize(join(ROOT, pathname));
    if (path !== ROOT && !path.startsWith(ROOT + sep)) { res.writeHead(403).end(); return; }
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
    const found = existsSync(path);
    if (!found) {
      // unknown paths fall back to the game under /jogo/, otherwise to the website
      path = join(ROOT, pathname.startsWith('/jogo/') ? 'jogo/index.html' : 'index.html');
    }
    if (!existsSync(path)) { res.writeHead(404).end('Build the client first: npm run build'); return; }
    const headers: Record<string, string> = { 'Content-Type': MIME[extname(path)] ?? 'application/octet-stream' };
    // built assets have content hashes in their names: let browsers keep them (the soundtrack is 3.5 MB)
    if (found && pathname.startsWith('/jogo/assets/')) headers['Cache-Control'] = 'public, max-age=31536000, immutable';
    res.writeHead(200, headers);
    createReadStream(path).pipe(res);
  });

  const rooms = new Map<string, Room>();
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 16 * 1024 });
  let nextId = 1;

  const makeCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for (;;) {
      let c = '';
      for (let i = 0; i < 5; i++) c += chars[Math.floor(Math.random() * chars.length)];
      if (!rooms.has(c)) return c;
    }
  };

  wss.on('connection', (ws: WebSocket) => {
    const client: Client = { id: nextId++, ws, name: 'Sobrevivente', character: 'vega', room: null, ready: false };
    let budget = 120; // message rate limiting (token bucket)
    const refill = setInterval(() => { budget = Math.min(240, budget + 60); }, 500);
    const send = (m: ServerMsg) => ws.readyState === 1 && ws.send(JSON.stringify(m));

    ws.on('message', (data) => {
      if (--budget < 0) return;
      let parsed: unknown;
      try { parsed = JSON.parse(String(data)); } catch { return; }
      const m = validateClientMsg(parsed);
      if (!m) return;
      if (m.t === 'create' || m.t === 'join') {
        if (client.room) client.room.remove(client);
        client.name = m.name.trim().slice(0, 16) || 'Sobrevivente';
        client.character = m.character;
        let room: Room | undefined;
        if (m.t === 'create') {
          room = new Room(makeCode(), m.map);
          const r = room;
          room.onEmpty = () => rooms.delete(r.code);
          rooms.set(room.code, room);
        } else {
          room = rooms.get(m.code.toUpperCase());
          if (!room) { send({ t: 'error', msg: 'Sala não encontrada' }); return; }
        }
        const err = room.add(client);
        if (err) send({ t: 'error', msg: err });
        return;
      }
      if (m.t === 'ping' && !client.room) { send({ t: 'pong', time: m.time }); return; }
      client.room?.handle(client, m);
    });
    ws.on('close', () => {
      clearInterval(refill);
      client.room?.remove(client);
    });
    ws.on('error', () => ws.close());
  });

  http.listen(port, () => console.log(`[apocalypse-protocol] server on http://localhost:${port}  (ws: /ws)`));
  return { http, wss, rooms };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) startServer();
