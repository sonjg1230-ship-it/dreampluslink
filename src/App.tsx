import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Cloud,
  ExternalLink,
  Layers,
  Loader2,
  LogIn,
  LogOut,
  MessageSquareText,
  Palette,
  QrCode,
  RotateCcw,
  ShoppingBag,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { AnalyticsPanel } from './components/AnalyticsPanel';
import { AutoDMPanel } from './components/AutoDMPanel';
import { BlockEditorPanel } from './components/BlockEditorPanel';
import { CommerceLeadsPanel } from './components/CommerceLeadsPanel';
import { MobileProfileView } from './components/MobileProfileView';
import { ShareModal } from './components/ShareModal';
import { ThemeCustomizerPanel } from './components/ThemeCustomizerPanel';
import { INITIAL_STATE } from './data/initialState';
import {
  auth,
  isAuthorizedStudioUser,
  isValidHandleSlug,
  OWNER_EMAIL,
  sanitizeHandle,
  signInWithGoogle,
  signOutCreator,
} from './firebase';
import {
  changeCreatorHandle,
  createAutoDmLogInFirestore,
  deleteAutoDmRuleInFirestore,
  ensureCreatorWorkspace,
  fetchPublicPage,
  FirestorePageSnapshot,
  recordPublicEvent,
  saveCreatorPage,
  submitPublicOrderOrInquiry,
  subscribeCreatorWorkspace,
  updateSubmissionStatusInFirestore,
  upsertAutoDmRuleInFirestore,
} from './services/pageService';
import {
  AutoDMLog,
  AutoDMRule,
  CommerceLeadRecord,
  DashboardTab,
  LinkBlock,
  MoaLinkState,
  ProfileConfig,
  RecordStatus,
} from './types';

const STORAGE_KEY = 'moalink_studio_v1';

const NAV_ITEMS: {
  id: DashboardTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'blocks', label: '블록 편집', icon: Layers },
  { id: 'design', label: '프로필 · 테마', icon: Palette },
  { id: 'auto-dm', label: '자동 DM', icon: MessageSquareText },
  { id: 'commerce', label: '커머스 · 문의', icon: ShoppingBag },
  { id: 'analytics', label: '통계 분석', icon: BarChart3 },
];

function getRequestedPublicHandle(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const queryHandle = params.get('p');
  if (queryHandle) {
    const cleaned = sanitizeHandle(queryHandle);
    return cleaned || queryHandle;
  }
  const match = window.location.pathname.match(/^\/@([a-zA-Z0-9._-]+)\/?$/);
  if (match && match[1]) {
    return sanitizeHandle(match[1]) || match[1];
  }
  return null;
}

function loadSavedState(): MoaLinkState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<MoaLinkState>;
    if (!parsed.profile || !Array.isArray(parsed.blocks)) return INITIAL_STATE;
    return {
      ...INITIAL_STATE,
      ...parsed,
      profile: {
        ...INITIAL_STATE.profile,
        ...parsed.profile,
        handle: sanitizeHandle(parsed.profile.handle || '') || INITIAL_STATE.profile.handle,
        businessCard: {
          ...INITIAL_STATE.profile.businessCard,
          ...(parsed.profile.businessCard || {}),
        },
        snsLinks: {
          ...INITIAL_STATE.profile.snsLinks,
          ...(parsed.profile.snsLinks || {}),
        },
      },
    };
  } catch {
    return INITIAL_STATE;
  }
}

