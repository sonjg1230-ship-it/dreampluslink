import React, { useState } from 'react';
import { Check, CloudCheck, Copy, ExternalLink, Lock, QrCode, X } from 'lucide-react';

interface ShareModalProps {
  handle: string;
  displayName: string;
  isLivePublished: boolean;
  onClose: () => void;
  onOpenPublicView: () => void;
  onRequestSignIn?: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  handle,
  displayName,
  isLivePublished,
  onClose,
  onOpenPublicView,
  onRequestSignIn,
}) => {
  const [copied, setCopied] = useState(false);
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://dreamplus.link';
  const publicUrl = `${origin}/?p=${encodeURIComponent(handle)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
    } catch {
      // Fallback ignored in restricted iframe
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Deterministic crisp QR-style SVG matrix seeded by handle
  const matrixSize = 11;
  const cells: boolean[] = [];
  for (let r = 0; r < matrixSize; r++) {
    for (let c = 0; c < matrixSize; c++) {
      const isFinder =
        (r < 3 && c < 3) ||
        (r < 3 && c >= matrixSize - 3) ||
        (r >= matrixSize - 3 && c < 3);
      if (isFinder) {
        cells.push(true);
      } else {
        const charCode = handle.charCodeAt((r * matrixSize + c) % Math.max(1, handle.length)) || 42;
        cells.push((charCode + r * 7 + c * 13) % 2 === 0);
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="w-full max-w-[440px] bg-white border border-[#E2E8F0] rounded-xl shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#EEF2F7]">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#4F46E5]" />
            <h3 className="text-sm font-bold text-[#141824]">내 멀티링크 공유 · 배포</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#64748B] hover:text-[#141824]"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {isLivePublished ? (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-800">
              <CloudCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <div>
                <div className="font-semibold">실시간 공개 URL 배포 중</div>
                <div className="text-[11px] text-emerald-700 mt-0.5">
                  아래 주소를 복사해 전달하면 외부 방문자도 모바일 페이지를 보고 주문·문의를 남길 수 있습니다.
                </div>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[#EEF2FF] border border-[#C7D2FE] space-y-2 text-xs text-[#312E81]">
              <div className="flex items-center gap-2 font-semibold">
                <Lock className="w-3.5 h-3.5 text-[#4F46E5] shrink-0" />
                <span>현재 로컬 미리보기 모드입니다</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#4338CA]">
                다른 기기나 외부 방문자에게 이 링크를 공유하려면 Google 로그인으로 페이지를 클라우드에 배포해 주세요.
              </p>
              {onRequestSignIn && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRequestSignIn();
                  }}
                  className="px-3 py-1.5 text-[11px] font-semibold bg-[#4F46E5] text-white rounded-md hover:bg-[#4338CA]"
                >
                  Google 로그인 후 즉시 배포하기
                </button>
              )}
            </div>
          )}

          <div className="flex flex-col items-center text-center pt-1">
            <div className="p-4 border border-[#E2E8F0] rounded-xl bg-[#FAFBFD]">
              <svg
                width="124"
                height="124"
                viewBox={`0 0 ${matrixSize} ${matrixSize}`}
                shapeRendering="crispEdges"
                className="text-[#141824]"
                aria-label="프로필 QR 코드"
              >
                {cells.map((filled, idx) => {
                  const r = Math.floor(idx / matrixSize);
                  const c = idx % matrixSize;
                  return filled ? (
                    <rect
                      key={idx}
                      x={c + 0.08}
                      y={r + 0.08}
                      width={0.84}
                      height={0.84}
                      rx={0.12}
                      fill="currentColor"
                    />
                  ) : null;
                })}
              </svg>
            </div>
            <p className="text-xs font-semibold text-[#141824] mt-3">{displayName}</p>
            <p className="text-[11px] text-[#64748B] mt-0.5 font-mono-num">@{handle}</p>
          </div>

          <div className="flex items-center gap-2 p-2 border border-[#E2E8F0] rounded-lg bg-[#F8FAFC]">
            <input
              type="text"
              readOnly
              value={publicUrl}
              className="flex-1 bg-transparent text-[11px] font-mono-num text-[#141824] px-2 focus:outline-none truncate"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-1.5 text-xs font-semibold bg-[#4F46E5] text-white rounded-md hover:bg-[#4338CA] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '복사됨' : 'URL 복사'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPublicView();
            }}
            className="w-full py-2.5 px-4 text-xs font-semibold border border-[#CBD5E1] text-[#141824] rounded-lg hover:bg-[#F5F7FF] transition-colors flex items-center justify-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>방문자 화면으로 전체 미리보기</span>
          </button>
        </div>
      </div>
    </div>
  );
};
