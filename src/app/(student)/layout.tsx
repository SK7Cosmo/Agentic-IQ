import { Suspense } from 'react';
import { requirePageViewer } from '@/lib/auth/authorization';
import StudentShell from './StudentShell';

async function AuthorizedLayout({ children }: { children: React.ReactNode }) {
  const { fullName, email, role } = await requirePageViewer();
  return <StudentShell viewer={{ fullName, email, role }}>{children}</StudentShell>;
}

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-warm-ivory flex items-center justify-center text-xs text-text-muted">Loading learning studio...</div>}>
      <AuthorizedLayout>{children}</AuthorizedLayout>
    </Suspense>
  );
}
