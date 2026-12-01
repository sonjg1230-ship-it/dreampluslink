import {
  AvatarShapeStyle,
  HeaderLayoutStyle,
  MoaLinkState,
  MotionPresetId,
  ThemePresetId,
} from '../types';

export interface ThemeDefinition {
  id: ThemePresetId;
  name: string;
  description: string;
  bgClass: string;
  cardBgClass: string;
  cardBorderClass: string;
  textPrimaryClass: string;
  textMutedClass: string;
  inputBgClass: string;
  isDark: boolean;
}

export const THEME_PRESETS: Record<ThemePresetId, ThemeDefinition> = {
  'editorial-light': {
    id: 'editorial-light',
    name: '스노우 화이트',
    description: '군더더기 없는 순백 바탕과 슬레이트 경계선으로 상품과 링크가 돋보이는 미니멀 테마',
    bgClass: 'bg-[#FFFFFF]',
    cardBgClass: 'bg-[#F8FAFC]',
    cardBorderClass: 'border-[#CBD5E1]',
    textPrimaryClass: 'text-[#0F172A]',
    textMutedClass: 'text-[#475569]',
    inputBgClass: 'bg-[#F1F5F9]',
    isDark: false,
  },
  'coral-peach': {
    id: 'coral-peach',
    name: '선셋 코랄',
    description: '생기 있는 살구·코랄 오렌지 배경으로 뷰티와 라이프스타일 공구에 어울리는 화사한 테마',
    bgClass: 'bg-[#FFD8C7]',
    cardBgClass: 'bg-[#FFFDFC]',
    cardBorderClass: 'border-[#F4A688]',
    textPrimaryClass: 'text-[#2B120B]',
    textMutedClass: 'text-[#7B4030]',
    inputBgClass: 'bg-[#FFEAE0]',
    isDark: false,
  },
  'warm-linen': {
    id: 'warm-linen',
    name: '레몬 버터',
    description: '따뜻하고 경쾌한 버터 옐로우 바탕에 선명한 다크 앰버 대비를 준 마켓 테마',
    bgClass: 'bg-[#FDE68A]',
    cardBgClass: 'bg-[#FFFDF5]',
    cardBorderClass: 'border-[#F5C542]',
    textPrimaryClass: 'text-[#2B1F04]',
    textMutedClass: 'text-[#705717]',
    inputBgClass: 'bg-[#FEF3C7]',
    isDark: false,
  },
  'matcha-cream': {
    id: 'matcha-cream',
    name: '피스타치오 민트',
    description: '싱그러운 파스텔 민트 그린 바탕과 클린 화이트 카드가 어우러진 웰니스·홈리빙 테마',
    bgClass: 'bg-[#C5EED7]',
    cardBgClass: 'bg-[#FAFFFC]',
    cardBorderClass: 'border-[#86D9AC]',
    textPrimaryClass: 'text-[#0E2B1C]',
    textMutedClass: 'text-[#34654B]',
    inputBgClass: 'bg-[#DFF7EA]',
    isDark: false,
  },
  'sky-pop': {
    id: 'sky-pop',
    name: '코발트 스카이',
    description: '청량하고 시원한 스카이 블루 바탕에 화이트 카드를 얹은 데일리 크리에이터 테마',
    bgClass: 'bg-[#CBEAFE]',
    cardBgClass: 'bg-white',
    cardBorderClass: 'border-[#7DD3FC]',
    textPrimaryClass: 'text-[#0B253A]',
    textMutedClass: 'text-[#365D7D]',
    inputBgClass: 'bg-[#E0F2FE]',
    isDark: false,
  },
  'lavender-mist': {
    id: 'lavender-mist',
    name: '라일락 바이올렛',
    description: '부드러운 라벤더 퍼플 배경과 딥 바이올렛 글씨가 조화로운 감성 아카이브 테마',
    bgClass: 'bg-[#DDD6FE]',
    cardBgClass: 'bg-white',
    cardBorderClass: 'border-[#C4B5FD]',
    textPrimaryClass: 'text-[#24134D]',
    textMutedClass: 'text-[#5D4B8A]',
    inputBgClass: 'bg-[#EDE9FE]',
    isDark: false,
  },
  'obsidian-dark': {
    id: 'obsidian-dark',
    name: '딥 네이비',
    description: '깊은 미드나잇 네이비 바탕에 비비드한 버튼 컬러가 돋보이는 모던 다크 테마',
    bgClass: 'bg-[#0F172A]',
    cardBgClass: 'bg-[#1E293B]',
    cardBorderClass: 'border-[#334155]',
    textPrimaryClass: 'text-[#F8FAFC]',
    textMutedClass: 'text-[#94A3B8]',
    inputBgClass: 'bg-[#293548]',
    isDark: true,
  },
  'botanical-slate': {
    id: 'botanical-slate',
    name: '딥 에메랄드',
    description: '선명한 딥 포레스트 그린과 민트 포인트를 살린 내추럴 다크 테마',
    bgClass: 'bg-[#0B3B2E]',
    cardBgClass: 'bg-[#144F3F]',
    cardBorderClass: 'border-[#25735D]',
    textPrimaryClass: 'text-[#ECFDF5]',
    textMutedClass: 'text-[#A7F3D0]',
    inputBgClass: 'bg-[#1C614E]',
    isDark: true,
  },
  'royal-plum': {
    id: 'royal-plum',
    name: '와인 버건디',
    description: '고급스러운 딥 플럼·버건디 바탕에 로즈 핑크 포인트를 더한 에디토리얼 다크 테마',
    bgClass: 'bg-[#3B1028]',
    cardBgClass: 'bg-[#4F1836]',
    cardBorderClass: 'border-[#752B53]',
    textPrimaryClass: 'text-[#FFF5FA]',
    textMutedClass: 'text-[#F0C6DC]',
    inputBgClass: 'bg-[#612043]',
    isDark: true,
  },
  'velvet-espresso': {
    id: 'velvet-espresso',
    name: '다크 카카오',
    description: '묵직한 다크 로스트 브라운 바탕에 따뜻한 크림 아이보리를 매치한 럭셔리 다크 테마',
    bgClass: 'bg-[#221612]',
    cardBgClass: 'bg-[#33221C]',
    cardBorderClass: 'border-[#543A31]',
    textPrimaryClass: 'text-[#FFF8F2]',
    textMutedClass: 'text-[#D6BFB2]',
    inputBgClass: 'bg-[#422D25]',
    isDark: true,
  },
};

