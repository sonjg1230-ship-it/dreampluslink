import React, { useEffect, useRef, useState } from 'react';
import { Check, Film, Image as ImageIcon, Sparkles, Upload, Ban } from 'lucide-react';
import { compressImageToDataUrl } from '../firebase';
import {
  ACCENT_COLORS,
  AVATAR_SHAPE_OPTIONS,
  COVER_IMAGE_PRESETS,
  HEADER_LAYOUT_OPTIONS,
  MOTION_VIDEO_PRESETS,
  THEME_PRESETS,
} from '../data/initialState';
import {
  AvatarShapeStyle,
  ButtonRadiusStyle,
  HeaderLayoutStyle,
  HeaderMediaType,
  ProfileConfig,
  ThemePresetId,
} from '../types';

interface ThemeCustomizerPanelProps {
  profile: ProfileConfig;
  onChangeProfile: (next: ProfileConfig) => void;
  isSignedIn?: boolean;
  onChangeHandle?: (nextHandle: string) => Promise<{ ok: boolean; error?: string }>;
}

const BUTTON_STYLES: { id: ButtonRadiusStyle; label: string; previewClass: string }[] = [
  { id: 'sharp', label: '각진 모던', previewClass: 'rounded-sm' },
  { id: 'soft', label: '부드러운 라운드', previewClass: 'rounded-lg' },
  { id: 'rounded', label: '소프트 캡슐', previewClass: 'rounded-2xl' },
];

const MEDIA_TABS: {
  id: HeaderMediaType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'none', label: '없음', icon: Ban },
  { id: 'image', label: '커버 이미지', icon: ImageIcon },
  { id: 'video', label: '동영상·유튜브', icon: Film },
  { id: 'motion', label: '모션 루프', icon: Sparkles },
];

function HeaderLayoutThumbnail({ layout }: { layout: HeaderLayoutStyle }) {
  if (layout === 'cover-banner') {
    return (
      <div className="w-full h-14 rounded-md border border-[#DCDAD4] bg-[#FAF9F7] overflow-hidden flex flex-col items-center">
        <div className="w-full h-6 bg-[#D5D1C8]" />
        <div className="w-4 h-4 rounded-full bg-[#141413] border-2 border-white -mt-2" />
        <div className="w-10 h-1 rounded-full bg-[#141413]/70 mt-1" />
      </div>
    );
  }
  if (layout === 'split-card') {
    return (
      <div className="w-full h-14 rounded-md border border-[#DCDAD4] bg-[#FAF9F7] p-2 flex items-center gap-2">
        <div className="w-6 h-7 rounded-md bg-[#141413] shrink-0" />
        <div className="flex-1 space-y-1">
          <div className="w-10 h-1.5 rounded-full bg-[#141413]/80" />
          <div className="w-full h-1 rounded-full bg-[#66645E]/40" />
          <div className="w-3/4 h-1 rounded-full bg-[#66645E]/40" />
        </div>
      </div>
    );
  }
  if (layout === 'hero-overlay') {
    return (
      <div className="w-full h-14 rounded-md border border-[#141413] bg-gradient-to-t from-[#141413] via-[#3A3936] to-[#6E6C66] p-2 flex flex-col justify-end">
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-4 rounded-full bg-white/90 shrink-0" />
          <div className="w-10 h-1.5 rounded-full bg-white" />
        </div>
        <div className="w-full h-1 rounded-full bg-white/60 mt-1" />
      </div>
    );
  }
  if (layout === 'business-card') {
    return (
      <div className="w-full h-14 rounded-md border border-[#141413]/30 bg-white p-2 flex flex-col justify-between">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="w-8 h-1 rounded-full bg-[#1B5E43]" />
            <div className="w-12 h-1.5 rounded-full bg-[#141413]" />
          </div>
          <div className="w-4 h-4 rounded-sm bg-[#141413]/15 shrink-0" />
        </div>
        <div className="flex items-center justify-between border-t border-[#ECEAE4] pt-1">
          <div className="w-10 h-1 rounded-full bg-[#66645E]/45" />
          <div className="w-6 h-1 rounded-full bg-[#141413]/50" />
        </div>
      </div>
    );
  }
  return (
    <div className="w-full h-14 rounded-md border border-[#DCDAD4] bg-[#FAF9F7] p-2 flex flex-col items-center justify-center gap-1">
      <div className="w-4 h-4 rounded-full bg-[#141413]" />
      <div className="w-10 h-1.5 rounded-full bg-[#141413]/80" />
      <div className="w-12 h-1 rounded-full bg-[#66645E]/40" />
    </div>
  );
}

