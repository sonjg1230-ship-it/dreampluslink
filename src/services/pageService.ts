import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { INITIAL_STATE } from '../data/initialState';
import {
  db,
  handleFirestoreError,
  isValidHandleSlug,
  OperationType,
  sanitizeHandle,
} from '../firebase';
import {
  AutoDMLog,
  AutoDMRule,
  CommerceLeadRecord,
  DailyStat,
  LinkBlock,
  MoaLinkState,
  ProfileConfig,
  RecordStatus,
  RecordType,
  TrafficSource,
} from '../types';

export interface FirestorePageSnapshot {
  ownerId: string;
  profile: ProfileConfig;
  blocks: LinkBlock[];
  dailyStats: DailyStat[];
  trafficSources: TrafficSource[];
  totalVisits: number;
  published: boolean;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result;
}

function safeMediaUrl(url: string | undefined): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed.startsWith('blob:')) return '';
  if (
    trimmed.startsWith('/') ||
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed)
  ) {
    return trimmed.slice(0, 245000);
  }
  return '';
}

function sanitizeBlocks(blocks: LinkBlock[]): Record<string, unknown>[] {
  return blocks.slice(0, 30).map((b) =>
    stripUndefined({
      id: String(b.id || '').slice(0, 64),
      type: b.type,
      cardSize:
        b.cardSize === 'small' || b.cardSize === 'medium' || b.cardSize === 'large'
          ? b.cardSize
          : undefined,
      title: String(b.title || '').slice(0, 140),
      subtitle: b.subtitle !== undefined ? String(b.subtitle).slice(0, 300) : undefined,
      url: b.url !== undefined ? String(b.url).slice(0, 1000) : undefined,
      thumbnailUrl: b.thumbnailUrl !== undefined ? safeMediaUrl(b.thumbnailUrl) : undefined,
      highlightLabel:
        b.highlightLabel !== undefined ? String(b.highlightLabel).slice(0, 60) : undefined,
      buttonText: b.buttonText !== undefined ? String(b.buttonText).slice(0, 60) : undefined,
      price: typeof b.price === 'number' ? Math.max(0, Math.round(b.price)) : undefined,
      originalPrice:
        typeof b.originalPrice === 'number'
          ? Math.max(0, Math.round(b.originalPrice))
          : undefined,
      stockLeft:
        typeof b.stockLeft === 'number' ? Math.max(0, Math.round(b.stockLeft)) : undefined,
      stockTotal:
        typeof b.stockTotal === 'number' ? Math.max(0, Math.round(b.stockTotal)) : undefined,
      endDate: b.endDate !== undefined ? String(b.endDate).slice(0, 40) : undefined,
      options: Array.isArray(b.options)
        ? b.options.slice(0, 12).map((o) => String(o).slice(0, 80))
        : undefined,
      formTopicOptions: Array.isArray(b.formTopicOptions)
        ? b.formTopicOptions.slice(0, 12).map((o) => String(o).slice(0, 80))
        : undefined,
      enabled: Boolean(b.enabled),
      clicks: typeof b.clicks === 'number' ? Math.max(0, Math.round(b.clicks)) : 0,
    })
  );
}

const ALLOWED_THEMES = new Set([
  'editorial-light',
  'coral-peach',
  'warm-linen',
  'matcha-cream',
  'sky-pop',
  'lavender-mist',
  'obsidian-dark',
  'botanical-slate',
  'royal-plum',
  'velvet-espresso',
]);
const ALLOWED_BUTTON_STYLES = new Set(['sharp', 'soft', 'rounded']);
const ALLOWED_HEADER_LAYOUTS = new Set([
  'classic-center',
  'cover-banner',
  'split-card',
  'hero-overlay',
  'business-card',
]);
const ALLOWED_AVATAR_SHAPES = new Set(['circle', 'squircle', 'arch', 'portrait', 'none']);
const ALLOWED_MEDIA_TYPES = new Set(['none', 'image', 'video', 'motion']);
const ALLOWED_MOTION_PRESETS = new Set(['sunlight-linen', 'forest-aura', 'midnight-silk']);

function isPermissionDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown }).code;
  if (typeof code === 'string' && code.toLowerCase().includes('permission-denied')) {
    return true;
  }
  const msg = (err as { message?: unknown }).message;
  return typeof msg === 'string' && msg.toLowerCase().includes('permission');
}

