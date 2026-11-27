import 'server-only';
import type { Viewer } from '@/lib/auth/authorization';
import { teacherClassRecords, type StudentStatus } from './classes';
import { getCurriculumModules } from './curriculum';

export interface StudentRosterItem {
  id: string;
  name: string;
  email: string;
  mastery: number;
  status: StudentStatus;
  struggles: string;
  lastActive: string;
  conceptsCompleted: number;
  totalConcepts: number;
  misconceptions: number;
  archetype: string;
}

type Severity = 'High' | 'Medium' | 'Low';

export type StudentAudit = Pick<StudentRosterItem,
  'name' | 'email' | 'mastery' | 'status' | 'archetype' | 'lastActive' | 'conceptsCompleted' | 'totalConcepts'> & {
  cognitivePillars: { name: string; score: number | null }[];
  misconceptions: { concept: string; statement: string; severity: Severity }[];
  recentActivity: { type: 'assessment' | 'lesson' | 'drill'; description: string; date: string; score?: number }[];
};

export type TeacherOverview = {
  students: StudentRosterItem[];
  misconceptions: { concept: string; statement: string; severity: Severity; affectedStudents: number }[];
};

function severity(count: number): Severity {
  return count >= 3 ? 'High' : count >= 2 ? 'Medium' : 'Low';
}

export async function teacherOverview(viewer: Viewer): Promise<TeacherOverview> {
  const records = await teacherClassRecords(viewer);
  const common = new Map<string, { concept: string; statement: string; members: Set<string> }>();
  const students = records.map(({ scores, assessments, misconceptions, ...student }) => {
    for (const item of misconceptions) {
      const key = item.concept + '\n' + item.statement;
      const aggregate = common.get(key) ?? { ...item, members: new Set<string>() };
      aggregate.members.add(student.id);
      common.set(key, aggregate);
    }
    return {
      ...student, misconceptions: misconceptions.length,
      archetype: assessments.length || scores.length ? 'Assessment history available' : 'Awaiting first assessment',
    };
  });
  const misconceptions = Array.from(common.values(), ({ concept, statement, members }) => ({
    concept, statement, affectedStudents: members.size, severity: severity(members.size),
  })).sort((a, b) => b.affectedStudents - a.affectedStudents).slice(0, 6);
  return { students, misconceptions };
}

export async function teacherStudentAudit(viewer: Viewer, studentId: string): Promise<StudentAudit | null> {
  const [record] = await teacherClassRecords(viewer, { studentId });
  if (!record) return null;
  const catalog = await getCurriculumModules();
  const { scores, assessments, misconceptions, ...student } = record;
  const pillars = new Map<string, number[]>();
  for (const score of scores) {
    if (score.score === null) continue;
    const values = pillars.get(score.module) ?? [];
    values.push(score.score);
    pillars.set(score.module, values);
  }

  return {
    ...student,
    archetype: assessments.length || scores.length ? 'Assessment history available' : 'Awaiting first assessment',
    cognitivePillars: catalog.slice(0, 5).map(({ title }) => {
      const values = pillars.get(title);
      const score = values ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : null;
      return { name: title, score };
    }),
    misconceptions: misconceptions.map(item => ({ ...item, severity: severity(misconceptions.filter(
      other => other.concept === item.concept && other.statement === item.statement,
    ).length) })),
    recentActivity: assessments.map(assessment => ({
      type: 'assessment', description: assessment.concept,
      date: new Date(assessment.date).toISOString().slice(0, 10), score: assessment.score ?? undefined,
    })),
  };
}
