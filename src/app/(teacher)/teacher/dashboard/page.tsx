import { Suspense } from 'react';
import { requirePageViewer } from '@/lib/auth/authorization';
import { teacherOverview } from '@/lib/repositories/teacher-view';
import TeacherDashboard from './TeacherDashboard';

async function DashboardContent() {
  const viewer = await requirePageViewer('teacher');
  return <TeacherDashboard overview={await teacherOverview(viewer)} isDemo={viewer.isDemo} />;
}

export default function Page() {
  return <Suspense fallback={null}><DashboardContent /></Suspense>;
}