function AvatarShapePreview({ shape, active }: { shape: AvatarShapeStyle; active: boolean }) {
  if (shape === 'none') {
    return (
      <div
        className={`w-7 h-7 rounded-md border border-dashed flex items-center justify-center mx-auto ${
          active ? 'border-white/70 text-white' : 'border-[#9C9990] text-[#66645E]'
        }`}
      >
        <Ban className="w-3.5 h-3.5" />
      </div>
    );
  }

  const shapeClass =
    shape === 'circle'
      ? 'w-7 h-7 rounded-full'
      : shape === 'squircle'
      ? 'w-7 h-7 rounded-lg'
      : shape === 'arch'
      ? 'w-6 h-8 rounded-t-full rounded-b-sm'
      : 'w-6 h-8 rounded-md';

  return (
    <div
      className={`${shapeClass} ${
        active ? 'bg-white' : 'bg-[#141413]'
      } transition-colors mx-auto`}
    />
  );
}

export const ThemeCustomizerPanel: React.FC<ThemeCustomizerPanelProps> = ({
  profile,
  onChangeProfile,
  isSignedIn = false,
  onChangeHandle,
}) => {
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const coverImageInputRef = useRef<HTMLInputElement | null>(null);
  const coverVideoInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [draftHandle, setDraftHandle] = useState(profile.handle);
  const prevProfileHandleRef = useRef(profile.handle);
  const [handleSaving, setHandleSaving] = useState(false);
  const [handleFeedback, setHandleFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (prevProfileHandleRef.current !== profile.handle) {
      prevProfileHandleRef.current = profile.handle;
      setDraftHandle(profile.handle);
    }
  }, [profile.handle]);

  const updateField = <K extends keyof ProfileConfig>(key: K, value: ProfileConfig[K]) => {
    onChangeProfile({ ...profile, [key]: value });
  };

  const updateSns = (key: keyof ProfileConfig['snsLinks'], value: string) => {
    onChangeProfile({
      ...profile,
      snsLinks: { ...profile.snsLinks, [key]: value },
    });
  };

  const updateBusinessCard = (
    key: keyof ProfileConfig['businessCard'],
    value: string
  ) => {
    onChangeProfile({
      ...profile,
      businessCard: { ...profile.businessCard, [key]: value },
    });
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 800, 150000);
      updateField('avatarUrl', compressed);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '이미지 처리에 실패했습니다.');
    }
  };

  const handleCoverImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const compressed = await compressImageToDataUrl(file, 1600, 200000);
      onChangeProfile({
        ...profile,
        headerMediaType: 'image',
        headerMediaUrl: compressed,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '이미지 처리에 실패했습니다.');
    }
  };

  const handleCoverVideoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    const objectUrl = URL.createObjectURL(file);
    onChangeProfile({
      ...profile,
      headerMediaType: 'video',
      headerMediaUrl: objectUrl,
    });
  };

  const normalizedDraftHandle = draftHandle.trim().toLowerCase();
  const hasInvalidHandleChars =
    normalizedDraftHandle.length > 0 && /[^a-z0-9_-]/.test(normalizedDraftHandle);
  const isHandleLengthValid =
    normalizedDraftHandle.length >= 3 && normalizedDraftHandle.length <= 40;
  const isDraftHandleValid = !hasInvalidHandleChars && isHandleLengthValid;

  const handleApplyHandle = async () => {
    if (!onChangeHandle) return;
    if (hasInvalidHandleChars) {
      setHandleFeedback({
        ok: false,
        text: '영문, 숫자, 하이픈(-), 언더스코어(_)만 사용할 수 있습니다. 한/영 키를 확인해 주세요.',
      });
      return;
    }
    if (!isHandleLengthValid) {
      setHandleFeedback({
        ok: false,
        text: '핸들은 3~40자 사이로 입력해 주세요.',
      });
      return;
    }
    setHandleSaving(true);
    setHandleFeedback(null);
    const res = await onChangeHandle(normalizedDraftHandle);
    setHandleSaving(false);
    if (res.ok) {
      setDraftHandle(normalizedDraftHandle);
      setHandleFeedback({ ok: true, text: '공개 URL 주소가 변경되어 즉시 배포되었습니다.' });
    } else {
      setHandleFeedback({ ok: false, text: res.error || '주소를 변경하지 못했습니다.' });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Design & Shape Studio */}
      <section className="bg-white border border-[#E5E3DD] rounded-xl p-5 space-y-5">
        <div>
          <h2 className="text-sm font-bold text-[#141413]">상단 헤더 디자인 · 모양</h2>
          <p className="text-xs text-[#66645E] mt-0.5">
            프로필 상단 레이아웃과 아바타 형태, 배경 이미지 또는 영상을 자유롭게 조합하세요.
          </p>
        </div>

        {/* Header Layout Picker */}
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold text-[#66645E]">
            헤더 레이아웃 구조
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {HEADER_LAYOUT_OPTIONS.map((opt) => {
              const active = (profile.headerLayout || 'classic-center') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateField('headerLayout', opt.id)}
                  className={`text-left p-2.5 rounded-xl border transition-colors space-y-2 ${
                    active
                      ? 'border-[#4F46E5] bg-[#EEF2FF]/60'
                      : 'border-[#E2E8F0] hover:border-[#A5B4FC]'
                  }`}
                >
                  <HeaderLayoutThumbnail layout={opt.id} />
                  <div>
                    <div className="text-xs font-bold text-[#141824] flex items-center justify-between gap-1">
                      <span className="truncate">{opt.label}</span>
                      {active && <Check className="w-3 h-3 text-[#4F46E5] shrink-0" />}
                    </div>
                    <p className="text-[10px] text-[#66645E] line-clamp-2 mt-0.5 leading-snug">
                      {opt.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {profile.headerLayout === 'business-card' && (
            <div className="mt-3 p-4 rounded-xl border border-[#DCDAD4] bg-[#FCFBF9] space-y-3">
              <div>
                <div className="text-xs font-bold text-[#141413]">명함 정보 설정</div>
                <p className="text-[11px] text-[#66645E] mt-0.5">
                  디지털 명함 상단에 표시되며 방문자가 연락처 파일(.vcf)로 바로 저장할 수 있습니다.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                    소속 / 브랜드명
                  </label>
                  <input
                    type="text"
                    value={profile.businessCard?.company || ''}
                    onChange={(e) => updateBusinessCard('company', e.target.value)}
                    placeholder="예: 아카이브 스튜디오"
                    className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                    직함 / 역할
                  </label>
                  <input
                    type="text"
                    value={profile.businessCard?.role || ''}
                    onChange={(e) => updateBusinessCard('role', e.target.value)}
                    placeholder="예: 크리에이티브 디렉터"
                    className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                    연락처 (전화)
                  </label>
                  <input
                    type="text"
                    value={profile.businessCard?.phone || ''}
                    onChange={(e) => updateBusinessCard('phone', e.target.value)}
                    placeholder="010-0000-0000"
                    className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                    이메일
                  </label>
                  <input
                    type="email"
                    value={profile.businessCard?.email || ''}
                    onChange={(e) => updateBusinessCard('email', e.target.value)}
                    placeholder="hello@example.com"
                    className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                  위치 / 오피스 주소
                </label>
                <input
                  type="text"
                  value={profile.businessCard?.location || ''}
                  onChange={(e) => updateBusinessCard('location', e.target.value)}
                  placeholder="예: 서울 성동구 성수동"
                  className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                />
              </div>
            </div>
          )}
        </div>

        {/* Avatar Shape Picker */}
        <div className="pt-4 border-t border-[#ECEAE4] space-y-2">
          <label className="block text-[11px] font-semibold text-[#66645E]">
            프로필 아바타 모양
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {AVATAR_SHAPE_OPTIONS.map((shape) => {
              const active = (profile.avatarShape || 'circle') === shape.id;
              return (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => updateField('avatarShape', shape.id)}
                  className={`py-2.5 px-2 rounded-xl border text-center space-y-1.5 transition-colors ${
                    active
                      ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                      : 'border-[#E2E8F0] bg-white text-[#141824] hover:bg-[#F5F7FF]'
                  }`}
                >
                  <div className="h-8 flex items-center justify-center">
                    <AvatarShapePreview shape={shape.id} active={active} />
                  </div>
                  <div className="text-[11px] font-medium whitespace-nowrap">{shape.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Header Cover Media / Video */}
        <div className="pt-4 border-t border-[#ECEAE4] space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#66645E]">
                상단 커버 배경 · 영상 설정
              </label>
              <p className="text-[11px] text-[#66645E] mt-0.5">
                커버 배너형, 풀 블리드 화보형에서 특히 돋보입니다.
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-[#F4F3EF] rounded-lg overflow-x-auto">
              {MEDIA_TABS.map((tab) => {
                const IconComp = tab.icon;
                const active = (profile.headerMediaType || 'none') === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => updateField('headerMediaType', tab.id)}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-white text-[#141413] shadow-xs'
                        : 'text-[#66645E] hover:text-[#141413]'
                    }`}
                  >
                    <IconComp className="w-3 h-3" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {profile.headerMediaType === 'image' && (
            <div className="p-3.5 rounded-lg border border-[#ECEAE4] bg-[#FCFBF9] space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={coverImageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => coverImageInputRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-semibold border border-[#DCDAD4] bg-white rounded-lg hover:bg-[#FAF9F7] inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>내 이미지 업로드</span>
                </button>
                {COVER_IMAGE_PRESETS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => updateField('headerMediaUrl', preset.url)}
                    className={`px-2.5 py-1.5 text-[11px] font-medium rounded-lg border transition-colors ${
                      profile.headerMediaUrl === preset.url
                        ? 'border-[#141413] bg-[#141413] text-white'
                        : 'border-[#DCDAD4] bg-white text-[#66645E] hover:text-[#141413]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <input
                type="url"
                placeholder="또는 이미지 URL 직접 입력 (https://...)"
                value={profile.headerMediaUrl}
                onChange={(e) => updateField('headerMediaUrl', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white"
              />
            </div>
          )}

          {profile.headerMediaType === 'video' && (
            <div className="p-3.5 rounded-lg border border-[#ECEAE4] bg-[#FCFBF9] space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={coverVideoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/*"
                  onChange={handleCoverVideoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => coverVideoInputRef.current?.click()}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#141413] text-white rounded-lg hover:opacity-90 inline-flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>MP4 / WebM 미리보기 업로드</span>
                </button>
                <span className="text-[11px] text-[#66645E]">
                  외부 방문자에게 공유하려면 MP4 직링크나 유튜브/쇼츠 주소를 입력하세요.
                </span>
              </div>
              {profile.headerMediaUrl.startsWith('blob:') && (
                <div className="p-2.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                  현재 업로드된 로컬 동영상 파일은 이 브라우저 미리보기에서만 재생됩니다. 공개 링크 공유 시에는 유튜브/MP4 URL 또는 모션 루프를 선택해 주세요.
                </div>
              )}
              <input
                type="url"
                placeholder="https://youtube.com/watch?v=... 또는 MP4 영상 URL"
                value={profile.headerMediaUrl}
                onChange={(e) => updateField('headerMediaUrl', e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg bg-white"
              />
            </div>
          )}

          {profile.headerMediaType === 'motion' && (
            <div className="p-3.5 rounded-lg border border-[#ECEAE4] bg-[#FCFBF9] space-y-2">
              <div className="text-[11px] text-[#66645E]">
                외부 파일 없이도 부드럽게 움직이는 스튜디오 모션 배경을 선택할 수 있습니다.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {MOTION_VIDEO_PRESETS.map((preset) => {
                  const active = (profile.headerMotionPreset || 'forest-aura') === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => updateField('headerMotionPreset', preset.id)}
                      className={`p-2.5 rounded-lg border text-left flex items-center gap-2.5 transition-colors ${
                        active
                          ? 'border-[#141413] bg-white'
                          : 'border-[#DCDAD4] bg-white/70 hover:bg-white'
                      }`}
                    >
                      <span
                        className="w-6 h-6 rounded-md shrink-0 border border-black/10"
                        style={{
                          background: `linear-gradient(135deg, ${preset.colors[0]}, ${preset.colors[1]}, ${preset.colors[2]})`,
                        }}
                      />
                      <span className="text-[11px] font-medium text-[#141413] truncate">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. Basic Profile */}
      <section className="bg-white border border-[#E5E3DD] rounded-xl p-5 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-[#141413]">프로필 기본 정보</h2>
          <p className="text-xs text-[#66645E] mt-0.5">
            멀티링크 상단에 노출되는 크리에이터 브랜드 이름과 소개글을 설정합니다.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-[#ECEAE4]">
          <div className="w-16 h-16 rounded-full overflow-hidden border border-[#DCDAD4] shrink-0 bg-[#F4F3EF]">
            <img
              src={profile.avatarUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2">
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-semibold border border-[#DCDAD4] rounded-lg hover:bg-[#FAF9F7] inline-flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>프로필 사진 업로드</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateField('avatarUrl', '/src/assets/images/creator_avatar_1796111512530.jpg')
                }
                className="px-3 py-1.5 text-xs text-[#66645E] hover:text-[#141413]"
              >
                기본 프로필 복원
              </button>
            </div>
            <p className="text-[11px] text-[#66645E]">권장 비율 1:1 또는 3:4 · 자동 최적화(JPG/PNG)</p>
            {uploadError && (
              <p className="text-[11px] text-rose-600 font-medium">{uploadError}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
              프로필 이름
            </label>
            <input
              type="text"
              maxLength={80}
              value={profile.displayName}
              onChange={(e) => updateField('displayName', e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#4F46E5]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
              핸들 (공개 URL 주소 · 영문/숫자/-/_)
            </label>
            <div className="flex items-center gap-1.5">
              <div
                className={`flex-1 flex items-center border rounded-lg bg-white overflow-hidden transition-colors ${
                  hasInvalidHandleChars
                    ? 'border-rose-400 focus-within:border-rose-500'
                    : 'border-[#DCDAD4] focus-within:border-[#4F46E5]'
                }`}
              >
                <span className="px-2.5 text-xs font-mono-num text-[#66645E] bg-[#F6F5F1] py-2 border-r border-[#ECEAE4] shrink-0 select-none">
                  ?p=
                </span>
                <input
                  type="text"
                  maxLength={40}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder="minji-archive"
                  value={draftHandle}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setDraftHandle(raw);
                    setHandleFeedback(null);
                    if (!isSignedIn) {
                      const cleaned = raw.trim().toLowerCase();
                      if (/^[a-z0-9_-]{3,40}$/.test(cleaned)) {
                        prevProfileHandleRef.current = cleaned;
                        updateField('handle', cleaned);
                      }
                    }
                  }}
                  className="flex-1 w-full min-w-0 px-2.5 py-2 text-xs font-mono-num text-[#141824] bg-transparent focus:outline-none"
                />
              </div>
              {isSignedIn && onChangeHandle && normalizedDraftHandle !== profile.handle && (
                <button
                  type="button"
                  disabled={handleSaving || !isDraftHandleValid}
                  onClick={handleApplyHandle}
                  className="px-3 py-2 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA] whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {handleSaving ? '변경 중...' : 'URL 변경'}
                </button>
              )}
            </div>
            {hasInvalidHandleChars ? (
              <p className="text-[11px] mt-1 text-rose-600">
                URL 주소에는 영문, 숫자, 하이픈(-), 언더스코어(_)만 사용할 수 있습니다. (한/영 키를 눌러 영문으로 입력해 주세요)
              </p>
            ) : !isHandleLengthValid && draftHandle.length > 0 ? (
              <p className="text-[11px] mt-1 text-amber-600">
                영문/숫자 기준 3자 이상 입력해 주세요.
              </p>
            ) : (
              handleFeedback && (
                <p
                  className={`text-[11px] mt-1 ${
                    handleFeedback.ok ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {handleFeedback.text}
                </p>
              )
            )}
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
            한 줄 소개
          </label>
          <textarea
            rows={2}
            value={profile.bio}
            onChange={(e) => updateField('bio', e.target.value)}
            className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white focus:outline-none focus:border-[#141413] resize-none"
          />
        </div>
      </section>

      {/* 3. Theme Presets */}
      <section className="bg-white border border-[#E5E3DD] rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#141413]">페이지 테마 프리셋</h2>
            <p className="text-xs text-[#66645E] mt-0.5">
              배경과 카드 명암 대비가 검증된 {Object.keys(THEME_PRESETS).length}가지 스튜디오 프리셋 중 하나를 선택하세요.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((presetId) => {
            const preset = THEME_PRESETS[presetId];
            const active = profile.theme === presetId;
            return (
              <button
                key={presetId}
                type="button"
                onClick={() => updateField('theme', presetId)}
                className={`text-left p-3.5 rounded-xl border transition-colors flex items-start gap-3 ${
                  active
                    ? 'border-[#4F46E5] bg-[#EEF2FF]/50'
                    : 'border-[#E2E8F0] hover:border-[#A5B4FC]'
                }`}
              >
                <div
                  className={`w-10 h-12 rounded-md border shrink-0 flex flex-col justify-end p-1.5 gap-1 ${preset.bgClass} ${preset.cardBorderClass}`}
                >
                  <div className={`h-1.5 w-full rounded-xs ${preset.cardBgClass}`} />
                  <div className={`h-1.5 w-2/3 rounded-xs ${preset.cardBgClass}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#141824] flex items-center gap-1.5 truncate">
                      <span className="truncate">{preset.name}</span>
                      {preset.isDark && (
                        <span className="text-[10px] font-medium text-[#64748B] shrink-0">
                          다크
                        </span>
                      )}
                    </span>
                    {active && <Check className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />}
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-1 leading-relaxed">
                    {preset.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Button Style & Accent Color */}
        <div className="pt-4 border-t border-[#ECEAE4] grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-[11px] font-semibold text-[#66645E] mb-2">
              카드 & 버튼 모서리
            </label>
            <div className="grid grid-cols-3 gap-2">
              {BUTTON_STYLES.map((st) => {
                const active = profile.buttonStyle === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => updateField('buttonStyle', st.id)}
                    className={`py-2 px-2.5 text-[11px] font-medium border transition-colors ${st.previewClass} ${
                      active
                        ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                        : 'border-[#CBD5E1] bg-white text-[#141824] hover:bg-[#F5F7FF]'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-[#66645E] mb-2">
              포인트 컬러 (CTA 버튼)
            </label>
            <div className="flex items-center gap-2.5">
              {ACCENT_COLORS.map((c) => {
                const active = profile.accentColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.name}
                    onClick={() => updateField('accentColor', c.hex)}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      active ? 'border-[#141413] scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: c.hex }}
                    aria-label={c.name}
                  />
                );
              })}
              <input
                type="color"
                value={profile.accentColor}
                onChange={(e) => updateField('accentColor', e.target.value)}
                title="직접 색상 선택"
                className="w-7 h-7 rounded-md border border-[#DCDAD4] cursor-pointer bg-transparent p-0"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 4. SNS Links */}
      <section className="bg-white border border-[#E5E3DD] rounded-xl p-5 space-y-3.5">
        <div>
          <h2 className="text-sm font-bold text-[#141413]">SNS 채널 아이콘</h2>
          <p className="text-xs text-[#66645E] mt-0.5">
            주소를 입력한 채널만 프로필 상단에 아이콘으로 노출됩니다.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
              Instagram
            </label>
            <input
              type="url"
              placeholder="https://instagram.com/..."
              value={profile.snsLinks.instagram}
              onChange={(e) => updateSns('instagram', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
              YouTube
            </label>
            <input
              type="url"
              placeholder="https://youtube.com/@..."
              value={profile.snsLinks.youtube}
              onChange={(e) => updateSns('youtube', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
              네이버 블로그 / 웹사이트
            </label>
            <input
              type="url"
              placeholder="https://blog.naver.com/..."
              value={profile.snsLinks.blog}
              onChange={(e) => updateSns('blog', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
              카카오톡 채널
            </label>
            <input
              type="url"
              placeholder="https://pf.kakao.com/..."
              value={profile.snsLinks.kakao}
              onChange={(e) => updateSns('kakao', e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono-num border border-[#DCDAD4] rounded-lg"
            />
          </div>
        </div>
      </section>
    </div>
  );
};
