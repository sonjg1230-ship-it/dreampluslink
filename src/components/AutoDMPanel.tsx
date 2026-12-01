import React, { useState } from 'react';
import { MessageCircle, Plus, Send, Trash2 } from 'lucide-react';
import { AutoDMLog, AutoDMRule, LinkBlock } from '../types';

interface AutoDMPanelProps {
  rules: AutoDMRule[];
  logs: AutoDMLog[];
  blocks: LinkBlock[];
  onChangeRules: (rules: AutoDMRule[]) => void;
  onSimulateTrigger: (payload: {
    ruleId: string | null;
    instagramUser: string;
    commentText: string;
    isFollower: boolean;
    status: AutoDMLog['status'];
    dmPreview: string;
  }) => void;
}

export const AutoDMPanel: React.FC<AutoDMPanelProps> = ({
  rules,
  logs,
  blocks,
  onChangeRules,
  onSimulateTrigger,
}) => {
  const linkableBlocks = blocks.filter((b) => b.type !== 'section-header');

  // New rule creation form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newKeywords, setNewKeywords] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newTargetBlockId, setNewTargetBlockId] = useState(linkableBlocks[0]?.id || '');
  const [newFollowerOnly, setNewFollowerOnly] = useState(true);

  // Live comment simulator
  const [simUser, setSimUser] = useState('@minsu_daily');
  const [simComment, setSimComment] = useState('디퓨저 공구 링크 궁금해요!');
  const [simIsFollower, setSimIsFollower] = useState(true);
  const [lastSimResult, setLastSimResult] = useState<string | null>(null);

  const toggleRule = (id: string) => {
    onChangeRules(rules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  const deleteRule = (id: string) => {
    onChangeRules(rules.filter((r) => r.id !== id));
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    const keywords = newKeywords
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
    if (!newName.trim() || keywords.length === 0 || !newMessage.trim()) return;

    const created: AutoDMRule = {
      id: `dm-${Date.now()}`,
      name: newName.trim(),
      postTitle: newPostTitle.trim() || '전체 게시물 및 릴스',
      keywords,
      messageTemplate: newMessage.trim(),
      targetBlockId: newTargetBlockId || linkableBlocks[0]?.id || '',
      followerOnly: newFollowerOnly,
      enabled: true,
      sentCount: 0,
      clickCount: 0,
    };

    onChangeRules([created, ...rules]);
    setNewName('');
    setNewPostTitle('');
    setNewKeywords('');
    setNewMessage('');
    setShowCreateForm(false);
  };

  const runSimulation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!simComment.trim()) return;

    const normalized = simComment.trim().toLowerCase();
    const matched = rules.find(
      (rule) =>
        rule.enabled &&
        rule.keywords.some((kw) => normalized.includes(kw.toLowerCase()))
    );

    if (!matched) {
      onSimulateTrigger({
        ruleId: null,
        instagramUser: simUser.trim() || '@guest_user',
        commentText: simComment.trim(),
        isFollower: simIsFollower,
        status: '키워드 미매칭',
        dmPreview: '일치하는 활성 키워드 규칙이 없어 DM을 발송하지 않았습니다.',
      });
      setLastSimResult('매칭되는 활성 키워드가 없어 발송이 건너뛰어졌습니다.');
      return;
    }

    if (matched.followerOnly && !simIsFollower) {
      onSimulateTrigger({
        ruleId: matched.id,
        instagramUser: simUser.trim() || '@guest_user',
        commentText: simComment.trim(),
        isFollower: false,
        status: '미팔로우 보류',
        dmPreview: '팔로워 전용 발송 설정으로 인해 팔로우 확인 요청 메시지가 대기 중입니다.',
      });
      setLastSimResult(`[${matched.name}] 매칭됨 — 미팔로우 상태여서 보류 처리되었습니다.`);
      return;
    }

    const linkedBlock = blocks.find((b) => b.id === matched.targetBlockId);
    const previewText = `${matched.messageTemplate}${
      linkedBlock ? ` [연결 블록: ${linkedBlock.title}]` : ''
    }`;

    onSimulateTrigger({
      ruleId: matched.id,
      instagramUser: simUser.trim() || '@guest_user',
      commentText: simComment.trim(),
      isFollower: true,
      status: '발송완료',
      dmPreview: previewText,
    });
    setLastSimResult(`[${matched.name}] 즉시 DM 발송이 완료되었습니다.`);
  };

  const totalSent = rules.reduce((acc, r) => acc + r.sentCount, 0);
  const totalClicks = rules.reduce((acc, r) => acc + r.clickCount, 0);
  const dmCtr = totalSent > 0 ? ((totalClicks / totalSent) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E2E8F0] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#EEF2F7]">
        <div className="p-4">
          <div className="text-xs text-[#64748B]">활성 자동 DM 규칙</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-[#4F46E5]">
            {rules.filter((r) => r.enabled).length}개
          </div>
          <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
            전체 {rules.length}개 등록됨
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#64748B]">누적 자동 DM 발송</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-[#F43F5E]">
            {totalSent.toLocaleString('ko-KR')}건
          </div>
          <div className="text-[11px] text-[#64748B] mt-1">댓글 키워드 자동 응답</div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#64748B]">DM 내 링크 전환율</div>
          <div className="text-2xl font-bold tabular-nums mt-1 text-[#059669]">{dmCtr}%</div>
          <div className="text-[11px] text-[#64748B] mt-1 tabular-nums">
            유효 클릭 {totalClicks.toLocaleString('ko-KR')}회
          </div>
        </div>
      </section>

      {/* Rules Management */}
      <section className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#EEF2F7] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#141824]">댓글 키워드 자동 DM 규칙</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              릴스·게시물 댓글에 특정 키워드가 감지되면 멀티링크 상품/URL을 DM으로 즉시 발송합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="px-3.5 py-2 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showCreateForm ? '닫기' : '새 규칙 만들기'}</span>
          </button>
        </div>

        {showCreateForm && (
          <form
            onSubmit={handleCreateRule}
            className="p-5 border-b border-[#ECEAE4] bg-[#FCFBF9] space-y-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                  규칙 이름
                </label>
                <input
                  type="text"
                  required
                  placeholder="예: 가을 니트 공구 링크 발송"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                  대상 게시물 / 릴스
                </label>
                <input
                  type="text"
                  placeholder="예: 릴스 - 출근룩 코디 추천"
                  value={newPostTitle}
                  onChange={(e) => setNewPostTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                  트리거 키워드 (쉼표로 구분)
                </label>
                <input
                  type="text"
                  required
                  placeholder="예: 정보, 링크, 어디꺼, 가격"
                  value={newKeywords}
                  onChange={(e) => setNewKeywords(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                  DM에 연결할 멀티링크 블록
                </label>
                <select
                  value={newTargetBlockId}
                  onChange={(e) => setNewTargetBlockId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white"
                >
                  {linkableBlocks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#66645E] mb-1">
                발송할 DM 메시지 내용
              </label>
              <textarea
                rows={2}
                required
                placeholder="댓글 감사합니다! 요청하신 링크 아래 버튼으로 바로 확인하실 수 있어요."
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#DCDAD4] rounded-lg bg-white resize-none"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#141413] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newFollowerOnly}
                  onChange={(e) => setNewFollowerOnly(e.target.checked)}
                  className="rounded border-[#DCDAD4]"
                />
                <span>팔로워에게만 자동 DM 발송</span>
              </label>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold bg-[#4F46E5] text-white rounded-lg hover:bg-[#4338CA]"
              >
                규칙 저장
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[#EEF2F7]">
          {rules.map((rule) => {
            const targetBlock = blocks.find((b) => b.id === rule.targetBlockId);
            return (
              <div
                key={rule.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#F8FAFF] transition-colors"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-[#64748B]">
                    <span className={rule.enabled ? 'text-[#059669] font-semibold' : 'text-[#64748B]'}>
                      {rule.enabled ? '자동 발송 중' : '일시정지'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{rule.postTitle}</span>
                    {rule.followerOnly && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>팔로워 전용</span>
                      </>
                    )}
                  </div>
                  <div className="text-sm font-bold text-[#141824]">{rule.name}</div>
                  <div className="text-xs text-[#64748B]">
                    키워드: <span className="font-medium text-[#4F46E5]">{rule.keywords.join(', ')}</span>
                    {targetBlock && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>연결: {targetBlock.title}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 shrink-0">
                  <div className="text-right tabular-nums">
                    <div className="text-xs font-bold text-[#141824]">
                      발송 {rule.sentCount.toLocaleString('ko-KR')}건
                    </div>
                    <div className="text-[11px] text-[#64748B]">
                      클릭 {rule.clickCount.toLocaleString('ko-KR')}회
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.enabled}
                    aria-label={`${rule.name} 활성화`}
                    onClick={() => toggleRule(rule.id)}
                    className={`w-9 h-5 rounded-full transition-colors p-0.5 ${
                      rule.enabled ? 'bg-[#4F46E5]' : 'bg-[#CBD5E1]'
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        rule.enabled ? 'translate-x-4' : 'translate-x-0'
                      }`}
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteRule(rule.id)}
                    className="p-1.5 text-[#66645E] hover:text-red-600 rounded-md hover:bg-red-50"
                    aria-label="규칙 삭제"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Interactive Simulator + Execution Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-4 h-4 text-[#F43F5E]" />
            <h3 className="text-sm font-bold text-[#141824]">댓글 반응 시뮬레이터</h3>
          </div>
          <p className="text-xs text-[#64748B] leading-relaxed">
            인스타그램 댓글을 가상으로 입력해 키워드 매칭과 팔로워 조건이 올바르게 작동하는지 즉시 테스트해 보세요.
          </p>

          <form onSubmit={runSimulation} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                댓글 작성자 계정
              </label>
              <input
                type="text"
                value={simUser}
                onChange={(e) => setSimUser(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono-num border border-[#CBD5E1] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                테스트 댓글 내용
              </label>
              <input
                type="text"
                value={simComment}
                onChange={(e) => setSimComment(e.target.value)}
                placeholder="예: 노션 템플릿 링크 알려주세요"
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg"
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#141824] cursor-pointer">
              <input
                type="checkbox"
                checked={simIsFollower}
                onChange={(e) => setSimIsFollower(e.target.checked)}
                className="rounded border-[#CBD5E1]"
              />
              <span>작성자가 내 계정을 팔로우 중임</span>
            </label>

            <button
              type="submit"
              className="w-full py-2.5 px-4 text-xs font-semibold bg-[#F43F5E] text-white rounded-lg hover:bg-[#E11D48] flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>자동 DM 발송 테스트 실행</span>
            </button>
          </form>

          {lastSimResult && (
            <div className="p-3 rounded-lg border border-[#C7D2FE] bg-[#EEF2FF] text-xs text-[#312E81]">
              {lastSimResult}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-[#E5E3DD] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEAE4]">
            <h3 className="text-sm font-bold text-[#141413]">최근 자동 DM 발송 기록</h3>
          </div>
          <div className="divide-y divide-[#ECEAE4] max-h-[340px] overflow-y-auto">
            {logs.map((log) => (
              <div key={log.id} className="px-5 py-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-mono-num font-semibold text-[#141413]">
                      {log.instagramUser}
                    </span>
                    <span aria-hidden="true" className="text-[#66645E]">·</span>
                    <span className="text-[#66645E] truncate">{log.matchedRuleName}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums text-[11px]">
                    <span
                      className={
                        log.status === '발송완료'
                          ? 'text-[#16A34A] font-semibold'
                          : log.status === '미팔로우 보류'
                          ? 'text-[#D97706] font-semibold'
                          : 'text-[#66645E]'
                      }
                    >
                      {log.status}
                    </span>
                    <span className="text-[#66645E]">{log.timestamp}</span>
                  </div>
                </div>
                <div className="text-xs text-[#141413]">댓글: "{log.commentText}"</div>
                <div className="text-[11px] text-[#66645E] truncate">응답: {log.dmPreview}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
