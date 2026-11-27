import { z } from 'zod';
import { requireApiViewer } from '@/lib/auth/authorization';
import { evaluationSchema, issueEvidence, responseText } from '@/lib/assessments/evidence';
import { findDiagnosticConcept } from '@/lib/assessments/repository';
import { diagnostic } from '@/lib/diagnostic';
import { apiError, readJson, requireSameOrigin } from '@/lib/http';
import { evaluateReasoningWithGroq } from '@/services/ai/groq';

const input = z.union([
  z.object({ mode: z.literal('calibration'), selectedOption: z.number().int().min(0).max(3) }),
  z.object({
    conceptTitle: z.literal(diagnostic.concept),
    questionPrompt: z.literal(diagnostic.prompt),
    userResponse: responseText,
  }),
]);

export async function POST(request: Request) {
  try {
    const viewer = await requireApiViewer('student');
    requireSameOrigin(request);
    const body = await readJson(request, input);
    if ('mode' in body) {
      const correctIndex = 1;
      return Response.json({ correctIndex, isCorrect: body.selectedOption === correctIndex });
    }
    const conceptId = await findDiagnosticConcept();
    const raw = await evaluateReasoningWithGroq(body);
    const evaluation = evaluationSchema.parse({ ...raw, concept: diagnostic.concept });
    return Response.json({ evaluation, ...issueEvidence(viewer.id, conceptId, body.userResponse, evaluation) });
  } catch (error) {
    return apiError(error, 'Assessment evaluation');
  }
}
