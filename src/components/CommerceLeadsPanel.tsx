import React, { useState } from 'react';
import { Download, Search } from 'lucide-react';
import { CommerceLeadRecord, RecordStatus, RecordType } from '../types';

interface CommerceLeadsPanelProps {
  records: CommerceLeadRecord[];
  onUpdateStatus: (id: string, status: RecordStatus) => void;
}

const FILTER_OPTIONS: { id: 'all' | RecordType; label: string }[] = [
  { id: 'all', label: '전체 내역' },
  { id: 'group-buy', label: '공동구매 주문' },
  { id: 'digital-product', label: '디지털 상품' },
  { id: 'inquiry-form', label: '문의·신청 폼' },
];

const TYPE_LABEL: Record<RecordType, string> = {
  'group-buy': '공동구매',
  'digital-product': '디지털 상품',
  'inquiry-form': '문의 폼',
};

export const CommerceLeadsPanel: React.FC<CommerceLeadsPanelProps> = ({
  records,
  onUpdateStatus,
}) => {
  const [filter, setFilter] = useState<'all' | RecordType>('all');
  const [query, setQuery] = useState('');

  const filtered = records.filter((rec) => {
    if (filter !== 'all' && rec.type !== filter) return false;
    if (!query.trim()) return true;
    const q = query.trim().toLowerCase();
    return (
      rec.customerName.toLowerCase().includes(q) ||
      rec.itemTitle.toLowerCase().includes(q) ||
      rec.contact.toLowerCase().includes(q) ||
      rec.detail.toLowerCase().includes(q)
    );
  });

  const totalRevenue = records.reduce((sum, r) => sum + r.amount, 0);
  const pendingInquiries = records.filter(
    (r) => r.type === 'inquiry-form' && r.status === '답변대기'
  ).length;

  const handleExportCsv = () => {
    const header = ['번호', '유형', '접수일시', '고객명', '연락처', '항목', '상세/옵션', '결제금액', '상태'];
    const rows = filtered.map((r) => [
      r.id,
      TYPE_LABEL[r.type],
      r.createdAt,
      r.customerName,
      r.contact,
      r.itemTitle,
      r.detail.replace(/,/g, ' '),
      String(r.amount),
      r.status,
    ]);
    const csvContent =
      '\uFEFF' + [header, ...rows].map((row) => row.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `dreamplus-link-records-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E2E8F0] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#EEF2F7]">
        <div className="p-4">
          <div className="text-xs text-[#64748B]">총 판매·공구 매출</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-[#4F46E5]">
            {totalRevenue.toLocaleString('ko-KR')}원
          </div>
          <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
            결제 건수 {records.filter((r) => r.amount > 0).length}건
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#64748B]">공동구매 참여자</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-[#F43F5E]">
            {records.filter((r) => r.type === 'group-buy').length}명
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">실시간 주문 연동</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#64748B]">미처리 문의·신청</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-[#F59E0B]">
            {pendingInquiries}건
          </div>
          <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
            전체 문의 {records.filter((r) => r.type === 'inquiry-form').length}건 중
          </div>
        </div>
      </section>

      {/* Toolbar & Table */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="p-4 border-b border-[#EEF2F7] flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Segmented Filter */}
          <div className="flex items-center gap-1 p-1 bg-[#EEF2FF] rounded-lg overflow-x-auto">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === opt.id
                    ? 'bg-[#4F46E5] text-white shadow-xs'
                    : 'text-[#475569] hover:text-[#4F46E5]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 md:w-56">
              <Search className="w-3.5 h-3.5 text-[#66645E] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="고객명, 상품, 연락처 검색"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-[#DCDAD4] rounded-lg bg-[#FAF9F7] focus:outline-none focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 text-xs font-semibold border border-[#DCDAD4] rounded-lg hover:bg-[#FAF9F7] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV 내보내기</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#ECEAE4] bg-[#FAF9F7] text-[11px] font-semibold text-[#66645E]">
                <th className="py-2.5 px-4 whitespace-nowrap">접수 일시 / 번호</th>
                <th className="py-2.5 px-4 whitespace-nowrap">구분</th>
                <th className="py-2.5 px-4 whitespace-nowrap">고객 / 연락처</th>
                <th className="py-2.5 px-4">상품 · 문의 내용</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">금액</th>
                <th className="py-2.5 px-4 text-right whitespace-nowrap">처리 상태</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEAE4] text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#66645E]">
                    조건에 일치하는 주문 또는 문의 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => {
                  const statusOptions: RecordStatus[] =
                    rec.type === 'inquiry-form'
                      ? ['답변대기', '답변완료']
                      : ['결제완료', '발송완료'];

                  return (
                    <tr key={rec.id} className="hover:bg-[#FCFBF9] transition-colors">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono-num text-[11px] text-[#141413]">{rec.id}</div>
                        <div className="font-mono-num text-[11px] text-[#66645E] mt-0.5">
                          {rec.createdAt}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-[#66645E]">
                        {TYPE_LABEL[rec.type]}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#141413]">{rec.customerName}</div>
                        <div className="text-[11px] text-[#66645E] mt-0.5">{rec.contact}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[280px]">
                        <div className="font-medium text-[#141413] truncate">{rec.itemTitle}</div>
                        <div className="text-[11px] text-[#66645E] truncate mt-0.5">
                          {rec.detail}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-semibold whitespace-nowrap">
                        {rec.amount > 0 ? `${rec.amount.toLocaleString('ko-KR')}원` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <select
                          value={rec.status}
                          disabled={rec.status === '답변완료'}
                          onChange={(e) =>
                            onUpdateStatus(rec.id, e.target.value as RecordStatus)
                          }
                          className={`px-2 py-1 text-[11px] font-semibold border rounded-md bg-white disabled:opacity-75 disabled:cursor-not-allowed ${
                            rec.status === '답변대기'
                              ? 'border-amber-300 text-amber-700'
                              : rec.status === '발송완료' || rec.status === '답변완료'
                              ? 'border-emerald-300 text-emerald-700'
                              : 'border-[#DCDAD4] text-[#141413]'
                          }`}
                        >
                          {statusOptions.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
