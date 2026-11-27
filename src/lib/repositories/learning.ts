import 'server-only';
import { and, asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { assertRole, withViewer, type Viewer } from '@/lib/auth/authorization';
import { assessmentAttempts, assessmentResults, concepts, learnerMastery, modules, revisionSchedule } from '@/lib/db/schema';

const misconception = z.object({ statement: z.string(), explanation: z.string().optional() });

export function readMisconceptions(value: unknown) {
  if (value && typeof value === 'object' && 'misconceptions' in value) value = value.misconceptions;
  if (!Array.isArray(value)) return [];
  return value.flatMap(item => {
    const parsed = misconception.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
}

export function scoreLevel(score: number) {
  return score >= 80 ? 'Mastered' : score >= 60 ? 'Proficient' : score >= 30 ? 'Developing' : 'Beginner';
}

export function studentOverview(viewer: Viewer) {
  assertRole(viewer, 'student');
  return withViewer(viewer, async tx => {
    const curriculum = await tx.select({
      moduleTitle: modules.title, moduleOrder: modules.orderIndex, conceptTitle: concepts.title,
      score: learnerMastery.score,
    }).from(modules).leftJoin(concepts, eq(concepts.moduleId, modules.id))
      .leftJoin(learnerMastery, and(eq(learnerMastery.conceptId, concepts.id), eq(learnerMastery.userId, viewer.id)))
      .orderBy(asc(modules.orderIndex), asc(concepts.orderIndex));
    const results = await tx.select({
      id: assessmentResults.id, concept: assessmentResults.conceptTitle, date: assessmentResults.assessedAt,
      evaluation: assessmentResults.evaluation, score: assessmentResults.score,
    }).from(assessmentResults).where(eq(assessmentResults.userId, viewer.id))
      .orderBy(desc(assessmentResults.assessedAt)).limit(50);
    const attempts = await tx.select({
      id: assessmentAttempts.id, concept: concepts.title, date: assessmentAttempts.createdAt,
      evaluation: assessmentAttempts.misconceptions, score: assessmentAttempts.score,
    }).from(assessmentAttempts).innerJoin(concepts, eq(concepts.id, assessmentAttempts.conceptId))
      .where(eq(assessmentAttempts.userId, viewer.id)).orderBy(desc(assessmentAttempts.createdAt)).limit(50);
    const revisions = await tx.select({
      id: revisionSchedule.id, concept: concepts.title, dueDate: revisionSchedule.dueDate, status: revisionSchedule.status,
    }).from(revisionSchedule).innerJoin(concepts, eq(concepts.id, revisionSchedule.conceptId))
      .where(eq(revisionSchedule.userId, viewer.id)).orderBy(asc(revisionSchedule.dueDate));
    const history = [...results, ...attempts].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 50);
    return {
      curriculum, revisions, history,
      misconceptions: history.flatMap(row => readMisconceptions(row.evaluation).map((item, index) => ({
        ...item, id: `${row.id}-${index}`, concept: row.concept, date: row.date,
      }))),
    };
  });
}
