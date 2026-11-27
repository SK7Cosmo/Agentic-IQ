import { HttpError } from '@/lib/http';
import { diagnostic } from '@/lib/diagnostic';
import { issueEvidence } from '@/lib/assessments/evidence';
import { POST as login } from '@/app/api/auth/login/route';
import { POST as submit } from '@/app/api/assessment/submit/route';
import { POST as mastery } from '@/app/api/mastery/update/route';
import { POST as evaluate } from '@/app/api/assessment/evaluate/route';
import { POST as tutor } from '@/app/api/tutor/chat/route';

const actor = 'e5b126cc-b5b7-4b60-9877-b0277959bdd3';
const concept = '98a097d4-4230-425a-9c89-20db55b39dfe';
const requestOrigin = 'https://agenticiq.test';
const mockAuthenticate = jest.fn();
const mockFindViewer = jest.fn();
const mockSignIn = jest.fn();
const mockRecord = jest.fn();
const mockReadMastery = jest.fn();
const mockGroq = jest.fn();

jest.mock('@/lib/auth/authorization', () => ({
  requireApiViewer: (...args: unknown[]) => mockAuthenticate(...args),
  findViewer: (...args: unknown[]) => mockFindViewer(...args),
}));
jest.mock('@/lib/auth/server', () => ({
  getAuth: () => ({ signIn: { email: (...args: unknown[]) => mockSignIn(...args) } }),
}));
jest.mock('@/lib/assessments/repository', () => ({
  findDiagnosticConcept: () => concept,
  recordAssessment: (...args: unknown[]) => mockRecord(...args),
  readMasteryUpdate: (...args: unknown[]) => mockReadMastery(...args),
}));
jest.mock('@/services/ai/groq', () => ({
  evaluateReasoningWithGroq: (...args: unknown[]) => mockGroq(...args),
}));

const evaluation = {
  concept: diagnostic.concept, score: 65, confidence: 0.8, understanding_level: 'proficient' as const,
  correct_points: [], missing_points: [], misconceptions: [], feedback: 'Feedback', recommended_action: 'Practice',
};
const req = (body: unknown, origin = requestOrigin) => new Request(requestOrigin + '/api/test', {
  method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify(body),
});

beforeEach(() => {
  jest.resetAllMocks();
  process.env.ASSESSMENT_SIGNING_SECRET = 'unit-test-key-generated-for-evidence-testing';
  mockAuthenticate.mockResolvedValue({ id: actor, role: 'student' });
});
afterEach(() => {
  delete process.env.ASSESSMENT_SIGNING_SECRET;
  jest.restoreAllMocks();
});

test.each(['teacher', 'student'])('login redirects using the mapped %s profile role', async role => {
  mockSignIn.mockResolvedValue({ data: { user: { id: 'neon-subject', role: 'teacher' }, token: 'upstream-token' } });
  mockFindViewer.mockResolvedValue({ role });
  const response = await login(req({ email: 'teacher-string@example.com', password: 'correct', role: 'teacher' }));
  expect(await response.json()).toEqual({ success: true, role });
  expect(mockSignIn).toHaveBeenCalledWith({ email: 'teacher-string@example.com', password: 'correct' });
  expect(mockFindViewer).toHaveBeenCalledWith('neon-subject');
});

test.each(['INVALID_PASSWORD', 'USER_NOT_FOUND'])('failed sign-in conceals %s', async code => {
  mockSignIn.mockResolvedValue({ data: null, error: { status: 401, code } });
  const response = await login(req({ email: 'learner@example.com', password: 'wrong' }));
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ error: 'Invalid email or password' });
});

test('missing credentials and cross-origin login are refused before auth', async () => {
  expect((await login(req({}))).status).toBe(400);
  expect((await login(req({}, 'https://another.test'))).status).toBe(403);
  expect(mockSignIn).not.toHaveBeenCalled();
});

test('email and upstream role cannot authorize a Neon identity without a profile', async () => {
  mockSignIn.mockResolvedValue({ data: { user: { id: 'neon-subject', role: 'teacher' } } });
  mockFindViewer.mockResolvedValue(null);
  expect((await login(req({ email: 'teacher@example.com', password: 'correct' }))).status).toBe(403);
});

test.each([submit, evaluate, mastery, tutor])('student APIs require a session', async handler => {
  mockAuthenticate.mockRejectedValue(new HttpError(401, 'Unauthorized'));
  expect((await handler(req({}))).status).toBe(401);
});

test('student APIs reject teachers before persistence or inference', async () => {
  mockAuthenticate.mockRejectedValue(new HttpError(403, 'Forbidden'));
  expect((await submit(req({}))).status).toBe(403);
  expect((await evaluate(req({}))).status).toBe(403);
  expect(mockRecord).not.toHaveBeenCalled();
  expect(mockGroq).not.toHaveBeenCalled();
});

test('the canonical diagnostic returns a receipt for a validated Groq evaluation', async () => {
  mockGroq.mockResolvedValue(evaluation);
  const prompt = {
    conceptTitle: diagnostic.concept, questionPrompt: diagnostic.prompt, userResponse: 'Answer',
  };
  expect((await evaluate(req({ ...prompt, questionPrompt: 'Different prompt' }))).status).toBe(400);
  expect(mockGroq).not.toHaveBeenCalled();
  const result = await evaluate(req(prompt));
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual({
    evaluation, assessmentId: expect.any(String), evidence: expect.any(String),
  });
  expect(mockGroq).toHaveBeenCalledWith(prompt);
});

test('submit uses the authenticated owner and rejects client score manipulation', async () => {
  const evidence = issueEvidence(actor, concept, 'Answer', evaluation);
  expect((await submit(req({ ...evidence, userResponse: 'Answer', score: 100 }))).status).toBe(400);
  expect(mockRecord).not.toHaveBeenCalled();
  mockRecord.mockResolvedValue({ masteryUpdated: false, message: 'Recorded' });
  const response = await submit(req({ ...evidence, userResponse: 'Answer', userId: concept }));
  expect(response.status).toBe(200);
  expect(mockRecord).toHaveBeenCalledWith(expect.objectContaining({ id: actor }),
    expect.objectContaining({ owner: actor, evaluation }), 'Answer');
});

test('failed persistence returns a sanitized 500', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => {});
  mockRecord.mockRejectedValue(new Error('private learner response and connection details'));
  const evidence = issueEvidence(actor, concept, 'Answer', evaluation);
  const response = await submit(req({ ...evidence, userResponse: 'Answer' }));
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ error: 'Assessment submission failed' });
});

test('mastery rejects naked scores and only reads the signed submission outcome', async () => {
  expect((await mastery(req({ conceptTitle: diagnostic.concept, newScore: 100 }))).status).toBe(400);
  expect(mockReadMastery).not.toHaveBeenCalled();
  mockReadMastery.mockResolvedValue({ masteryUpdated: true });
  expect((await mastery(req({ assessmentId: concept }))).status).toBe(200);
});
