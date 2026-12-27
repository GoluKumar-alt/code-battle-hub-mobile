import { env } from '@/config/env';
import { z } from 'zod';

import { apiClient, ApiClientError } from '@/lib/apiClient';

export const courseSummarySchema = z.object({
  slug: z.string().min(1),
  canonicalSlug: z.string().optional(),
  name: z.string().min(1),
  version: z.string().default(''),
  category: z.string().default('general'),
  categories: z.array(z.string()).default([]),
  summary: z.string().default(''),
  difficulty: z.string().default('Beginner'),
  estimatedHours: z.number().default(8),
  popular: z.boolean().default(false),
  lessonCount: z.number().default(0),
  bookPdfAvailable: z.boolean().default(false),
  topicPdfAvailable: z.boolean().default(false),
  hasAuthoredContent: z.boolean().default(false),
  deprecatedNote: z.string().nullable().optional(),
});

export type CourseSummary = z.infer<typeof courseSummarySchema>;

export const courseCategorySchema = z.object({
  id: z.string().min(1),
  title: z.string().optional(),
  name: z.string().optional(),
  description: z.string().optional(),
  courses: z.array(courseSummarySchema).default([]),
});

export type CourseCategory = z.infer<typeof courseCategorySchema>;

export const catalogResponseSchema = z.object({
  totalCategories: z.number().default(0),
  totalCourses: z.number().default(0),
  totalLessons: z.number().default(0),
  categories: z.array(courseCategorySchema).default([]),
  courses: z.array(courseSummarySchema).default([]),
});

export type LearningCatalog = z.infer<typeof catalogResponseSchema>;

export const lessonMetaSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  sectionTitle: z.string().optional(),
  level: z.string().optional(),
  order: z.number().optional(),
});

export type LessonMeta = z.infer<typeof lessonMetaSchema>;

export const chapterGroupSchema = z.object({
  id: z.string().optional(),
  title: z.string().default('Chapters'),
  level: z.string().optional(),
  lessons: z.array(lessonMetaSchema).default([]),
});

export const courseDetailSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
  version: z.string().default(''),
  category: z.string().default('general'),
  categories: z.array(z.string()).default([]),
  summary: z.string().default(''),
  difficulty: z.string().default('Beginner'),
  estimatedHours: z.number().default(8),
  prerequisites: z.array(z.string()).default([]),
  learningOutcomes: z.array(z.string()).default([]),
  lessonCount: z.number().default(0),
  chapters: z.array(chapterGroupSchema).default([]),
  flatLessons: z.array(lessonMetaSchema).default([]),
  bookPdfAvailable: z.boolean().default(false),
  topicPdfAvailable: z.boolean().default(false),
  availableBookParts: z.array(z.number()).default([]),
  hasAuthoredContent: z.boolean().default(false),
  deprecatedNote: z.string().nullable().optional(),
  userProgress: z
    .object({
      authenticated: z.boolean().default(false),
      completedSlugs: z.array(z.string()).default([]),
      completedCount: z.number().default(0),
      percent: z.number().default(0),
      nextLessonSlug: z.string().nullable().optional(),
    })
    .optional(),
});

export type CourseDetail = z.infer<typeof courseDetailSchema>;

export const lessonQuizItemSchema = z.object({
  id: z.string().min(1),
  question: z.string(),
  options: z.array(z.string()).default([]),
});

export const lessonExerciseSchema = z.object({
  prompt: z.string(),
  starterCode: z.string().default(''),
  hint: z.string().default(''),
  mode: z.string().default('structural'),
  language: z.string().default('text'),
});

export const lessonDetailSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  sectionTitle: z.string().optional(),
  level: z.string().optional(),
  courseSlug: z.string().min(1),
  courseName: z.string().min(1),
  version: z.string().default(''),
  deprecatedNote: z.string().nullable().optional(),
  comingSoon: z.boolean().default(false),
  hasDeepContent: z.boolean().default(false),
  hasCmsContent: z.boolean().default(false),
  whatIs: z.string().optional(),
  whyUsed: z.string().optional(),
  howItWorks: z.string().optional(),
  syntax: z.string().optional(),
  exampleCode: z.string().optional(),
  expectedOutput: z.string().optional(),
  practicalUseCases: z.array(z.string()).default([]),
  commonMistakes: z.array(z.string()).default([]),
  markdownHtml: z.string().nullable().optional(),
  bookPdfAvailable: z.boolean().default(false),
  topicPdfAvailable: z.boolean().default(false),
  availableBookParts: z.array(z.number()).default([]),
  completed: z.boolean().default(false),
  readingCompleted: z.boolean().default(false),
  practiceCompleted: z.boolean().default(false),
  assessmentCompleted: z.boolean().default(false),
  quizBestScore: z.number().default(0),
  quizAttempts: z.number().default(0),
  bookmarked: z.boolean().default(false),
  exercise: lessonExerciseSchema.nullable().optional(),
  quiz: z.array(lessonQuizItemSchema).default([]),
  prevLesson: lessonMetaSchema.nullable().optional(),
  nextLesson: lessonMetaSchema.nullable().optional(),
});

