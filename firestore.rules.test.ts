/**
 * Security Rule Verification Suite — "Dirty Dozen" Adversarial Payloads
 * Run against Firebase Firestore Emulator using @firebase/rules-unit-testing.
 */

export interface DirtyDozenScenario {
  id: number;
  name: string;
  path: string;
  operation: 'create' | 'update' | 'get' | 'list';
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_SCENARIOS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: 'Identity Spoofing on Page Create',
    path: 'pages/victim-page',
    operation: 'create',
    auth: { uid: 'attacker-uid', email_verified: true },
    payload: { ownerId: 'victim-uid', handle: 'victim-page', displayName: 'Fake' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    path: 'pages/unverified-page',
    operation: 'create',
    auth: { uid: 'user-1', email_verified: false },
    payload: { ownerId: 'user-1', handle: 'unverified-page', displayName: 'Unverified' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'ID Poisoning / Invalid Characters',
    path: 'pages/bad..id$poison',
    operation: 'create',
    auth: { uid: 'user-1', email_verified: true },
    payload: { ownerId: 'user-1', handle: 'bad..id$poison', displayName: 'Bad' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection',
    path: 'pages/my-page',
    operation: 'create',
    auth: { uid: 'user-1', email_verified: true },
    payload: { ownerId: 'user-1', handle: 'my-page', displayName: 'OK', isVerifiedBadge: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Owner Transfer / Handle Hijack on Update',
    path: 'pages/my-page',
    operation: 'update',
    auth: { uid: 'user-1', email_verified: true },
    payload: { ownerId: 'other-uid' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Client-Forged Timestamp',
    path: 'pages/forged-time',
    operation: 'create',
    auth: { uid: 'user-1', email_verified: true },
    payload: { ownerId: 'user-1', handle: 'forged-time', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Blanket Collection List Scraping',
    path: 'users',
    operation: 'list',
    auth: { uid: 'user-1', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Cross-Tenant Submission PII Read',
    path: 'pages/victim-page/submissions/sub-1',
    operation: 'get',
    auth: { uid: 'attacker-uid', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Submission Status Shortcutting',
    path: 'pages/victim-page/submissions/sub-bad',
    operation: 'create',
    auth: null,
    payload: {
      pageId: 'victim-page',
      pageOwnerId: 'victim-uid',
      type: 'inquiry-form',
      customerName: 'Attacker',
      contact: 'a@b.com',
      itemTitle: 'Test',
      detail: 'Bypass status',
      amount: 0,
      status: '답변완료',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Terminal State & Immutable Field Mutation on Submission Update',
    path: 'pages/my-page/submissions/sub-done',
    operation: 'update',
    auth: { uid: 'user-1', email_verified: true },
    payload: { amount: 9999999, status: '답변대기' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Subcollection Write',
    path: 'pages/nonexistent-page/submissions/sub-orphan',
    operation: 'create',
    auth: null,
    payload: { pageId: 'nonexistent-page', pageOwnerId: 'nobody', type: 'inquiry-form' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'String & Array Boundary Exhaustion',
    path: 'pages/my-page',
    operation: 'create',
    auth: { uid: 'user-1', email_verified: true },
    payload: {
      ownerId: 'user-1',
      handle: 'my-page',
      displayName: 'Test',
      bio: 'x'.repeat(600),
      blocks: Array.from({ length: 35 }, (_, i) => ({ id: `b-${i}` })),
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];
