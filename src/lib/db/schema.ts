import { sql } from 'drizzle-orm';
import {
  boolean, check, index, integer, jsonb, pgEnum, pgTable, text, timestamp, unique, uniqueIndex, uuid,
} from 'drizzle-orm/pg-core';

const id = () => uuid('id').defaultRandom().primaryKey();
const timestampTz = (name: string) => timestamp(name, { withTimezone: true, mode: 'string' });
const createdAt = () => timestampTz('created_at').defaultNow().notNull();

export const userRole = pgEnum('user_role', ['student', 'teacher']);
export const questionType = pgEnum('question_type', ['mcq', 'reasoning', 'scenario']);

export const profiles = pgTable('profiles', {
  id: id(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  role: userRole('role').default('student').notNull(),
  avatarUrl: text('avatar_url'),
  createdAt: createdAt(),
  updatedAt: timestampTz('updated_at').defaultNow().notNull(),
  authSubject: text('auth_subject').unique(),
  isDemo: boolean('is_demo').default(false).notNull(),
});

export const modules = pgTable('modules', {
  id: id(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  orderIndex: integer('order_index').notNull(),
  icon: text('icon'),
  createdAt: createdAt(),
}, table => [index('modules_order_index_idx').on(table.orderIndex), uniqueIndex('modules_title_key').on(table.title)]);

export const concepts = pgTable('concepts', {
  id: id(),
  moduleId: uuid('module_id').notNull().references(() => modules.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  orderIndex: integer('order_index').notNull(),
  prerequisites: jsonb('prerequisites').$type<string[]>().default([]),
  slug: text('slug'),
  createdAt: createdAt(),
}, table => [uniqueIndex('concepts_slug_key').on(table.slug)]);

export const lessons = pgTable('lessons', {
  id: id(),
  conceptId: uuid('concept_id').notNull().references(() => concepts.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  content: text('content').notNull(),
  readingTimeMins: integer('reading_time_mins').default(5),
  orderIndex: integer('order_index').notNull(),
  createdAt: createdAt(),
});

export const questions = pgTable('questions', {
  id: id(),
  conceptId: uuid('concept_id').notNull().references(() => concepts.id, { onDelete: 'cascade' }),
  type: questionType('type').notNull(),
  prompt: text('prompt').notNull(),
  options: jsonb('options').$type<string[]>().default([]),
  correctAnswer: text('correct_answer'),
  explanation: text('explanation').notNull(),
  createdAt: createdAt(),
});

export const learnerMastery = pgTable('learner_mastery', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  conceptId: uuid('concept_id').notNull().references(() => concepts.id, { onDelete: 'cascade' }),
  score: integer('score').default(0),
  level: text('level').default('beginner'),
  lastAssessedAt: timestampTz('last_assessed_at').defaultNow().notNull(),
  createdAt: createdAt(),
}, table => [
  unique('learner_mastery_user_id_concept_id_key').on(table.userId, table.conceptId),
  check('learner_mastery_score_check', sql`${table.score} between 0 and 100`),
  index('idx_learner_mastery_user_id').on(table.userId),
]);

export const assessmentAttempts = pgTable('assessment_attempts', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  conceptId: uuid('concept_id').notNull().references(() => concepts.id, { onDelete: 'cascade' }),
  questionId: uuid('question_id').notNull().references(() => questions.id, { onDelete: 'cascade' }),
  userResponse: text('user_response').notNull(),
  isCorrect: boolean('is_correct'),
  score: integer('score'),
  aiEvaluation: jsonb('ai_evaluation'),
  misconceptions: jsonb('misconceptions').default([]),
  status: text('status').default('completed'),
  createdAt: createdAt(),
}, table => [
  check('assessment_attempts_score_check', sql`${table.score} between 0 and 100`),
  index('idx_assessment_attempts_user_id').on(table.userId),
]);

export type MasteryUpdate = {
  masteryUpdated: true;
  previousScore: number;
  finalScore: number;
  masteryLevel: string;
  conceptId: string;
} | { masteryUpdated: false; message: string };

export const assessmentResults = pgTable('assessment_results', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  conceptTitle: text('concept_title').notNull(),
  questionPrompt: text('question_prompt'),
  userResponse: text('user_response').notNull(),
  score: integer('score'),
  evaluation: jsonb('evaluation'),
  masteryUpdate: jsonb('mastery_update').$type<MasteryUpdate>(),
  assessedAt: timestampTz('assessed_at').defaultNow().notNull(),
  createdAt: createdAt(),
}, table => [
  check('assessment_results_score_check', sql`${table.score} between 0 and 100`),
  index('idx_assessment_results_user_id').on(table.userId),
]);

export const revisionSchedule = pgTable('revision_schedule', {
  id: id(),
  userId: uuid('user_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  conceptId: uuid('concept_id').notNull().references(() => concepts.id, { onDelete: 'cascade' }),
  dueDate: timestampTz('due_date').notNull(),
  intervalDays: integer('interval_days').default(3),
  status: text('status').default('pending'),
  createdAt: createdAt(),
}, table => [index('idx_revision_schedule_user_due').on(table.userId, table.dueDate)]);

export const classes = pgTable('classes', {
  id: id(),
  teacherId: uuid('teacher_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  createdAt: createdAt(),
}, table => [index('idx_classes_teacher_id').on(table.teacherId)]);

export const classMembers = pgTable('class_members', {
  id: id(),
  classId: uuid('class_id').notNull().references(() => classes.id, { onDelete: 'cascade' }),
  studentId: uuid('student_id').notNull().references(() => profiles.id, { onDelete: 'cascade' }),
  joinedAt: timestampTz('joined_at').defaultNow().notNull(),
}, table => [
  unique('class_members_class_id_student_id_key').on(table.classId, table.studentId),
  index('idx_class_members_student_id').on(table.studentId),
]);