export default function App() {
  const [routePublicHandle, setRoutePublicHandle] = useState<string | null>(() =>
    getRequestedPublicHandle()
  );

  // Auth & Workspace State
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'saved' | 'error'>('local');

  // Studio Local / Merged State
  const [state, setState] = useState<MoaLinkState>(() => loadSavedState());
  const [liveEventsSummary, setLiveEventsSummary] = useState<{
    extraVisits: number;
    clickCountsByBlock: Record<string, number>;
  }>({ extraVisits: 0, clickCountsByBlock: {} });

  // Navigation & Modals
  const [activeTab, setActiveTab] = useState<DashboardTab>('blocks');
  const [isPreviewPublicView, setIsPreviewPublicView] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showMobilePreviewModal, setShowMobilePreviewModal] = useState(false);

  // External Public Route State
  const [publicPageData, setPublicPageData] = useState<FirestorePageSnapshot | null>(null);
  const [publicPageLoading, setPublicPageLoading] = useState<boolean>(Boolean(routePublicHandle));
  const [publicPageNotFound, setPublicPageNotFound] = useState(false);
  const visitLoggedRef = useRef<string | null>(null);

  // Dirty flag to avoid save loops with onSnapshot
  const dirtyPageSaveRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Listen to browser back/forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRoutePublicHandle(getRequestedPublicHandle());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      if (!user) {
        setActivePageId(null);
        setSyncStatus('local');
      }
    });
    return () => unsub();
  }, []);

  // Load external public page when URL has ?p=<handle> or /@<handle>
  useEffect(() => {
    if (!routePublicHandle) {
      setPublicPageData(null);
      setPublicPageLoading(false);
      setPublicPageNotFound(false);
      return;
    }

    let cancelled = false;
    setPublicPageLoading(true);
    setPublicPageNotFound(false);

    fetchPublicPage(routePublicHandle)
      .then((snapshot) => {
        if (cancelled) return;
        if (!snapshot) {
          setPublicPageNotFound(true);
          setPublicPageData(null);
        } else {
          setPublicPageData(snapshot);
          if (visitLoggedRef.current !== snapshot.profile.handle) {
            visitLoggedRef.current = snapshot.profile.handle;
            void recordPublicEvent(snapshot.profile.handle, snapshot.ownerId, 'visit', 'page').catch(
              () => {
                // Non-blocking analytics
              }
            );
          }
        }
        setPublicPageLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setPublicPageNotFound(true);
          setPublicPageLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [routePublicHandle]);

  // Provision / Load creator workspace once signed in (single-owner locked)
  useEffect(() => {
    if (!authReady || !currentUser || routePublicHandle) return;

    if (!isAuthorizedStudioUser(currentUser)) {
      setSyncStatus('local');
      setActivePageId(null);
      setAuthError(
        `이 스튜디오는 지정된 관리자 계정(${OWNER_EMAIL}) 전용으로 잠금 설정되어 있습니다.`
      );
      void signOutCreator();
      return;
    }

    let cancelled = false;
    setSyncStatus('syncing');

    ensureCreatorWorkspace(currentUser, stateRef.current)
      .then((pageId) => {
        if (cancelled) return;
        setActivePageId(pageId);
        setSyncStatus('saved');
      })
      .catch((err) => {
        if (!cancelled) {
          setSyncStatus('error');
          setAuthError(
            err instanceof Error ? err.message : '워크스페이스를 불러오는 중 오류가 발생했습니다.'
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, currentUser, routePublicHandle]);

  // Attach Firestore real-time listeners only when auth is ready & authorized owner is signed in
  useEffect(() => {
    if (!authReady || !currentUser || !activePageId || !isAuthorizedStudioUser(currentUser)) {
      return;
    }

    const unsubscribe = subscribeCreatorWorkspace(activePageId, currentUser.uid, {
      onPage: (snapshot) => {
        if (dirtyPageSaveRef.current) return;
        setState((prev) => ({
          ...prev,
          profile: snapshot.profile,
          blocks: snapshot.blocks,
          dailyStats: snapshot.dailyStats,
          trafficSources: snapshot.trafficSources,
          totalVisits: snapshot.totalVisits,
        }));
      },
      onSubmissions: (records) => {
        setState((prev) => ({ ...prev, records }));
      },
      onEvents: (summary) => {
        setLiveEventsSummary(summary);
      },
      onRules: (autoDMRules) => {
        setState((prev) => ({ ...prev, autoDMRules }));
      },
      onLogs: (autoDMLogs) => {
        setState((prev) => ({ ...prev, autoDMLogs }));
      },
    });

    return () => unsubscribe();
  }, [authReady, currentUser, activePageId]);

  // LocalStorage fallback persistence when not signed in (or quick cache)
  useEffect(() => {
    if (routePublicHandle) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state, routePublicHandle]);

  // Debounced auto-save to Firestore when creator edits profile or blocks
  useEffect(() => {
    if (!authReady || !currentUser || !activePageId || !dirtyPageSaveRef.current) return;

    setSyncStatus('syncing');
    const timer = setTimeout(() => {
      dirtyPageSaveRef.current = false;
      saveCreatorPage(activePageId, currentUser.uid, stateRef.current)
        .then(() => {
          setSyncStatus('saved');
        })
        .catch(() => {
          setSyncStatus('error');
        });
    }, 650);

    return () => clearTimeout(timer);
  }, [state.profile, state.blocks, authReady, currentUser, activePageId]);

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Google 로그인에 실패했습니다. 팝업 차단을 해제한 뒤 다시 시도해 주세요.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutCreator();
    setActivePageId(null);
    setSyncStatus('local');
  };

  const handleProfileChange = (profile: ProfileConfig) => {
    if (currentUser && activePageId) {
      dirtyPageSaveRef.current = true;
    }
    setState((prev) => ({ ...prev, profile }));
  };

  const handleBlocksChange = (blocks: LinkBlock[]) => {
    if (currentUser && activePageId) {
      dirtyPageSaveRef.current = true;
    }
    setState((prev) => ({ ...prev, blocks }));
  };

  const handleChangeHandle = async (
    nextHandle: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!currentUser || !activePageId) {
      return { ok: false, error: '로그인 후 URL 주소를 변경할 수 있습니다.' };
    }
    const result = await changeCreatorHandle(
      currentUser,
      activePageId,
      nextHandle,
      state,
      state.autoDMRules,
      state.autoDMLogs
    );
    if (result.ok && result.handle) {
      dirtyPageSaveRef.current = false;
      setActivePageId(result.handle);
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, handle: result.handle! },
      }));
    }
    return result;
  };

  const handleRulesChange = (nextRules: AutoDMRule[]) => {
    const prevRules = state.autoDMRules;
    setState((prev) => ({ ...prev, autoDMRules: nextRules }));

    if (currentUser && activePageId) {
      // Detect added, updated, or deleted rules and sync to Firestore
      const nextIds = new Set(nextRules.map((r) => r.id));
      for (const oldRule of prevRules) {
        if (!nextIds.has(oldRule.id)) {
          void deleteAutoDmRuleInFirestore(activePageId, oldRule.id);
        }
      }
      const prevMap = new Map(prevRules.map((r) => [r.id, r]));
      for (const rule of nextRules) {
        const existingRule = prevMap.get(rule.id);
        if (!existingRule) {
          void upsertAutoDmRuleInFirestore(activePageId, currentUser.uid, rule, true);
        } else if (
          existingRule.enabled !== rule.enabled ||
          existingRule.sentCount !== rule.sentCount ||
          existingRule.name !== rule.name
        ) {
          void upsertAutoDmRuleInFirestore(activePageId, currentUser.uid, rule, false);
        }
      }
    }
  };

  const handleBlockClick = useCallback(
    (blockId: string) => {
      if (routePublicHandle && publicPageData) {
        setPublicPageData((prev) =>
          prev
            ? {
                ...prev,
                blocks: prev.blocks.map((b) =>
                  b.id === blockId ? { ...b, clicks: b.clicks + 1 } : b
                ),
              }
            : prev
        );
        void recordPublicEvent(
          publicPageData.profile.handle,
          publicPageData.ownerId,
          'click',
          blockId
        ).catch(() => {});
        return;
      }

      if (currentUser && activePageId) {
        void recordPublicEvent(activePageId, currentUser.uid, 'click', blockId).catch(() => {});
        return;
      }

      setState((prev) => {
        const updatedBlocks = prev.blocks.map((b) =>
          b.id === blockId ? { ...b, clicks: b.clicks + 1 } : b
        );
        const updatedDaily = prev.dailyStats.map((d, idx) =>
          idx === prev.dailyStats.length - 1 ? { ...d, clicks: d.clicks + 1 } : d
        );
        return {
          ...prev,
          blocks: updatedBlocks,
          dailyStats: updatedDaily,
        };
      });
    },
    [routePublicHandle, publicPageData, currentUser, activePageId]
  );

  const handleSubmitOrder = async ({
    block,
    customerName,
    contact,
    selectedOption,
  }: {
    block: LinkBlock;
    customerName: string;
    contact: string;
    selectedOption: string;
  }) => {
    const type = block.type === 'group-buy' ? 'group-buy' : 'digital-product';

    if (routePublicHandle && publicPageData) {
      await submitPublicOrderOrInquiry({
        pageId: publicPageData.profile.handle,
        pageOwnerId: publicPageData.ownerId,
        type,
        customerName,
        contact,
        itemTitle: block.title,
        detail: selectedOption || '기본 구성',
        amount: block.price || 0,
        blockId: block.id,
      });
      setPublicPageData((prev) =>
        prev
          ? {
              ...prev,
              blocks: prev.blocks.map((b) =>
                b.id === block.id && b.stockLeft !== undefined
                  ? { ...b, stockLeft: Math.max(0, b.stockLeft - 1) }
                  : b
              ),
            }
          : prev
      );
      return;
    }

    if (currentUser && activePageId) {
      await submitPublicOrderOrInquiry({
        pageId: activePageId,
        pageOwnerId: currentUser.uid,
        type,
        customerName,
        contact,
        itemTitle: block.title,
        detail: selectedOption || '기본 구성',
        amount: block.price || 0,
        blockId: block.id,
      });
      dirtyPageSaveRef.current = true;
      setState((prev) => ({
        ...prev,
        blocks: prev.blocks.map((b) =>
          b.id === block.id && b.stockLeft !== undefined
            ? { ...b, stockLeft: Math.max(0, b.stockLeft - 1) }
            : b
        ),
      }));
      return;
    }

    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
      2,
      '0'
    )}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newRecord: CommerceLeadRecord = {
      id: `ORD-${String(Date.now()).slice(-6)}`,
      type,
      createdAt: timestamp,
      customerName,
      contact,
      itemTitle: block.title,
      detail: selectedOption,
      amount: block.price || 0,
      status: block.type === 'digital-product' ? '발송완료' : '결제완료',
    };

    setState((prev) => ({
      ...prev,
      records: [newRecord, ...prev.records],
      blocks: prev.blocks.map((b) =>
        b.id === block.id && b.stockLeft !== undefined
          ? { ...b, stockLeft: Math.max(0, b.stockLeft - 1) }
          : b
      ),
    }));
  };

  const handleSubmitInquiry = async ({
    block,
    customerName,
    contact,
    topic,
    message,
  }: {
    block: LinkBlock;
    customerName: string;
    contact: string;
    topic: string;
    message: string;
  }) => {
    if (routePublicHandle && publicPageData) {
      await submitPublicOrderOrInquiry({
        pageId: publicPageData.profile.handle,
        pageOwnerId: publicPageData.ownerId,
        type: 'inquiry-form',
        customerName,
        contact,
        itemTitle: topic || block.title,
        detail: message,
        amount: 0,
        blockId: block.id,
      });
      return;
    }

    if (currentUser && activePageId) {
      await submitPublicOrderOrInquiry({
        pageId: activePageId,
        pageOwnerId: currentUser.uid,
        type: 'inquiry-form',
        customerName,
        contact,
        itemTitle: topic || block.title,
        detail: message,
        amount: 0,
        blockId: block.id,
      });
      return;
    }

    const now = new Date();
    const timestamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(
      2,
      '0'
    )}:${String(now.getMinutes()).padStart(2, '0')}`;

    const newRecord: CommerceLeadRecord = {
      id: `INQ-${String(Date.now()).slice(-6)}`,
      type: 'inquiry-form',
      createdAt: timestamp,
      customerName,
      contact,
      itemTitle: topic,
      detail: message,
      amount: 0,
      status: '답변대기',
    };

    setState((prev) => ({
      ...prev,
      records: [newRecord, ...prev.records],
    }));
  };

  const handleUpdateRecordStatus = (id: string, status: RecordStatus) => {
    setState((prev) => ({
      ...prev,
      records: prev.records.map((r) => (r.id === id ? { ...r, status } : r)),
    }));
    if (currentUser && activePageId) {
      void updateSubmissionStatusInFirestore(activePageId, id, status);
    }
  };

  const handleSimulateAutoDM = ({
    ruleId,
    instagramUser,
    commentText,
    status,
    dmPreview,
  }: {
    ruleId: string | null;
    instagramUser: string;
    commentText: string;
    isFollower: boolean;
    status: AutoDMLog['status'];
    dmPreview: string;
  }) => {
    const now = new Date();
    const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const matchedRule = state.autoDMRules.find((r) => r.id === ruleId);

    const newLog: AutoDMLog = {
      id: `log_${Date.now()}`,
      timestamp: timeLabel,
      instagramUser,
      commentText,
      matchedRuleName: matchedRule ? matchedRule.name : '매칭 규칙 없음',
      dmPreview,
      status,
    };

    if (currentUser && activePageId) {
      void createAutoDmLogInFirestore(activePageId, currentUser.uid, newLog);
      if (matchedRule && status === '발송완료') {
        void upsertAutoDmRuleInFirestore(
          activePageId,
          currentUser.uid,
          { ...matchedRule, sentCount: matchedRule.sentCount + 1 },
          false
        );
      }
      return;
    }

    setState((prev) => ({
      ...prev,
      autoDMLogs: [newLog, ...prev.autoDMLogs],
      autoDMRules:
        ruleId && status === '발송완료'
          ? prev.autoDMRules.map((r) =>
              r.id === ruleId ? { ...r, sentCount: r.sentCount + 1 } : r
            )
          : prev.autoDMRules,
    }));
  };

  const handleResetDemo = () => {
    const keepHandle = activePageId || INITIAL_STATE.profile.handle;
    const resetState: MoaLinkState = {
      ...INITIAL_STATE,
      profile: {
        ...INITIAL_STATE.profile,
        handle: keepHandle,
      },
    };
    if (currentUser && activePageId) {
      dirtyPageSaveRef.current = true;
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
    setState(resetState);
  };

  const openPreviewPublicView = () => {
    if (!currentUser) {
      setState((prev) => ({
        ...prev,
        totalVisits: prev.totalVisits + 1,
        dailyStats: prev.dailyStats.map((d, idx) =>
          idx === prev.dailyStats.length - 1 ? { ...d, visits: d.visits + 1 } : d
        ),
      }));
    }
    setIsPreviewPublicView(true);
  };

  const exitExternalPublicRoute = () => {
    window.history.pushState({}, '', '/');
    setRoutePublicHandle(null);
  };

  // Merge live visitor click/visit events with base block counts for Analytics & Display
  const mergedBlocks = useMemo(() => {
    if (!currentUser || !activePageId) return state.blocks;
    return state.blocks.map((b) => ({
      ...b,
      clicks: b.clicks + (liveEventsSummary.clickCountsByBlock[b.id] || 0),
    }));
  }, [state.blocks, currentUser, activePageId, liveEventsSummary.clickCountsByBlock]);

  const mergedTotalVisits = useMemo(() => {
    if (!currentUser || !activePageId) return state.totalVisits;
    return state.totalVisits + liveEventsSummary.extraVisits;
  }, [state.totalVisits, currentUser, activePageId, liveEventsSummary.extraVisits]);

  // ---------------------------------------------------------------------------
  // 1. EXTERNAL SHARED PUBLIC LINK ROUTE (?p=<handle> or /@<handle>)
  // ---------------------------------------------------------------------------
  if (routePublicHandle) {
    if (publicPageLoading) {
      return (
        <div className="min-h-screen bg-[#F4F6FB] flex flex-col items-center justify-center p-6 gap-3 text-[#475569]">
          <Loader2 className="w-6 h-6 animate-spin text-[#4F46E5]" />
          <p className="text-xs font-medium">@{routePublicHandle} 페이지를 불러오는 중입니다...</p>
        </div>
      );
    }

    if (publicPageNotFound || !publicPageData) {
      return (
        <div className="min-h-screen bg-[#F4F6FB] flex items-center justify-center p-6 text-[#141824]">
          <div className="w-full max-w-[400px] bg-white border border-[#E2E8F0] rounded-2xl p-6 text-center space-y-4 shadow-sm">
            <div className="w-11 h-11 rounded-xl bg-[#EEF2FF] text-[#4F46E5] flex items-center justify-center mx-auto">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-bold">링크 페이지를 찾을 수 없습니다</h1>
              <p className="text-xs text-[#64748B] leading-relaxed">
                <span className="font-mono-num font-semibold text-[#141824]">
                  @{routePublicHandle}
                </span>{' '}
                주소로 배포된 페이지가 없거나 아직 공개되지 않았습니다.
              </p>
            </div>
            <button
              type="button"
              onClick={exitExternalPublicRoute}
              className="w-full py-2.5 px-4 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA]"
            >
              드림플러스 링크 스튜디오로 이동
            </button>
          </div>
        </div>
      );
    }

    const isOwnerViewing = Boolean(currentUser && currentUser.uid === publicPageData.ownerId);

    return (
      <div className="min-h-screen flex flex-col bg-[#EEF2FF]">
        {isOwnerViewing && (
          <div className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#E2E8F0] px-4 py-2.5 flex items-center justify-between gap-4">
            <div className="text-xs text-[#4F46E5] font-semibold font-mono-num truncate">
              공개 URL · ?p={publicPageData.profile.handle}
            </div>
            <button
              type="button"
              onClick={exitExternalPublicRoute}
              className="px-3 py-1.5 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>관리자 대시보드로 돌아가기</span>
            </button>
          </div>
        )}

        <div className="flex-1 flex justify-center sm:py-8 sm:px-4">
          <div className="w-full sm:max-w-[560px] lg:max-w-[600px] min-h-full sm:min-h-0 sm:rounded-3xl sm:border sm:border-black/10 sm:shadow-xl overflow-hidden">
            <MobileProfileView
              profile={publicPageData.profile}
              blocks={publicPageData.blocks}
              onBlockClick={handleBlockClick}
              onSubmitOrder={handleSubmitOrder}
              onSubmitInquiry={handleSubmitInquiry}
              isPublicFullPage
            />
          </div>
        </div>
      </div>
    );
  }

  const pendingInquiryCount = state.records.filter(
    (r) => r.type === 'inquiry-form' && r.status === '답변대기'
  ).length;

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeTab) || NAV_ITEMS[0];
  const showSplitPreview = activeTab === 'blocks' || activeTab === 'design';
  const isLivePublished = Boolean(currentUser && activePageId && isValidHandleSlug(activePageId));

  // ---------------------------------------------------------------------------
  // 2. IN-STUDIO FULL-PAGE VISITOR PREVIEW
  // ---------------------------------------------------------------------------
  if (isPreviewPublicView) {
    return (
      <div className="min-h-screen flex flex-col bg-[#EEF2FF]">
        <div className="sticky top-0 z-40 bg-white/90 backdrop-blur-sm border-b border-[#E2E8F0] px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="text-xs text-[#4F46E5] font-semibold font-mono-num truncate">
            {isLivePublished
              ? `${window.location.origin}/?p=${state.profile.handle}`
              : `미리보기 · @${state.profile.handle}`}
          </div>
          <button
            type="button"
            onClick={() => setIsPreviewPublicView(false)}
            className="px-3 py-1.5 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>관리자 대시보드로 돌아가기</span>
          </button>
        </div>

        <div className="flex-1 flex justify-center sm:py-8 sm:px-4">
          <div className="w-full sm:max-w-[560px] lg:max-w-[600px] min-h-full sm:min-h-0 sm:rounded-3xl sm:border sm:border-black/10 sm:shadow-xl overflow-hidden">
            <MobileProfileView
              profile={state.profile}
              blocks={mergedBlocks}
              onBlockClick={handleBlockClick}
              onSubmitOrder={handleSubmitOrder}
              onSubmitInquiry={handleSubmitInquiry}
              isPublicFullPage
            />
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // 3. STUDIO ADMIN DASHBOARD
  // ---------------------------------------------------------------------------
  return (
    <div className="min-h-screen flex bg-[#F4F6FB] text-[#141824]">
      {/* Desktop Sidebar (240px) */}
      <aside className="hidden md:flex md:w-[240px] md:flex-col md:fixed md:inset-y-0 bg-white border-r border-[#E2E8F0] z-30">
        <div className="h-14 px-4 flex items-center gap-2.5 border-b border-[#EEF2F7]">
          <span
            className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#F43F5E] flex items-center justify-center shrink-0 shadow-xs"
            aria-hidden="true"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path
                d="M10 13a5 5 0 0 0 7.54.54l2.22-2.22a5 5 0 0 0-7.07-7.07l-1.27 1.26"
                stroke="#FFFFFF"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M14 11a5 5 0 0 0-7.54-.54L4.24 12.68a5 5 0 0 0 7.07 7.07l1.26-1.26"
                stroke="#FFFFFF"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M18.5 16v5M16 18.5h5"
                stroke="#FDE047"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="text-[14px] font-bold tracking-tight text-[#141824] whitespace-nowrap">
            드림플러스 링크 스튜디오
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const IconComp = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full px-3 py-2.5 rounded-lg text-[13px] font-medium flex items-center justify-between transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#4F46E5] text-white shadow-xs'
                    : 'text-[#525E75] hover:text-[#4F46E5] hover:bg-[#EEF2FF]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <IconComp className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'commerce' && pendingInquiryCount > 0 && (
                  <span
                    className={`text-[11px] font-mono-num ${
                      active ? 'text-white/90' : 'text-[#F43F5E] font-bold'
                    }`}
                  >
                    {pendingInquiryCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EEF2F7] space-y-3 bg-[#FAFBFD]">
          <div className="flex items-center gap-2.5">
            <img
              src={state.profile.avatarUrl}
              alt={state.profile.displayName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-[#CBD5E1] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[#141824] truncate">
                {state.profile.displayName}
              </div>
              <div className="text-[11px] font-mono-num text-[#64748B] truncate">
                @{state.profile.handle}
              </div>
            </div>
          </div>

          {currentUser ? (
            <div className="space-y-2">
              <div className="px-2.5 py-1.5 rounded-md bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-700 flex items-center justify-between gap-1.5">
                <span className="truncate font-medium">
                  {currentUser.email || 'Google 계정 연동됨'}
                </span>
                {syncStatus === 'syncing' ? (
                  <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                ) : (
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                )}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full py-1.5 px-2.5 text-[11px] text-[#525E75] hover:text-rose-600 border border-[#E2E8F0] rounded-md hover:bg-rose-50 flex items-center justify-center gap-1.5 transition-colors bg-white"
              >
                <LogOut className="w-3 h-3" />
                <span>로그아웃</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={handleGoogleSignIn}
              className="w-full py-2 px-3 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60"
            >
              {authLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogIn className="w-3.5 h-3.5" />
              )}
              <span>Google 로그인 · 배포</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleResetDemo}
            className="w-full py-1.5 px-2.5 text-[11px] text-[#525E75] hover:text-[#4F46E5] border border-[#E2E8F0] rounded-md hover:bg-[#EEF2FF] flex items-center justify-center gap-1.5 transition-colors bg-white"
          >
            <RotateCcw className="w-3 h-3" />
            <span>샘플 데이터 초기화</span>
          </button>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 md:pl-[240px] flex flex-col min-w-0">
        {/* Top Bar Contract */}
        <header className="sticky top-0 z-20 h-14 bg-white/95 backdrop-blur-xs border-b border-[#E2E8F0] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
            <span
              className="md:hidden w-7 h-7 rounded-lg bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#F43F5E] flex items-center justify-center shrink-0 shadow-xs"
              aria-hidden="true"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path
                  d="M10 13a5 5 0 0 0 7.54.54l2.22-2.22a5 5 0 0 0-7.07-7.07l-1.27 1.26"
                  stroke="#FFFFFF"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M14 11a5 5 0 0 0-7.54-.54L4.24 12.68a5 5 0 0 0 7.07 7.07l1.26-1.26"
                  stroke="#FFFFFF"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M18.5 16v5M16 18.5h5"
                  stroke="#FDE047"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </span>
            <span className="text-[#64748B] hidden md:inline whitespace-nowrap font-mono-num">
              @{state.profile.handle}
            </span>
            <span className="text-[#CBD5E1] hidden md:inline">/</span>
            <h1 className="font-bold text-[#141824] truncate text-[13px] sm:text-sm">
              <span className="md:hidden">드림플러스 · </span>
              {activeNavMeta.label}
            </h1>
            {isLivePublished && (
              <span className="hidden lg:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 ml-2">
                <Cloud className="w-3.5 h-3.5" />
                <span>{syncStatus === 'syncing' ? '저장 중...' : '실시간 배포 중'}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!currentUser ? (
              <button
                type="button"
                disabled={authLoading}
                onClick={handleGoogleSignIn}
                className="md:hidden px-2.5 py-1.5 text-[11px] font-semibold bg-[#EEF2FF] text-[#4F46E5] border border-[#C7D2FE] rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>배포</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignOut}
                title="로그아웃"
                className="md:hidden p-1.5 text-[#64748B] hover:text-rose-600 border border-[#E2E8F0] rounded-lg bg-white shrink-0"
                aria-label="로그아웃"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}

            {showSplitPreview && (
              <button
                type="button"
                onClick={() => setShowMobilePreviewModal(true)}
                className="xl:hidden px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold border border-[#CBD5E1] rounded-lg hover:bg-[#EEF2FF] hover:text-[#4F46E5] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden xs:inline sm:inline">미리보기</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowShareModal(true)}
              className="px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold border border-[#CBD5E1] text-[#141824] rounded-lg hover:bg-[#EEF2FF] hover:border-[#4F46E5] hover:text-[#4F46E5] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">공유 · QR</span>
              <span className="sm:hidden">공유</span>
            </button>

            <button
              type="button"
              onClick={openPreviewPublicView}
              className="px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">공개 페이지 보기</span>
              <span className="sm:hidden">보기</span>
            </button>
          </div>
        </header>

        {/* Mobile Bottom/Top Tab Switcher */}
        <nav className="md:hidden bg-white border-b border-[#E2E8F0] px-3 py-2 flex items-center gap-1.5 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`px-3 py-2 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#4F46E5] text-white shadow-xs'
                    : 'text-[#525E75] hover:text-[#4F46E5] bg-[#F8FAFC]'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'commerce' && pendingInquiryCount > 0 && (
                  <span
                    className={`text-[10px] font-mono-num font-bold ${
                      active ? 'text-white/90' : 'text-[#F43F5E]'
                    }`}
                  >
                    {pendingInquiryCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Cloud Publish Prompt Banner (when browsing locally without sign-in) */}
        {authReady && !currentUser && (
          <div className="bg-[#EEF2FF] border-b border-[#DCE3F8] px-4 sm:px-6 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="text-[#312E81]">
              <span className="font-semibold">실시간 URL 배포 안내:</span> Google 계정으로 로그인하면{' '}
              <span className="font-mono-num font-semibold">?p={state.profile.handle}</span> 고유
              모바일 링크가 생성되어 외부 방문자 주문·문의가 실시간으로 저장됩니다.
            </div>
            <button
              type="button"
              disabled={authLoading}
              onClick={handleGoogleSignIn}
              className="px-3 py-1.5 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA] inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Google 로그인으로 내 링크 배포</span>
            </button>
          </div>
        )}

        {authError && (
          <div className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 py-2.5 text-xs text-rose-700 flex items-center justify-between gap-3">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="text-rose-500 hover:text-rose-700"
              aria-label="닫기"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {showSplitPreview ? (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
              {/* Left Editor Column */}
              <div className="xl:col-span-7 min-w-0">
                {activeTab === 'blocks' ? (
                  <BlockEditorPanel
                    blocks={state.blocks}
                    onChangeBlocks={handleBlocksChange}
                  />
                ) : (
                  <ThemeCustomizerPanel
                    profile={state.profile}
                    onChangeProfile={handleProfileChange}
                    isSignedIn={Boolean(currentUser && activePageId)}
                    onChangeHandle={handleChangeHandle}
                  />
                )}
              </div>

              {/* Right Sticky Mobile Live Preview */}
              <aside className="hidden xl:flex xl:col-span-5 justify-center sticky top-20">
                <div className="w-[368px] p-3.5 rounded-2xl bg-[#EAEFFC] border border-[#D8E1FB]">
                  <div className="flex items-center justify-between px-1 mb-2.5 text-xs text-[#475569]">
                    <span className="font-semibold text-[#1E1B4B]">실시간 모바일 미리보기</span>
                    <span className="font-mono-num text-[#4F46E5] truncate max-w-[180px]">
                      /?p={state.profile.handle}
                    </span>
                  </div>

                  {/* Clean Minimal Phone Frame */}
                  <div className="rounded-[34px] border-[8px] border-[#1E293B] bg-[#1E293B] shadow-md overflow-hidden">
                    <div className="h-5 bg-[#1E293B] flex items-center justify-center">
                      <div className="w-14 h-1 rounded-full bg-white/25" />
                    </div>
                    <div className="h-[620px] overflow-y-auto preview-scroll rounded-b-[24px]">
                      <MobileProfileView
                        profile={state.profile}
                        blocks={mergedBlocks}
                        onBlockClick={handleBlockClick}
                        onSubmitOrder={handleSubmitOrder}
                        onSubmitInquiry={handleSubmitInquiry}
                      />
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          ) : activeTab === 'auto-dm' ? (
            <AutoDMPanel
              rules={state.autoDMRules}
              logs={state.autoDMLogs}
              blocks={mergedBlocks}
              onChangeRules={handleRulesChange}
              onSimulateTrigger={handleSimulateAutoDM}
            />
          ) : activeTab === 'commerce' ? (
            <CommerceLeadsPanel
              records={state.records}
              onUpdateStatus={handleUpdateRecordStatus}
            />
          ) : (
            <AnalyticsPanel
              totalVisits={mergedTotalVisits}
              blocks={mergedBlocks}
              records={state.records}
              dailyStats={state.dailyStats}
              trafficSources={state.trafficSources}
            />
          )}
        </main>
      </div>

      {/* Mobile Preview Drawer Modal (for < xl screens) */}
      {showMobilePreviewModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 xl:hidden">
          <div className="w-full max-w-[360px] bg-white rounded-2xl overflow-hidden shadow-xl">
            <div className="px-4 py-3 border-b border-[#ECEAE4] flex items-center justify-between">
              <span className="text-xs font-bold">모바일 미리보기</span>
              <button
                type="button"
                onClick={() => setShowMobilePreviewModal(false)}
                className="p-1 text-[#66645E] hover:text-[#141413]"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="h-[75vh] overflow-y-auto preview-scroll">
              <MobileProfileView
                profile={state.profile}
                blocks={mergedBlocks}
                onBlockClick={handleBlockClick}
                onSubmitOrder={handleSubmitOrder}
                onSubmitInquiry={handleSubmitInquiry}
              />
            </div>
          </div>
        </div>
      )}

      {/* Share & QR Modal */}
      {showShareModal && (
        <ShareModal
          handle={state.profile.handle}
          displayName={state.profile.displayName}
          isLivePublished={isLivePublished}
          onClose={() => setShowShareModal(false)}
          onOpenPublicView={openPreviewPublicView}
          onRequestSignIn={handleGoogleSignIn}
        />
      )}
    </div>
  );
}
