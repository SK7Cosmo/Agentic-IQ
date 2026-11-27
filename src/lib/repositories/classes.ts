import 'server-only';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { assertRole, withViewer, type Viewer } from '@/lib/auth/authorization';
import { assessmentAttempts, assessmentResults, classes, classMembers, concepts, learnerMastery, modules, profiles } from '@/lib/db/schema';
import { readMisconceptions } from './learning';

export type StudentStatus = 'Advanced' | 'On Track' | 'Needs Support';

export function teacherClassRecords(viewer: Viewer, options: { studentId?: string; classId?: string } = {}) {
  assertRole(viewer, 'teacher');
  return withViewer(viewer, async tx => {
    const members = await tx.selectDistinct({
      id: profiles.id, name: profiles.fullName, email: profiles.email,
    }).from(classes).innerJoin(classMembers, eq(classMembers.classId, classes.id))
      .innerJoin(profiles, eq(classMembers.studentId, profiles.id))
      .where(and(
        eq(classes.teacherId, viewer.id), eq(profiles.role, 'student'), eq(profiles.isDemo, viewer.isDemo),
        options.classId ? eq(classes.id, options.classId) : undefined,
        options.studentId ? eq(profiles.id, options.studentId) : undefined,
      )).orderBy(asc(profiles.fullName));
    if (!members.length) return [];

    const ids = members.map(member => member.id);
    const [{ totalConcepts }] = await tx.select({ totalConcepts: sql<number>`count(*)::int` }).from(concepts);
    const mastery = await tx.select({
      userId: learnerMastery.userId, score: learnerMastery.score, date: learnerMastery.lastAssessedAt,
      concept: concepts.title, module: modules.title, moduleOrder: modules.orderIndex,
    }).from(learnerMastery).innerJoin(concepts, eq(learnerMastery.conceptId, concepts.id))
      .innerJoin(modules, eq(concepts.moduleId, modules.id)).where(inArray(learnerMastery.userId, ids))
      .orderBy(asc(modules.orderIndex), asc(concepts.orderIndex));
    const results = await tx.select({
      userId: assessmentResults.userId, date: assessmentResults.assessedAt, concept: assessmentResults.conceptTitle,
      score: assessmentResults.score, evaluation: assessmentResults.evaluation,
    }).from(assessmentResults).where(inArray(assessmentResults.userId, ids)).orderBy(desc(assessmentResults.assessedAt));
    const attempts = await tx.select({
      userId: assessmentAttempts.userId, date: assessmentAttempts.createdAt, concept: concepts.title,
      score: assessmentAttempts.score, evaluation: assessmentAttempts.misconceptions,
    }).from(assessmentAttempts).innerJoin(concepts, eq(concepts.id, assessmentAttempts.conceptId))
      .where(inArray(assessmentAttempts.userId, ids)).orderBy(desc(assessmentAttempts.createdAt));

    return members.map(member => {
      const scores = mastery.filter(row => row.userId === member.id && row.score !== null);
      const assessments = [...results, ...attempts].filter(row => row.userId === member.id)
        .sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 25);
      const level = scores.length ? Math.round(scores.reduce((sum, row) => sum + (row.score ?? 0), 0) / scores.length) : 0;
      const lastDate = [...scores, ...assessments].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0]?.date;
      const status: StudentStatus = level >= 80 ? 'Advanced' : level >= 60 ? 'On Track' : 'Needs Support';
      const misconceptions = assessments.flatMap(row => readMisconceptions(row.evaluation)
        .map(item => ({ concept: row.concept, statement: item.statement })));
      return {
        ...member, mastery: level, status, totalConcepts, misconceptions, scores, assessments,
        conceptsCompleted: scores.filter(row => (row.score ?? 0) >= 60).length,
        struggles: misconceptions[0]?.concept ?? 'No flagged misconceptions',
        lastActive: lastDate ? new Date(lastDate).toISOString().slice(0, 10) : 'No activity yet',
      };
    });
  });
}
