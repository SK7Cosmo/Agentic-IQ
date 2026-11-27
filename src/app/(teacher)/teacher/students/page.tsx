import { Suspense } from 'react';
import { requirePageViewer } from '@/lib/auth/authorization';
import { teacherOverview } from '@/lib/repositories/teacher-view';
import StudentDirectory from './StudentDirectory';

async function DirectoryContent() {
  const viewer = await requirePageViewer('teacher');
  const overview = await teacherOverview(viewer);
  return <StudentDirectory roster={overview.students} isDemo={viewer.isDemo} />;
}

export default function Page() {
  return <Suspense fallback={null}><DirectoryContent /></Suspense>;
}
