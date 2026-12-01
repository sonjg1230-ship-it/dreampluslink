import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  Contact,
  ExternalLink,
  Instagram,
  Link2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  ShoppingBag,
  Send,
  X,
  FileText,
  Globe,
  Youtube,
} from 'lucide-react';
import { THEME_PRESETS } from '../data/initialState';
import { sanitizeSafeExternalUrl } from '../firebase';
import { getInstantThumbnailFallback } from '../services/linkPreviewService';
import { AvatarShapeStyle, BlockCardSize, LinkBlock, ProfileConfig } from '../types';
import { HeaderMediaRenderer } from './HeaderMediaRenderer';

interface MobileProfileViewProps {
  profile: ProfileConfig;
  blocks: LinkBlock[];
  onBlockClick: (blockId: string) => void;
  onSubmitOrder: (payload: {
    block: LinkBlock;
    customerName: string;
    contact: string;
    selectedOption: string;
  }) => void | Promise<void>;
  onSubmitInquiry: (payload: {
    block: LinkBlock;
    customerName: string;
    contact: string;
    topic: string;
    message: string;
  }) => void | Promise<void>;
  isPublicFullPage?: boolean;
}

function getButtonRadiusClass(style: ProfileConfig['buttonStyle']): string {
  if (style === 'sharp') return 'rounded-sm';
  if (style === 'rounded') return 'rounded-2xl';
  return 'rounded-lg';
}

function getAvatarShapeClass(shape: AvatarShapeStyle): { frame: string; size: string } {
  switch (shape) {
    case 'squircle':
      return { frame: 'rounded-2xl', size: 'w-20 h-20' };
    case 'arch':
      return { frame: 'rounded-t-full rounded-b-lg', size: 'w-20 h-24' };
    case 'portrait':
      return { frame: 'rounded-xl', size: 'w-20 h-26' };
    case 'none':
      return { frame: 'hidden', size: 'hidden' };
    default:
      return { frame: 'rounded-full', size: 'w-20 h-20' };
  }
}

