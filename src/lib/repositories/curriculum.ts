import 'server-only';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/lib/db';
import { concepts, lessons, modules } from '@/lib/db/schema';

export function moduleOrder(key: string) {
  const match = /^(?:(?:mod|module)-)?([1-9]\d{0,5})$/.exec(key);
  return match ? Number(match[1]) : null;
}

function moduleFilter(key: string) {
  const order = moduleOrder(key);
  return order ? eq(modules.orderIndex, order) : eq(modules.id, key);
}

export function getCurriculumModules() {
  return getDb().select().from(modules).orderBy(asc(modules.orderIndex), asc(modules.id));
}

export async function getCurriculumModule(key: string) {
  if (!moduleOrder(key) && !z.uuid().safeParse(key).success) return [];
  return getDb().select({
    conceptId: concepts.id, title: concepts.title, description: concepts.description, prerequisites: concepts.prerequisites,
    lessonId: lessons.id, lessonTitle: lessons.title, readingTime: lessons.readingTimeMins,
  }).from(modules)
    .innerJoin(concepts, eq(modules.id, concepts.moduleId))
    .leftJoin(lessons, eq(concepts.id, lessons.conceptId))
    .where(moduleFilter(key))
    .orderBy(asc(concepts.orderIndex), asc(lessons.orderIndex), asc(concepts.id), asc(lessons.id));
}

export async function getPublishedLesson(moduleKey: string, lessonId: string) {
  if ((!moduleOrder(moduleKey) && !z.uuid().safeParse(moduleKey).success) || !z.uuid().safeParse(lessonId).success) return null;
  const [lesson] = await getDb().select({
    title: lessons.title, content: lessons.content, readingTimeMins: lessons.readingTimeMins, stage: modules.title,
  }).from(lessons).innerJoin(concepts, eq(lessons.conceptId, concepts.id))
    .innerJoin(modules, eq(concepts.moduleId, modules.id))
    .where(and(moduleFilter(moduleKey), eq(lessons.id, lessonId)));
  return lesson ?? null;
}
