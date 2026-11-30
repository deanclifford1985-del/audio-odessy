// Vite dev-server plugin: mounts the same API handler as the Netlify function at /api/*,
// backed by a JSON FileStore in ./.data, so two real browsers can play locally with no services.
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin, ViteDevServer } from 'vite';

export function devApi(env: Record<string, string>): Plugin {
  let servicePromise: Promise<unknown> | null = null;
  return {
    name: 'audio-odessy-dev-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        if (!req.url?.startsWith('/api/')) return next();
        const http = await server.ssrLoadModule('/src/server/http.ts');
        const factory = await server.ssrLoadModule('/src/server/factory.ts');
        servicePromise ??= factory.makeService(env, { local: true });
        const service = await servicePromise;
        const chunks: Buffer[] = [];
        for await (const c of req) chunks.push(c as Buffer);
        const request = new Request(`http://localhost${req.url}`, {
          method: req.method,
          headers: req.headers as Record<string, string>,
          body: req.method === 'GET' || req.method === 'HEAD' ? undefined : Buffer.concat(chunks),
        });
        const response: Response = await http.handleApi(request, service, req.socket.remoteAddress ?? 'local');
        res.statusCode = response.status;
        response.headers.forEach((v, k) => res.setHeader(k, v));
        if (!response.body) return res.end();
        const reader = response.body.getReader();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          res.write(value);
        }
        res.end();
      });
    },
  };
}
