export type ThemePresetId =
  | 'editorial-light'
  | 'coral-peach'
  | 'warm-linen'
  | 'matcha-cream'
  | 'sky-pop'
  | 'lavender-mist'
  | 'obsidian-dark'
  | 'botanical-slate'
  | 'royal-plum'
  | 'velvet-espresso';

export type ButtonRadiusStyle = 'sharp' | 'soft' | 'rounded';

export type HeaderLayoutStyle =
  | 'classic-center'
  | 'cover-banner'
  | 'split-card'
  | 'hero-overlay'
  | 'business-card';

export type AvatarShapeStyle = 'circle' | 'squircle' | 'arch' | 'portrait' | 'none';

export type HeaderMediaType = 'none' | 'image' | 'video' | 'motion';

export type MotionPresetId = 'sunlight-linen' | 'forest-aura' | 'midnight-silk';

export type BlockType =
  | 'group-buy'
  | 'digital-product'
  | 'link'
  | 'inquiry-form'
  | 'media'
  | 'section-header';

export type BlockCardSize = 'small' | 'medium' | 'large';

export interface SnsLinks {
  instagram: string;
  youtube: string;
  tiktok: string;
  blog: string;
  kakao: string;
}

export interface BusinessCardInfo {
  company: string;
  role: string;
  phone: string;
  email: string;
  location: string;
}

export interface ProfileConfig {
  displayName: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  theme: ThemePresetId;
  buttonStyle: ButtonRadiusStyle;
  accentColor: string;
  headerLayout: HeaderLayoutStyle;
  avatarShape: AvatarShapeStyle;
  headerMediaType: HeaderMediaType;
  headerMediaUrl: string;
  headerMotionPreset: MotionPresetId;
  businessCard: BusinessCardInfo;
  snsLinks: SnsLinks;
}

export interface LinkBlock {
  id: string;
  type: BlockType;
  cardSize?: BlockCardSize;
  title: string;
  subtitle?: string;
  url?: string;
  thumbnailUrl?: string;
  highlightLabel?: string;
  buttonText?: string;
  price?: number;
  originalPrice?: number;
  stockLeft?: number;
  stockTotal?: number;
  endDate?: string; // ISO date or YYYY-MM-DD HH:mm
  options?: string[];
  formTopicOptions?: string[];
  enabled: boolean;
  clicks: number;
}

export interface AutoDMRule {
  id: string;
  name: string;
  postTitle: string;
  keywords: string[];
  messageTemplate: string;
  targetBlockId: string;
  followerOnly: boolean;
  enabled: boolean;
  sentCount: number;
  clickCount: number;
}

export interface AutoDMLog {
  id: string;
  timestamp: string;
  instagramUser: string;
  commentText: string;
  matchedRuleName: string;
  dmPreview: string;
  status: '발송완료' | '미팔로우 보류' | '키워드 미매칭';
}

export type RecordType = 'group-buy' | 'digital-product' | 'inquiry-form';
export type RecordStatus = '결제완료' | '발송완료' | '답변대기' | '답변완료';

export interface CommerceLeadRecord {
  id: string;
  type: RecordType;
  createdAt: string;
  customerName: string;
  contact: string;
  itemTitle: string;
  detail: string;
  amount: number;
  status: RecordStatus;
}

export interface DailyStat {
  label: string;
  visits: number;
  clicks: number;
}

export interface TrafficSource {
  channel: string;
  visits: number;
  sharePct: number;
}

export interface MoaLinkState {
  profile: ProfileConfig;
  blocks: LinkBlock[];
  autoDMRules: AutoDMRule[];
  autoDMLogs: AutoDMLog[];
  records: CommerceLeadRecord[];
  dailyStats: DailyStat[];
  trafficSources: TrafficSource[];
  totalVisits: number;
}

export type DashboardTab =
  | 'blocks'
  | 'design'
  | 'auto-dm'
  | 'commerce'
  | 'analytics';
