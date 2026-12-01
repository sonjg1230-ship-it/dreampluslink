import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = error.message || '예기치 않은 오류가 발생했습니다.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed && parsed.error) {
        if (parsed.error.includes('Quota exceeded')) {
          readable = '일일 데이터베이스 무료 사용량 한도를 초과했습니다. 내일 다시 시도하거나 Firebase 요금제를 확인해 주세요.';
        } else if (parsed.error.includes('Missing or insufficient permissions')) {
          readable = `접근 권한이 제한되었습니다 (${parsed.operationType || 'read'} · ${parsed.path || ''}). 로그인 상태를 확인해 주세요.`;
        } else {
          readable = parsed.error;
        }
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F6FB] flex items-center justify-center p-6 text-[#141824]">
          <div className="w-full max-w-[440px] bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold">서비스 연결 중 문제가 발생했습니다</h2>
              <p className="text-xs text-[#525E75] leading-relaxed">{this.state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA] inline-flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>새로고침</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
