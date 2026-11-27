import { z } from 'zod';
import { requireApiViewer } from '@/lib/auth/authorization';
import { readMasteryUpdate } from '@/lib/assessments/repository';
import { apiError, readJson, requireSameOrigin } from '@/lib/http';

export async function POST(request: Request) {
  try {
    const viewer = await requireApiViewer('student');
    requireSameOrigin(request);
    const { assessmentId } = await readJson(request, z.object({ assessmentId: z.uuid() }).strict());
    const mastery = await readMasteryUpdate(viewer, assessmentId);
    return Response.json({ success: true, ...mastery });
  } catch (error) {
    return apiError(error, 'Mastery lookup');
  }
}
