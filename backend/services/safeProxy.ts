import http from 'node:http';
import net, { type AddressInfo } from 'node:net';
import type { AddressInfo } from 'node:net';
import type { Duplex } from 'node:stream';
import { resolvePublicHost } from './urlPolicy.ts';

/**
 * All browser traffic goes through this local proxy. It checks the address of
 * every connection and connects to that exact address, so redirects, page
 * scripts and DNS changes cannot reach the private network.
 */
export interface SafeProxy {
  url: string;
  close(): Promise<void>;
}

export async function startSafeProxy(): Promise<SafeProxy> {
  const sockets = new Set<net.Socket>();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '');
      if (url.protocol !== 'http:' || url.port) throw new Error('Blocked');
      const address = await resolvePublicHost(url.hostname);
      const headers: http.OutgoingHttpHeaders = { ...req.headers, host: url.host };
      delete headers['proxy-connection'];
      const upstream = http.request(
        { host: address, port: 80, method: req.method, path: url.pathname + url.search, headers },
        (reply) => {
          res.writeHead(reply.statusCode ?? 502, reply.headers);
          reply.on('error', () => res.destroy());
          reply.pipe(res);
        },
      );
      upstream.on('error', () => {
        if (res.headersSent) res.destroy();
        else res.writeHead(502).end();
      });
      res.on('close', () => upstream.destroy());
      req.pipe(upstream);
    } catch {
      res.writeHead(403).end('Blocked by TestPilot AI');
    }
  });

  server.on('connect', async (req, client, head) => {
    client.on('error', () => client.destroy());
    try {
      const target = new URL(`https://${req.url}`);
      if (target.port) throw new Error('Blocked'); // 443 is normalised to ''
      const address = await resolvePublicHost(target.hostname);
      if (client.destroyed) return;
      const upstream = net.connect(443, address, () => {
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (head.length) upstream.write(head);
        upstream.pipe(client).pipe(upstream);
      });
      sockets.add(upstream);
      upstream.on('error', () => client.destroy());
      upstream.on('close', () => {
        sockets.delete(upstream);
        client.destroy();
      });
      client.on('close', () => upstream.destroy());
    } catch {
      client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    }
  });

  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });

  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.close(() => resolve());
        for (const socket of sockets) socket.destroy();
      }),
  };
}