export type LessonDetail = z.infer<typeof lessonDetailSchema>;

export const completeLessonResponseSchema = z.object({
  completed: z.boolean(),
  readingCompleted: z.boolean().default(true),
  xpAwarded: z.number().default(0),
  totalXp: z.number().default(0),
  streakDays: z.number().default(0),
  completedCount: z.number().default(0),
  percent: z.number().default(0),
  badges: z.array(z.string()).default([]),
});

export type CompleteLessonResult = z.infer<typeof completeLessonResponseSchema>;

export const quizSubmitResponseSchema = z.object({
  passed: z.boolean(),
  score: z.number(),
  total: z.number(),
  passScore: z.number(),
  results: z.array(
    z.object({
      id: z.string(),
      qIdx: z.number(),
      selectedIndex: z.number(),
      correct: z.boolean(),
      explanation: z.string(),
    })
  ),
  assessmentCompleted: z.boolean().default(false),
  quizAttempts: z.number().default(1),
  quizBestScore: z.number().default(0),
  xpAwarded: z.number().default(0),
  totalXp: z.number().nullable().optional(),
  requiresAuthToSave: z.boolean().default(false),
});

export type QuizSubmitResult = z.infer<typeof quizSubmitResponseSchema>;

export const learningProgressSummarySchema = z.object({
  username: z.string().nullable().optional(),
  xp: z.number().default(0),
  streakDays: z.number().default(0),
  totalCompletedLessons: z.number().default(0),
  enrolledDetails: z
    .array(
      z.object({
        slug: z.string(),
        name: z.string(),
        completedCount: z.number(),
        lessonCount: z.number(),
        percent: z.number(),
        nextLessonSlug: z.string().nullable().optional(),
        nextLessonTitle: z.string().optional(),
      })
    )
    .default([]),
});

export type LearningProgressSummary = z.infer<typeof learningProgressSummarySchema>;

export const CATALOG_QUERY_KEY = ['learning', 'catalog'] as const;
export const LEARNING_PROGRESS_KEY = ['learning', 'progress', 'me'] as const;
export const COURSE_DETAIL_KEY = (slug: string) => ['learning', 'course', slug] as const;
export const LESSON_DETAIL_KEY = (courseSlug: string, lessonSlug: string) =>
  ['learning', 'lesson', courseSlug, lessonSlug] as const;

function parseOrThrow<T>(schema: z.ZodType<T>, raw: unknown, code: string): T {
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiClientError(
      502,
      code,
      'Received an unexpected response format from the learning service.'
    );
  }
  return parsed.data;
}

export async function fetchLearningCatalog(): Promise<LearningCatalog> {
  const raw = await apiClient.get<unknown>('/api/learning/catalog', {
    skipAuth: true,
    skipAuthRefresh: true,
  });
  return parseOrThrow(catalogResponseSchema, raw, 'INVALID_CATALOG_SCHEMA');
}

export async function fetchCourseDetail(slug: string): Promise<CourseDetail> {
  const raw = await apiClient.get<unknown>(`/api/learning/courses/${encodeURIComponent(slug)}`);
  return parseOrThrow(courseDetailSchema, raw, 'INVALID_COURSE_DETAIL_SCHEMA');
}

export async function fetchLessonDetail(
  courseSlug: string,
  lessonSlug: string
): Promise<LessonDetail> {
  const raw = await apiClient.get<unknown>(
    `/api/learning/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonSlug)}`
  );
  return parseOrThrow(lessonDetailSchema, raw, 'INVALID_LESSON_DETAIL_SCHEMA');
}

export async function fetchMyLearningProgress(): Promise<LearningProgressSummary> {
  const raw = await apiClient.get<unknown>('/api/learning/progress/me');
  return parseOrThrow(learningProgressSummarySchema, raw, 'INVALID_PROGRESS_SCHEMA');
}

export async function markLessonComplete(
  courseSlug: string,
  lessonSlug: string
): Promise<CompleteLessonResult> {
  const raw = await apiClient.post<unknown>('/api/learning/progress/complete', {
    courseSlug,
    lessonSlug,
  });
  return parseOrThrow(completeLessonResponseSchema, raw, 'INVALID_COMPLETE_SCHEMA');
}

export async function submitLessonQuiz(
  courseSlug: string,
  lessonSlug: string,
  answers: number[]
): Promise<QuizSubmitResult> {
  const raw = await apiClient.post<unknown>('/api/learning/quiz/submit', {
    courseSlug,
    lessonSlug,
    answers,
  });
  return parseOrThrow(quizSubmitResponseSchema, raw, 'INVALID_QUIZ_RESULT_SCHEMA');
}

export function buildCourseBookPdfUrl(courseSlug: string, part = 1): string {
  const base = `${env.apiBaseUrl}/api/pdf/book/${encodeURIComponent(courseSlug)}`;
  return part > 1 ? `${base}?part=${encodeURIComponent(String(part))}` : base;
}

export function buildTopicPdfUrl(courseSlug: string, lessonSlug: string): string {
  return `${env.apiBaseUrl}/api/pdf/topic/${encodeURIComponent(courseSlug)}/${encodeURIComponent(lessonSlug)}`;
}
