import dns from 'node:dns/promises';
import net from 'node:net';

export interface LinkPreviewData {
  url: string;
  title: string;
  description: string;
  imageUrl: string;
  siteName: string;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  '0.0.0.0',
  'metadata.google.internal',
  'metadata',
]);

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '');
  const version = net.isIP(clean);
  if (version === 4) {
    return isPrivateIpv4(clean);
  }
  if (version === 6) {
    const lower = clean.toLowerCase();
    if (lower === '::' || lower === '::1') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local
    if (lower.startsWith('fe80')) return true; // Link-local
    if (lower.startsWith('ff')) return true; // Multicast
    return false;
  }
  return true;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1000) {
    throw new Error('유효한 URL 길이가 아닙니다.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('올바른 웹페이지 URL 형식이 아닙니다.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('http 또는 https 주소만 불러올 수 있습니다.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('인증 정보가 포함된 URL은 허용되지 않습니다.');
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!host || BLOCKED_HOSTNAMES.has(host) || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('내부 네트워크 주소는 불러올 수 없습니다.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('허용되지 않는 IP 주소입니다.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records || records.length === 0) {
    throw new Error('도메인 주소를 확인할 수 없습니다.');
  }
  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error('보안상 허용되지 않는 대상 서버입니다.');
    }
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .trim();
}

function extractYouTubeId(urlStr: string): string | null {
  try {
    const u = new URL(urlStr);
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = u.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const match = u.pathname.match(/^\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]{11})/);
      if (match && match[1]) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}

function parseMetaAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    attrs[key] = decodeHtmlEntities(value);
  }
  return attrs;
}

function resolveSafeHttpUrl(rawCandidate: string, baseUrl: string): string {
  const cleaned = rawCandidate.trim();
  if (!cleaned) return '';
  try {
    const resolved = new URL(cleaned, baseUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      return resolved.toString().slice(0, 1000);
    }
  } catch {
    return '';
  }
  return '';
}

function extractHtmlMetadata(html: string, baseUrl: string): Omit<LinkPreviewData, 'url'> {
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  const metaMap = new Map<string, string>();

  for (const tag of metaTags) {
    const attrs = parseMetaAttributes(tag);
    const key = (attrs.property || attrs.name || attrs.itemprop || '').toLowerCase().trim();
    const content = (attrs.content || '').trim();
    if (key && content && !metaMap.has(key)) {
      metaMap.set(key, content);
    }
  }

  let iconHref = '';
  const linkTags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of linkTags) {
    const attrs = parseMetaAttributes(tag);
    const rel = (attrs.rel || '').toLowerCase();
    if (rel.includes('apple-touch-icon') && attrs.href) {
      iconHref = attrs.href;
      break;
    }
    if (rel.includes('icon') && attrs.href && !iconHref) {
      iconHref = attrs.href;
    }
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle =
    metaMap.get('og:title') ||
    metaMap.get('twitter:title') ||
    (titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/\s+/g, ' ')) : '');

  const rawDescription =
    metaMap.get('og:description') ||
    metaMap.get('twitter:description') ||
    metaMap.get('description') ||
    '';

  const rawImage =
    metaMap.get('og:image:secure_url') ||
    metaMap.get('og:image') ||
    metaMap.get('og:image:url') ||
    metaMap.get('twitter:image') ||
    metaMap.get('twitter:image:src') ||
    metaMap.get('image') ||
    iconHref ||
    '';

  const siteName = metaMap.get('og:site_name') || '';

  return {
    title: rawTitle.slice(0, 140),
    description: rawDescription.slice(0, 300),
    imageUrl: resolveSafeHttpUrl(rawImage, baseUrl),
    siteName: siteName.slice(0, 80),
  };
}

async function fetchWithSafeRedirects(initialUrl: URL): Promise<{ finalUrl: string; html: string }> {
  let currentUrl = initialUrl;
  const maxRedirects = 3;

  for (let i = 0; i <= maxRedirects; i++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);

    try {
      const response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; DreamPlusLinkPreview/1.0; +https://dreamplus.link)',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location || i === maxRedirects) {
          throw new Error('리다이렉트 횟수를 초과했습니다.');
        }
        const nextCandidate = new URL(location, currentUrl).toString();
        currentUrl = await assertSafePublicUrl(nextCandidate);
        continue;
      }

      if (!response.ok) {
        throw new Error(`웹페이지 응답 오류 (${response.status})`);
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      if (contentType.startsWith('image/')) {
        return {
          finalUrl: currentUrl.toString(),
          html: `<meta property="og:image" content="${currentUrl.toString().replace(/"/g, '&quot;')}">`,
        };
      }

      const reader = response.body?.getReader();
      if (!reader) {
        const text = await response.text();
        return { finalUrl: currentUrl.toString(), html: text.slice(0, 300000) };
      }

      const chunks: Uint8Array[] = [];
      let totalBytes = 0;
      const limitBytes = 320 * 1024;
      while (totalBytes < limitBytes) {
        const { done, value } = await reader.read();
        if (done || !value) break;
        chunks.push(value);
        totalBytes += value.byteLength;
        const partial = Buffer.concat(chunks).toString('utf8');
        if (partial.includes('</head>')) {
          void reader.cancel();
          break;
        }
      }

      const html = Buffer.concat(chunks).toString('utf8').slice(0, 320000);
      return { finalUrl: currentUrl.toString(), html };
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new Error('페이지를 불러오지 못했습니다.');
}

export async function extractLinkPreview(rawUrl: string): Promise<LinkPreviewData> {
  const safeUrl = await assertSafePublicUrl(rawUrl);
  const normalizedUrl = safeUrl.toString();

  const ytId = extractYouTubeId(normalizedUrl);
  if (ytId) {
    const fallbackThumb = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
    try {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(normalizedUrl)}&format=json`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (oembedRes.ok) {
        const oembed = (await oembedRes.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        return {
          url: normalizedUrl,
          title: (oembed.title || '').slice(0, 140),
          description: oembed.author_name ? `YouTube · ${oembed.author_name}`.slice(0, 300) : 'YouTube',
          imageUrl: resolveSafeHttpUrl(oembed.thumbnail_url || fallbackThumb, normalizedUrl) || fallbackThumb,
          siteName: 'YouTube',
        };
      }
    } catch {
      // Fallback below
    }
    return {
      url: normalizedUrl,
      title: '',
      description: 'YouTube',
      imageUrl: fallbackThumb,
      siteName: 'YouTube',
    };
  }

  const { finalUrl, html } = await fetchWithSafeRedirects(safeUrl);
  const meta = extractHtmlMetadata(html, finalUrl);

  return {
    url: finalUrl,
    ...meta,
  };
}
