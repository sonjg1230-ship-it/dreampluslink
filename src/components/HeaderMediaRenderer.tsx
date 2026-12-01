import React, { useEffect, useRef, useState } from 'react';
import { Film, Volume2, VolumeX } from 'lucide-react';
import { MOTION_VIDEO_PRESETS } from '../data/initialState';
import { HeaderMediaType, MotionPresetId } from '../types';

interface HeaderMediaRendererProps {
  mediaType: HeaderMediaType;
  mediaUrl: string;
  motionPreset: MotionPresetId;
  className?: string;
  showSoundToggle?: boolean;
  fitMode?: 'cover' | 'natural';
}

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/shorts/')[1]?.split('/')[0] || null;
      }
      return parsed.searchParams.get('v');
    }
  } catch {
    return null;
  }
  return null;
}

const AmbientMotionCanvas: React.FC<{ presetId: MotionPresetId; className?: string }> = ({
  presetId,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const preset =
    MOTION_VIDEO_PRESETS.find((p) => p.id === presetId) || MOTION_VIDEO_PRESETS[1];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const targetW = Math.max(480, Math.round((rect.width || 480) * dpr));
      const targetH = Math.max(270, Math.round((rect.height || 270) * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    updateCanvasSize();
    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateCanvasSize) : null;
    observer?.observe(canvas);

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId = 0;
    let t = 0;

    const renderFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      const [c1, c2, c3] = preset.colors;

      ctx.fillStyle = c1;
      ctx.fillRect(0, 0, w, h);

      const drawOrb = (
        cx: number,
        cy: number,
        r: number,
        color: string,
        alpha: number
      ) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      };

      drawOrb(
        w * (0.3 + Math.sin(t * 0.7) * 0.16),
        h * (0.4 + Math.cos(t * 0.5) * 0.18),
        w * 0.7,
        c2,
        0.85
      );
      drawOrb(
        w * (0.75 + Math.cos(t * 0.6) * 0.15),
        h * (0.65 + Math.sin(t * 0.8) * 0.15),
        w * 0.65,
        c3,
        0.65
      );

      if (!prefersReduced) {
        t += 0.014;
        animId = requestAnimationFrame(renderFrame);
      }
    };

    renderFrame();
    return () => {
      if (animId) cancelAnimationFrame(animId);
      observer?.disconnect();
    };
  }, [preset]);

  return (
    <canvas
      ref={canvasRef}
      width={960}
      height={540}
      className={`w-full h-full object-cover ${className}`}
      aria-label="모션 배경 영상"
    />
  );
};

export const HeaderMediaRenderer: React.FC<HeaderMediaRendererProps> = ({
  mediaType,
  mediaUrl,
  motionPreset,
  className = '',
  showSoundToggle = true,
  fitMode = 'cover',
}) => {
  const [muted, setMuted] = useState(true);
  const [mediaError, setMediaError] = useState(false);

  useEffect(() => {
    setMediaError(false);
  }, [mediaType, mediaUrl]);

  if (mediaType === 'none') {
    return null;
  }

  if (mediaType === 'motion') {
    return <AmbientMotionCanvas presetId={motionPreset} className={className} />;
  }

  if (mediaType === 'video') {
    const ytId = mediaUrl ? extractYouTubeId(mediaUrl) : null;

    if (ytId) {
      return (
        <div className={`relative w-full h-full overflow-hidden bg-black ${className}`}>
          <iframe
            src={`https://www.youtube.com/embed/${ytId}?autoplay=1&mute=1&loop=1&playlist=${ytId}&controls=0&playsinline=1&modestbranding=1`}
            title="프로필 헤더 영상"
            allow="autoplay; encrypted-media"
            className="w-full h-[140%] -mt-[10%] pointer-events-none border-0"
          />
        </div>
      );
    }

    if (!mediaUrl || mediaError) {
      return (
        <div
          className={`w-full h-full bg-[#1C1D20] text-white/75 flex flex-col items-center justify-center gap-1.5 ${className}`}
        >
          <Film className="w-5 h-5 opacity-70" />
          <span className="text-[11px]">MP4/WebM 또는 유튜브 영상 URL을 입력하세요</span>
        </div>
      );
    }

    return (
      <div className={`relative w-full h-full overflow-hidden bg-black ${className}`}>
        <video
          key={mediaUrl}
          src={mediaUrl}
          autoPlay
          loop
          muted={muted}
          playsInline
          onError={() => setMediaError(true)}
          className={`w-full h-full ${fitMode === 'natural' ? 'object-contain' : 'object-cover'}`}
        />
        {showSoundToggle && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setMuted((m) => !m);
            }}
            aria-label={muted ? '영상 소리 켜기' : '영상 소리 끄기'}
            className="absolute top-2.5 right-2.5 z-20 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center hover:bg-black/75 transition-colors"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>
    );
  }

  // Image mode
  if (!mediaUrl || mediaError) {
    return (
      <div
        className={`w-full h-full bg-[#E8E5DE] text-[#66645E] flex items-center justify-center text-xs ${className}`}
      >
        커버 이미지를 선택하세요
      </div>
    );
  }

  return (
    <img
      src={mediaUrl}
      alt="프로필 커버"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setMediaError(true)}
      className={
        fitMode === 'natural'
          ? `w-full h-auto max-h-[460px] object-contain block ${className}`
          : `w-full h-full object-cover ${className}`
      }
    />
  );
};
