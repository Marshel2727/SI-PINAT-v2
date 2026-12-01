import type { SpecializationCode } from "./curriculum";
import type {
  LockedScoreItem,
  RecommendationItem,
  StudentProfile,
  TestAttemptSummary,
} from "./types";

export interface AdminProfile {
  id: number;
  email: string;
  fullName: string;
  isActive: boolean;
  createdAt: string;
}

export type AdminWorkflowStatus = "NOT_STARTED" | "GRADES_READY" | "TESTING" | "COMPLETED";

export type AdminPreferenceStatus = "SANGAT_SESUAI" | "EVALUASI_MINAT" | "TANPA_PREFERENSI";

export interface AdminStudentListItem {
  id: number;
  nim: string;
  fullName: string;
  prodi: string;
  className: string | null;
  angkatan: number;
  semester: number;
  workflowStatus: AdminWorkflowStatus;
  testLocked: boolean;
  testAttemptCount?: number;
  maxTestAttempts?: number;
  preferredSpecializationCode: SpecializationCode | null;
  topSpecializationCode: SpecializationCode | null;
  topSpecializationName: string | null;
  topSuitabilityScore: number | null;
  preferenceStatus: AdminPreferenceStatus | null;
  gradesCount: number;
  lastCalculatedAt: string | null;
  updatedAt: string;
}

export interface AdminDashboardSummary {
  totalStudents: number;
  tekomStudents: number;
  completedCount: number;
  inProgressCount: number;
  notStartedCount: number;
  totalCourses: number;
  totalQuestions: number;
  totalRules: number;
}

export interface AdminTopDistributionItem {
  code: SpecializationCode;
  name: string;
  count: number;
  percentage: number;
}

export interface AdminPreferenceStats {
  sangatSesuai: number;
  evaluasiMinat: number;
  tanpaPreferensi: number;
}

export interface AdminDashboardPayload {
  summary: AdminDashboardSummary;
  topDistribution: AdminTopDistributionItem[];
  preferenceStats: AdminPreferenceStats;
  recentAssessments: AdminStudentListItem[];
}

export interface AdminStudentsPagePayload {
  items: AdminStudentListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminCreateStudentInput {
  nim: string;
  fullName: string;
  prodi?: string;
  className?: string | null;
  angkatan?: number;
  semester?: number;
  password: string;
}

export interface AdminUpdateStudentInput {
  fullName?: string;
  prodi?: string;
  className?: string | null;
  angkatan?: number;
  semester?: number;
}

export interface AdminStudentGradeItem {
  courseCode: string;
  courseNo?: number | null;
  courseName?: string;
  semester?: number | null;
  credits?: number | null;
  letterGrade: string;
  gradePoints: number;
  normalizedScore: number;
  source: string;
}

export interface AdminStudentTestItem {
  orderNo: number;
  questionCode: string;
  specializationCode: SpecializationCode;
  isCorrect: boolean | null;
  answeredAt: string | null;
}

export interface AdminPreferenceComparison {
  preferredCode: SpecializationCode;
  preferredName: string;
  status: "SANGAT_SESUAI" | "EVALUASI_MINAT";
  gapToTop: number;
}

export interface AdminStudentAssessmentPayload {
  student: StudentProfile & { id: number };
  grades: AdminStudentGradeItem[];
  testItems: AdminStudentTestItem[];
  lockedTestScores: LockedScoreItem[];
  testAttempts?: TestAttemptSummary[];
  recommendations: RecommendationItem[];
  preferenceComparison: AdminPreferenceComparison | null;
}

export interface AdminReferenceSpecialization {
  code: SpecializationCode;
  name: string;
  shortName: string;
  tagline: string;
}

export interface AdminReferenceCourse {
  id: number;
  no: number;
  code: string;
  name: string;
  semester: number;
  credits: number;
  weights: Record<string, number>;
  aliases?: string[];
  gradesCount?: number;
}

export interface AdminCourseCreateInput {
  code: string;
  name: string;
  semester: number;
  credits: number;
  weightEs: number;
  weightSc: number;
  weightJdf: number;
  no?: number | null;
  aliases?: string[];
}

export interface AdminCourseUpdateInput {
  code?: string;
  name?: string;
  semester?: number;
  credits?: number;
  weightEs?: number;
  weightSc?: number;
  weightJdf?: number;
  no?: number | null;
  aliases?: string[];
}

export interface AdminCourseWeightItem {
  id: number;
  weightEs: number;
  weightSc: number;
  weightJdf: number;
}

export interface AdminCourseWeightsBulkInput {
  items: AdminCourseWeightItem[];
  recalculateCompleted?: boolean;
}

export interface AdminCourseWeightsBulkResult {
  updatedCount: number;
  recalculatedCount: number;
  skippedCount: number;
  courses: AdminReferenceCourse[];
}

export interface AdminRecalculateResult {
  recalculatedCount: number;
  skippedCount: number;
}

export interface AdminReferenceQuestion {
  id: number;
  code: string;
  specializationCode: SpecializationCode;
  topic: string;
  level: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  correctLetter: string;
  explanation: string;
  isActive: boolean;
  usageCount: number;
  activeTestingCount: number;
}

export interface AdminQuestionCreateInput {
  code: string;
  specializationCode: SpecializationCode;
  topic: string;
  level: string;
  prompt: string;
  options: [string, string, string, string] | string[];
  answerLetter: string;
  explanation: string;
  isActive: boolean;
}

export interface AdminQuestionUpdateInput {
  code?: string;
  specializationCode?: SpecializationCode;
  topic?: string;
  level?: string;
  prompt?: string;
  options?: [string, string, string, string] | string[];
  answerLetter?: string;
  explanation?: string;
  isActive?: boolean;
}

export interface AdminReferenceFuzzySet {
  code: string;
  labelId: string;
  shape: string;
  points: number[];
}

export interface AdminReferenceFuzzyRule {
  code: string;
  academic: string;
  competency: string;
  output: string;
  consequentZ?: number;
  description: string;
}

export interface AdminReferencePayload {
  specializations: AdminReferenceSpecialization[];
  courses: AdminReferenceCourse[];
  questions: AdminReferenceQuestion[];
  fuzzySets: AdminReferenceFuzzySet[];
  outputFuzzySets?: AdminReferenceFuzzySet[];
  fuzzyRules: AdminReferenceFuzzyRule[];
}

export interface AdminSimulatorTrackInput {
  specializationCode: SpecializationCode;
  academicScore: number;
  competencyScore: number;
}

export interface AdminSimulatorRequest {
  tracks: AdminSimulatorTrackInput[];
  preferredCode?: SpecializationCode | null;
}

export interface AdminSimulatorResult {
  recommendations: RecommendationItem[];
  topCodes: SpecializationCode[];
  hasTie: boolean;
  preferenceStatus: string;
  gapToTop: number | null;
}

export interface AdminAuditLogItem {
  id: number;
  adminEmail: string | null;
  adminName: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  detail: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: string;
}
