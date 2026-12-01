import type { CourseMaster, SpecializationCode } from "./curriculum";

export type FuzzyLabel = "LOW" | "MEDIUM" | "HIGH";
export type OutputFuzzyLabel = "VERY_LOW" | "LOW" | "MEDIUM" | "HIGH" | "VERY_HIGH";

export interface RuleActivationTrace {
  ruleCode: string;
  academicSet: FuzzyLabel;
  competencySet: FuzzyLabel;
  outputSet: OutputFuzzyLabel;
  academicDegree: number;
  competencyDegree: number;
  alpha: number;
  consequentZ?: number;
  weightedContribution?: number;
  description: string;
}

export interface SingletonActivationSummary {
  code: OutputFuzzyLabel;
  labelId: string;
  z: number;
  alphaSum: number;
  alphaMax: number;
}

export interface FuzzyCalculationTrace {
  method?: string;
  academicInput: number;
  competencyInput: number;
  suitabilityScore: number;
  memberships: {
    academic: Record<FuzzyLabel, number>;
    competency: Record<FuzzyLabel, number>;
  };
  ruleActivations: RuleActivationTrace[];
  singletons?: SingletonActivationSummary[];
  centroidNumerator: number;
  centroidDenominator: number;
  samplingStep: number;
  aggregatedCurve: {
    z: number[];
    mu: number[];
  };
}

export interface ClientTestItem {
  id: number;
  orderNo: number;
  prompt: string;
  options: [string, string, string, string];
  selectedDisplayIndex: number | null;
}

export interface ParsedTranscriptRow {
  rowNumber: number;
  semester: number;
  courseCode: string;
  courseName: string;
  credits: number;
  letterGrade: string;
  gradePoints: number;
  normalizedScore: number;
  matchedBy: "CODE" | "NAME";
}

export interface TranscriptParseResult {
  ok: boolean;
  isScannedPdf: boolean;
  sourceType: "EXCEL" | "CSV" | "PDF";
  matchedRows: ParsedTranscriptRow[];
  missingCourseCodes: string[];
  errors: string[];
  warnings: string[];
  rawTextPreview?: string;
}

export interface StudentProfile {
  nim: string;
  fullName: string;
  prodi: string;
  className: string | null;
  angkatan: number;
  semester: number;
  hasSeenOnboarding: boolean;
  preferredSpecializationCode: SpecializationCode | null;
  workflowStatus: "NOT_STARTED" | "GRADES_READY" | "TESTING" | "COMPLETED";
  testLocked: boolean;
  testAttemptCount?: number;
  maxTestAttempts?: number;
  testCompletedAt: string | null;
  lastCalculatedAt: string | null;
}

export interface TestAttemptSummary {
  attemptNumber: number;
  scores: Record<SpecializationCode, number>;
  correctCounts: Record<SpecializationCode, number>;
  totalQuestions: Record<SpecializationCode, number>;
  completedAt: string | null;
}

export interface GradeItem {
  courseCode: string;
  letterGrade: string;
  gradePoints: number;
  normalizedScore: number;
  source: "MANUAL" | "EXCEL" | "PDF";
}

export interface LockedScoreItem {
  specializationCode: SpecializationCode;
  correctCount: number;
  totalQuestions: number;
  competencyScore: number;
}

export interface RecommendationItem {
  specializationCode: SpecializationCode;
  specializationName: string;
  academicScore: number;
  competencyScore: number;
  suitabilityScore: number;
  rankPosition: number;
  reason: string;
  advice: string;
  trace: FuzzyCalculationTrace;
}

export interface StudentDashboardPayload {
  student: StudentProfile;
  courses?: CourseMaster[];
  activeQuestionCount?: number;
  grades: GradeItem[];
  lockedTestScores: LockedScoreItem[];
  testAttempts?: TestAttemptSummary[];
  recommendations: RecommendationItem[];
  preferenceComparison: {
    preferredCode: SpecializationCode;
    preferredName: string;
    status: "SANGAT_SESUAI" | "EVALUASI_MINAT";
    gapToTop: number;
  } | null;
}