export const HEADER_LAYOUT_OPTIONS: {
  id: HeaderLayoutStyle;
  label: string;
  description: string;
}[] = [
  {
    id: 'classic-center',
    label: '클래식 중앙형',
    description: '깔끔한 중앙 정렬 아바타와 소개글',
  },
  {
    id: 'cover-banner',
    label: '커버 배너형',
    description: '상단 이미지/영상 배너 아래 프로필 겹침 배치',
  },
  {
    id: 'split-card',
    label: '매거진 가로형',
    description: '좌측 프로필과 우측 소개가 나란히 놓이는 컴팩트 구조',
  },
  {
    id: 'hero-overlay',
    label: '풀 블리드 영상·화보형',
    description: '배경 이미지/영상 위에 텍스트가 얹히는 에디토리얼 헤더',
  },
  {
    id: 'business-card',
    label: '명함형',
    description: '소속·직함·연락처·연락처 저장을 담은 디지털 명함 헤더',
  },
];

export const AVATAR_SHAPE_OPTIONS: {
  id: AvatarShapeStyle;
  label: string;
}[] = [
  { id: 'circle', label: '원형' },
  { id: 'squircle', label: '부드러운 사각' },
  { id: 'arch', label: '아치형' },
  { id: 'portrait', label: '세로 화보형' },
  { id: 'none', label: '모양없음' },
];

export const COVER_IMAGE_PRESETS = [
  {
    label: '오후의 햇살 카페',
    url: '/src/assets/images/product_preset_guide_1796111514142.jpg',
  },
  {
    label: '미니멀 데스크',
    url: '/src/assets/images/product_notion_kit_1796111512737.jpg',
  },
  {
    label: '스튜디오 리빙',
    url: '/src/assets/images/product_groupbuy_diffuser_1796111513551.jpg',
  },
];

