import 'server-only';
import { and, eq, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { assessmentResults, concepts, learnerMastery, modules, revisionSchedule, type MasteryUpdate } from '@/lib/db/schema';
import { assertRole, withViewer, type Viewer } from '@/lib/auth/authorization';
import { diagnostic } from '@/lib/diagnostic';
import { HttpError } from '@/lib/http';
import { verifyEvidence } from './evidence';
import { buildMasteryUpdate } from './mastery';

export async function findDiagnosticConcept() {
  const [seeded] = await getDb().select({ id: concepts.id }).from(concepts)
    .where(eq(concepts.slug, 'agent-llm-vs-agent'));
  if (seeded) return seeded.id;
  const matches = await getDb().select({ id: concepts.id }).from(concepts)
    .innerJoin(modules, eq(modules.id, concepts.moduleId))
    .where(and(eq(modules.title, diagnostic.module), eq(concepts.title, diagnostic.concept))).limit(2);
  if (matches.length !== 1) throw new HttpError(404, 'Diagnostic concept is unavailable');
  return matches[0].id;
}

export function recordAssessment(viewer: Viewer, evidence: ReturnType<typeof verifyEvidence>, response: string) {
  assertRole(viewer, 'student');
  if (evidence.owner !== viewer.id) throw new HttpError(403, 'Forbidden');

  return withViewer(viewer, async tx => {
    // Serialize writes by learner so retries and simultaneous attempts cannot double-count evidence.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${viewer.id}, 0))`);
    const [saved] = await tx.select({ masteryUpdate: assessmentResults.masteryUpdate }).from(assessmentResults)
      .where(and(eq(assessmentResults.id, evidence.id), eq(assessmentResults.userId, viewer.id)));
    if (saved?.masteryUpdate) return saved.masteryUpdate;

    const { conceptId, evaluation } = evidence;
    const [concept] = await tx.select({ id: concepts.id }).from(concepts).where(eq(concepts.id, conceptId));
    if (!concept) throw new HttpError(404, 'Diagnostic concept is unavailable');

    let masteryUpdate: MasteryUpdate = {
      masteryUpdated: false, message: 'Mastery not updated for uncertain evaluation',
    };
    if (evaluation.status !== 'uncertain' && evaluation.confidence >= 0.5) {
      const [previous] = await tx.select({ score: learnerMastery.score }).from(learnerMastery)
        .where(and(eq(learnerMastery.userId, viewer.id), eq(learnerMastery.conceptId, conceptId)));
      masteryUpdate = buildMasteryUpdate(previous?.score ?? 0, evaluation, conceptId);
      const change = {
        score: masteryUpdate.finalScore, level: masteryUpdate.masteryLevel, lastAssessedAt: new Date().toISOString(),
      };
      await tx.insert(learnerMastery).values({ userId: viewer.id, conceptId, ...change })
        .onConflictDoUpdate({ target: [learnerMastery.userId, learnerMastery.conceptId], set: change });

      if (change.score < 60) {
        const [pending] = await tx.select({ id: revisionSchedule.id }).from(revisionSchedule).where(and(
          eq(revisionSchedule.userId, viewer.id), eq(revisionSchedule.conceptId, conceptId),
          eq(revisionSchedule.status, 'pending'),
        )).limit(1);
        if (!pending) {
          const intervalDays = change.score < 30 ? 1 : 3;
          await tx.insert(revisionSchedule).values({
            userId: viewer.id, conceptId, intervalDays,
            dueDate: new Date(Date.now() + intervalDays * 86_400_000).toISOString(),
          });
        }
      }
    }

    await tx.insert(assessmentResults).values({
      id: evidence.id, userId: viewer.id, conceptTitle: diagnostic.concept, questionPrompt: diagnostic.prompt,
      userResponse: response, score: evaluation.score, evaluation, masteryUpdate,
    });
    return masteryUpdate;
  });
}

export function readMasteryUpdate(viewer: Viewer, assessmentId: string) {
  assertRole(viewer, 'student');
  return withViewer(viewer, async tx => {
    const [result] = await tx.select({ masteryUpdate: assessmentResults.masteryUpdate }).from(assessmentResults)
      .where(and(eq(assessmentResults.id, assessmentId), eq(assessmentResults.userId, viewer.id)));
    if (!result?.masteryUpdate) throw new HttpError(404, 'Assessment is unavailable');
    return result.masteryUpdate;
  });
}
