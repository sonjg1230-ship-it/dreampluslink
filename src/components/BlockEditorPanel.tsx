import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Heading,
  Image as ImageIcon,
  Link2,
  Loader2,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  ShoppingBag,
  Trash2,
  Upload,
} from 'lucide-react';
import { compressImageToDataUrl } from '../firebase';
import { fetchLinkPreview, normalizeHttpUrl } from '../services/linkPreviewService';
import { BlockCardSize, BlockType, LinkBlock } from '../types';

interface BlockEditorPanelProps {
  blocks: LinkBlock[];
  onChangeBlocks: (nextBlocks: LinkBlock[]) => void;
}

const BLOCK_TYPE_META: Record<
  BlockType,
  {
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string }>;
    iconBgClass: string;
  }
> = {
  'group-buy': {
    label: '공동구매 마켓',
    description: '마감 타이머·잔여 수량·공구 옵션 주문서',
    icon: ShoppingBag,
    iconBgClass: 'bg-[#FFE4E6] text-[#E11D48]',
  },
  'digital-product': {
    label: '디지털 상품',
    description: '노션 템플릿·전자책·프리셋 즉시 판매',
    icon: FileText,
    iconBgClass: 'bg-[#E0E7FF] text-[#4F46E5]',
  },
  link: {
    label: '일반 링크',
    description: '블로그·뉴스레터·외부 사이트 연결',
    icon: Link2,
    iconBgClass: 'bg-[#E0F2FE] text-[#0284C7]',
  },
  'inquiry-form': {
    label: '문의·신청 폼',
    description: '협찬·컨설팅·구독자 접수를 페이지 내에서 바로',
    icon: MessageSquare,
    iconBgClass: 'bg-[#D1FAE5] text-[#059669]',
  },
  media: {
    label: '동영상·릴스',
    description: '유튜브·인스타 릴스 하이라이트 카드',
    icon: Play,
    iconBgClass: 'bg-[#FEF3C7] text-[#D97706]',
  },
  'section-header': {
    label: '섹션 구분',
    description: '블록 그룹을 나누는 소제목 라인',
    icon: Heading,
    iconBgClass: 'bg-[#EDE9FE] text-[#7C3AED]',
  },
};

const THUMBNAIL_SAMPLES = [
  { label: '디퓨저 상품', url: '/src/assets/images/product_groupbuy_diffuser_1796111513551.jpg' },
  { label: '노션 워크스페이스', url: '/src/assets/images/product_notion_kit_1796111512737.jpg' },
  { label: '카메라 프리셋', url: '/src/assets/images/product_preset_guide_1796111514142.jpg' },
];

const CARD_SIZE_OPTIONS: {
  id: BlockCardSize;
  label: string;
  desc: string;
}[] = [
  { id: 'small', label: '작은카드', desc: '슬림 1줄 리스트형' },
  { id: 'medium', label: '중간카드', desc: '썸네일 + 가로 카드형' },
  { id: 'large', label: '큰카드', desc: '상단 커버 대형 카드형' },
];

function getDefaultCardSize(type: BlockType): BlockCardSize {
  if (type === 'group-buy') return 'large';
  if (type === 'digital-product' || type === 'inquiry-form') return 'medium';
  return 'small';
}

function getCardSizeLabel(size: BlockCardSize): string {
  if (size === 'large') return '큰카드';
  if (size === 'medium') return '중간카드';
  return '작은카드';
}

