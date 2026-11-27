import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { requirePageViewer } from '@/lib/auth/authorization';
import { getPublishedLesson } from '@/lib/repositories/curriculum';
import Lesson from './Lesson';
import { lessonFixtures } from './lesson-fixtures';

type Props = { params: Promise<{ moduleId: string; lessonId: string }> };

async function LessonContent({ params }: Props) {
  await requirePageViewer();
  const { moduleId, lessonId } = await params;
  const preset = Object.hasOwn(lessonFixtures, lessonId) ? lessonFixtures[lessonId] : null;
  if (preset) return <Lesson moduleId={moduleId} lesson={preset} />;
  const stored = await getPublishedLesson(moduleId, lessonId);
  if (!stored) notFound();
  return <Lesson moduleId={moduleId} lesson={{
    title: stored.title, stage: stored.stage, readingTimeMins: stored.readingTimeMins ?? 5,
    body: stored.content.split(/\r?\n\s*\n/), analogy: '', keyPoints: [],
  }} />;
}

export default function LessonPage({ params }: Props) {
  return <Suspense fallback={<div className="p-10 text-xs text-text-muted">Loading lesson laboratory...</div>}>
    <LessonContent params={params} />
  </Suspense>;
}
