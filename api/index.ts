import type { Request, Response } from 'express';
import app from '../server';

export default function handler(req: Request, res: Response) {
  if (req.url && req.url.startsWith('/api/index')) {
    const parsed = new URL(req.url, 'http://localhost');
    const subPath = parsed.searchParams.get('__path') || '';
    parsed.searchParams.delete('__path');
    const qs = parsed.searchParams.toString();
    req.url = `/api/${subPath}${qs ? `?${qs}` : ''}`;
  }
  return app(req, res);
}