function CardLayoutWireframe({ size, active }: { size: BlockCardSize; active: boolean }) {
  const stroke = active ? 'bg-[#4F46E5]' : 'bg-[#64748B]';
  const soft = active ? 'bg-[#C7D2FE]' : 'bg-[#E2E8F0]';

  if (size === 'small') {
    return (
      <div className="w-full h-11 rounded-md border border-[#E2E8F0] bg-[#FAFBFD] px-2 flex items-center gap-2">
        <div className={`w-5 h-5 rounded-sm shrink-0 ${soft}`} />
        <div className="flex-1 space-y-1">
          <div className={`h-1.5 w-3/4 rounded-full ${stroke}`} />
          <div className={`h-1 w-1/2 rounded-full ${soft}`} />
        </div>
        <div className={`w-3 h-3 rounded-full shrink-0 ${soft}`} />
      </div>
    );
  }

  if (size === 'medium') {
    return (
      <div className="w-full h-11 rounded-md border border-[#E2E8F0] bg-[#FAFBFD] p-1.5 flex items-center gap-2">
        <div className={`w-8 h-8 rounded-sm shrink-0 ${soft}`} />
        <div className="flex-1 space-y-1">
          <div className={`h-1.5 w-4/5 rounded-full ${stroke}`} />
          <div className={`h-1 w-2/3 rounded-full ${soft}`} />
          <div className={`h-2 w-8 rounded-xs ${stroke} opacity-75`} />
        </div>
      </div>
    );
  }

  return (
    <div className="w-full h-11 rounded-md border border-[#E2E8F0] bg-[#FAFBFD] overflow-hidden flex flex-col">
      <div className={`w-full h-5 ${soft}`} />
      <div className="px-1.5 py-1 flex items-center justify-between gap-1.5">
        <div className={`h-1.5 w-2/3 rounded-full ${stroke}`} />
        <div className={`h-2 w-5 rounded-xs ${stroke} opacity-80`} />
      </div>
    </div>
  );
}

const DEFAULT_LINK_PLACEHOLDERS = new Set([
  'https://youtube.com',
  'https://dreamplus.link',
  'https://dreamplus.link/newsletter',
]);

const DEFAULT_TITLE_PLACEHOLDERS = new Set([
  '새 링크 제목',
  '새 유튜브 / 릴스 콘텐츠',
]);

const DEFAULT_SUBTITLE_PLACEHOLDERS = new Set([
  '간단한 설명을 입력하세요',
  'YouTube · 하이라이트 영상 보기',
]);

