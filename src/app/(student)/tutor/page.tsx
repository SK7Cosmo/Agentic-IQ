import { Suspense } from 'react';
import { requirePageViewer } from '@/lib/auth/authorization';
import Tutor from './Tutor';

async function AuthorizedPage() {
  await requirePageViewer('student');
  return <Tutor />;
}

export default function Page() {
  return <Suspense fallback={null}><AuthorizedPage /></Suspense>;
}
