import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getViewer, homeForRole } from '@/lib/auth/authorization';
import LoginForm from './LoginForm';

async function LoginContent() {
  const viewer = await getViewer();
  if (viewer) redirect(homeForRole(viewer.role));
  return <LoginForm />;
}

export default function LoginPage() {
  return <Suspense fallback={null}><LoginContent /></Suspense>;
}