export const BlockEditorPanel: React.FC<BlockEditorPanelProps> = ({
  blocks,
  onChangeBlocks,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(blocks[0]?.id || null);
  const [fetchingPreviewIds, setFetchingPreviewIds] = useState<Record<string, boolean>>({});
  const [previewFeedbackById, setPreviewFeedbackById] = useState<
    Record<string, { tone: 'success' | 'error'; message: string }>
  >({});

  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const lastFetchedUrlRef = useRef<Record<string, string>>({});
  const lastAutoThumbRef = useRef<Record<string, string>>({});
  const fileInputRef = useRef<Record<string, HTMLInputElement | null>>({});

  const updateBlock = (id: string, patch: Partial<LinkBlock>) => {
    onChangeBlocks(blocksRef.current.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const handleFetchLinkMetadata = async (
    blockId: string,
    rawUrl: string,
    options?: { force?: boolean; silent?: boolean }
  ) => {
    const normalized = normalizeHttpUrl(rawUrl);
    if (!normalized) {
      if (!options?.silent) {
        setPreviewFeedbackById((prev) => ({
          ...prev,
          [blockId]: {
            tone: 'error',
            message: 'https:// 로 시작하는 웹사이트 주소를 먼저 입력해 주세요.',
          },
        }));
      }
      return;
    }

    lastFetchedUrlRef.current[blockId] = normalized;
    setFetchingPreviewIds((prev) => ({ ...prev, [blockId]: true }));
    if (!options?.silent) {
      setPreviewFeedbackById((prev) => {
        const next = { ...prev };
        delete next[blockId];
        return next;
      });
    }

    try {
      const preview = await fetchLinkPreview(normalized);
      const latestBlock = blocksRef.current.find((b) => b.id === blockId);
      if (!latestBlock) return;

      const patch: Partial<LinkBlock> = {};
      const canReplaceThumb =
        options?.force ||
        !latestBlock.thumbnailUrl ||
        latestBlock.thumbnailUrl === lastAutoThumbRef.current[blockId];

      if (preview.imageUrl && canReplaceThumb) {
        patch.thumbnailUrl = preview.imageUrl;
        lastAutoThumbRef.current[blockId] = preview.imageUrl;
      }

      if (
        preview.title &&
        (!latestBlock.title.trim() || DEFAULT_TITLE_PLACEHOLDERS.has(latestBlock.title.trim()))
      ) {
        patch.title = preview.title;
      }

      if (
        preview.description &&
        (!latestBlock.subtitle?.trim() ||
          DEFAULT_SUBTITLE_PLACEHOLDERS.has(latestBlock.subtitle.trim()))
      ) {
        patch.subtitle = preview.description;
      }

      if (Object.keys(patch).length > 0) {
        updateBlock(blockId, patch);
      }

      if (preview.imageUrl) {
        setPreviewFeedbackById((prev) => ({
          ...prev,
          [blockId]: {
            tone: 'success',
            message: '연결된 사이트의 대표 이미지를 자동으로 불러왔습니다.',
          },
        }));
      } else if (!options?.silent) {
        setPreviewFeedbackById((prev) => ({
          ...prev,
          [blockId]: {
            tone: 'error',
            message: '이 사이트는 대표 이미지(OG)를 제공하지 않아 직접 입력하거나 선택해 주세요.',
          },
        }));
      }
    } catch (err) {
      if (!options?.silent) {
        setPreviewFeedbackById((prev) => ({
          ...prev,
          [blockId]: {
            tone: 'error',
            message:
              err instanceof Error
                ? err.message
                : '사이트 이미지를 불러오지 못했습니다. 직접 이미지 URL을 입력해 주세요.',
          },
        }));
      }
    } finally {
      setFetchingPreviewIds((prev) => ({ ...prev, [blockId]: false }));
    }
  };

  // Auto-fetch website thumbnail & metadata when the user enters or pastes a new URL
  const expandedBlock = blocks.find((b) => b.id === expandedId);
  const expandedLinkUrl =
    expandedBlock && (expandedBlock.type === 'link' || expandedBlock.type === 'media')
      ? expandedBlock.url || ''
      : '';

  useEffect(() => {
    if (!expandedBlock || (expandedBlock.type !== 'link' && expandedBlock.type !== 'media')) {
      return;
    }
    const normalized = normalizeHttpUrl(expandedLinkUrl);
    if (!normalized || DEFAULT_LINK_PLACEHOLDERS.has(normalized)) return;
    if (lastFetchedUrlRef.current[expandedBlock.id] === normalized) return;
    if (expandedBlock.thumbnailUrl && expandedBlock.thumbnailUrl !== lastAutoThumbRef.current[expandedBlock.id]) {
      return;
    }

    const timer = setTimeout(() => {
      void handleFetchLinkMetadata(expandedBlock.id, normalized, { silent: true });
    }, 750);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expandedBlock?.id, expandedBlock?.type, expandedLinkUrl]);

  const handleUploadBlockImage = async (blockId: string, file: File) => {
    try {
      const compressed = await compressImageToDataUrl(file, 1000, 180000);
      updateBlock(blockId, { thumbnailUrl: compressed });
      setPreviewFeedbackById((prev) => ({
        ...prev,
        [blockId]: { tone: 'success', message: '이미지가 업로드되었습니다.' },
      }));
    } catch (err) {
      setPreviewFeedbackById((prev) => ({
        ...prev,
        [blockId]: {
          tone: 'error',
          message: err instanceof Error ? err.message : '이미지 업로드에 실패했습니다.',
        },
      }));
    }
  };

  const handleAddBlock = (type: BlockType) => {
    const id = `blk-${Date.now()}`;
    let newBlock: LinkBlock;
    const defaultSize = getDefaultCardSize(type);

    switch (type) {
      case 'group-buy':
        newBlock = {
          id,
          type,
          cardSize: defaultSize,
          title: '신규 한정 공동구매 상품',
          subtitle: '단독 구성 및 특가 혜택을 입력하세요',
          highlightLabel: '공동구매 진행중',
          thumbnailUrl: THUMBNAIL_SAMPLES[0].url,
          price: 32000,
          originalPrice: 48000,
          stockLeft: 50,
          stockTotal: 100,
          endDate: '2026-12-10T23:59:00',
          options: ['기본 옵션', '세트 구성'],
          buttonText: '공구가로 참여하기',
          enabled: true,
          clicks: 0,
        };
        break;
      case 'digital-product':
        newBlock = {
          id,
          type,
          cardSize: defaultSize,
          title: '새 디지털 템플릿 / 가이드북',
          subtitle: '결제 즉시 이메일로 다운로드 링크가 전송됩니다',
          highlightLabel: '디지털 파일',
          thumbnailUrl: THUMBNAIL_SAMPLES[1].url,
          price: 15000,
          originalPrice: 20000,
          options: ['개인용 라이선스'],
          buttonText: '구매하기',
          enabled: true,
          clicks: 0,
        };
        break;
      case 'inquiry-form':
        newBlock = {
          id,
          type,
          cardSize: defaultSize,
          title: '협업 · 1:1 문의 접수',
          subtitle: '성함과 연락처를 남겨주시면 빠르게 회신드립니다.',
          formTopicOptions: ['브랜드 협찬', '공동구매 제안', '기타 문의'],
          buttonText: '문의 접수하기',
          enabled: true,
          clicks: 0,
        };
        break;
      case 'media':
        newBlock = {
          id,
          type,
          cardSize: defaultSize,
          title: '새 유튜브 / 릴스 콘텐츠',
          subtitle: 'YouTube · 하이라이트 영상 보기',
          url: '',
          thumbnailUrl: '',
          buttonText: '영상 보러가기',
          enabled: true,
          clicks: 0,
        };
        break;
      case 'section-header':
        newBlock = {
          id,
          type,
          title: '새 섹션 제목',
          enabled: true,
          clicks: 0,
        };
        break;
      default:
        newBlock = {
          id,
          type: 'link',
          cardSize: defaultSize,
          title: '새 링크 제목',
          subtitle: '간단한 설명을 입력하세요',
          url: '',
          thumbnailUrl: '',
          buttonText: '바로가기',
          enabled: true,
          clicks: 0,
        };
    }

    onChangeBlocks([newBlock, ...blocks]);
    setExpandedId(id);
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const copy = [...blocks];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    onChangeBlocks(copy);
  };

  const duplicateBlock = (index: number) => {
    const source = blocks[index];
    const copyBlock: LinkBlock = {
      ...source,
      id: `blk-${Date.now()}`,
      title: `${source.title} (사본)`,
      clicks: 0,
    };
    const next = [...blocks];
    next.splice(index + 1, 0, copyBlock);
    onChangeBlocks(next);
    setExpandedId(copyBlock.id);
  };

  const deleteBlock = (id: string) => {
    onChangeBlocks(blocks.filter((b) => b.id !== id));
    if (expandedId === id) setExpandedId(null);
  };

  return (
    <div className="space-y-6">
      {/* Add Block Bar */}
      <section className="bg-white border border-[#E5E3DD] rounded-xl p-5">
        <div className="flex items-center justify-between gap-4 mb-3.5">
          <div>
            <h2 className="text-sm font-bold text-[#141413]">새 블록 추가</h2>
            <p className="text-xs text-[#66645E] mt-0.5">
              인포크링크의 공동구매·미디어 카드와 리틀리의 디지털 판매·문의 폼을 자유롭게 조합하세요.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {(Object.keys(BLOCK_TYPE_META) as BlockType[]).map((type) => {
            const meta = BLOCK_TYPE_META[type];
            const IconComp = meta.icon;
            return (
              <button
                key={type}
                type="button"
                onClick={() => handleAddBlock(type)}
                className="group text-left p-3 border border-[#E2E8F0] rounded-lg hover:border-[#4F46E5] hover:bg-[#F5F7FF] transition-colors flex items-start gap-2.5"
              >
                <div
                  className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${meta.iconBgClass}`}
                >
                  <IconComp className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#141824] flex items-center gap-1">
                    <span className="truncate">{meta.label}</span>
                    <Plus className="w-3 h-3 text-[#4F46E5] opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                  </div>
                  <p className="text-[11px] text-[#64748B] line-clamp-1 mt-0.5">
                    {meta.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Blocks Stack */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-bold text-[#141413]">
            배치된 블록 ({blocks.length})
          </h2>
          <span className="text-xs text-[#66645E] tabular-nums">
            활성 {blocks.filter((b) => b.enabled).length}개 · 비활성 {blocks.filter((b) => !b.enabled).length}개
          </span>
        </div>

        {blocks.length === 0 ? (
          <div className="bg-white border border-[#E5E3DD] rounded-xl p-10 text-center space-y-3">
            <p className="text-sm font-semibold text-[#141413]">아직 등록된 블록이 없습니다</p>
            <p className="text-xs text-[#66645E]">
              상단의 블록 추가 버튼에서 공동구매, 디지털 상품 또는 링크를 추가해 보세요.
            </p>
            <button
              type="button"
              onClick={() => handleAddBlock('link')}
              className="px-4 py-2 text-xs font-semibold bg-[#141413] text-white rounded-lg"
            >
              첫 번째 링크 추가하기
            </button>
          </div>
        ) : (
          blocks.map((block, index) => {
            const meta = BLOCK_TYPE_META[block.type];
            const IconComp = meta.icon;
            const isExpanded = expandedId === block.id;

            return (
              <div
                key={block.id}
                className={`bg-white border rounded-xl transition-colors ${
                  block.enabled ? 'border-[#E5E3DD]' : 'border-[#ECEAE4] opacity-75'
                }`}
              >
                {/* Row Header */}
                <div className="px-4 py-3.5 flex items-center gap-3">
                  {/* Reorder Controls */}
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => moveBlock(index, -1)}
                      className="p-0.5 text-[#66645E] hover:text-[#141413] disabled:opacity-25"
                      aria-label="위로 이동"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={index === blocks.length - 1}
                      onClick={() => moveBlock(index, 1)}
                      className="p-0.5 text-[#66645E] hover:text-[#141413] disabled:opacity-25"
                      aria-label="아래로 이동"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${meta.iconBgClass}`}
                  >
                    <IconComp className="w-4 h-4" />
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : block.id)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="text-[13px] font-semibold text-[#141824] truncate">
                      {block.title || '(제목 없음)'}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-[#64748B] mt-0.5 flex-wrap">
                      <span>{meta.label}</span>
                      {block.type !== 'section-header' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#4F46E5]">
                            {getCardSizeLabel(block.cardSize || getDefaultCardSize(block.type))}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">클릭 {block.clicks.toLocaleString('ko-KR')}회</span>
                        </>
                      )}
                      {block.price !== undefined && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums font-medium text-[#141824]">
                            {block.price.toLocaleString('ko-KR')}원
                          </span>
                        </>
                      )}
                    </div>
                  </button>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={block.enabled}
                      aria-label={`${block.title} 노출 토글`}
                      onClick={() => updateBlock(block.id, { enabled: !block.enabled })}
                      className={`w-9 h-5 rounded-full transition-colors p-0.5 ${
                        block.enabled ? 'bg-[#4F46E5]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          block.enabled ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => duplicateBlock(index)}
                      className="p-1.5 text-[#66645E] hover:text-[#141413] rounded-md hover:bg-[#F4F3EF]"
                      title="복제"
                      aria-label="블록 복제"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteBlock(block.id)}
                      className="p-1.5 text-[#66645E] hover:text-red-600 rounded-md hover:bg-red-50"
                      title="삭제"
                      aria-label="블록 삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : block.id)}
                      className="p-1.5 text-[#66645E] hover:text-[#141413]"
                      aria-label="상세 편집"
                    >
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Expanded Inline Form */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 border-t border-[#ECEAE4] space-y-3.5 bg-[#FCFBF9] rounded-b-xl">
                    {block.type !== 'section-header' && (
                      <div>
                        <label className="block text-[11px] font-semibold text-[#66645E] mb-1.5">
                          카드 레이아웃 (작은카드 · 중간카드 · 큰카드)
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                          {CARD_SIZE_OPTIONS.map((opt) => {
                            const currentSize = block.cardSize || getDefaultCardSize(block.type);
                            const active = currentSize === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => updateBlock(block.id, { cardSize: opt.id })}
                                className={`p-2 rounded-lg border text-left transition-colors space-y-1.5 ${
                                  active
                                    ? 'border-[#4F46E5] bg-[#EEF2FF]/70'
                                    : 'border-[#DCDAD4] bg-white hover:border-[#A5B4FC]'
                                }`}
                              >
                                <CardLayoutWireframe size={opt.id} active={active} />
                                <div>
                                  <div
                                    className={`text-[11px] font-bold ${
                                      active ? 'text-[#4F46E5]' : 'text-[#141824]'
                                    }`}
                                  >
                                    {opt.label}
                                  </div>
                                  <div className="text-[10px] text-[#64748B] truncate">
                                    {opt.desc}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className={block.type === 'section-header' ? 'sm:col-span-2' : ''}>
                        <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                          제목
                        </label>
                        <input
                          type="text"
                          value={block.title}
                          onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                          className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                        />
                      </div>

                      {block.type !== 'section-header' && (
                        <div>
                          <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                            부제목 / 안내 문구
                          </label>
                          <input
                            type="text"
                            value={block.subtitle || ''}
                            onChange={(e) => updateBlock(block.id, { subtitle: e.target.value })}
                            className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                          />
                        </div>
                      )}
                    </div>

                    {(block.type === 'link' || block.type === 'media') && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                              연결 URL (입력 시 사이트 이미지 자동 추출)
                            </label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="url"
                                placeholder="https://youtube.com/... 또는 사이트 주소"
                                value={block.url || ''}
                                onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                              />
                              <button
                                type="button"
                                disabled={Boolean(fetchingPreviewIds[block.id])}
                                onClick={() =>
                                  void handleFetchLinkMetadata(block.id, block.url || '', {
                                    force: true,
                                  })
                                }
                                title="연결된 사이트에서 대표 이미지와 제목 불러오기"
                                className="px-2.5 py-2 text-[11px] font-semibold border border-[#C7D2FE] bg-[#EEF2FF] text-[#4F46E5] rounded-lg hover:bg-[#E0E7FF] transition-colors inline-flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-60"
                              >
                                {fetchingPreviewIds[block.id] ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <RefreshCw className="w-3.5 h-3.5" />
                                )}
                                <span>이미지 불러오기</span>
                              </button>
                            </div>
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                              버튼/유형 라벨
                            </label>
                            <input
                              type="text"
                              value={block.buttonText || ''}
                              onChange={(e) => updateBlock(block.id, { buttonText: e.target.value })}
                              className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                            />
                          </div>
                        </div>

                        {previewFeedbackById[block.id] && (
                          <p
                            className={`text-[11px] ${
                              previewFeedbackById[block.id].tone === 'success'
                                ? 'text-emerald-700'
                                : 'text-rose-600'
                            }`}
                          >
                            {previewFeedbackById[block.id].message}
                          </p>
                        )}

                        <div className="space-y-2">
                          <label className="block text-[11px] font-semibold text-[#66645E]">
                            카드 썸네일 이미지 (작은·중간·큰카드 공통 적용)
                          </label>
                          <div className="flex items-center gap-2">
                            <div className="w-10 h-10 rounded-lg border border-[#DCDAD4] bg-white overflow-hidden flex items-center justify-center shrink-0">
                              {block.thumbnailUrl &&
                              /^(\/|https?:\/\/|data:image\/(png|jpe?g|webp|gif);base64,)/i.test(
                                block.thumbnailUrl.trim()
                              ) ? (
                                <img
                                  src={block.thumbnailUrl.trim()}
                                  alt={block.title || '썸네일'}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <ImageIcon className="w-4 h-4 text-[#94A3B8]" />
                              )}
                            </div>
                            <input
                              type="url"
                              placeholder="이미지 URL 직접 입력 (자동 추출 또는 붙여넣기)"
                              value={block.thumbnailUrl || ''}
                              onChange={(e) =>
                                updateBlock(block.id, { thumbnailUrl: e.target.value })
                              }
                              className="flex-1 min-w-0 px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                            />
                            <input
                              ref={(el) => {
                                fileInputRef.current[block.id] = el;
                              }}
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void handleUploadBlockImage(block.id, file);
                                e.target.value = '';
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => fileInputRef.current[block.id]?.click()}
                              className="px-2.5 py-2 text-[11px] font-medium border border-[#DCDAD4] bg-white text-[#141413] rounded-lg hover:bg-[#F4F3EF] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              <span>업로드</span>
                            </button>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateBlock(block.id, { thumbnailUrl: '' })}
                              className={`px-2.5 py-1.5 text-[11px] font-medium border rounded-lg transition-colors ${
                                !block.thumbnailUrl
                                  ? 'border-[#141413] bg-[#141413] text-white'
                                  : 'border-[#DCDAD4] bg-white text-[#66645E] hover:text-[#141413]'
                              }`}
                            >
                              아이콘만
                            </button>
                            {THUMBNAIL_SAMPLES.map((sample) => (
                              <button
                                key={sample.url}
                                type="button"
                                onClick={() =>
                                  updateBlock(block.id, { thumbnailUrl: sample.url })
                                }
                                className={`px-2.5 py-1.5 text-[11px] font-medium border rounded-lg transition-colors whitespace-nowrap ${
                                  block.thumbnailUrl === sample.url
                                    ? 'border-[#141413] bg-[#141413] text-white'
                                    : 'border-[#DCDAD4] bg-white text-[#66645E] hover:text-[#141413]'
                                }`}
                              >
                                {sample.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    )}

                    {(block.type === 'group-buy' || block.type === 'digital-product') && (
                      <>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                              판매가 (원)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={100}
                              value={block.price ?? 0}
                              onChange={(e) =>
                                updateBlock(block.id, { price: Number(e.target.value) || 0 })
                              }
                              className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                              정가 (원)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step={100}
                              value={block.originalPrice ?? 0}
                              onChange={(e) =>
                                updateBlock(block.id, {
                                  originalPrice: Number(e.target.value) || 0,
                                })
                              }
                              className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                              강조 텍스트
                            </label>
                            <input
                              type="text"
                              value={block.highlightLabel || ''}
                              onChange={(e) =>
                                updateBlock(block.id, { highlightLabel: e.target.value })
                              }
                              className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                              버튼 문구
                            </label>
                            <input
                              type="text"
                              value={block.buttonText || ''}
                              onChange={(e) => updateBlock(block.id, { buttonText: e.target.value })}
                              className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413]"
                            />
                          </div>
                        </div>

                        {block.type === 'group-buy' && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                                남은 수량
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={block.stockLeft ?? 0}
                                onChange={(e) =>
                                  updateBlock(block.id, { stockLeft: Number(e.target.value) || 0 })
                                }
                                className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                                총 준비 수량
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={block.stockTotal ?? 100}
                                onChange={(e) =>
                                  updateBlock(block.id, {
                                    stockTotal: Math.max(1, Number(e.target.value) || 1),
                                  })
                                }
                                className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                                마감 일시
                              </label>
                              <input
                                type="datetime-local"
                                value={(block.endDate || '').slice(0, 16)}
                                onChange={(e) => updateBlock(block.id, { endDate: e.target.value })}
                                className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white"
                              />
                            </div>
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                              옵션 (쉼표로 구분)
                            </label>
                            <input
                              type="text"
                              value={(block.options || []).join(', ')}
                              onChange={(e) =>
                                updateBlock(block.id, {
                                  options: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                              className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                              대표 이미지 선택
                            </label>
                            <div className="flex items-center gap-1.5">
                              {THUMBNAIL_SAMPLES.map((sample) => (
                                <button
                                  key={sample.url}
                                  type="button"
                                  onClick={() =>
                                    updateBlock(block.id, { thumbnailUrl: sample.url })
                                  }
                                  className={`px-2.5 py-2 text-[11px] font-medium border rounded-lg transition-colors whitespace-nowrap ${
                                    block.thumbnailUrl === sample.url
                                      ? 'border-[#141413] bg-[#141413] text-white'
                                      : 'border-[#DCDAD4] bg-white text-[#66645E] hover:text-[#141413]'
                                  }`}
                                >
                                  {sample.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {block.type === 'inquiry-form' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                            문의 유형 선택지 (쉼표로 구분)
                          </label>
                          <input
                            type="text"
                            value={(block.formTopicOptions || []).join(', ')}
                            onChange={(e) =>
                              updateBlock(block.id, {
                                formTopicOptions: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                            제출 버튼 문구
                          </label>
                          <input
                            type="text"
                            value={block.buttonText || ''}
                            onChange={(e) => updateBlock(block.id, { buttonText: e.target.value })}
                            className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};
