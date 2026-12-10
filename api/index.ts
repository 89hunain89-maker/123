import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from '../server/app.ts';

const app = createApp();

export default function handler(req: IncomingMessage, res: ServerResponse) {
  const parsed = new URL(req.url || '/api', 'http://localhost');
  const rewrittenPath = parsed.searchParams.get('__vercel_path');

  if (rewrittenPath !== null) {
    parsed.searchParams.delete('__vercel_path');
    const normalized = rewrittenPath.replace(/^\/+/, '');
    const qs = parsed.searchParams.toString();
    req.url = `/api/${normalized}${qs ? `?${qs}` : ''}`;
  }

  return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
