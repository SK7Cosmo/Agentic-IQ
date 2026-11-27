import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import { requireApiViewer } from '@/lib/auth/authorization';
import { evaluationSchema, responseText, verifyEvidence } from '@/lib/assessments/evidence';
import { recordAssessment } from '@/lib/assessments/repository';
import { diagnostic } from '@/lib/diagnostic';
import { apiError, HttpError, readJson, requireSameOrigin } from '@/lib/http';

const submission = z.object({
  assessmentId: z.uuid().optional(),
  conceptTitle: z.literal(diagnostic.concept).optional(),
  questionPrompt: z.literal(diagnostic.prompt).optional(),
  userResponse: responseText,
  score: z.number().int().min(0).max(100).optional(),
  evaluation: evaluationSchema.optional(),
  evidence: z.string().min(1).max(32_000),
});

export async function POST(request: Request) {
  try {
    const viewer = await requireApiViewer('student');
    requireSameOrigin(request);
    const body = await readJson(request, submission);
    const evidence = verifyEvidence(body.evidence, viewer.id, body.userResponse);
    if ((body.assessmentId && body.assessmentId !== evidence.id) ||
        (body.score !== undefined && body.score !== evidence.evaluation.score) ||
        (body.evaluation && !isDeepStrictEqual(body.evaluation, evidence.evaluation))) {
      throw new HttpError(400, 'Submission does not match the server evaluation');
    }
    const mastery = await recordAssessment(viewer, evidence, body.userResponse);
    return Response.json({ success: true, assessmentId: evidence.id, mastery });
  } catch (error) {
    return apiError(error, 'Assessment submission');
  }
}