function buildPagePayload(
  ownerId: string,
  handle: string,
  state: MoaLinkState,
  includeCreatedAt: boolean
): Record<string, unknown> {
  const p = state.profile;
  const rawAccent = (p.accentColor || '#4F46E5').trim();
  const safeAccent =
    rawAccent.length >= 4 && rawAccent.length <= 20 ? rawAccent : '#4F46E5';

  const payload: Record<string, unknown> = {
    ownerId,
    handle,
    displayName: (p.displayName || '크리에이터').trim().slice(0, 80) || '크리에이터',
    bio: (p.bio || '').slice(0, 500),
    avatarUrl: safeMediaUrl(p.avatarUrl),
    theme: ALLOWED_THEMES.has(p.theme) ? p.theme : 'coral-peach',
    buttonStyle: ALLOWED_BUTTON_STYLES.has(p.buttonStyle) ? p.buttonStyle : 'soft',
    accentColor: safeAccent,
    headerLayout: ALLOWED_HEADER_LAYOUTS.has(p.headerLayout)
      ? p.headerLayout
      : 'cover-banner',
    avatarShape: ALLOWED_AVATAR_SHAPES.has(p.avatarShape) ? p.avatarShape : 'circle',
    headerMediaType: ALLOWED_MEDIA_TYPES.has(p.headerMediaType)
      ? p.headerMediaType
      : 'none',
    headerMediaUrl: safeMediaUrl(p.headerMediaUrl),
    headerMotionPreset: ALLOWED_MOTION_PRESETS.has(p.headerMotionPreset)
      ? p.headerMotionPreset
      : 'forest-aura',
    businessCard: {
      company: (p.businessCard?.company || '').slice(0, 100),
      role: (p.businessCard?.role || '').slice(0, 100),
      phone: (p.businessCard?.phone || '').slice(0, 40),
      email: (p.businessCard?.email || '').slice(0, 120),
      location: (p.businessCard?.location || '').slice(0, 160),
    },
    snsLinks: {
      instagram: (p.snsLinks?.instagram || '').slice(0, 300),
      youtube: (p.snsLinks?.youtube || '').slice(0, 300),
      tiktok: (p.snsLinks?.tiktok || '').slice(0, 300),
      blog: (p.snsLinks?.blog || '').slice(0, 300),
      kakao: (p.snsLinks?.kakao || '').slice(0, 300),
    },
    blocks: sanitizeBlocks(state.blocks),
    dailyStats: state.dailyStats.slice(0, 30).map((d) => ({
      label: String(d.label || '').slice(0, 20),
      visits: Math.min(100000000, Math.max(0, Math.round(d.visits || 0))),
      clicks: Math.min(100000000, Math.max(0, Math.round(d.clicks || 0))),
    })),
    trafficSources: state.trafficSources.slice(0, 10).map((t) => ({
      channel: String(t.channel || '').slice(0, 80),
      visits: Math.min(100000000, Math.max(0, Math.round(t.visits || 0))),
      sharePct: Math.max(0, Math.min(100, Number(t.sharePct || 0))),
    })),
    totalVisits: Math.min(100000000, Math.max(0, Math.round(state.totalVisits || 0))),
    published: true,
    updatedAt: serverTimestamp(),
  };
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function formatTimestampLabel(ts: unknown): string {
  if (ts instanceof Timestamp) {
    const d = ts.toDate();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
      d.getMinutes()
    ).padStart(2, '0')}`;
  }
  return '방금 전';
}

export async function checkHandleAvailable(
  candidate: string,
  currentUserId?: string
): Promise<boolean> {
  if (!isValidHandleSlug(candidate)) return false;
  const pagePath = `pages/${candidate}`;
  try {
    const snap = await getDoc(doc(db, 'pages', candidate));
    if (!snap.exists()) return true;
    const data = snap.data();
    return Boolean(currentUserId && data.ownerId === currentUserId);
  } catch (err) {
    // Permission denied means document exists and is unpublished by another user
    if (isPermissionDeniedError(err)) {
      return false;
    }
    handleFirestoreError(err, OperationType.GET, pagePath);
  }
}

export async function ensureCreatorWorkspace(
  user: User,
  localState: MoaLinkState
): Promise<string> {
  const userPath = `users/${user.uid}`;
  let existingUserSnap;
  try {
    existingUserSnap = await getDoc(doc(db, 'users', user.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  if (existingUserSnap.exists()) {
    const primaryHandle = String(existingUserSnap.data().primaryHandle || '');
    if (isValidHandleSlug(primaryHandle)) {
      const pagePath = `pages/${primaryHandle}`;
      try {
        const pageSnap = await getDoc(doc(db, 'pages', primaryHandle));
        if (pageSnap.exists()) {
          return primaryHandle;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, pagePath);
      }
    }
  }

  // First-time user setup: choose an available handle
  const localCandidate = sanitizeHandle(localState.profile.handle || '');
  const uidFallback = `creator-${user.uid.slice(0, 6).toLowerCase()}`;
  let chosenHandle = uidFallback;

  if (isValidHandleSlug(localCandidate)) {
    const available = await checkHandleAvailable(localCandidate, user.uid);
    if (available) {
      chosenHandle = localCandidate;
    }
  }

  const pageRef = doc(db, 'pages', chosenHandle);
  const userRef = doc(db, 'users', user.uid);

  const safeDisplayName =
    (user.displayName || localState.profile.displayName || 'Creator').trim().slice(0, 80) ||
    'Creator';

  const initialForUser: MoaLinkState = {
    ...localState,
    profile: {
      ...localState.profile,
      handle: chosenHandle,
      displayName: localState.profile.displayName || user.displayName || '크리에이터',
    },
  };

  let existingPageSnap;
  try {
    existingPageSnap = await getDoc(pageRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `pages/${chosenHandle}`);
  }

  const pageAlreadyOwned =
    existingPageSnap.exists() && existingPageSnap.data().ownerId === user.uid;

  try {
    const primaryBatch = writeBatch(db);
    if (!pageAlreadyOwned) {
      primaryBatch.set(pageRef, buildPagePayload(user.uid, chosenHandle, initialForUser, true));
    }
    if (existingUserSnap.exists()) {
      primaryBatch.update(userRef, {
        displayName: safeDisplayName,
        primaryHandle: chosenHandle,
        updatedAt: serverTimestamp(),
      });
    } else {
      primaryBatch.set(userRef, {
        uid: user.uid,
        displayName: safeDisplayName,
        primaryHandle: chosenHandle,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await primaryBatch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `pages/${chosenHandle}`);
  }

  if (!pageAlreadyOwned) {
    try {
      const seedBatch = writeBatch(db);
      for (const rule of INITIAL_STATE.autoDMRules) {
        const ruleRef = doc(db, 'pages', chosenHandle, 'autoDmRules', rule.id);
        const safeKeywords = rule.keywords
          .map((k) => k.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 20);
        if (safeKeywords.length === 0) safeKeywords.push('링크');
        seedBatch.set(ruleRef, {
          pageId: chosenHandle,
          pageOwnerId: user.uid,
          name: rule.name.slice(0, 120) || '자동 DM 규칙',
          postTitle: rule.postTitle.slice(0, 160) || '전체 게시물',
          keywords: safeKeywords,
          messageTemplate: rule.messageTemplate.slice(0, 1000) || '링크 안내드립니다.',
          targetBlockId: rule.targetBlockId.slice(0, 64),
          followerOnly: rule.followerOnly,
          enabled: rule.enabled,
          sentCount: Math.max(0, Math.round(rule.sentCount || 0)),
          clickCount: Math.max(0, Math.round(rule.clickCount || 0)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const log of INITIAL_STATE.autoDMLogs) {
        const logRef = doc(db, 'pages', chosenHandle, 'autoDmLogs', log.id);
        seedBatch.set(logRef, {
          pageId: chosenHandle,
          pageOwnerId: user.uid,
          timestamp: log.timestamp.slice(0, 40) || '방금 전',
          instagramUser: log.instagramUser.slice(0, 80) || '@guest',
          commentText: log.commentText.slice(0, 500) || '댓글',
          matchedRuleName: log.matchedRuleName.slice(0, 120) || '자동 DM 규칙',
          dmPreview: log.dmPreview.slice(0, 1000) || '안내 메시지',
          status: log.status,
          createdAt: serverTimestamp(),
        });
      }

      await seedBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `pages/${chosenHandle}/autoDmRules`);
    }
  }

  return chosenHandle;
}

export async function saveCreatorPage(
  pageId: string,
  ownerId: string,
  state: MoaLinkState
): Promise<void> {
  const path = `pages/${pageId}`;
  try {
    const payload = buildPagePayload(ownerId, pageId, state, false);
    delete payload.ownerId;
    delete payload.handle;
    // Note: updateDoc only updates changed fields, but security rule validates incoming()
    // so we pass full object excluding createdAt? No! In Firestore rules, incoming() IS the full
    // merged post-update document! So updateDoc with mutable fields merges cleanly with existing createdAt/ownerId/handle.
    await updateDoc(doc(db, 'pages', pageId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function changeCreatorHandle(
  user: User,
  oldHandle: string,
  rawNewHandle: string,
  state: MoaLinkState,
  currentRules: AutoDMRule[],
  currentLogs: AutoDMLog[]
): Promise<{ ok: boolean; handle?: string; error?: string }> {
  const nextHandle = sanitizeHandle(rawNewHandle);
  if (!isValidHandleSlug(nextHandle)) {
    return {
      ok: false,
      error: '핸들은 영문, 숫자, 하이픈(-), 언더스코어(_) 조합 3~40자로 입력해주세요.',
    };
  }
  if (nextHandle === oldHandle) {
    return { ok: true, handle: oldHandle };
  }

  const available = await checkHandleAvailable(nextHandle, user.uid);
  if (!available) {
    return {
      ok: false,
      error: `@${nextHandle} 주소는 이미 다른 크리에이터가 사용 중입니다.`,
    };
  }

  const nextState: MoaLinkState = {
    ...state,
    profile: {
      ...state.profile,
      handle: nextHandle,
    },
  };

  try {
    const primaryBatch = writeBatch(db);
    primaryBatch.set(
      doc(db, 'pages', nextHandle),
      buildPagePayload(user.uid, nextHandle, nextState, true)
    );
    primaryBatch.update(doc(db, 'users', user.uid), {
      primaryHandle: nextHandle,
      updatedAt: serverTimestamp(),
    });
    await primaryBatch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `pages/${nextHandle}`);
  }

  if (currentRules.length > 0 || currentLogs.length > 0) {
    try {
      const childBatch = writeBatch(db);
      for (const rule of currentRules) {
        const safeKeywords = rule.keywords
          .map((k) => k.trim().slice(0, 40))
          .filter(Boolean)
          .slice(0, 20);
        if (safeKeywords.length === 0) safeKeywords.push('링크');
        childBatch.set(doc(db, 'pages', nextHandle, 'autoDmRules', rule.id), {
          pageId: nextHandle,
          pageOwnerId: user.uid,
          name: rule.name.trim().slice(0, 120) || '자동 DM 규칙',
          postTitle: rule.postTitle.trim().slice(0, 160) || '전체 게시물',
          keywords: safeKeywords,
          messageTemplate: rule.messageTemplate.trim().slice(0, 1000) || '링크 안내드립니다.',
          targetBlockId: rule.targetBlockId.slice(0, 64),
          followerOnly: Boolean(rule.followerOnly),
          enabled: Boolean(rule.enabled),
          sentCount: Math.max(0, Math.round(rule.sentCount || 0)),
          clickCount: Math.max(0, Math.round(rule.clickCount || 0)),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      for (const log of currentLogs.slice(0, 20)) {
        childBatch.set(doc(db, 'pages', nextHandle, 'autoDmLogs', log.id), {
          pageId: nextHandle,
          pageOwnerId: user.uid,
          timestamp: log.timestamp.slice(0, 40) || '방금 전',
          instagramUser: log.instagramUser.slice(0, 80) || '@guest',
          commentText: log.commentText.slice(0, 500) || '댓글',
          matchedRuleName: log.matchedRuleName.slice(0, 120) || '자동 DM 규칙',
          dmPreview: log.dmPreview.slice(0, 1000) || '안내 메시지',
          status: log.status,
          createdAt: serverTimestamp(),
        });
      }

      await childBatch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `pages/${nextHandle}/autoDmRules`);
    }
  }

  return { ok: true, handle: nextHandle };
}

export async function fetchPublicPage(
  rawHandle: string
): Promise<FirestorePageSnapshot | null> {
  const handle = sanitizeHandle(rawHandle);
  if (!isValidHandleSlug(handle)) return null;
  const path = `pages/${handle}`;

  try {
    const snap = await getDoc(doc(db, 'pages', handle));
    if (!snap.exists()) return null;
    return parsePageDoc(snap.data());
  } catch (err) {
    if (isPermissionDeniedError(err)) {
      return null;
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
}

function normalizeThemeId(raw: unknown): ProfileConfig['theme'] {
  if (typeof raw === 'string' && ALLOWED_THEMES.has(raw)) {
    return raw as ProfileConfig['theme'];
  }
  if (raw === 'rose-quartz') return 'coral-peach';
  if (raw === 'terracotta-clay') return 'warm-linen';
  return 'editorial-light';
}

function parsePageDoc(data: Record<string, unknown>): FirestorePageSnapshot {
  const profile: ProfileConfig = {
    ...INITIAL_STATE.profile,
    displayName: String(data.displayName || INITIAL_STATE.profile.displayName),
    handle: String(data.handle || INITIAL_STATE.profile.handle),
    bio: String(data.bio ?? ''),
    avatarUrl: String(data.avatarUrl ?? ''),
    theme: normalizeThemeId(data.theme),
    buttonStyle:
      (data.buttonStyle as ProfileConfig['buttonStyle']) || INITIAL_STATE.profile.buttonStyle,
    accentColor: String(data.accentColor || INITIAL_STATE.profile.accentColor),
    headerLayout:
      (data.headerLayout as ProfileConfig['headerLayout']) || INITIAL_STATE.profile.headerLayout,
    avatarShape:
      (data.avatarShape as ProfileConfig['avatarShape']) || INITIAL_STATE.profile.avatarShape,
    headerMediaType:
      (data.headerMediaType as ProfileConfig['headerMediaType']) ||
      INITIAL_STATE.profile.headerMediaType,
    headerMediaUrl: String(data.headerMediaUrl ?? ''),
    headerMotionPreset:
      (data.headerMotionPreset as ProfileConfig['headerMotionPreset']) ||
      INITIAL_STATE.profile.headerMotionPreset,
    businessCard: {
      ...INITIAL_STATE.profile.businessCard,
      ...((data.businessCard as Record<string, string>) || {}),
    },
    snsLinks: {
      ...INITIAL_STATE.profile.snsLinks,
      ...((data.snsLinks as Record<string, string>) || {}),
    },
  };

  return {
    ownerId: String(data.ownerId || ''),
    profile,
    blocks: Array.isArray(data.blocks) ? (data.blocks as LinkBlock[]) : [],
    dailyStats: Array.isArray(data.dailyStats)
      ? (data.dailyStats as DailyStat[])
      : INITIAL_STATE.dailyStats,
    trafficSources: Array.isArray(data.trafficSources)
      ? (data.trafficSources as TrafficSource[])
      : INITIAL_STATE.trafficSources,
    totalVisits: typeof data.totalVisits === 'number' ? data.totalVisits : 0,
    published: Boolean(data.published),
  };
}

function randomSuffix(length = 6): string {
  return Math.random().toString(36).slice(2).replace(/[^a-z0-9]/gi, '').padEnd(length, '0').slice(0, length);
}

export async function recordPublicEvent(
  pageId: string,
  pageOwnerId: string,
  eventType: 'visit' | 'click',
  blockId: string
): Promise<void> {
  if (!isValidHandleSlug(pageId) || !pageOwnerId) return;
  const eventId = `evt_${Date.now()}_${randomSuffix(6)}`;
  const path = `pages/${pageId}/events/${eventId}`;
  try {
    await setDoc(doc(db, 'pages', pageId, 'events', eventId), {
      pageId,
      pageOwnerId,
      eventType,
      blockId: (blockId || 'page').trim().slice(0, 64) || 'page',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function submitPublicOrderOrInquiry(params: {
  pageId: string;
  pageOwnerId: string;
  type: RecordType;
  customerName: string;
  contact: string;
  itemTitle: string;
  detail: string;
  amount: number;
  blockId?: string;
}): Promise<string> {
  const prefix = params.type === 'inquiry-form' ? 'INQ' : 'ORD';
  const subId = `${prefix}_${Date.now()}_${randomSuffix(6).toUpperCase()}`;
  const path = `pages/${params.pageId}/submissions/${subId}`;

  const status: RecordStatus =
    params.type === 'group-buy'
      ? '결제완료'
      : params.type === 'digital-product'
      ? '발송완료'
      : '답변대기';

  const safeAmount =
    params.type === 'inquiry-form' ? 0 : Math.max(0, Math.round(params.amount || 0));
  const safeBlockId = (params.blockId || 'direct').trim().slice(0, 64) || 'direct';

  try {
    await setDoc(doc(db, 'pages', params.pageId, 'submissions', subId), {
      pageId: params.pageId,
      pageOwnerId: params.pageOwnerId,
      type: params.type,
      customerName: params.customerName.trim().slice(0, 80),
      contact: params.contact.trim().slice(0, 120),
      itemTitle: params.itemTitle.trim().slice(0, 120),
      detail: params.detail.trim().slice(0, 1000) || '기본',
      amount: safeAmount,
      status,
      blockId: safeBlockId,
      createdAt: serverTimestamp(),
    });
    return subId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSubmissionStatusInFirestore(
  pageId: string,
  submissionId: string,
  status: RecordStatus
): Promise<void> {
  const path = `pages/${pageId}/submissions/${submissionId}`;
  try {
    await updateDoc(doc(db, 'pages', pageId, 'submissions', submissionId), {
      status,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertAutoDmRuleInFirestore(
  pageId: string,
  pageOwnerId: string,
  rule: AutoDMRule,
  isNew: boolean
): Promise<void> {
  const path = `pages/${pageId}/autoDmRules/${rule.id}`;
  const safeKeywords = rule.keywords
    .map((k) => k.trim().slice(0, 40))
    .filter(Boolean)
    .slice(0, 20);
  if (safeKeywords.length === 0) safeKeywords.push('링크');
  const safeTemplate = rule.messageTemplate.trim().slice(0, 1000) || '링크 안내드립니다.';

  try {
    const ref = doc(db, 'pages', pageId, 'autoDmRules', rule.id);
    if (isNew) {
      await setDoc(ref, {
        pageId,
        pageOwnerId,
        name: rule.name.trim().slice(0, 120) || '새 자동 DM 규칙',
        postTitle: rule.postTitle.trim().slice(0, 160) || '전체 게시물',
        keywords: safeKeywords,
        messageTemplate: safeTemplate,
        targetBlockId: rule.targetBlockId.slice(0, 64),
        followerOnly: Boolean(rule.followerOnly),
        enabled: Boolean(rule.enabled),
        sentCount: Math.max(0, Math.round(rule.sentCount || 0)),
        clickCount: Math.max(0, Math.round(rule.clickCount || 0)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        name: rule.name.trim().slice(0, 120) || '자동 DM 규칙',
        postTitle: rule.postTitle.trim().slice(0, 160) || '전체 게시물',
        keywords: safeKeywords,
        messageTemplate: safeTemplate,
        targetBlockId: rule.targetBlockId.slice(0, 64),
        followerOnly: Boolean(rule.followerOnly),
        enabled: Boolean(rule.enabled),
        sentCount: Math.max(0, Math.round(rule.sentCount || 0)),
        clickCount: Math.max(0, Math.round(rule.clickCount || 0)),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAutoDmRuleInFirestore(
  pageId: string,
  ruleId: string
): Promise<void> {
  const path = `pages/${pageId}/autoDmRules/${ruleId}`;
  try {
    await deleteDoc(doc(db, 'pages', pageId, 'autoDmRules', ruleId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createAutoDmLogInFirestore(
  pageId: string,
  pageOwnerId: string,
  log: AutoDMLog
): Promise<void> {
  const path = `pages/${pageId}/autoDmLogs/${log.id}`;
  try {
    await setDoc(doc(db, 'pages', pageId, 'autoDmLogs', log.id), {
      pageId,
      pageOwnerId,
      timestamp: log.timestamp.slice(0, 40),
      instagramUser: log.instagramUser.slice(0, 80),
      commentText: log.commentText.slice(0, 500),
      matchedRuleName: log.matchedRuleName.slice(0, 120),
      dmPreview: log.dmPreview.slice(0, 1000),
      status: log.status,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeCreatorWorkspace(
  pageId: string,
  ownerId: string,
  callbacks: {
    onPage: (snapshot: FirestorePageSnapshot) => void;
    onSubmissions: (records: CommerceLeadRecord[]) => void;
    onEvents: (summary: { extraVisits: number; clickCountsByBlock: Record<string, number> }) => void;
    onRules: (rules: AutoDMRule[]) => void;
    onLogs: (logs: AutoDMLog[]) => void;
  }
): () => void {
  const pagePath = `pages/${pageId}`;
  const unsubPage = onSnapshot(
    doc(db, 'pages', pageId),
    (snap) => {
      if (snap.exists()) {
        callbacks.onPage(parsePageDoc(snap.data()));
      }
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, pagePath);
    }
  );

  const subPath = `pages/${pageId}/submissions`;
  const subQuery = query(
    collection(db, 'pages', pageId, 'submissions'),
    where('pageOwnerId', '==', ownerId)
  );
  const unsubSubs = onSnapshot(
    subQuery,
    (snap) => {
      const items: { sortMs: number; record: CommerceLeadRecord }[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt;
        const sortMs = ts instanceof Timestamp ? ts.toMillis() : 0;
        return {
          sortMs,
          record: {
            id: d.id,
            type: data.type as RecordType,
            createdAt: formatTimestampLabel(ts),
            customerName: String(data.customerName || ''),
            contact: String(data.contact || ''),
            itemTitle: String(data.itemTitle || ''),
            detail: String(data.detail || ''),
            amount: Number(data.amount || 0),
            status: data.status as RecordStatus,
          },
        };
      });
      items.sort((a, b) => b.sortMs - a.sortMs);
      callbacks.onSubmissions(items.map((i) => i.record));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, subPath);
    }
  );

  const evtPath = `pages/${pageId}/events`;
  const evtQuery = query(
    collection(db, 'pages', pageId, 'events'),
    where('pageOwnerId', '==', ownerId)
  );
  const unsubEvents = onSnapshot(
    evtQuery,
    (snap) => {
      let extraVisits = 0;
      const clickCountsByBlock: Record<string, number> = {};
      for (const d of snap.docs) {
        const data = d.data();
        if (data.eventType === 'visit') {
          extraVisits += 1;
        } else if (data.eventType === 'click' && data.blockId) {
          const bid = String(data.blockId);
          clickCountsByBlock[bid] = (clickCountsByBlock[bid] || 0) + 1;
        }
      }
      callbacks.onEvents({ extraVisits, clickCountsByBlock });
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, evtPath);
    }
  );

  const rulesPath = `pages/${pageId}/autoDmRules`;
  const rulesQuery = query(
    collection(db, 'pages', pageId, 'autoDmRules'),
    where('pageOwnerId', '==', ownerId)
  );
  const unsubRules = onSnapshot(
    rulesQuery,
    (snap) => {
      const rules: AutoDMRule[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name || ''),
          postTitle: String(data.postTitle || ''),
          keywords: Array.isArray(data.keywords) ? data.keywords.map(String) : [],
          messageTemplate: String(data.messageTemplate || ''),
          targetBlockId: String(data.targetBlockId || ''),
          followerOnly: Boolean(data.followerOnly),
          enabled: Boolean(data.enabled),
          sentCount: Number(data.sentCount || 0),
          clickCount: Number(data.clickCount || 0),
        };
      });
      callbacks.onRules(rules);
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, rulesPath);
    }
  );

  const logsPath = `pages/${pageId}/autoDmLogs`;
  const logsQuery = query(
    collection(db, 'pages', pageId, 'autoDmLogs'),
    where('pageOwnerId', '==', ownerId)
  );
  const unsubLogs = onSnapshot(
    logsQuery,
    (snap) => {
      const items: { sortMs: number; log: AutoDMLog }[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt;
        const sortMs = ts instanceof Timestamp ? ts.toMillis() : 0;
        return {
          sortMs,
          log: {
            id: d.id,
            timestamp: String(data.timestamp || ''),
            instagramUser: String(data.instagramUser || ''),
            commentText: String(data.commentText || ''),
            matchedRuleName: String(data.matchedRuleName || ''),
            dmPreview: String(data.dmPreview || ''),
            status: data.status as AutoDMLog['status'],
          },
        };
      });
      items.sort((a, b) => b.sortMs - a.sortMs);
      callbacks.onLogs(items.map((i) => i.log));
    },
    (err) => {
      handleFirestoreError(err, OperationType.LIST, logsPath);
    }
  );

  return () => {
    unsubPage();
    unsubSubs();
    unsubEvents();
    unsubRules();
    unsubLogs();
  };
}
