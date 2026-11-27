import 'server-only';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { diagnostic, type Evaluation } from '@/lib/diagnostic';
import { HttpError } from '@/lib/http';

export const evaluationSchema = z.object({
  concept: z.string().min(1).max(254),
  score: z.number().int().min(0).max(100),
  confidence: z.number().min(0).max(1),
  understanding_level: z.enum(['beginner', 'developing', 'proficient', 'mastered']),
  correct_points: z.array(z.string()),
  missing_points: z.array(z.string()),
  misconceptions: z.array(z.object({ statement: z.string(), explanation: z.string() })),
  feedback: z.string(),
  recommended_action: z.string(),
  status: z.literal('uncertain').optional(),
});

export const responseText = z.string().trim().min(1).max(12_000);
const receipt = z.object({
  id: z.uuid(),
  owner: z.uuid(),
  conceptId: z.uuid(),
  responseHash: z.string(),
  expiresAt: z.number().int(),
  evaluation: evaluationSchema,
});

function sign(encoded: string) {
  const secret = process.env.ASSESSMENT_SIGNING_SECRET;
  if (!secret || secret.length < 32) throw new Error('ASSESSMENT_SIGNING_SECRET is required');
  return createHmac('sha256', secret).update(encoded).digest();
}

function hashResponse(response: string) {
  return createHash('sha256').update(response).digest('hex');
}

export function issueEvidence(owner: string, conceptId: string, response: string, evaluation: Evaluation) {
  const id = randomUUID();
  const encoded = Buffer.from(JSON.stringify({
    id, owner, conceptId, responseHash: hashResponse(response),
    expiresAt: Date.now() + 15 * 60_000,
    evaluation: { ...evaluation, concept: diagnostic.concept },
  })).toString('base64url');
  return { assessmentId: id, evidence: encoded + '.' + sign(encoded).toString('base64url') };
}

export function verifyEvidence(evidence: string, owner: string, response: string) {
  const [encoded, signature, extra] = evidence.split('.');
  const invalid = () => new HttpError(400, 'Invalid or expired evaluation. Evaluate your response again.');
  if (!encoded || !signature || extra !== undefined || !/^[\w-]+$/.test(encoded) || !/^[\w-]+$/.test(signature)) {
    throw invalid();
  }
  const expected = sign(encoded);
  const supplied = Buffer.from(signature, 'base64url');
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) throw invalid();
  const parsed = receipt.safeParse(JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')));
  if (!parsed.success || parsed.data.owner !== owner || parsed.data.expiresAt <= Date.now() ||
      parsed.data.responseHash !== hashResponse(response)) throw invalid();
  return parsed.data;
}
