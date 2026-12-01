import React, { useState } from 'react';
import { CommerceLeadRecord, DailyStat, LinkBlock, TrafficSource } from '../types';

interface AnalyticsPanelProps {
  totalVisits: number;
  blocks: LinkBlock[];
  records: CommerceLeadRecord[];
  dailyStats: DailyStat[];
  trafficSources: TrafficSource[];
}

const CHANNEL_BAR_COLORS = ['#F43F5E', '#EF4444', '#F59E0B', '#4F46E5'];

export const AnalyticsPanel: React.FC<AnalyticsPanelProps> = ({
  totalVisits,
  blocks,
  records,
  dailyStats,
  trafficSources,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const clickableBlocks = blocks.filter((b) => b.type !== 'section-header');
  const totalClicks = clickableBlocks.reduce((acc, b) => acc + b.clicks, 0);
  const avgCtr = totalVisits > 0 ? ((totalClicks / totalVisits) * 100).toFixed(1) : '0.0';
  const totalRevenue = records.reduce((acc, r) => acc + r.amount, 0);

  const sortedBlocks = [...clickableBlocks].sort((a, b) => b.clicks - a.clicks);

  // SVG Chart dimensions
  const chartW = 680;
  const chartH = 220;
  const padL = 36;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const maxVal = Math.max(
    100,
    ...dailyStats.map((d) => Math.max(d.visits, d.clicks))
  );

  const getX = (idx: number) =>
    padL + (idx / Math.max(1, dailyStats.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const visitsPath = dailyStats
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.visits).toFixed(1)}`)
    .join(' ');
  const visitsAreaPath = `${visitsPath} L ${getX(dailyStats.length - 1).toFixed(1)} ${(
    padT + plotH
  ).toFixed(1)} L ${getX(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  const clicksPath = dailyStats
    .map((d, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.clicks).toFixed(1)}`)
    .join(' ');
  const clicksAreaPath = `${clicksPath} L ${getX(dailyStats.length - 1).toFixed(1)} ${(
    padT + plotH
  ).toFixed(1)} L ${getX(0).toFixed(1)} ${(padT + plotH).toFixed(1)} Z`;

  return (
    <div className="space-y-6">
      {/* 4-column KPI strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-[#EEF2F7] border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-4 bg-white">
          <div className="text-xs text-[#64748B]">최근 7일 프로필 방문</div>
          <div className="text-xl sm:text-2xl font-bold tabular-nums mt-1 text-[#4F46E5]">
            {totalVisits.toLocaleString('ko-KR')}
          </div>
          <div className="text-[11px] text-[#059669] font-medium mt-1 tabular-nums">
            전주 대비 +18.4%
          </div>
        </div>
        <div className="p-4 bg-white">
          <div className="text-xs text-[#64748B]">총 블록 클릭수</div>
          <div className="text-xl sm:text-2xl font-bold tabular-nums mt-1 text-[#F43F5E]">
            {totalClicks.toLocaleString('ko-KR')}
          </div>
          <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
            활성 블록 {clickableBlocks.filter((b) => b.enabled).length}개 기준
          </div>
        </div>
        <div className="p-4 bg-white">
          <div className="text-xs text-[#64748B]">평균 클릭률 (CTR)</div>
          <div className="text-xl sm:text-2xl font-bold tabular-nums mt-1 text-[#059669]">{avgCtr}%</div>
          <div className="text-[11px] text-[#64748B] mt-1">방문 대비 링크 이동 비율</div>
        </div>
        <div className="p-4 bg-white">
          <div className="text-xs text-[#64748B]">누적 전환 매출</div>
          <div className="text-xl sm:text-2xl font-bold tabular-nums mt-1 text-[#D97706]">
            {totalRevenue.toLocaleString('ko-KR')}원
          </div>
          <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
            주문 {records.filter((r) => r.amount > 0).length}건 완료
          </div>
        </div>
      </section>

      {/* Chart + Traffic Sources */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-sm font-bold text-[#141824]">일별 방문수 · 클릭 추이</h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                프리뷰 또는 공개 페이지에서 블록을 클릭하면 오늘(11/30) 수치가 실시간으로 올라갑니다.
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-[#475569] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-1 rounded-full bg-[#4F46E5] inline-block" />
                방문수
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-1 rounded-full bg-[#F43F5E] inline-block" />
                클릭수
              </span>
            </div>
          </div>

          <div className="relative w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-auto min-w-[340px]"
              role="img"
              aria-label="일별 방문 및 클릭 추이 차트"
            >
              <defs>
                <linearGradient id="visitsAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#4F46E5" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#4F46E5" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="clicksAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Grid lines */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padT + plotH * (1 - ratio);
                const val = Math.round(maxVal * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#EEF2F7"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-[#64748B] text-[10px] font-mono-num"
                    >
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Area Fills */}
              <path d={visitsAreaPath} fill="url(#visitsAreaGrad)" />
              <path d={clicksAreaPath} fill="url(#clicksAreaGrad)" />

              {/* Lines */}
              <path
                d={visitsPath}
                fill="none"
                stroke="#4F46E5"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={clicksPath}
                fill="none"
                stroke="#F43F5E"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Points & Hover Areas */}
              {dailyStats.map((d, i) => {
                const x = getX(i);
                const yV = getY(d.visits);
                const yC = getY(d.clicks);
                const active = hoveredIdx === i;
                return (
                  <g key={d.label}>
                    {active && (
                      <line
                        x1={x}
                        y1={padT}
                        x2={x}
                        y2={padT + plotH}
                        stroke="#A5B4FC"
                        strokeDasharray="3 3"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={yV}
                      r={active ? 4.5 : 3}
                      fill="#4F46E5"
                    />
                    <circle
                      cx={x}
                      cy={yC}
                      r={active ? 4.5 : 3}
                      fill="#F43F5E"
                    />
                    <text
                      x={x}
                      y={chartH - 8}
                      textAnchor="middle"
                      className="fill-[#64748B] text-[10px] font-mono-num"
                    >
                      {d.label}
                    </text>
                    <rect
                      x={x - 24}
                      y={padT}
                      width={48}
                      height={plotH + padB}
                      fill="transparent"
                      className="cursor-pointer"
                      onClick={() => setHoveredIdx(i)}
                      onMouseEnter={() => setHoveredIdx(i)}
                      onMouseLeave={() => setHoveredIdx(null)}
                    />
                  </g>
                );
              })}
            </svg>

            {hoveredIdx !== null && dailyStats[hoveredIdx] && (
              <div className="mt-2 px-3 py-1.5 bg-[#EEF2FF] border border-[#C7D2FE] rounded-lg text-xs flex items-center justify-between tabular-nums">
                <span className="font-semibold text-[#312E81]">
                  {dailyStats[hoveredIdx].label} 상세
                </span>
                <span className="text-[#4338CA]">
                  방문 {dailyStats[hoveredIdx].visits.toLocaleString('ko-KR')}명 · 클릭{' '}
                  {dailyStats[hoveredIdx].clicks.toLocaleString('ko-KR')}회 (CTR{' '}
                  {(
                    (dailyStats[hoveredIdx].clicks /
                      Math.max(1, dailyStats[hoveredIdx].visits)) *
                    100
                  ).toFixed(1)}
                  %)
                </span>
              </div>
            )}
          </div>
        </section>

        <section className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[#141824]">유입 채널 분포</h2>
            <p className="text-xs text-[#64748B] mt-0.5">방문자가 어디에서 유입되었는지 확인합니다.</p>
          </div>

          <div className="space-y-3.5">
            {trafficSources.map((src, idx) => (
              <div key={src.channel} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[#141824] truncate pr-2">{src.channel}</span>
                  <span className="font-mono-num text-[#64748B] shrink-0">
                    {src.sharePct}% ({src.visits.toLocaleString('ko-KR')})
                  </span>
                </div>
                <div className="w-full h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${src.sharePct}%`,
                      backgroundColor: CHANNEL_BAR_COLORS[idx % CHANNEL_BAR_COLORS.length],
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Block CTR Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EEF2F7]">
          <h2 className="text-sm font-bold text-[#141824]">블록별 클릭 성과 순위</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#EEF2F7] bg-[#F8FAFC] text-[11px] font-semibold text-[#64748B]">
                <th className="py-2.5 px-5">순위 / 블록 제목</th>
                <th className="py-2.5 px-4 whitespace-nowrap">블록 유형</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">클릭수</th>
                <th className="py-2.5 px-5 text-right whitespace-nowrap">점유율</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F7] text-xs">
              {sortedBlocks.map((b, idx) => {
                const share = totalClicks > 0 ? ((b.clicks / totalClicks) * 100).toFixed(1) : '0.0';
                const typeText =
                  b.type === 'group-buy'
                    ? '공동구매'
                    : b.type === 'digital-product'
                    ? '디지털 상품'
                    : b.type === 'inquiry-form'
                    ? '문의 폼'
                    : b.type === 'media'
                    ? '미디어'
                    : '일반 링크';

                return (
                  <tr key={b.id} className="hover:bg-[#F8FAFF]">
                    <td className="py-3 px-5">
                      <span className="font-mono-num text-[#4F46E5] font-semibold mr-2.5">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="font-semibold text-[#141824]">{b.title}</span>
                    </td>
                    <td className="py-3 px-4 text-[#64748B] whitespace-nowrap">{typeText}</td>
                    <td className="py-3 px-4 text-right font-mono-num font-semibold whitespace-nowrap text-[#141824]">
                      {b.clicks.toLocaleString('ko-KR')}
                    </td>
                    <td className="py-3 px-5 text-right font-mono-num text-[#64748B] whitespace-nowrap">
                      {share}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
