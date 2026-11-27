import { Suspense } from 'react';
import { requirePageViewer } from '@/lib/auth/authorization';
import DiagnosticAssessment from './DiagnosticAssessment';

async function AuthorizedPage() {
  await requirePageViewer('student');
  return <DiagnosticAssessment />;
}

export default function Page() {
  return <Suspense fallback={null}><AuthorizedPage /></Suspense>;
}
