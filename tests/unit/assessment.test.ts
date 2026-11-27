import { issueEvidence, verifyEvidence } from '@/lib/assessments/evidence';
import { buildMasteryUpdate } from '@/lib/assessments/mastery';
import { diagnostic, type Evaluation } from '@/lib/diagnostic';

const owner = 'db6bdbe0-2c28-4de9-9cb2-0b4953bc77e4';
const concept = 'a133a3d0-d684-4c66-af56-04f9776b40b1';
const evaluation: Evaluation = {
  concept: diagnostic.concept, score: 80, confidence: 0.75, understanding_level: 'mastered',
  correct_points: [], missing_points: [], misconceptions: [], feedback: 'Feedback', recommended_action: 'Practice',
};

beforeEach(() => {
  process.env.ASSESSMENT_SIGNING_SECRET = 'unit-test-key-generated-for-evidence-testing';
  jest.useFakeTimers({ now: new Date('2026-11-01T00:00:00Z') });
});
afterEach(() => {
  delete process.env.ASSESSMENT_SIGNING_SECRET;
  jest.useRealTimers();
});

test('signed evidence is restricted to the response, learner and concept', () => {
  const signed = issueEvidence(owner, concept, 'Original answer', evaluation);
  const value = verifyEvidence(signed.evidence, owner, 'Original answer');
  expect(value).toMatchObject({ id: signed.assessmentId, owner, conceptId: concept, evaluation });
  expect(() => verifyEvidence(signed.evidence, concept, 'Original answer')).toThrow('Invalid or expired');
  expect(() => verifyEvidence(signed.evidence, owner, 'Altered answer')).toThrow('Invalid or expired');
});

test('changing the encoded score invalidates signed evidence', () => {
  const { evidence } = issueEvidence(owner, concept, 'Original answer', evaluation);
  const [payload, signature] = evidence.split('.');
  const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString());
  decoded.evaluation.score = 100;
  const altered = Buffer.from(JSON.stringify(decoded)).toString('base64url');
  expect(() => verifyEvidence(altered + '.' + signature, owner, 'Original answer')).toThrow('Invalid or expired');
});

test('expired evidence is rejected', () => {
  const { evidence } = issueEvidence(owner, concept, 'Original answer', evaluation);
  jest.advanceTimersByTime(15 * 60_000);
  expect(() => verifyEvidence(evidence, owner, 'Original answer')).toThrow('Invalid or expired');
});

test('weighted mastery preserves the existing reasoning formula', () => {
  expect(buildMasteryUpdate(30, evaluation, concept)).toEqual({
    masteryUpdated: true, previousScore: 30, finalScore: 56, masteryLevel: 'developing', conceptId: concept,
  });
});
