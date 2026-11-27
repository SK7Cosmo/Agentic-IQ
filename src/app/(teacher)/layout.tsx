import { Suspense } from 'react';
import { requirePageViewer } from '@/lib/auth/authorization';
import TeacherShell from './TeacherShell';

async function AuthorizedLayout({ children }: { children: React.ReactNode }) {
  const { fullName, email, role } = await requirePageViewer('teacher');
  return <TeacherShell viewer={{ fullName, email, role }}>{children}</TeacherShell>;
}

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-warm-ivory flex items-center justify-center text-xs text-text-muted">Loading teacher intelligence...</div>}>
      <AuthorizedLayout>{children}</AuthorizedLayout>
    </Suspense>
  );
}