function formatPrice(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`;
}

function getRemainingLabel(endDate?: string): string {
  if (!endDate) return '한정 기간 진행';
  const target = new Date(endDate).getTime();
  if (Number.isNaN(target)) return endDate;
  const diff = target - Date.now();
  if (diff <= 0) return '마감 임박';
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return `${days}일 ${hours}시간 남음`;
  return `${hours}시간 남음`;
}

function isSafeImageSrc(src?: string): string {
  const trimmed = (src || '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('/') ||
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(png|jpe?g|webp|gif);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return '';
}

const SafeImage: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  fallbackIcon?: React.ReactNode;
  isDark: boolean;
}> = ({ src, alt, className = '', fallbackIcon, isDark }) => {
  const [errored, setErrored] = useState(false);
  const safeSrc = isSafeImageSrc(src);

  useEffect(() => {
    setErrored(false);
  }, [safeSrc]);

  if (!safeSrc || errored) {
    return (
      <div
        className={`flex items-center justify-center ${
          isDark ? 'bg-[#262930] text-[#9CA3AF]' : 'bg-[#ECEAE4] text-[#6B6860]'
        } ${className}`}
      >
        {fallbackIcon || <ShoppingBag className="w-6 h-6 opacity-60" />}
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={alt}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={className}
    />
  );
};

export const MobileProfileView: React.FC<MobileProfileViewProps> = ({
  profile,
  blocks,
  onBlockClick,
  onSubmitOrder,
  onSubmitInquiry,
  isPublicFullPage = false,
}) => {
  const theme = THEME_PRESETS[profile.theme] || THEME_PRESETS['editorial-light'];
  const radiusClass = getButtonRadiusClass(profile.buttonStyle);
  const showAvatar = profile.avatarShape !== 'none';
  const avatarShape = getAvatarShapeClass(profile.avatarShape || 'circle');
  const visibleBlocks = blocks.filter((b) => b.enabled);

  const [checkoutBlock, setCheckoutBlock] = useState<LinkBlock | null>(null);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [buyerName, setBuyerName] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [orderCompletedId, setOrderCompletedId] = useState<string | null>(null);
  const [orderSubmitting, setOrderSubmitting] = useState(false);

  // Inquiry state per block ID
  const [inquiryState, setInquiryState] = useState<
    Record<string, { name: string; contact: string; topic: string; message: string; submitted: boolean }>
  >({});
  const [expandedSmallInquiryIds, setExpandedSmallInquiryIds] = useState<Record<string, boolean>>(
    {}
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2600);
  };

  const handleDownloadVCard = () => {
    const card = profile.businessCard;
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${profile.displayName}`,
      card?.company ? `ORG:${card.company}` : '',
      card?.role ? `TITLE:${card.role}` : '',
      card?.phone ? `TEL;TYPE=CELL:${card.phone}` : '',
      card?.email ? `EMAIL:${card.email}` : '',
      card?.location ? `ADR;TYPE=WORK:;;${card.location};;;;` : '',
      `URL:${typeof window !== 'undefined' ? `${window.location.origin}/?p=${encodeURIComponent(profile.handle)}` : `https://dreamplus.link/@${profile.handle}`}`,
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([vcf], { type: 'text/vcard;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${profile.handle || 'contact'}.vcf`;
    link.click();
    URL.revokeObjectURL(url);
    showToast('명함 연락처(.vcf) 파일이 저장되었습니다.');
  };

  const openCheckout = (block: LinkBlock) => {
    onBlockClick(block.id);
    setCheckoutBlock(block);
    setSelectedOption(block.options?.[0] || '기본 구성');
    setBuyerName('');
    setBuyerContact('');
    setOrderCompletedId(null);
  };

  const [lastSubmitAt, setLastSubmitAt] = useState(0);

  const handleConfirmOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    if (now - lastSubmitAt < 3000) {
      showToast('잠시 후 다시 시도해 주세요.');
      return;
    }
    if (!checkoutBlock || !buyerName.trim() || !buyerContact.trim() || orderSubmitting) return;
    setOrderSubmitting(true);
    try {
      await onSubmitOrder({
        block: checkoutBlock,
        customerName: buyerName.trim(),
        contact: buyerContact.trim(),
        selectedOption,
      });
      setLastSubmitAt(Date.now());
      setOrderCompletedId(checkoutBlock.id);
      showToast('주문이 접수되어 대시보드에 기록되었습니다.');
    } catch {
      showToast('주문 저장 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setOrderSubmitting(false);
    }
  };

  const getInquiryData = (block: LinkBlock) => {
    return (
      inquiryState[block.id] || {
        name: '',
        contact: '',
        topic: block.formTopicOptions?.[0] || '일반 문의',
        message: '',
        submitted: false,
      }
    );
  };

  const updateInquiryField = (
    block: LinkBlock,
    field: 'name' | 'contact' | 'topic' | 'message',
    value: string
  ) => {
    const current = getInquiryData(block);
    setInquiryState({
      ...inquiryState,
      [block.id]: { ...current, [field]: value, submitted: false },
    });
  };

  const handleInquirySubmit = async (e: React.FormEvent, block: LinkBlock) => {
    e.preventDefault();
    const now = Date.now();
    if (now - lastSubmitAt < 3000) {
      showToast('잠시 후 다시 시도해 주세요.');
      return;
    }
    const current = getInquiryData(block);
    if (!current.name.trim() || !current.contact.trim() || !current.message.trim()) return;
    onBlockClick(block.id);
    try {
      await onSubmitInquiry({
        block,
        customerName: current.name.trim(),
        contact: current.contact.trim(),
        topic: current.topic,
        message: current.message.trim(),
      });
      setLastSubmitAt(Date.now());
      setInquiryState({
        ...inquiryState,
        [block.id]: {
          name: '',
          contact: '',
          topic: block.formTopicOptions?.[0] || '일반 문의',
          message: '',
          submitted: true,
        },
      });
      showToast('문의가 정상적으로 접수되었습니다.');
    } catch {
      showToast('문의 접수 중 오류가 발생했습니다. 다시 시도해 주세요.');
    }
  };

  const handleLinkClick = (block: LinkBlock) => {
    onBlockClick(block.id);
    showToast(`"${block.title}" 클릭이 기록되었습니다.`);
  };

  const activeSocials = [
    { key: 'instagram', label: 'Instagram', url: sanitizeSafeExternalUrl(profile.snsLinks.instagram), icon: Instagram },
    { key: 'youtube', label: 'YouTube', url: sanitizeSafeExternalUrl(profile.snsLinks.youtube), icon: Youtube },
    { key: 'blog', label: 'Blog', url: sanitizeSafeExternalUrl(profile.snsLinks.blog), icon: Globe },
    { key: 'kakao', label: 'KakaoTalk', url: sanitizeSafeExternalUrl(profile.snsLinks.kakao), icon: MessageCircle },
    { key: 'tiktok', label: 'TikTok', url: sanitizeSafeExternalUrl(profile.snsLinks.tiktok), icon: Play },
  ].filter((item) => item.url.length > 0);

  const hasCoverMedia = profile.headerMediaType && profile.headerMediaType !== 'none';

  const renderSocialRow = (align: 'center' | 'left' = 'center', overDark = false) => {
    if (activeSocials.length === 0) return null;
    return (
      <div
        className={`flex items-center gap-2 mt-3 ${
          align === 'center' ? 'justify-center' : 'justify-start'
        }`}
      >
        {activeSocials.map((soc) => {
          const IconComp = soc.icon;
          return (
            <a
              key={soc.key}
              href={soc.url}
              target="_blank"
              rel="noopener noreferrer"
              title={soc.label}
              onClick={() => showToast(`${soc.label} 채널로 이동합니다.`)}
              className={`w-8 h-8 flex items-center justify-center border rounded-lg hover:opacity-80 transition-opacity ${
                overDark
                  ? 'border-white/25 bg-black/30 text-white backdrop-blur-xs'
                  : `${theme.cardBorderClass} ${theme.cardBgClass}`
              }`}
            >
              <IconComp className="w-3.5 h-3.5" />
            </a>
          );
        })}
      </div>
    );
  };

  const renderHeader = () => {
    const layout = profile.headerLayout || 'classic-center';

    if (layout === 'business-card') {
      const card = profile.businessCard;
      return (
        <header
          className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} overflow-hidden`}
        >
          {hasCoverMedia && (
            <div
              className={`w-full overflow-hidden border-b border-black/5 ${
                profile.headerMediaType === 'image' ? 'bg-black/[0.02]' : 'aspect-[9/5]'
              }`}
            >
              <HeaderMediaRenderer
                mediaType={profile.headerMediaType}
                mediaUrl={profile.headerMediaUrl}
                motionPreset={profile.headerMotionPreset}
                fitMode="natural"
                className={profile.headerMediaType === 'image' ? '' : 'w-full h-full'}
              />
            </div>
          )}

          <div className="p-4 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                {(card?.company || card?.role) && (
                  <div
                    className="text-[11px] font-semibold tracking-tight truncate"
                    style={{ color: profile.accentColor }}
                  >
                    {[card?.company, card?.role].filter(Boolean).join(' · ')}
                  </div>
                )}
                <h1 className="text-lg font-bold tracking-tight mt-0.5 truncate">
                  {profile.displayName}
                </h1>
                <p className={`text-[11px] font-mono-num ${theme.textMutedClass}`}>
                  @{profile.handle}
                </p>
              </div>

              {showAvatar && (
                <div
                  className={`${
                    profile.avatarShape === 'circle'
                      ? 'w-14 h-14 rounded-full'
                      : profile.avatarShape === 'squircle'
                      ? 'w-14 h-14 rounded-xl'
                      : profile.avatarShape === 'arch'
                      ? 'w-14 h-16 rounded-t-full rounded-b-md'
                      : 'w-14 h-16 rounded-lg'
                  } overflow-hidden border border-black/10 shrink-0`}
                >
                  <SafeImage
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    isDark={theme.isDark}
                    className="w-full h-full object-cover"
                    fallbackIcon={
                      <span className="text-sm font-semibold">{profile.displayName.slice(0, 1)}</span>
                    }
                  />
                </div>
              )}
            </div>

            {profile.bio && (
              <p className={`text-xs leading-relaxed ${theme.textMutedClass}`}>{profile.bio}</p>
            )}

            {(card?.phone || card?.email || card?.location) && (
              <div
                className={`pt-3 border-t ${theme.cardBorderClass} space-y-1.5 text-xs ${theme.textMutedClass}`}
              >
                {card?.phone && (
                  <a
                    href={`tel:${card.phone}`}
                    className="flex items-center gap-2 hover:opacity-80 tabular-nums"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono-num">{card.phone}</span>
                  </a>
                )}
                {card?.email && (
                  <a
                    href={`mailto:${card.email}`}
                    className="flex items-center gap-2 hover:opacity-80 truncate"
                  >
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono-num truncate">{card.email}</span>
                  </a>
                )}
                {card?.location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{card.location}</span>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="-mt-3">{renderSocialRow('left', false)}</div>
              <button
                type="button"
                onClick={handleDownloadVCard}
                className={`px-3.5 py-2 text-xs font-semibold text-white ${radiusClass} hover:opacity-90 transition-opacity inline-flex items-center gap-1.5 whitespace-nowrap shrink-0`}
                style={{ backgroundColor: profile.accentColor }}
              >
                <Contact className="w-3.5 h-3.5" />
                <span>연락처 저장</span>
              </button>
            </div>
          </div>
        </header>
      );
    }

    if (layout === 'hero-overlay') {
      return (
        <header
          className={`relative w-full overflow-hidden ${radiusClass} border ${theme.cardBorderClass}`}
        >
          <div className={`relative w-full ${isPublicFullPage ? 'h-[268px] sm:h-[310px]' : 'h-[268px]'}`}>
            {hasCoverMedia ? (
              <HeaderMediaRenderer
                mediaType={profile.headerMediaType}
                mediaUrl={profile.headerMediaUrl}
                motionPreset={profile.headerMotionPreset}
                className="absolute inset-0"
              />
            ) : (
              <HeaderMediaRenderer
                mediaType="motion"
                mediaUrl=""
                motionPreset={profile.headerMotionPreset || 'forest-aura'}
                className="absolute inset-0"
              />
            )}
            {/* Measured gradient scrim for WCAG contrast */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15 pointer-events-none" />

            <div className="relative z-10 h-full flex flex-col justify-end p-5 text-white">
              <div className="flex items-end gap-3.5">
                {showAvatar && (
                  <div
                    className={`${
                      profile.avatarShape === 'circle'
                        ? 'w-14 h-14 rounded-full'
                        : profile.avatarShape === 'squircle'
                        ? 'w-14 h-14 rounded-xl'
                        : profile.avatarShape === 'arch'
                        ? 'w-14 h-16 rounded-t-full rounded-b-md'
                        : 'w-14 h-16 rounded-lg'
                    } overflow-hidden border border-white/40 shrink-0 shadow-sm`}
                  >
                    <SafeImage
                      src={profile.avatarUrl}
                      alt={profile.displayName}
                      isDark
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <h1 className="text-lg font-bold tracking-tight leading-snug">
                    {profile.displayName}
                  </h1>
                  <p className="text-xs font-mono-num text-white/80">@{profile.handle}</p>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-white/90 mt-2.5 line-clamp-3">
                {profile.bio}
              </p>
              {renderSocialRow('left', true)}
            </div>
          </div>
        </header>
      );
    }

    if (layout === 'cover-banner') {
      return (
        <header className="flex flex-col items-center text-center">
          <div
            className={`relative w-full ${
              isPublicFullPage ? 'h-36 sm:h-44' : 'h-36'
            } overflow-hidden ${radiusClass} border ${theme.cardBorderClass}`}
          >
            {hasCoverMedia ? (
              <HeaderMediaRenderer
                mediaType={profile.headerMediaType}
                mediaUrl={profile.headerMediaUrl}
                motionPreset={profile.headerMotionPreset}
                className="w-full h-full"
              />
            ) : (
              <HeaderMediaRenderer
                mediaType="motion"
                mediaUrl=""
                motionPreset={profile.headerMotionPreset || 'sunlight-linen'}
                className="w-full h-full"
              />
            )}
          </div>

          {showAvatar ? (
            <div
              className={`relative z-10 -mt-10 ${avatarShape.size} ${avatarShape.frame} overflow-hidden border-[3px] ${
                theme.isDark ? 'border-[#121316]' : 'border-[#FAF9F7]'
              } shadow-sm shrink-0 mb-2.5`}
            >
              <SafeImage
                src={profile.avatarUrl}
                alt={profile.displayName}
                isDark={theme.isDark}
                className="w-full h-full object-cover"
                fallbackIcon={
                  <span className="text-lg font-semibold">{profile.displayName.slice(0, 1)}</span>
                }
              />
            </div>
          ) : (
            <div className="mt-3.5" />
          )}

          <h1 className="text-lg font-bold tracking-tight">{profile.displayName}</h1>
          <p className={`text-xs font-mono-num mt-0.5 ${theme.textMutedClass}`}>
            @{profile.handle}
          </p>
          <p className={`text-[13px] leading-relaxed mt-2 max-w-[340px] ${theme.textMutedClass}`}>
            {profile.bio}
          </p>
          {renderSocialRow('center', false)}
        </header>
      );
    }

    if (layout === 'split-card') {
      return (
        <header
          className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} overflow-hidden`}
        >
          {hasCoverMedia && (
            <div className="h-24 w-full overflow-hidden border-b border-black/5">
              <HeaderMediaRenderer
                mediaType={profile.headerMediaType}
                mediaUrl={profile.headerMediaUrl}
                motionPreset={profile.headerMotionPreset}
                className="w-full h-full"
              />
            </div>
          )}
          <div className="p-4">
            <div className="flex items-start gap-3.5">
              {showAvatar && (
                <div
                  className={`${avatarShape.size} ${avatarShape.frame} overflow-hidden border border-black/10 shrink-0`}
                >
                  <SafeImage
                    src={profile.avatarUrl}
                    alt={profile.displayName}
                    isDark={theme.isDark}
                    className="w-full h-full object-cover"
                    fallbackIcon={
                      <span className="text-lg font-semibold">
                        {profile.displayName.slice(0, 1)}
                      </span>
                    }
                  />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <h1 className="text-base font-bold tracking-tight truncate">
                  {profile.displayName}
                </h1>
                <p className={`text-xs font-mono-num ${theme.textMutedClass}`}>
                  @{profile.handle}
                </p>
                <p className={`text-xs leading-relaxed mt-2 ${theme.textMutedClass}`}>
                  {profile.bio}
                </p>
              </div>
            </div>
            {renderSocialRow('left', false)}
          </div>
        </header>
      );
    }

    // Default: classic-center
    return (
      <header className="flex flex-col items-center text-center pt-1">
        {hasCoverMedia && (
          <div
            className={`w-full h-28 mb-4 overflow-hidden ${radiusClass} border ${theme.cardBorderClass}`}
          >
            <HeaderMediaRenderer
              mediaType={profile.headerMediaType}
              mediaUrl={profile.headerMediaUrl}
              motionPreset={profile.headerMotionPreset}
              className="w-full h-full"
            />
          </div>
        )}
        {showAvatar && (
          <div
            className={`${avatarShape.size} ${avatarShape.frame} overflow-hidden border border-black/10 shrink-0 mb-3.5`}
          >
            <SafeImage
              src={profile.avatarUrl}
              alt={profile.displayName}
              isDark={theme.isDark}
              className="w-full h-full object-cover"
              fallbackIcon={
                <span className="text-lg font-semibold">{profile.displayName.slice(0, 1)}</span>
              }
            />
          </div>
        )}

        <h1 className="text-lg font-bold tracking-tight">{profile.displayName}</h1>
        <p className={`text-xs font-mono-num mt-0.5 ${theme.textMutedClass}`}>
          @{profile.handle}
        </p>
        <p className={`text-[13px] leading-relaxed mt-2.5 max-w-[340px] ${theme.textMutedClass}`}>
          {profile.bio}
        </p>
        {renderSocialRow('center', false)}
      </header>
    );
  };

  return (
    <div
      className={`relative w-full h-full ${theme.bgClass} ${theme.textPrimaryClass} transition-colors duration-200 flex flex-col`}
    >
      {/* Feedback Toast */}
      {toastMessage && (
        <div className="sticky top-3 z-30 mx-auto px-3.5 py-2 rounded-lg bg-[#141413] text-white text-xs font-medium shadow-md flex items-center gap-2 max-w-[90%]">
          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      <div
        className={`w-full mx-auto ${
          isPublicFullPage ? 'max-w-[560px] py-6 px-4 sm:py-9 sm:px-7' : 'px-4 py-6'
        } space-y-5 flex-1`}
      >
        {/* Dynamic Profile Header */}
        {renderHeader()}

        {/* Blocks List */}
        <div className="space-y-3">
          {visibleBlocks.length === 0 ? (
            <div
              className={`p-6 text-center border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass}`}
            >
              <p className={`text-xs ${theme.textMutedClass}`}>활성화된 블록이 없습니다.</p>
            </div>
          ) : (
            visibleBlocks.map((block) => {
              if (block.type === 'section-header') {
                return (
                  <div key={block.id} className="pt-3 pb-0.5 flex items-center gap-3">
                    <span className={`text-xs font-semibold tracking-tight ${theme.textMutedClass}`}>
                      {block.title}
                    </span>
                    <div
                      className={`flex-1 h-px ${
                        theme.isDark ? 'bg-white/10' : 'bg-black/8'
                      }`}
                    />
                  </div>
                );
              }

              const effectiveSize: BlockCardSize =
                block.cardSize ||
                (block.type === 'group-buy'
                  ? 'large'
                  : block.type === 'digital-product' || block.type === 'inquiry-form'
                  ? 'medium'
                  : 'small');

              if (block.type === 'group-buy') {
                const discountPct =
                  block.originalPrice && block.price && block.originalPrice > block.price
                    ? Math.round(((block.originalPrice - block.price) / block.originalPrice) * 100)
                    : 0;
                const stockPct =
                  block.stockTotal && block.stockLeft !== undefined
                    ? Math.max(0, Math.min(100, Math.round((block.stockLeft / block.stockTotal) * 100)))
                    : null;

                if (effectiveSize === 'small') {
                  return (
                    <article
                      key={block.id}
                      className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} px-3.5 py-2.5 flex items-center gap-3`}
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-black/5">
                        <SafeImage
                          src={block.thumbnailUrl}
                          alt={block.title}
                          isDark={theme.isDark}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h2 className="text-[13px] font-bold truncate">{block.title}</h2>
                        <div className="flex items-center gap-1.5 text-[11px] tabular-nums mt-0.5">
                          {discountPct > 0 && (
                            <span className="font-bold" style={{ color: profile.accentColor }}>
                              {discountPct}%
                            </span>
                          )}
                          <span className="font-bold">{formatPrice(block.price || 0)}</span>
                          {block.stockLeft !== undefined && (
                            <span className={theme.textMutedClass}>· 잔여 {block.stockLeft}</span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCheckout(block)}
                        className={`px-3 py-1.5 text-[11px] font-semibold text-white ${radiusClass} hover:opacity-90 transition-opacity whitespace-nowrap shrink-0`}
                        style={{ backgroundColor: profile.accentColor }}
                      >
                        참여하기
                      </button>
                    </article>
                  );
                }

                if (effectiveSize === 'medium') {
                  return (
                    <article
                      key={block.id}
                      className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} p-3.5 flex gap-3.5 items-center`}
                    >
                      <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 border border-black/5">
                        <SafeImage
                          src={block.thumbnailUrl}
                          alt={block.title}
                          isDark={theme.isDark}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className={`text-[10px] font-medium ${theme.textMutedClass} truncate`}>
                          {block.highlightLabel || '공동구매'} · {getRemainingLabel(block.endDate)}
                        </div>
                        <h2 className="text-[13px] font-bold leading-snug mt-0.5 line-clamp-2">
                          {block.title}
                        </h2>
                        <div className="flex items-center justify-between gap-2 mt-2">
                          <div className="flex items-baseline gap-1.5 tabular-nums">
                            {discountPct > 0 && (
                              <span
                                className="text-xs font-bold"
                                style={{ color: profile.accentColor }}
                              >
                                {discountPct}%
                              </span>
                            )}
                            <span className="text-xs font-bold">{formatPrice(block.price || 0)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openCheckout(block)}
                            className={`px-3 py-1.5 text-[11px] font-semibold text-white ${radiusClass} hover:opacity-90 transition-opacity whitespace-nowrap shrink-0`}
                            style={{ backgroundColor: profile.accentColor }}
                          >
                            {block.buttonText || '공구가 참여'}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                }

                return (
                  <article
                    key={block.id}
                    className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} overflow-hidden transition-transform duration-150`}
                  >
                    {block.thumbnailUrl && (
                      <div className="aspect-[16/10] w-full overflow-hidden">
                        <SafeImage
                          src={block.thumbnailUrl}
                          alt={block.title}
                          isDark={theme.isDark}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4 space-y-2.5">
                      <div className={`flex items-center gap-1.5 text-[11px] font-medium ${theme.textMutedClass}`}>
                        <span>{block.highlightLabel || '공동구매 진행중'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <Clock className="w-3 h-3" />
                          {getRemainingLabel(block.endDate)}
                        </span>
                      </div>

                      <div>
                        <h2 className="text-sm font-bold leading-snug">{block.title}</h2>
                        {block.subtitle && (
                          <p className={`text-xs mt-1 leading-relaxed ${theme.textMutedClass}`}>
                            {block.subtitle}
                          </p>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between pt-0.5">
                        <div className="flex items-baseline gap-2 tabular-nums">
                          {discountPct > 0 && (
                            <span
                              className="text-sm font-bold"
                              style={{ color: profile.accentColor }}
                            >
                              {discountPct}%
                            </span>
                          )}
                          <span className="text-base font-bold">
                            {formatPrice(block.price || 0)}
                          </span>
                          {block.originalPrice && block.originalPrice > (block.price || 0) && (
                            <span className={`text-xs line-through ${theme.textMutedClass}`}>
                              {formatPrice(block.originalPrice)}
                            </span>
                          )}
                        </div>
                        {block.stockLeft !== undefined && (
                          <span className={`text-[11px] tabular-nums ${theme.textMutedClass}`}>
                            잔여 {block.stockLeft}개
                          </span>
                        )}
                      </div>

                      {stockPct !== null && (
                        <div
                          className={`w-full h-1.5 rounded-full overflow-hidden ${
                            theme.isDark ? 'bg-white/10' : 'bg-black/8'
                          }`}
                        >
                          <div
                            className="h-full transition-all duration-300"
                            style={{
                              width: `${100 - stockPct}%`,
                              backgroundColor: profile.accentColor,
                            }}
                          />
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => openCheckout(block)}
                        className={`w-full py-2.5 px-4 text-xs font-semibold text-white ${radiusClass} hover:opacity-92 transition-opacity flex items-center justify-center gap-1.5 whitespace-nowrap`}
                        style={{ backgroundColor: profile.accentColor }}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{block.buttonText || '공구가로 참여하기'}</span>
                      </button>
                    </div>
                  </article>
                );
              }

              if (block.type === 'digital-product') {
                if (effectiveSize === 'small') {
                  return (
                    <article
                      key={block.id}
                      className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} px-3.5 py-2.5 flex items-center gap-3`}
                    >
                      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-black/5">
                        <SafeImage
                          src={block.thumbnailUrl}
                          alt={block.title}
                          isDark={theme.isDark}
                          className="w-full h-full object-cover"
                          fallbackIcon={<FileText className="w-4 h-4 opacity-60" />}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-[13px] font-bold truncate">{block.title}</h3>
                        <div className="text-[11px] font-bold tabular-nums mt-0.5">
                          {formatPrice(block.price || 0)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openCheckout(block)}
                        className={`px-3 py-1.5 text-[11px] font-semibold text-white ${radiusClass} hover:opacity-90 transition-opacity whitespace-nowrap shrink-0`}
                        style={{ backgroundColor: profile.accentColor }}
                      >
                        {block.buttonText || '구매'}
                      </button>
                    </article>
                  );
                }

                if (effectiveSize === 'large') {
                  const discountPct =
                    block.originalPrice && block.price && block.originalPrice > block.price
                      ? Math.round(((block.originalPrice - block.price) / block.originalPrice) * 100)
                      : 0;
                  return (
                    <article
                      key={block.id}
                      className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} overflow-hidden`}
                    >
                      {block.thumbnailUrl && (
                        <div className="aspect-[16/10] w-full overflow-hidden">
                          <SafeImage
                            src={block.thumbnailUrl}
                            alt={block.title}
                            isDark={theme.isDark}
                            className="w-full h-full object-cover"
                            fallbackIcon={<FileText className="w-6 h-6 opacity-60" />}
                          />
                        </div>
                      )}
                      <div className="p-4 space-y-2.5">
                        <div className={`text-[11px] font-medium ${theme.textMutedClass}`}>
                          {block.highlightLabel || '디지털 상품'}
                        </div>
                        <div>
                          <h3 className="text-sm font-bold leading-snug">{block.title}</h3>
                          {block.subtitle && (
                            <p className={`text-xs mt-1 leading-relaxed ${theme.textMutedClass}`}>
                              {block.subtitle}
                            </p>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2 tabular-nums">
                          {discountPct > 0 && (
                            <span
                              className="text-sm font-bold"
                              style={{ color: profile.accentColor }}
                            >
                              {discountPct}%
                            </span>
                          )}
                          <span className="text-base font-bold">
                            {formatPrice(block.price || 0)}
                          </span>
                          {block.originalPrice && block.originalPrice > (block.price || 0) && (
                            <span className={`text-xs line-through ${theme.textMutedClass}`}>
                              {formatPrice(block.originalPrice)}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openCheckout(block)}
                          className={`w-full py-2.5 px-4 text-xs font-semibold text-white ${radiusClass} hover:opacity-92 transition-opacity flex items-center justify-center gap-1.5`}
                          style={{ backgroundColor: profile.accentColor }}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>{block.buttonText || '템플릿 구매하기'}</span>
                        </button>
                      </div>
                    </article>
                  );
                }

                return (
                  <article
                    key={block.id}
                    className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} p-3.5 flex gap-3.5 items-center`}
                  >
                    <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 border border-black/5">
                      <SafeImage
                        src={block.thumbnailUrl}
                        alt={block.title}
                        isDark={theme.isDark}
                        className="w-full h-full object-cover"
                        fallbackIcon={<FileText className="w-5 h-5 opacity-60" />}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className={`text-[11px] ${theme.textMutedClass} truncate`}>
                        {block.highlightLabel || '디지털 상품'}
                      </div>
                      <h3 className="text-[13px] font-bold leading-snug mt-0.5 line-clamp-2">
                        {block.title}
                      </h3>
                      <div className="flex items-center justify-between gap-2 mt-2">
                        <span className="text-xs font-bold tabular-nums">
                          {formatPrice(block.price || 0)}
                        </span>
                        <button
                          type="button"
                          onClick={() => openCheckout(block)}
                          className={`px-3 py-1.5 text-[11px] font-semibold text-white ${radiusClass} hover:opacity-90 transition-opacity whitespace-nowrap shrink-0`}
                          style={{ backgroundColor: profile.accentColor }}
                        >
                          {block.buttonText || '구매하기'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              }

              if (block.type === 'media') {
                const safeMediaHref = sanitizeSafeExternalUrl(block.url);
                const hasExternalUrl = safeMediaHref.length > 0;
                const resolvedMediaThumb =
                  block.thumbnailUrl || getInstantThumbnailFallback(block.url);

                if (effectiveSize === 'large') {
                  const largeInner = (
                    <>
                      <div className="relative aspect-[16/9] w-full overflow-hidden">
                        {resolvedMediaThumb ? (
                          <SafeImage
                            src={resolvedMediaThumb}
                            alt={block.title}
                            isDark={theme.isDark}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center"
                            style={{ backgroundColor: profile.accentColor }}
                          >
                            <Play className="w-8 h-8 text-white fill-current" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                          <span
                            className="w-11 h-11 rounded-full flex items-center justify-center text-white shadow-md"
                            style={{ backgroundColor: profile.accentColor }}
                          >
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          </span>
                        </div>
                      </div>
                      <div className="p-4 space-y-2.5">
                        <div>
                          <div className="text-sm font-bold leading-snug">{block.title}</div>
                          {block.subtitle && (
                            <div className={`text-xs mt-1 leading-relaxed ${theme.textMutedClass}`}>
                              {block.subtitle}
                            </div>
                          )}
                        </div>
                        <div
                          className={`w-full py-2 px-3 text-xs font-semibold text-white ${radiusClass} flex items-center justify-center gap-1.5`}
                          style={{ backgroundColor: profile.accentColor }}
                        >
                          <span>{block.buttonText || '영상 보러가기'}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </>
                  );

                  return hasExternalUrl ? (
                    <a
                      key={block.id}
                      href={safeMediaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleLinkClick(block)}
                      className={`block w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} overflow-hidden hover:opacity-92 transition-opacity`}
                    >
                      {largeInner}
                    </a>
                  ) : (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => handleLinkClick(block)}
                      className={`block w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} overflow-hidden hover:opacity-92 transition-opacity`}
                    >
                      {largeInner}
                    </button>
                  );
                }

                if (effectiveSize === 'medium') {
                  const mediumInner = (
                    <>
                      <div className="relative w-20 h-16 rounded-lg overflow-hidden shrink-0 border border-black/5">
                        {resolvedMediaThumb ? (
                          <SafeImage
                            src={resolvedMediaThumb}
                            alt={block.title}
                            isDark={theme.isDark}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div
                            className="w-full h-full flex items-center justify-center text-white"
                            style={{ backgroundColor: profile.accentColor }}
                          >
                            <Play className="w-5 h-5 fill-current" />
                          </div>
                        )}
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                          <Play className="w-4 h-4 text-white fill-current drop-shadow-sm" />
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-[13px] font-bold leading-snug line-clamp-2">
                          {block.title}
                        </div>
                        {block.subtitle && (
                          <div className={`text-[11px] mt-1 truncate ${theme.textMutedClass}`}>
                            {block.subtitle}
                          </div>
                        )}
                      </div>
                      <ExternalLink className={`w-3.5 h-3.5 shrink-0 ${theme.textMutedClass}`} />
                    </>
                  );

                  return hasExternalUrl ? (
                    <a
                      key={block.id}
                      href={safeMediaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleLinkClick(block)}
                      className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} p-3.5 flex items-center gap-3.5 hover:opacity-90 transition-opacity`}
                    >
                      {mediumInner}
                    </a>
                  ) : (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() => handleLinkClick(block)}
                      className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} p-3.5 flex items-center gap-3.5 hover:opacity-90 transition-opacity`}
                    >
                      {mediumInner}
                    </button>
                  );
                }

                const smallContent = (
                  <>
                    {resolvedMediaThumb ? (
                      <div className="relative w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-black/5">
                        <SafeImage
                          src={resolvedMediaThumb}
                          alt={block.title}
                          isDark={theme.isDark}
                          className="w-full h-full object-cover"
                          fallbackIcon={<Play className="w-3.5 h-3.5 opacity-60" />}
                        />
                        <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                          <Play className="w-3 h-3 text-white fill-current" />
                        </div>
                      </div>
                    ) : (
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: profile.accentColor }}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-semibold leading-snug truncate">
                        {block.title}
                      </div>
                      {block.subtitle && (
                        <div className={`text-[11px] mt-0.5 truncate ${theme.textMutedClass}`}>
                          {block.subtitle}
                        </div>
                      )}
                    </div>
                    <ExternalLink className={`w-3.5 h-3.5 shrink-0 ${theme.textMutedClass}`} />
                  </>
                );

                return hasExternalUrl ? (
                  <a
                    key={block.id}
                    href={safeMediaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleLinkClick(block)}
                    className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} px-3.5 py-2.5 flex items-center gap-3 hover:opacity-90 transition-opacity`}
                  >
                    {smallContent}
                  </a>
                ) : (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => handleLinkClick(block)}
                    className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} px-3.5 py-2.5 flex items-center gap-3 hover:opacity-90 transition-opacity`}
                  >
                    {smallContent}
                  </button>
                );
              }

              if (block.type === 'inquiry-form') {
                const form = getInquiryData(block);
                const isSmallOpen = Boolean(expandedSmallInquiryIds[block.id]);

                if (effectiveSize === 'small' && !isSmallOpen) {
                  return (
                    <button
                      key={block.id}
                      type="button"
                      onClick={() =>
                        setExpandedSmallInquiryIds((prev) => ({ ...prev, [block.id]: true }))
                      }
                      className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} px-4 py-3 flex items-center justify-between gap-3 hover:opacity-88 transition-opacity`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 text-white"
                          style={{ backgroundColor: profile.accentColor }}
                        >
                          <Send className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold truncate">{block.title}</div>
                          {block.subtitle && (
                            <div className={`text-[11px] truncate ${theme.textMutedClass}`}>
                              {block.subtitle}
                            </div>
                          )}
                        </div>
                      </div>
                      <ChevronDown className={`w-4 h-4 shrink-0 ${theme.textMutedClass}`} />
                    </button>
                  );
                }

                return (
                  <section
                    key={block.id}
                    className={`border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} ${
                      effectiveSize === 'large' ? 'p-5 space-y-3.5' : 'p-4 space-y-3'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className={effectiveSize === 'large' ? 'text-base font-bold' : 'text-sm font-bold'}>
                          {block.title}
                        </h3>
                        {block.subtitle && (
                          <p className={`text-xs mt-1 leading-relaxed ${theme.textMutedClass}`}>
                            {block.subtitle}
                          </p>
                        )}
                      </div>
                      {effectiveSize === 'small' && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSmallInquiryIds((prev) => ({ ...prev, [block.id]: false }))
                          }
                          className={`p-1 ${theme.textMutedClass} hover:opacity-80 shrink-0`}
                          aria-label="문의 폼 접기"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {form.submitted ? (
                      <div
                        className={`p-3.5 rounded-lg border ${theme.cardBorderClass} ${theme.inputBgClass} text-center space-y-1.5`}
                      >
                        <div className="text-xs font-semibold flex items-center justify-center gap-1.5">
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span>문의가 성공적으로 접수되었습니다</span>
                        </div>
                        <p className={`text-[11px] ${theme.textMutedClass}`}>
                          관리자 대시보드의 커머스·문의 탭에서 바로 확인할 수 있습니다.
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            setInquiryState({
                              ...inquiryState,
                              [block.id]: { ...form, submitted: false },
                            })
                          }
                          className="text-[11px] underline font-medium mt-1"
                        >
                          추가 문의 작성하기
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={(e) => handleInquirySubmit(e, block)} className="space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            placeholder="성함 / 브랜드명"
                            value={form.name}
                            onChange={(e) => updateInquiryField(block, 'name', e.target.value)}
                            className={`w-full px-3 py-2 text-xs border ${theme.cardBorderClass} ${theme.inputBgClass} ${radiusClass} focus:outline-none`}
                          />
                          <input
                            type="text"
                            required
                            placeholder="이메일 또는 연락처"
                            value={form.contact}
                            onChange={(e) => updateInquiryField(block, 'contact', e.target.value)}
                            className={`w-full px-3 py-2 text-xs border ${theme.cardBorderClass} ${theme.inputBgClass} ${radiusClass} focus:outline-none`}
                          />
                        </div>

                        {block.formTopicOptions && block.formTopicOptions.length > 0 && (
                          <select
                            value={form.topic}
                            onChange={(e) => updateInquiryField(block, 'topic', e.target.value)}
                            className={`w-full px-3 py-2 text-xs border ${theme.cardBorderClass} ${theme.inputBgClass} ${radiusClass} focus:outline-none`}
                          >
                            {block.formTopicOptions.map((opt) => (
                              <option key={opt} value={opt} className="text-[#141413] bg-white">
                                {opt}
                              </option>
                            ))}
                          </select>
                        )}

                        <textarea
                          rows={effectiveSize === 'large' ? 3 : 2}
                          required
                          placeholder="문의 내용이나 제안 일정을 간단히 적어주세요"
                          value={form.message}
                          onChange={(e) => updateInquiryField(block, 'message', e.target.value)}
                          className={`w-full px-3 py-2 text-xs border ${theme.cardBorderClass} ${theme.inputBgClass} ${radiusClass} focus:outline-none resize-none`}
                        />

                        <button
                          type="submit"
                          className={`w-full py-2.5 px-4 text-xs font-semibold text-white ${radiusClass} hover:opacity-92 transition-opacity flex items-center justify-center gap-1.5`}
                          style={{ backgroundColor: profile.accentColor }}
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{block.buttonText || '문의 접수하기'}</span>
                        </button>
                      </form>
                    )}
                  </section>
                );
              }

              // Standard link block (small / medium / large)
              const safeHref = sanitizeSafeExternalUrl(block.url);
              const hasExternalUrl = safeHref.length > 0;
              const resolvedLinkThumb =
                block.thumbnailUrl || getInstantThumbnailFallback(block.url);

              if (effectiveSize === 'large') {
                const largeLinkBody = (
                  <>
                    {resolvedLinkThumb ? (
                      <div className="aspect-[16/9] w-full overflow-hidden border-b border-black/5">
                        <SafeImage
                          src={resolvedLinkThumb}
                          alt={block.title}
                          isDark={theme.isDark}
                          className="w-full h-full object-cover"
                          fallbackIcon={<Link2 className="w-6 h-6 opacity-60" />}
                        />
                      </div>
                    ) : (
                      <div
                        className="h-24 w-full flex items-center justify-center"
                        style={{ backgroundColor: profile.accentColor }}
                      >
                        <Link2 className="w-7 h-7 text-white" />
                      </div>
                    )}
                    <div className="p-4 space-y-2.5">
                      <div>
                        <div className="text-sm font-bold leading-snug">{block.title}</div>
                        {block.subtitle && (
                          <div className={`text-xs mt-1 leading-relaxed ${theme.textMutedClass}`}>
                            {block.subtitle}
                          </div>
                        )}
                      </div>
                      <div
                        className={`w-full py-2 px-3 text-xs font-semibold text-white ${radiusClass} flex items-center justify-center gap-1.5`}
                        style={{ backgroundColor: profile.accentColor }}
                      >
                        <span>{block.buttonText || '바로가기'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </>
                );

                return hasExternalUrl ? (
                  <a
                    key={block.id}
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleLinkClick(block)}
                    className={`block w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} overflow-hidden hover:opacity-90 transition-opacity`}
                  >
                    {largeLinkBody}
                  </a>
                ) : (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => handleLinkClick(block)}
                    className={`block w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} overflow-hidden hover:opacity-90 transition-opacity`}
                  >
                    {largeLinkBody}
                  </button>
                );
              }

              if (effectiveSize === 'medium') {
                const mediumLinkBody = (
                  <>
                    <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 border border-black/5">
                      {resolvedLinkThumb ? (
                        <SafeImage
                          src={resolvedLinkThumb}
                          alt={block.title}
                          isDark={theme.isDark}
                          className="w-full h-full object-cover"
                          fallbackIcon={<Link2 className="w-5 h-5 opacity-60" />}
                        />
                      ) : (
                        <div
                          className={`w-full h-full flex items-center justify-center ${theme.inputBgClass}`}
                        >
                          <Link2 className="w-5 h-5" />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-bold leading-snug line-clamp-2">
                        {block.title}
                      </div>
                      {block.subtitle && (
                        <div className={`text-[11px] mt-1 truncate ${theme.textMutedClass}`}>
                          {block.subtitle}
                        </div>
                      )}
                    </div>
                    <ArrowUpRight className={`w-4 h-4 shrink-0 ${theme.textMutedClass}`} />
                  </>
                );

                return hasExternalUrl ? (
                  <a
                    key={block.id}
                    href={safeHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => handleLinkClick(block)}
                    className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} p-3.5 flex items-center gap-3.5 hover:opacity-88 transition-opacity`}
                  >
                    {mediumLinkBody}
                  </a>
                ) : (
                  <button
                    key={block.id}
                    type="button"
                    onClick={() => handleLinkClick(block)}
                    className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} p-3.5 flex items-center gap-3.5 hover:opacity-88 transition-opacity`}
                  >
                    {mediumLinkBody}
                  </button>
                );
              }

              const linkBody = (
                <>
                  <div className="flex items-center gap-3 min-w-0">
                    {resolvedLinkThumb ? (
                      <div className="w-9 h-9 rounded-md overflow-hidden shrink-0 border border-black/5">
                        <SafeImage
                          src={resolvedLinkThumb}
                          alt={block.title}
                          isDark={theme.isDark}
                          className="w-full h-full object-cover"
                          fallbackIcon={<Link2 className="w-3.5 h-3.5 opacity-60" />}
                        />
                      </div>
                    ) : (
                      <div
                        className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${theme.inputBgClass}`}
                      >
                        <Link2 className="w-3.5 h-3.5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold truncate">{block.title}</div>
                      {block.subtitle && (
                        <div className={`text-[11px] mt-0.5 truncate ${theme.textMutedClass}`}>
                          {block.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <ArrowUpRight className={`w-4 h-4 shrink-0 ${theme.textMutedClass}`} />
                </>
              );

              return hasExternalUrl ? (
                <a
                  key={block.id}
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleLinkClick(block)}
                  className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} px-4 py-3 flex items-center justify-between gap-3 hover:opacity-85 transition-opacity`}
                >
                  {linkBody}
                </a>
              ) : (
                <button
                  key={block.id}
                  type="button"
                  onClick={() => handleLinkClick(block)}
                  className={`w-full text-left border ${theme.cardBorderClass} ${theme.cardBgClass} ${radiusClass} px-4 py-3 flex items-center justify-between gap-3 hover:opacity-85 transition-opacity`}
                >
                  {linkBody}
                </button>
              );
            })
          )}
        </div>

        {/* Clean Footer */}
        <footer className="pt-4 pb-2 text-center">
          <p className={`text-[11px] ${theme.textMutedClass}`}>
            DreamPlus Link · @{profile.handle}
          </p>
        </footer>
      </div>

      {/* Interactive Checkout Sheet inside Mobile Frame */}
      {checkoutBlock && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3">
          <div className="w-full max-w-[380px] bg-white text-[#141413] rounded-xl border border-[#E5E3DD] shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#ECEAE4]">
              <span className="text-xs font-bold">
                {checkoutBlock.type === 'group-buy' ? '공동구매 주문서' : '디지털 상품 결제'}
              </span>
              <button
                type="button"
                onClick={() => setCheckoutBlock(null)}
                className="p-1 text-[#66645E] hover:text-[#141413]"
                aria-label="닫기"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {orderCompletedId === checkoutBlock.id ? (
              <div className="p-5 text-center space-y-3">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center mx-auto">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold">주문이 완료되었습니다</h4>
                  <p className="text-xs text-[#66645E] mt-1">
                    {checkoutBlock.type === 'digital-product'
                      ? '입력하신 이메일로 다운로드 링크가 즉시 발송되었습니다.'
                      : '공동구매 참여가 확정되었습니다. 관리자 내역에 실시간 반영됩니다.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setCheckoutBlock(null)}
                  className="w-full py-2.5 text-xs font-semibold bg-[#141413] text-white rounded-lg"
                >
                  확인
                </button>
              </div>
            ) : (
              <form onSubmit={handleConfirmOrder} className="p-4 space-y-3">
                <div className="pb-2.5 border-b border-[#ECEAE4]">
                  <div className="text-xs font-bold leading-snug">{checkoutBlock.title}</div>
                  <div className="text-sm font-bold tabular-nums mt-1" style={{ color: profile.accentColor }}>
                    {formatPrice(checkoutBlock.price || 0)}
                  </div>
                </div>

                {checkoutBlock.options && checkoutBlock.options.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                      옵션 선택
                    </label>
                    <select
                      value={selectedOption}
                      onChange={(e) => setSelectedOption(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-[#FAF9F7]"
                    >
                      {checkoutBlock.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                    주문자 성함
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="홍길동"
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-[#FAF9F7]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                    이메일 또는 연락처
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="email@example.com / 010-0000-0000"
                    value={buyerContact}
                    onChange={(e) => setBuyerContact(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-[#FAF9F7]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={orderSubmitting}
                  className="w-full py-2.5 text-xs font-semibold text-white rounded-lg hover:opacity-92 transition-opacity disabled:opacity-60"
                  style={{ backgroundColor: profile.accentColor }}
                >
                  {orderSubmitting
                    ? '주문 접수 중...'
                    : `${formatPrice(checkoutBlock.price || 0)} 결제 완료하기`}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
