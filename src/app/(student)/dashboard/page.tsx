import { Suspense } from 'react';
import { requirePageViewer } from '@/lib/auth/authorization';
import { scoreLevel, studentOverview } from '@/lib/repositories/learning';
import StudentDashboard, { type ModuleScore } from './StudentDashboard';

async function DashboardContent() {
  const viewer = await requirePageViewer('student');
  const data = await studentOverview(viewer);
  const byModule = new Map<number, { name: string; scores: number[] }>();
  for (const row of data.curriculum) {
    const entry = byModule.get(row.moduleOrder) ?? { name: row.moduleTitle, scores: [] };
    if (row.score !== null) entry.scores.push(row.score);
    byModule.set(row.moduleOrder, entry);
  }
  const scores: (ModuleScore & { assessed: boolean })[] = Array.from(byModule, ([order, module]) => {
    const assessed = module.scores.length > 0;
    const score = assessed ? Math.round(module.scores.reduce((sum, value) => sum + value, 0) / module.scores.length) : 0;
    return { name: module.name, code: 'M' + order, score, level: assessed ? scoreLevel(score) : 'Unassessed', assessed };
  });
  return <StudentDashboard
    studentName={viewer.fullName.trim().split(/\s+/)[0]} scores={scores} isDemo={viewer.isDemo}
    revisionCount={data.revisions.filter(item => item.status === 'pending' || item.status === 'overdue').length}
    recent={data.history[0] && { concept: data.history[0].concept, score: data.history[0].score }}
    misconception={data.misconceptions[0]}
    solidified={data.curriculum.flatMap(row => row.conceptTitle && row.score !== null && row.score >= 80 ?
      [{ title: row.conceptTitle, score: row.score }] : []).slice(0, 2)}
  />;
}

export default function DashboardPage() {
  return <Suspense fallback={null}><DashboardContent /></Suspense>;
}
