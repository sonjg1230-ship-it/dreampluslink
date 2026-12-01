import type { IncomingMessage, ServerResponse } from 'node:http';
import { extractLinkPreview } from '../server/linkPreview.js';

export default async function handler(
  req: IncomingMessage & { query?: Record<string, string | string[] | undefined> },
  res: ServerResponse & {
    status?: (code: number) => typeof res;
    json?: (body: unknown) => void;
  }
) {
  const sendJson = (statusCode: number, payload: unknown) => {
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(payload));
  };

  if (req.method !== 'GET') {
    sendJson(405, { error: 'Method Not Allowed' });
    return;
  }

  let rawUrl = '';
  if (req.query && typeof req.query.url === 'string') {
    rawUrl = req.query.url;
  } else if (req.url) {
    const parsed = new URL(req.url, 'http://localhost');
    rawUrl = parsed.searchParams.get('url') || '';
  }

  if (!rawUrl.trim()) {
    sendJson(400, { error: 'url 파라미터가 필요합니다.' });
    return;
  }

  try {
    const preview = await extractLinkPreview(rawUrl);
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    sendJson(200, preview);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : '링크 정보를 불러오는 중 오류가 발생했습니다.';
    sendJson(422, { error: message });
  }
}
