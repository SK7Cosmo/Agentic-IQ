import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { requirePageViewer } from '@/lib/auth/authorization';
import { teacherStudentAudit } from '@/lib/repositories/teacher-view';
import StudentDetail, { demoStudentProfiles } from './StudentDetail';

type Props = { params: Promise<{ studentId: string }> };

async function AuditContent({ params }: Props) {
  const viewer = await requirePageViewer('teacher');
  const { studentId } = await params;
  if (viewer.isDemo && Object.hasOwn(demoStudentProfiles, studentId)) {
    return <StudentDetail student={demoStudentProfiles[studentId]} />;
  }
  if (!z.uuid().safeParse(studentId).success) notFound();
  const student = await teacherStudentAudit(viewer, studentId);
  if (!student) notFound();
  return <StudentDetail student={student} />;
}

export default function Page({ params }: Props) {
  return <Suspense fallback={<div className="p-10 text-xs text-text-muted">Loading learner cognitive audit...</div>}>
    <AuditContent params={params} />
  </Suspense>;
}