export const MOTION_VIDEO_PRESETS: {
  id: MotionPresetId;
  label: string;
  colors: [string, string, string];
}[] = [
  {
    id: 'sunlight-linen',
    label: '피치 선셋 글로우',
    colors: ['#FF8A65', '#FFCC80', '#F43F5E'],
  },
  {
    id: 'forest-aura',
    label: '민트 에메랄드 오로라',
    colors: ['#065F46', '#10B981', '#38BDF8'],
  },
  {
    id: 'midnight-silk',
    label: '코발트 인디고 웨이브',
    colors: ['#1E1B4B', '#4F46E5', '#EC4899'],
  },
];

export const ACCENT_COLORS = [
  { name: '일렉트릭 인디고', hex: '#4F46E5' },
  { name: '코랄 로즈', hex: '#F43F5E' },
  { name: '탠저린 오렌지', hex: '#F97316' },
  { name: '에메랄드 민트', hex: '#10B981' },
  { name: '스카이 블루', hex: '#0284C7' },
  { name: '베리 마젠타', hex: '#DB2777' },
];

export const INITIAL_STATE: MoaLinkState = {
  profile: {
    displayName: '민지 아카이브',
    handle: 'minji-archive',
    bio: '일상을 정돈하는 노션 워크플로우와 홈리빙 큐레이션. 공동구매·템플릿·협업 문의를 한곳에서 만나보세요.',
    avatarUrl: '/src/assets/images/creator_avatar_1796111512530.jpg',
    theme: 'coral-peach',
    buttonStyle: 'soft',
    accentColor: '#F43F5E',
    headerLayout: 'cover-banner',
    avatarShape: 'arch',
    headerMediaType: 'image',
    headerMediaUrl: '/src/assets/images/product_preset_guide_1796111514142.jpg',
    headerMotionPreset: 'forest-aura',
    businessCard: {
      company: '아카이브 스튜디오',
      role: '크리에이티브 디렉터 · 브랜드 큐레이터',
      phone: '010-4821-7904',
      email: 'hello@minji-archive.kr',
      location: '서울 성동구 연무장길',
    },
    snsLinks: {
      instagram: 'https://instagram.com/minji.archive',
      youtube: 'https://youtube.com/@minji_archive',
      tiktok: '',
      blog: 'https://blog.naver.com/minji_archive',
      kakao: 'https://pf.kakao.com/_minji',
    },
  },
  blocks: [
    {
      id: 'blk-groupbuy-1',
      type: 'group-buy',
      title: '에센스 앤 코 샌달우드 룸 디퓨저 (3차 앵콜 공구)',
      subtitle: '150ml 본품 + 리드스틱 2세트 구성 · 48시간 단독 특가',
      highlightLabel: '공동구매 진행중',
      thumbnailUrl: '/src/assets/images/product_groupbuy_diffuser_1796111513551.jpg',
      price: 29900,
      originalPrice: 45000,
      stockLeft: 34,
      stockTotal: 200,
      endDate: '2026-12-03T23:59:00',
      options: ['샌달우드 & 앰버 (단품)', '샌달우드 + 시더우드 (듀오 세트)'],
      buttonText: '공구가로 참여하기',
      enabled: true,
      clicks: 428,
    },
    {
      id: 'blk-section-1',
      type: 'section-header',
      title: '디지털 템플릿 & 아카이브',
      enabled: true,
      clicks: 0,
    },
    {
      id: 'blk-digital-1',
      type: 'digital-product',
      title: '2027 올인원 크리에이터 노션 대시보드',
      subtitle: '콘텐츠 캘린더 · 협찬 정산 · 공구 재고 관리 템플릿 포함',
      highlightLabel: '즉시 다운로드',
      thumbnailUrl: '/src/assets/images/product_notion_kit_1796111512737.jpg',
      price: 19000,
      originalPrice: 28000,
      options: ['개인용 라이선스', '팀/스튜디오 확장팩'],
      buttonText: '템플릿 구매하기',
      enabled: true,
      clicks: 312,
    },
    {
      id: 'blk-digital-2',
      type: 'digital-product',
      title: 'Leica 35mm 감성 라이트룸 프리셋 12종',
      subtitle: '모바일 DNG + 데스크톱 XMP 파일 및 보정 가이드 PDF',
      highlightLabel: '디지털 파일',
      thumbnailUrl: '/src/assets/images/product_preset_guide_1796111514142.jpg',
      price: 14900,
      originalPrice: 22000,
      options: ['모바일 + PC 통합 패키지'],
      buttonText: '프리셋 받기',
      enabled: true,
      clicks: 189,
    },
    {
      id: 'blk-section-2',
      type: 'section-header',
      title: '채널 & 큐레이션 링크',
      enabled: true,
      clicks: 0,
    },
    {
      id: 'blk-media-1',
      type: 'media',
      title: '유튜브 브이로그 — 작업실 데스크테리어 & 조명 세팅 공개',
      subtitle: 'YouTube · 14분 22초 · 댓글에 사용 제품 전체 정리',
      url: 'https://youtube.com',
      buttonText: '영상 보러가기',
      enabled: true,
      clicks: 245,
    },
    {
      id: 'blk-link-1',
      type: 'link',
      title: '이번 달 뉴스레터 — 1인 크리에이터 수익 구조 설계 노트',
      subtitle: '매주 목요일 오전 8시 발송 · 구독자 4,200명',
      url: 'https://dreamplus.link/newsletter',
      buttonText: '뉴스레터 읽기',
      enabled: true,
      clicks: 164,
    },
    {
      id: 'blk-inquiry-1',
      type: 'inquiry-form',
      title: '브랜드 협찬 · 공동구매 · 1:1 컨설팅 문의',
      subtitle: '제안서나 협업 일정을 남겨주시면 영업일 24시간 내에 회신드립니다.',
      formTopicOptions: ['공동구매 제안', '브랜드 협찬/PPL', '노션 워크플로우 컨설팅', '기타 문의'],
      buttonText: '문의 접수하기',
      enabled: true,
      clicks: 94,
    },
  ],
  autoDMRules: [
    {
      id: 'dm-1',
      name: '디퓨저 3차 공구 링크 자동 발송',
      postTitle: '릴스: 거실 향기 바꾸는 가장 간단한 방법',
      keywords: ['디퓨저', '공구', '링크', '향기'],
      messageTemplate:
        '안녕하세요! 댓글 남겨주신 샌달우드 룸 디퓨저 3차 앵콜 공구 링크 보내드려요. 48시간 동안만 34% 할인가로 진행됩니다.',
      targetBlockId: 'blk-groupbuy-1',
      followerOnly: true,
      enabled: true,
      sentCount: 614,
      clickCount: 412,
    },
    {
      id: 'dm-2',
      name: '노션 대시보드 템플릿 안내',
      postTitle: '피드: 혼자 일할 때 가장 많이 쓰는 노션 세팅',
      keywords: ['노션', '템플릿', '대시보드', '정리'],
      messageTemplate:
        '요청하신 크리에이터 노션 대시보드 템플릿 링크입니다! 결제 즉시 복제 가능한 링크가 이메일로 발송돼요.',
      targetBlockId: 'blk-digital-1',
      followerOnly: false,
      enabled: true,
      sentCount: 289,
      clickCount: 204,
    },
    {
      id: 'dm-3',
      name: '라이트룸 프리셋 구매 링크',
      postTitle: '릴스: 카페 사진 색감 보정 전후 비교',
      keywords: ['프리셋', '색감', '보정', '카메라'],
      messageTemplate:
        '사진 보정에 사용한 라이트룸 12종 프리셋 링크 전달드립니다. 모바일과 PC 모두 지원합니다!',
      targetBlockId: 'blk-digital-2',
      followerOnly: false,
      enabled: false,
      sentCount: 142,
      clickCount: 88,
    },
  ],
  autoDMLogs: [
    {
      id: 'log-1',
      timestamp: '23:41',
      instagramUser: '@seoyeon_home',
      commentText: '디퓨저 공구 링크 부탁드려요!',
      matchedRuleName: '디퓨저 3차 공구 링크 자동 발송',
      dmPreview: '안녕하세요! 댓글 남겨주신 샌달우드 룸 디퓨저 3차 앵콜 공구 링크 보내드려요...',
      status: '발송완료',
    },
    {
      id: 'log-2',
      timestamp: '23:18',
      instagramUser: '@jihoon_desk',
      commentText: '노션 템플릿 어디서 구매하나요?',
      matchedRuleName: '노션 대시보드 템플릿 안내',
      dmPreview: '요청하신 크리에이터 노션 대시보드 템플릿 링크입니다! 결제 즉시 복제 가능한...',
      status: '발송완료',
    },
    {
      id: 'log-3',
      timestamp: '22:55',
      instagramUser: '@daily_yuna99',
      commentText: '향기 궁금해요 링크 주세요',
      matchedRuleName: '디퓨저 3차 공구 링크 자동 발송',
      dmPreview: '팔로워 전용 발송 조건으로 인해 팔로우 확인 안내가 대기 중입니다.',
      status: '미팔로우 보류',
    },
  ],
  records: [
    {
      id: 'ORD-241130-01',
      type: 'group-buy',
      createdAt: '2026-11-30 22:40',
      customerName: '김서연',
      contact: 'seoyeon@example.com · 010-4821-1902',
      itemTitle: '에센스 앤 코 샌달우드 룸 디퓨저',
      detail: '샌달우드 + 시더우드 (듀오 세트)',
      amount: 29900,
      status: '결제완료',
    },
    {
      id: 'ORD-241130-02',
      type: 'digital-product',
      createdAt: '2026-11-30 21:15',
      customerName: '박지훈',
      contact: 'jihoon.park@example.com',
      itemTitle: '2027 올인원 크리에이터 노션 대시보드',
      detail: '개인용 라이선스',
      amount: 19000,
      status: '발송완료',
    },
    {
      id: 'INQ-241130-03',
      type: 'inquiry-form',
      createdAt: '2026-11-30 19:05',
      customerName: '오브제 리빙 마케팅팀',
      contact: 'brand@objetliving.co.kr',
      itemTitle: '공동구매 제안',
      detail: '12월 중순 세라믹 테이블웨어 단독 공구 진행 문의드립니다.',
      amount: 0,
      status: '답변대기',
    },
    {
      id: 'ORD-241129-04',
      type: 'digital-product',
      createdAt: '2026-11-29 17:32',
      customerName: '이하은',
      contact: 'haeun.lee@example.com',
      itemTitle: 'Leica 35mm 감성 라이트룸 프리셋 12종',
      detail: '모바일 + PC 통합 패키지',
      amount: 14900,
      status: '발송완료',
    },
    {
      id: 'INQ-241129-05',
      type: 'inquiry-form',
      createdAt: '2026-11-29 14:10',
      customerName: '정민수',
      contact: '@minsu_studio',
      itemTitle: '노션 워크플로우 컨설팅',
      detail: '디자인 에이전시 6인 팀용 노션 구축 컨설팅 가능 일정 문의',
      amount: 0,
      status: '답변완료',
    },
  ],
  dailyStats: [
    { label: '11/24', visits: 640, clicks: 318 },
    { label: '11/25', visits: 720, clicks: 365 },
    { label: '11/26', visits: 690, clicks: 342 },
    { label: '11/27', visits: 910, clicks: 488 },
    { label: '11/28', visits: 1140, clicks: 632 },
    { label: '11/29', visits: 1080, clicks: 594 },
    { label: '11/30', visits: 1320, clicks: 765 },
  ],
  trafficSources: [
    { channel: 'Instagram 프로필 & 자동 DM', visits: 4210, sharePct: 64.8 },
    { channel: 'YouTube 설명란 링크', visits: 1240, sharePct: 19.1 },
    { channel: '카카오톡 채널 · 공유', visits: 680, sharePct: 10.4 },
    { channel: '직접 유입 · 검색', visits: 370, sharePct: 5.7 },
  ],
  totalVisits: 6500,
};
