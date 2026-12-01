export interface LinkPreviewResult {
  url: string;
  title: string;
  description: string;
  imageUrl: string;
  siteName: string;
}

export function extractYouTubeVideoId(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const match = parsed.pathname.match(/^\/(?:shorts|embed|live)\/([a-zA-Z0-9_-]{11})/);
      if (match && match[1]) return match[1];
    }
  } catch {
    return null;
  }
  return null;
}

export function getInstantThumbnailFallback(rawUrl?: string): string {
  const ytId = extractYouTubeVideoId(rawUrl);
  if (ytId) {
    return `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
  }
  return '';
}

export function normalizeHttpUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return '';
}

function isSafeImageSrc(url?: string): string {
  const trimmed = (url || '').trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return '';
}

export async function fetchLinkPreview(rawUrl: string): Promise<LinkPreviewResult> {
  const normalizedUrl = normalizeHttpUrl(rawUrl);
  if (!normalizedUrl) {
    throw new Error('https:// 로 시작하는 웹페이지 주소를 입력해주세요.');
  }

  const instantThumb = getInstantThumbnailFallback(normalizedUrl);

  // 1. Try our backend/serverless OpenGraph endpoint (/api/link-preview)
  try {
    const res = await fetch(`/api/link-preview?url=${encodeURIComponent(normalizedUrl)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as Partial<LinkPreviewResult>;
      const imageUrl = isSafeImageSrc(data.imageUrl) || instantThumb;
      if (imageUrl || data.title || data.description) {
        return {
          url: data.url || normalizedUrl,
          title: data.title || '',
          description: data.description || '',
          imageUrl,
          siteName: data.siteName || '',
        };
      }
    }
  } catch {
    // Fall through to public fallback or YouTube instant thumbnail
  }

  // 2. Client-side OpenGraph fallback (works even on pure static hosting without /api)
  try {
    const microRes = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(normalizedUrl)}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (microRes.ok) {
      const json = (await microRes.json()) as {
        status?: string;
        data?: {
          title?: string;
          description?: string;
          publisher?: string;
          url?: string;
          image?: { url?: string };
          logo?: { url?: string };
        };
      };
      const d = json?.data;
      const imageUrl =
        isSafeImageSrc(d?.image?.url) || isSafeImageSrc(d?.logo?.url) || instantThumb;
      if (imageUrl || d?.title || d?.description) {
        return {
          url: d?.url || normalizedUrl,
          title: (d?.title || '').slice(0, 140),
          description: (d?.description || '').slice(0, 300),
          imageUrl,
          siteName: (d?.publisher || '').slice(0, 80),
        };
      }
    }
  } catch {
    // Fall through
  }

  if (instantThumb) {
    return {
      url: normalizedUrl,
      title: '',
      description: 'YouTube',
      imageUrl: instantThumb,
      siteName: 'YouTube',
    };
  }

  throw new Error('해당 사이트에서 대표 이미지를 자동으로 찾지 못했습니다. 이미지 URL을 직접 입력하거나 업로드해 주세요.');
}
