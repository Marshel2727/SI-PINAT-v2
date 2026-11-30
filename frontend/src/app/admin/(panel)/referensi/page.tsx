"use client";

import { useCallback, useEffect, useId, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Sliders,
  Trash2,
} from "lucide-react";
import { AdminDialog } from "@/components/AdminDialog";
import { adminFetch, AdminApiError } from "@/lib/adminApi";
import type {
  AdminCourseCreateInput,
  AdminCourseUpdateInput,
  AdminCourseWeightsBulkResult,
  AdminQuestionCreateInput,
  AdminQuestionUpdateInput,
  AdminRecalculateResult,
  AdminReferenceCourse,
  AdminReferenceFuzzySet,
  AdminReferencePayload,
  AdminReferenceQuestion,
} from "@/lib/adminTypes";
import {
  onFieldBlur,
  onFieldInput,
  onFieldInvalid,
  validateAdminForm,
} from "@/lib/adminValidation";
import { SPECIALIZATION_MAP } from "@/lib/curriculum";

const COURSE_TRACK_CODES = ["ES-01", "SC-02", "JDF-03"] as const;
type TrackCode = (typeof COURSE_TRACK_CODES)[number];

const MAX_QUESTIONS_PER_TRACK = 10;
const QUESTION_LEVELS = ["Dasar", "Menengah", "Lanjut"] as const;
const ANSWER_LETTERS = ["A", "B", "C", "D"] as const;
type AnswerLetter = (typeof ANSWER_LETTERS)[number];

type WeightDraftMap = Record<number, Record<TrackCode, string>>;

type CourseDialogState =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "edit"; course: AdminReferenceCourse }
  | { kind: "delete"; course: AdminReferenceCourse }
  | { kind: "recalculate" };

type QuestionDialogState =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "edit"; question: AdminReferenceQuestion }
  | { kind: "delete"; question: AdminReferenceQuestion };

const OUTPUT_BADGE_MAP: Record<
  string,
  { short: string; label: string; defaultZ: number; badgeClass: string }
> = {
  VERY_LOW: { short: "SR", label: "Sangat Rendah", defaultZ: 0, badgeClass: "badge badge-danger" },
  LOW: { short: "R", label: "Rendah", defaultZ: 25, badgeClass: "badge admin-badge-muted" },
  MEDIUM: { short: "S", label: "Sedang", defaultZ: 50, badgeClass: "badge" },
  HIGH: { short: "T", label: "Tinggi", defaultZ: 75, badgeClass: "badge badge-success" },
  VERY_HIGH: { short: "ST", label: "Sangat Tinggi", defaultZ: 100, badgeClass: "badge badge-gold" },
};

function FuzzySetTableCard({
  headingId,
  title,
  subtitle,
  paramHeader = "Titik Parameter",
  sets,
  emptyMessage,
}: {
  headingId: string;
  title: string;
  subtitle: string;
  paramHeader?: string;
  sets: AdminReferenceFuzzySet[];
  emptyMessage: string;
}) {
  return (
    <section className="admin-card" style={{ display: "grid", gap: 10 }}>
      <div>
        <h2 id={headingId} className="admin-card-title" style={{ margin: 0 }}>
          {title}
        </h2>
        <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
          {subtitle}
        </p>
      </div>
      <div
        className="admin-table-wrap"
        tabIndex={0}
        role="region"
        aria-labelledby={headingId}
      >
        <table className="admin-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Label</th>
              <th>Bentuk Kurva</th>
              <th>{paramHeader}</th>
            </tr>
          </thead>
          <tbody>
            {sets.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  data-label="Info"
                  style={{ textAlign: "center", color: "var(--text-muted)" }}
                >
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              sets.map((fs) => (
                <tr key={fs.code}>
                  <td data-label="Kode" className="mono">
                    <strong>{fs.code}</strong>
                  </td>
                  <td data-label="Label">{fs.labelId}</td>
                  <td data-label="Bentuk Kurva" className="mono">
                    {fs.shape}
                  </td>
                  <td data-label={paramHeader} className="mono">
                    {fs.shape === "SINGLETON" && fs.points.length === 1
                      ? `z = ${fs.points[0]}`
                      : `[${fs.points.join(", ")}]`}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function toDraftMap(courses: AdminReferenceCourse[]): WeightDraftMap {
  const map: WeightDraftMap = {};
  for (const c of courses) {
    map[c.id] = {
      "ES-01": (c.weights["ES-01"] ?? 0).toFixed(1),
      "SC-02": (c.weights["SC-02"] ?? 0).toFixed(1),
      "JDF-03": (c.weights["JDF-03"] ?? 0).toFixed(1),
    };
  }
  return map;
}

function parseWeightNum(raw: string | undefined): number {
  const n = Number(raw);
  return Number.isFinite(n) ? n : NaN;
}

export default function AdminReferencePage() {
  const coursesHeadingId = useId();
  const questionsHeadingId = useId();
  const inputSetsHeadingId = useId();
  const outputSetsHeadingId = useId();
  const rulesHeadingId = useId();

  const [data, setData] = useState<AdminReferencePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [tab, setTab] = useState<"courses" | "questions" | "fuzzy">("courses");
  const [courseQuery, setCourseQuery] = useState("");
  const [semesterFilter, setSemesterFilter] = useState<"all" | "1" | "2" | "3" | "4">("all");
  const [questionQuery, setQuestionQuery] = useState("");
  const [specFilter, setSpecFilter] = useState("");
  const [questionStatusFilter, setQuestionStatusFilter] = useState<"all" | "active" | "inactive">(
    "all"
  );

  // Inline bulk weights state
  const [weightDrafts, setWeightDrafts] = useState<WeightDraftMap>({});
  const [recalcOnSave, setRecalcOnSave] = useState(true);
  const [savingWeights, setSavingWeights] = useState(false);

  // Course CRUD / Recalculate modal state
  const [dialog, setDialog] = useState<CourseDialogState>({ kind: "none" });
  const [dialogBusy, setDialogBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [bannerSuccess, setBannerSuccess] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Question CRUD modal state
  const [qDialog, setQDialog] = useState<QuestionDialogState>({ kind: "none" });
  const [qDialogBusy, setQDialogBusy] = useState(false);
  const [qDialogError, setQDialogError] = useState<string | null>(null);
  const [qCode, setQCode] = useState("");
  const [qSpecCode, setQSpecCode] = useState<TrackCode>("ES-01");
  const [qTopic, setQTopic] = useState("");
  const [qLevel, setQLevel] = useState("Menengah");
  const [qPrompt, setQPrompt] = useState("");
  const [qOptions, setQOptions] = useState<[string, string, string, string]>(["", "", "", ""]);
  const [qAnswerLetter, setQAnswerLetter] = useState<AnswerLetter>("A");
  const [qExplanation, setQExplanation] = useState("");
  const [qIsActive, setQIsActive] = useState(true);

  // Form fields for create / edit course
  const [fNo, setFNo] = useState("");
  const [fCode, setFCode] = useState("");
  const [fName, setFName] = useState("");
  const [fSemester, setFSemester] = useState("1");
  const [fCredits, setFCredits] = useState("3");
  const [fWeightEs, setFWeightEs] = useState("0.0");
  const [fWeightSc, setFWeightSc] = useState("0.0");
  const [fWeightJdf, setFWeightJdf] = useState("0.0");
  const [fAliases, setFAliases] = useState("");

  const loadReference = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await adminFetch<AdminReferencePayload>("/reference");
      setData(res);
      setWeightDrafts(toDraftMap(res.courses));
    } catch (err) {
      setErrorMsg(
        err instanceof AdminApiError ? err.message : "Gagal memuat data referensi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReference();
  }, [loadReference]);

  const filteredCourses = useMemo(() => {
    if (!data) return [];
    const q = courseQuery.trim().toLowerCase();
    return data.courses.filter((c) => {
      if (semesterFilter !== "all" && String(c.semester) !== semesterFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        `s${c.semester}` === q
      );
    });
  }, [data, courseQuery, semesterFilter]);

  const dirtyCourses = useMemo(() => {
    if (!data) return [];
    return data.courses.filter((c) => {
      const d = weightDrafts[c.id];
      if (!d) return false;
      return COURSE_TRACK_CODES.some((code) => {
        const cur = parseWeightNum(d[code]);
        const orig = Number((c.weights[code] ?? 0).toFixed(2));
        return !Number.isFinite(cur) || Math.abs(cur - orig) > 0.001;
      });
    });
  }, [data, weightDrafts]);

  const invalidWeightCourse = useMemo(() => {
    if (!data) return null;
    for (const c of data.courses) {
      const d = weightDrafts[c.id];
      if (!d) continue;
      for (const code of COURSE_TRACK_CODES) {
        const val = parseWeightNum(d[code]);
        if (!Number.isFinite(val) || val < 0 || val > 1) {
          return `${c.code} (${code})`;
        }
      }
    }
    return null;
  }, [data, weightDrafts]);

  const liveSummary = useMemo(() => {
    const courses = data?.courses ?? [];
    let totalCredits = 0;
    let commonCount = 0;
    const trackCounts: Record<TrackCode, { count: number; credits: number; weightSum: number }> = {
      "ES-01": { count: 0, credits: 0, weightSum: 0 },
      "SC-02": { count: 0, credits: 0, weightSum: 0 },
      "JDF-03": { count: 0, credits: 0, weightSum: 0 },
    };

    for (const c of courses) {
      totalCredits += c.credits;
      const d = weightDrafts[c.id];
      let anyPositive = false;
      for (const code of COURSE_TRACK_CODES) {
        const w = d ? parseWeightNum(d[code]) : (c.weights[code] ?? 0);
        const safeW = Number.isFinite(w) && w > 0 ? w : 0;
        if (safeW > 0) {
          anyPositive = true;
          trackCounts[code].count += 1;
          trackCounts[code].credits += c.credits;
          trackCounts[code].weightSum += safeW;
        }
      }
      if (!anyPositive) commonCount += 1;
    }

    const emptyTracks = COURSE_TRACK_CODES.filter((code) => trackCounts[code].weightSum <= 0);
    return { totalCourses: courses.length, totalCredits, commonCount, trackCounts, emptyTracks };
  }, [data, weightDrafts]);

  const questionSummary = useMemo(() => {
    const questions = data?.questions ?? [];
    const byTrack: Record<TrackCode, { total: number; active: number; sampled: number }> = {
      "ES-01": { total: 0, active: 0, sampled: 0 },
      "SC-02": { total: 0, active: 0, sampled: 0 },
      "JDF-03": { total: 0, active: 0, sampled: 0 },
    };
    let activeTotal = 0;

    for (const q of questions) {
      if (q.isActive) activeTotal += 1;
      const track = byTrack[q.specializationCode as TrackCode];
      if (track) {
        track.total += 1;
        if (q.isActive) track.active += 1;
      }
    }

    let effectivePacketTotal = 0;
    for (const code of COURSE_TRACK_CODES) {
      byTrack[code].sampled = Math.min(MAX_QUESTIONS_PER_TRACK, byTrack[code].active);
      effectivePacketTotal += byTrack[code].sampled;
    }

    return {
      total: questions.length,
      activeTotal,
      inactiveTotal: questions.length - activeTotal,
      effectivePacketTotal,
      byTrack,
    };
  }, [data]);

  const filteredQuestions = useMemo(() => {
    if (!data) return [];
    const qText = questionQuery.trim().toLowerCase();
    return data.questions.filter((item) => {
      if (specFilter && item.specializationCode !== specFilter) return false;
      if (questionStatusFilter === "active" && !item.isActive) return false;
      if (questionStatusFilter === "inactive" && item.isActive) return false;
      if (!qText) return true;
      return (
        item.code.toLowerCase().includes(qText) ||
        item.prompt.toLowerCase().includes(qText) ||
        (item.topic ?? "").toLowerCase().includes(qText)
      );
    });
  }, [data, questionQuery, specFilter, questionStatusFilter]);

  function handleDraftWeightChange(courseId: number, track: TrackCode, value: string) {
    setBannerSuccess(null);
    setBannerError(null);
    setWeightDrafts((prev) => {
      const existing = prev[courseId] ?? { "ES-01": "0.0", "SC-02": "0.0", "JDF-03": "0.0" };
      return {
        ...prev,
        [courseId]: {
          ...existing,
          [track]: value,
        },
      };
    });
  }

  function resetWeightDrafts() {
    if (!data) return;
    setWeightDrafts(toDraftMap(data.courses));
    setBannerError(null);
    setBannerSuccess(null);
  }

  async function handleSaveBulkWeights() {
    if (!data || dirtyCourses.length === 0) return;
    if (invalidWeightCourse) {
      setBannerError(`Nilai bobot ${invalidWeightCourse} harus antara 0.0 hingga 1.0.`);
      return;
    }
    if (liveSummary.emptyTracks.length > 0) {
      setBannerError(
        `Setiap peminatan wajib memiliki minimal 1 MK berbobot > 0 (${liveSummary.emptyTracks.join(", ")} masih 0).`
      );
      return;
    }

    setSavingWeights(true);
    setBannerError(null);
    setBannerSuccess(null);
    try {
      const items = dirtyCourses.map((c) => {
        const d = weightDrafts[c.id];
        return {
          id: c.id,
          weightEs: Number(parseWeightNum(d["ES-01"]).toFixed(2)),
          weightSc: Number(parseWeightNum(d["SC-02"]).toFixed(2)),
          weightJdf: Number(parseWeightNum(d["JDF-03"]).toFixed(2)),
        };
      });
      const res = await adminFetch<AdminCourseWeightsBulkResult>("/courses/weights", {
        method: "PUT",
        body: JSON.stringify({ items, recalculateCompleted: recalcOnSave }),
      });
      setData((prev) => (prev ? { ...prev, courses: res.courses } : prev));
      setWeightDrafts(toDraftMap(res.courses));
      const recalcNote = recalcOnSave
        ? ` · ${res.recalculatedCount} mahasiswa selesai dihitung ulang.`
        : ".";
      setBannerSuccess(`Bobot ${res.updatedCount} mata kuliah berhasil disimpan${recalcNote}`);
    } catch (err) {
      setBannerError(
        err instanceof AdminApiError ? err.message : "Gagal menyimpan perubahan bobot mata kuliah."
      );
    } finally {
      setSavingWeights(false);
    }
  }

  function openCreateDialog() {
    const nextNo =
      data && data.courses.length > 0
        ? Math.max(...data.courses.map((c) => c.no)) + 1
        : 1;
    setDialogError(null);
    setFNo(String(nextNo));
    setFCode("");
    setFName("");
    setFSemester("1");
    setFCredits("3");
    setFWeightEs("0.0");
    setFWeightSc("0.0");
    setFWeightJdf("0.0");
    setFAliases("");
    setDialog({ kind: "create" });
  }

  function openEditDialog(course: AdminReferenceCourse) {
    setDialogError(null);
    setFNo(String(course.no));
    setFCode(course.code);
    setFName(course.name);
    setFSemester(String(course.semester));
    setFCredits(String(course.credits));
    setFWeightEs((course.weights["ES-01"] ?? 0).toFixed(1));
    setFWeightSc((course.weights["SC-02"] ?? 0).toFixed(1));
    setFWeightJdf((course.weights["JDF-03"] ?? 0).toFixed(1));
    setFAliases((course.aliases ?? []).join(", "));
    setDialog({ kind: "edit", course });
  }

  function applyWeightPreset(preset: "COMMON" | TrackCode) {
    setFWeightEs(preset === "ES-01" ? "1.0" : "0.0");
    setFWeightSc(preset === "SC-02" ? "1.0" : "0.0");
    setFWeightJdf(preset === "JDF-03" ? "1.0" : "0.0");
  }

  async function handleCourseSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validateAdminForm(e.currentTarget)) return;

    const wEs = Number(fWeightEs);
    const wSc = Number(fWeightSc);
    const wJdf = Number(fWeightJdf);
    if (
      !Number.isFinite(wEs) || wEs < 0 || wEs > 1 ||
      !Number.isFinite(wSc) || wSc < 0 || wSc > 1 ||
      !Number.isFinite(wJdf) || wJdf < 0 || wJdf > 1
    ) {
      setDialogError("Semua bobot peminatan harus antara 0.0 hingga 1.0.");
      return;
    }

    const aliasesList = fAliases
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const parsedNo = fNo.trim() ? Number(fNo.trim()) : null;

    setDialogBusy(true);
    setDialogError(null);
    setBannerSuccess(null);
    setBannerError(null);

    try {
      if (dialog.kind === "create") {
        const payload: AdminCourseCreateInput = {
          code: fCode.trim().toUpperCase(),
          name: fName.trim(),
          semester: Number(fSemester),
          credits: Number(fCredits),
          weightEs: Number(wEs.toFixed(2)),
          weightSc: Number(wSc.toFixed(2)),
          weightJdf: Number(wJdf.toFixed(2)),
          no: parsedNo,
          aliases: aliasesList,
        };
        const res = await adminFetch<{ course: AdminReferenceCourse }>("/courses", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setDialog({ kind: "none" });
        await loadReference();
        setBannerSuccess(`Mata kuliah ${res.course.code} (${res.course.name}) berhasil ditambahkan.`);
      } else if (dialog.kind === "edit") {
        const payload: AdminCourseUpdateInput = {
          code: fCode.trim().toUpperCase(),
          name: fName.trim(),
          semester: Number(fSemester),
          credits: Number(fCredits),
          weightEs: Number(wEs.toFixed(2)),
          weightSc: Number(wSc.toFixed(2)),
          weightJdf: Number(wJdf.toFixed(2)),
          no: parsedNo,
          aliases: aliasesList,
        };
        const res = await adminFetch<{ course: AdminReferenceCourse }>(
          `/courses/${dialog.course.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        setDialog({ kind: "none" });
        await loadReference();
        setBannerSuccess(`Mata kuliah ${res.course.code} (${res.course.name}) berhasil diperbarui.`);
      }
    } catch (err) {
      setDialogError(
        err instanceof AdminApiError ? err.message : "Gagal menyimpan mata kuliah."
      );
    } finally {
      setDialogBusy(false);
    }
  }

  async function handleConfirmDeleteCourse() {
    if (dialog.kind !== "delete") return;
    setDialogBusy(true);
    setDialogError(null);
    setBannerSuccess(null);
    setBannerError(null);

    try {
      const res = await adminFetch<{ deleted: boolean; code: string; deletedGradesCount: number }>(
        `/courses/${dialog.course.id}`,
        { method: "DELETE" }
      );
      setDialog({ kind: "none" });
      await loadReference();
      setBannerSuccess(
        `Mata kuliah ${res.code} berhasil dihapus (${res.deletedGradesCount} entri nilai terkait ikut dibersihkan).`
      );
    } catch (err) {
      setDialogError(
        err instanceof AdminApiError ? err.message : "Gagal menghapus mata kuliah."
      );
    } finally {
      setDialogBusy(false);
    }
  }

  async function handleConfirmRecalculate() {
    setDialogBusy(true);
    setDialogError(null);
    setBannerSuccess(null);
    setBannerError(null);
    try {
      const res = await adminFetch<AdminRecalculateResult>("/courses/recalculate", {
        method: "POST",
      });
      setDialog({ kind: "none" });
      setBannerSuccess(
        `Hitung ulang selesai: ${res.recalculatedCount} mahasiswa selesai diperbarui` +
          (res.skippedCount > 0 ? ` (${res.skippedCount} dilewati karena nilai tidak lengkap).` : ".")
      );
    } catch (err) {
      setDialogError(
        err instanceof AdminApiError ? err.message : "Gagal menghitung ulang hasil mahasiswa."
      );
    } finally {
      setDialogBusy(false);
    }
  }

  function openCreateQuestionDialog() {
    const defaultTrack: TrackCode =
      specFilter === "SC-02" || specFilter === "JDF-03" ? specFilter : "ES-01";
    setQDialogError(null);
    setQCode("");
    setQSpecCode(defaultTrack);
    setQTopic("");
    setQLevel("Menengah");
    setQPrompt("");
    setQOptions(["", "", "", ""]);
    setQAnswerLetter("A");
    setQExplanation("");
    setQIsActive(true);
    setQDialog({ kind: "create" });
  }

  function openEditQuestionDialog(question: AdminReferenceQuestion) {
    setQDialogError(null);
    setQCode(question.code);
    setQSpecCode(
      (COURSE_TRACK_CODES.includes(question.specializationCode as TrackCode)
        ? question.specializationCode
        : "ES-01") as TrackCode
    );
    setQTopic(question.topic ?? "");
    setQLevel(question.level || "Menengah");
    setQPrompt(question.prompt);
    setQOptions([
      question.options[0] ?? "",
      question.options[1] ?? "",
      question.options[2] ?? "",
      question.options[3] ?? "",
    ]);
    const upperLetter = question.correctLetter.toUpperCase();
    setQAnswerLetter(
      (ANSWER_LETTERS.includes(upperLetter as AnswerLetter) ? upperLetter : "A") as AnswerLetter
    );
    setQExplanation(question.explanation ?? "");
    setQIsActive(question.isActive);
    setQDialog({ kind: "edit", question });
  }

  function updateQuestionOption(index: number, value: string) {
    setQOptions((prev) => {
      const next: [string, string, string, string] = [...prev] as [string, string, string, string];
      next[index] = value;
      return next;
    });
  }

  async function handleQuestionSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!validateAdminForm(e.currentTarget)) return;

    const cleanedCode = qCode.trim().toUpperCase();
    if (cleanedCode.length < 2 || cleanedCode.length > 32 || /\s/.test(cleanedCode)) {
      setQDialogError("Kode soal harus 2–32 karakter tanpa spasi.");
      return;
    }

    const cleanedPrompt = qPrompt.trim();
    if (!cleanedPrompt) {
      setQDialogError("Pertanyaan wajib diisi.");
      return;
    }

    const cleanedOptions = qOptions.map((opt) => opt.trim());
    if (cleanedOptions.length !== 4 || cleanedOptions.some((opt) => opt.length === 0)) {
      setQDialogError("Keempat opsi jawaban (A–D) wajib diisi.");
      return;
    }

    setQDialogBusy(true);
    setQDialogError(null);
    setBannerSuccess(null);
    setBannerError(null);

    try {
      if (qDialog.kind === "create") {
        const payload: AdminQuestionCreateInput = {
          code: cleanedCode,
          specializationCode: qSpecCode,
          topic: qTopic.trim(),
          level: qLevel.trim() || "Menengah",
          prompt: cleanedPrompt,
          options: cleanedOptions,
          answerLetter: qAnswerLetter,
          explanation: qExplanation.trim(),
          isActive: qIsActive,
        };
        const res = await adminFetch<{ question: AdminReferenceQuestion }>("/questions", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setQDialog({ kind: "none" });
        await loadReference();
        setBannerSuccess(`Soal ${res.question.code} berhasil ditambahkan ke bank soal.`);
      } else if (qDialog.kind === "edit") {
        const payload: AdminQuestionUpdateInput = {
          ...(qDialog.question.usageCount === 0 ? { code: cleanedCode } : {}),
          specializationCode: qSpecCode,
          topic: qTopic.trim(),
          level: qLevel.trim() || "Menengah",
          prompt: cleanedPrompt,
          options: cleanedOptions,
          answerLetter: qAnswerLetter,
          explanation: qExplanation.trim(),
          isActive: qIsActive,
        };
        const res = await adminFetch<{ question: AdminReferenceQuestion }>(
          `/questions/${qDialog.question.id}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
        setQDialog({ kind: "none" });
        await loadReference();
        setBannerSuccess(`Soal ${res.question.code} berhasil diperbarui.`);
      }
    } catch (err) {
      setQDialogError(err instanceof AdminApiError ? err.message : "Gagal menyimpan soal tes.");
    } finally {
      setQDialogBusy(false);
    }
  }

  async function handleConfirmDeleteQuestion() {
    if (qDialog.kind !== "delete") return;
    setQDialogBusy(true);
    setQDialogError(null);
    setBannerSuccess(null);
    setBannerError(null);

    try {
      const res = await adminFetch<{ deleted: boolean; id: number; code: string }>(
        `/questions/${qDialog.question.id}`,
        { method: "DELETE" }
      );
      setQDialog({ kind: "none" });
      await loadReference();
      setBannerSuccess(`Soal ${res.code} berhasil dihapus dari bank soal.`);
    } catch (err) {
      setQDialogError(err instanceof AdminApiError ? err.message : "Gagal menghapus soal tes.");
    } finally {
      setQDialogBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="admin-card">
        <span style={{ color: "var(--text-muted)" }}>Memuat basis referensi…</span>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="notice notice-danger" role="alert">
        {errorMsg || "Referensi tidak tersedia."}
      </div>
    );
  }

  return (
    <>
      <div className="admin-page-head">
        <div>
          <h1 className="admin-page-title">Mata Kuliah &amp; Referensi Sistem</h1>
          <p className="admin-page-sub">
            Fuzzy Sugeno Orde-0 (Opsi 1) · {data.courses.length} mata kuliah (
            {liveSummary.totalCredits} SKS) · {data.questions.length} soal tes ·{" "}
            {data.fuzzyRules.length} aturan inferensi
          </p>
        </div>
      </div>

      {bannerSuccess && (
        <div className="notice notice-success" role="status" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
          <span>{bannerSuccess}</span>
        </div>
      )}

      {bannerError && (
        <div className="notice notice-danger" role="alert" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <AlertTriangle size={16} style={{ flexShrink: 0 }} />
          <span>{bannerError}</span>
        </div>
      )}

      <div className="tabs" role="tablist" aria-label="Kategori referensi" style={{ marginBottom: 0 }}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "courses"}
          className={`tab-btn ${tab === "courses" ? "active" : ""}`}
          onClick={() => setTab("courses")}
        >
          <BookOpen size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Mata Kuliah &amp; Beban ({data.courses.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "questions"}
          className={`tab-btn ${tab === "questions" ? "active" : ""}`}
          onClick={() => setTab("questions")}
        >
          <HelpCircle size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Soal Tes ({data.questions.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "fuzzy"}
          className={`tab-btn ${tab === "fuzzy" ? "active" : ""}`}
          onClick={() => setTab("fuzzy")}
        >
          <Sliders size={14} style={{ verticalAlign: "text-bottom", marginRight: 5 }} />
          Aturan &amp; Himpunan Fuzzy
        </button>
      </div>

      {tab === "courses" && (
        <section className="admin-card" style={{ display: "grid", gap: 12 }}>
          {/* Header & Primary Action Buttons */}
          <div className="admin-toolbar" style={{ alignItems: "flex-start" }}>
            <div>
              <h2 id={coursesHeadingId} className="admin-card-title" style={{ margin: 0 }}>
                Manajemen Mata Kuliah &amp; Beban/Bobot ({data.courses.length} MK)
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
                Atur beban relevansi <span className="mono">0.0 – 1.0</span> tiap mata kuliah terhadap{" "}
                <strong>ES-01</strong>, <strong>SC-02</strong>, dan <strong>JDF-03</strong>, atau tambah/ubah/hapus mata kuliah.
              </p>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setDialogError(null);
                  setDialog({ kind: "recalculate" });
                }}
              >
                <RefreshCw size={14} aria-hidden="true" />
                <span>Hitung Ulang Hasil</span>
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={openCreateDialog}>
                <Plus size={14} aria-hidden="true" />
                <span>Tambah MK</span>
              </button>
            </div>
          </div>

          {/* Live Summary Strip */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
              padding: "8px 12px",
              borderRadius: 8,
              background: "var(--surface-alt)",
              border: "1px solid var(--border)",
              fontSize: 12,
            }}
          >
            <span className="badge mono">
              Total: {liveSummary.totalCourses} MK · {liveSummary.totalCredits} SKS
            </span>
            {COURSE_TRACK_CODES.map((code) => {
              const info = liveSummary.trackCounts[code];
              const isEmpty = info.weightSum <= 0;
              return (
                <span
                  key={code}
                  className={isEmpty ? "badge badge-danger mono" : "badge badge-gold mono"}
                >
                  {code}: {info.count} MK ({info.credits} SKS)
                </span>
              );
            })}
            <span className="badge admin-badge-muted mono">
              Umum (0.0): {liveSummary.commonCount} MK
            </span>
          </div>

          {liveSummary.emptyTracks.length > 0 && (
            <div className="notice notice-danger" role="alert" style={{ fontSize: 12.5 }}>
              <strong>Peringatan Bobot Kosong:</strong> Jalur{" "}
              <span className="mono">{liveSummary.emptyTracks.join(", ")}</span> saat ini memiliki total
              bobot 0. Setiap peminatan harus memiliki minimal 1 mata kuliah berbobot &gt; 0 sebelum disimpan.
            </div>
          )}

          {/* Filter & Bulk Weight Save Bar */}
          <div className="admin-toolbar" style={{ gap: 10 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input
                type="text"
                className="admin-filter-search"
                placeholder="Cari kode / nama MK…"
                aria-label="Cari mata kuliah referensi"
                value={courseQuery}
                onChange={(e) => setCourseQuery(e.target.value)}
                style={{
                  minHeight: 34,
                  padding: "5px 10px",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                }}
              />
              <select
                aria-label="Filter semester"
                value={semesterFilter}
                onChange={(e) =>
                  setSemesterFilter(e.target.value as "all" | "1" | "2" | "3" | "4")
                }
                style={{
                  width: "auto",
                  minHeight: 34,
                  padding: "5px 10px",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                }}
              >
                <option value="all">Semua Semester</option>
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
                <option value="3">Semester 3</option>
                <option value="4">Semester 4</option>
              </select>
            </div>

            {dirtyCourses.length > 0 && (
              <div
                style={{
                  display: "flex",
                  gap: 10,
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 12,
                    color: "var(--text-muted)",
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={recalcOnSave}
                    onChange={(e) => setRecalcOnSave(e.target.checked)}
                    style={{ width: "auto", minHeight: "auto" }}
                  />
                  <span>Hitung ulang mahasiswa selesai</span>
                </label>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={resetWeightDrafts}
                  disabled={savingWeights}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>Batal</span>
                </button>
                <button
                  type="button"
                  className="btn btn-gold btn-sm"
                  onClick={() => void handleSaveBulkWeights()}
                  disabled={
                    savingWeights ||
                    Boolean(invalidWeightCourse) ||
                    liveSummary.emptyTracks.length > 0
                  }
                >
                  <Save size={13} aria-hidden="true" />
                  <span>
                    {savingWeights
                      ? "Menyimpan…"
                      : `Simpan Bobot (${dirtyCourses.length})`}
                  </span>
                </button>
              </div>
            )}
          </div>

          <div
            className="admin-table-wrap"
            tabIndex={0}
            role="region"
            aria-labelledby={coursesHeadingId}
          >
            <table className="admin-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Sem</th>
                  <th>Kode</th>
                  <th>Mata Kuliah</th>
                  <th>SKS</th>
                  <th>Beban ES-01</th>
                  <th>Beban SC-02</th>
                  <th>Beban JDF-03</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredCourses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      data-label="Info"
                      style={{ textAlign: "center", color: "var(--text-muted)" }}
                    >
                      Tidak ada mata kuliah yang sesuai pencarian.
                    </td>
                  </tr>
                ) : (
                  filteredCourses.map((c) => {
                    const d = weightDrafts[c.id] ?? {
                      "ES-01": (c.weights["ES-01"] ?? 0).toFixed(1),
                      "SC-02": (c.weights["SC-02"] ?? 0).toFixed(1),
                      "JDF-03": (c.weights["JDF-03"] ?? 0).toFixed(1),
                    };
                    return (
                      <tr key={c.id}>
                        <td data-label="No" className="mono">
                          {String(c.no).padStart(2, "0")}
                        </td>
                        <td data-label="Sem" className="mono">
                          S{c.semester}
                        </td>
                        <td data-label="Kode" className="mono">
                          {c.code}
                        </td>
                        <td data-label="Mata Kuliah">
                          <strong>{c.name}</strong>
                          {(c.aliases?.length ?? 0) > 0 && (
                            <div className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                              Alias: {c.aliases?.join(", ")}
                            </div>
                          )}
                        </td>
                        <td data-label="SKS" className="mono">
                          {c.credits}
                        </td>
                        {COURSE_TRACK_CODES.map((code) => {
                          const raw = d[code];
                          const num = parseWeightNum(raw);
                          const orig = Number((c.weights[code] ?? 0).toFixed(2));
                          const isChanged = !Number.isFinite(num) || Math.abs(num - orig) > 0.001;
                          const isInvalid = !Number.isFinite(num) || num < 0 || num > 1;
                          const isPositive = Number.isFinite(num) && num > 0;
                          return (
                            <td key={code} data-label={`Beban ${code}`}>
                              <input
                                type="number"
                                min={0}
                                max={1}
                                step="0.1"
                                aria-label={`Beban ${code} ${c.name}`}
                                value={raw}
                                onChange={(e) => handleDraftWeightChange(c.id, code, e.target.value)}
                                className="mono"
                                style={{
                                  width: 72,
                                  minHeight: 30,
                                  padding: "3px 6px",
                                  textAlign: "center",
                                  borderRadius: 6,
                                  fontSize: 12.5,
                                  fontWeight: isPositive ? 700 : 400,
                                  border: isInvalid
                                    ? "1.5px solid var(--danger)"
                                    : isChanged
                                      ? "1.5px solid var(--gold)"
                                      : isPositive
                                        ? "1px solid var(--navy)"
                                        : "1px solid var(--border)",
                                  background: isInvalid
                                    ? "#FEE2E2"
                                    : isChanged
                                      ? "#FEF7DC"
                                      : isPositive
                                        ? "#EEF2FA"
                                        : "#FFFFFF",
                                  color: isPositive ? "var(--navy)" : "var(--text-muted)",
                                }}
                              />
                            </td>
                          );
                        })}
                        <td data-label="Aksi">
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              title={`Edit ${c.name}`}
                              aria-label={`Edit ${c.name}`}
                              onClick={() => openEditDialog(c)}
                            >
                              <Pencil size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-outline btn-sm"
                              title={`Hapus ${c.name}`}
                              aria-label={`Hapus ${c.name}`}
                              onClick={() => {
                                setDialogError(null);
                                setDialog({ kind: "delete", course: c });
                              }}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "questions" && (
        <section className="admin-card" style={{ display: "grid", gap: 12 }}>
          <div className="admin-toolbar" style={{ alignItems: "flex-start" }}>
            <div>
              <h2 id={questionsHeadingId} className="admin-card-title" style={{ margin: 0 }}>
                Bank Soal Tes Kompetensi ({filteredQuestions.length} / {data.questions.length})
              </h2>
              <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "var(--text-muted)" }}>
                Mode 2 (Sampling Acak): tiap mahasiswa menerima maks{" "}
                <span className="mono">{MAX_QUESTIONS_PER_TRACK}</span> soal aktif per peminatan
                (maks {MAX_QUESTIONS_PER_TRACK * 3} soal per paket tes).
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={openCreateQuestionDialog}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Tambah Soal</span>
            </button>
          </div>

          {/* Live Summary Pills per Track */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 8,
              alignItems: "center",
              padding: "8px 12px",
              borderRadius: 8,
              background: "var(--surface-alt)",
              border: "1px solid var(--border)",
              fontSize: 12,
            }}
          >
            <span className="badge mono">
              Bank: {questionSummary.activeTotal} Aktif · {questionSummary.inactiveTotal} Nonaktif
            </span>
            <span className="badge badge-success mono">
              Paket Tes Efektif: {questionSummary.effectivePacketTotal} Soal (maks{" "}
              {MAX_QUESTIONS_PER_TRACK}/jalur)
            </span>
            {COURSE_TRACK_CODES.map((code) => {
              const info = questionSummary.byTrack[code];
              return (
                <span
                  key={code}
                  className={info.active === 0 ? "badge badge-danger mono" : "badge badge-gold mono"}
                  title={`Bank aktif: ${info.active} (${info.total} total) → Paket siswa: ${info.sampled} soal`}
                >
                  {code}: {info.active} aktif → {info.sampled}/{MAX_QUESTIONS_PER_TRACK} paket
                </span>
              );
            })}
          </div>

          {/* Search & Filters */}
          <div className="admin-toolbar" style={{ gap: 10 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", flex: 1 }}>
              <input
                type="text"
                className="admin-filter-search"
                placeholder="Cari kode / pertanyaan / topik…"
                aria-label="Cari soal tes"
                value={questionQuery}
                onChange={(e) => setQuestionQuery(e.target.value)}
                style={{
                  minHeight: 34,
                  padding: "5px 10px",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                }}
              />
              <select
                aria-label="Filter peminatan soal"
                value={specFilter}
                onChange={(e) => setSpecFilter(e.target.value)}
                style={{
                  width: "auto",
                  minHeight: 34,
                  padding: "5px 10px",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                }}
              >
                <option value="">Semua Peminatan</option>
                {data.specializations.map((sp) => (
                  <option key={sp.code} value={sp.code}>
                    {sp.code} — {sp.shortName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter status soal"
                value={questionStatusFilter}
                onChange={(e) =>
                  setQuestionStatusFilter(e.target.value as "all" | "active" | "inactive")
                }
                style={{
                  width: "auto",
                  minHeight: 34,
                  padding: "5px 10px",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                }}
              >
                <option value="all">Semua Status</option>
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif</option>
              </select>
            </div>
          </div>

          <div
            className="admin-table-wrap"
            tabIndex={0}
            role="region"
            aria-labelledby={questionsHeadingId}
          >
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Peminatan</th>
                  <th>Pertanyaan, Opsi &amp; Penjelasan</th>
                  <th>Kunci</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredQuestions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      data-label="Info"
                      style={{ textAlign: "center", color: "var(--text-muted)" }}
                    >
                      Tidak ada soal tes yang sesuai filter.
                    </td>
                  </tr>
                ) : (
                  filteredQuestions.map((q) => (
                    <tr key={q.id ?? q.code}>
                      <td data-label="Kode">
                        <div style={{ display: "grid", gap: 4 }}>
                          <strong className="mono">{q.code}</strong>
                          <div>
                            <span
                              className={
                                q.isActive ? "badge badge-success" : "badge admin-badge-muted"
                              }
                            >
                              {q.isActive ? "Aktif" : "Nonaktif"}
                            </span>
                          </div>
                          {q.usageCount > 0 && (
                            <span className="mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                              Dipakai: {q.usageCount}x
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-label="Peminatan">
                        <div style={{ display: "grid", gap: 4 }}>
                          <div>
                            <span className="badge">
                              {SPECIALIZATION_MAP[q.specializationCode]?.shortName ??
                                q.specializationCode}
                            </span>
                          </div>
                          <span style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                            {q.topic || "Umum"} · {q.level || "Menengah"}
                          </span>
                        </div>
                      </td>
                      <td data-label="Pertanyaan, Opsi & Penjelasan">
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>{q.prompt}</div>
                        <details className="admin-details">
                          <summary>
                            Lihat Opsi (A–D){q.explanation ? " & Pembahasan" : ""}
                          </summary>
                          <ol
                            type="A"
                            style={{ margin: "4px 0 0 18px", padding: 0, display: "grid", gap: 2 }}
                          >
                            {q.options.map((opt, idx) => (
                              <li
                                key={idx}
                                style={
                                  idx === q.correctIndex
                                    ? { fontWeight: 700, color: "var(--success)" }
                                    : undefined
                                }
                              >
                                {opt}
                              </li>
                            ))}
                          </ol>
                          {q.explanation && (
                            <div
                              style={{
                                marginTop: 8,
                                paddingTop: 6,
                                borderTop: "1px solid var(--border)",
                                fontSize: 12,
                                color: "var(--text-muted)",
                              }}
                            >
                              <strong>Pembahasan:</strong> {q.explanation}
                            </div>
                          )}
                        </details>
                      </td>
                      <td data-label="Kunci">
                        <span className="badge badge-success mono">{q.correctLetter}</span>
                      </td>
                      <td data-label="Aksi">
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            title={`Edit ${q.code}`}
                            aria-label={`Edit soal ${q.code}`}
                            onClick={() => openEditQuestionDialog(q)}
                          >
                            <Edit3 size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            title={`Hapus ${q.code}`}
                            aria-label={`Hapus soal ${q.code}`}
                            onClick={() => {
                              setQDialogError(null);
                              setQDialog({ kind: "delete", question: q });
                            }}
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "fuzzy" && (
        <div style={{ display: "grid", gap: 14 }}>
          <FuzzySetTableCard
            headingId={inputSetsHeadingId}
            title="Himpunan Fuzzy Input — Segitiga UNM (0–50–100)"
            subtitle="Digunakan untuk Skor Akademik dan Skor Tes Kompetensi (E=0, C=50, B=75, A=100)"
            sets={data.fuzzySets}
            emptyMessage="Himpunan fuzzy input tidak tersedia."
          />

          <FuzzySetTableCard
            headingId={outputSetsHeadingId}
            title="Konstanta Output Sugeno Orde-0 — 5 Singleton (0, 25, 50, 75, 100)"
            subtitle={`${(data.outputFuzzySets ?? []).length} konstanta singleton kesesuaian jalur untuk agregasi Weighted Average (rentang 0,00%–100,00%)`}
            paramHeader="Konstanta (z)"
            sets={data.outputFuzzySets ?? []}
            emptyMessage="Data konstanta output Sugeno Orde-0 belum tersedia dari server."
          />

          <section className="admin-card" style={{ display: "grid", gap: 10 }}>
            <h2 id={rulesHeadingId} className="admin-card-title" style={{ margin: 0 }}>
              9 Aturan Inferensi Fuzzy Sugeno Orde-0 (MIN → Weighted Average)
            </h2>
            <div
              className="admin-table-wrap"
              tabIndex={0}
              role="region"
              aria-labelledby={rulesHeadingId}
            >
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Akademik</th>
                    <th>Kompetensi</th>
                    <th>Output</th>
                    <th>Aturan IF–THEN</th>
                  </tr>
                </thead>
                <tbody>
                  {data.fuzzyRules.map((rule) => {
                    const outMeta = OUTPUT_BADGE_MAP[rule.output];
                    const zVal = rule.consequentZ ?? outMeta?.defaultZ;
                    const badgeClass = outMeta?.badgeClass ?? "badge badge-gold";
                    const badgeText = outMeta
                      ? zVal !== undefined
                        ? `${outMeta.short} (z=${zVal})`
                        : outMeta.short
                      : zVal !== undefined
                        ? `${rule.output} (z=${zVal})`
                        : rule.output;
                    const badgeTitle = outMeta ? `${outMeta.label} (${rule.output})` : rule.output;
                    return (
                      <tr key={rule.code}>
                        <td data-label="Kode" className="mono">
                          <strong>{rule.code}</strong>
                        </td>
                        <td data-label="Akademik">
                          <span className="badge">{rule.academic}</span>
                        </td>
                        <td data-label="Kompetensi">
                          <span className="badge">{rule.competency}</span>
                        </td>
                        <td data-label="Output">
                          <span
                            className={badgeClass}
                            title={badgeTitle}
                            style={rule.output === "VERY_HIGH" ? { fontWeight: 700 } : undefined}
                          >
                            {badgeText}
                          </span>
                        </td>
                        <td data-label="Aturan IF–THEN">{rule.description}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* Dialog Tambah / Edit Mata Kuliah */}
      <AdminDialog
        open={dialog.kind === "create" || dialog.kind === "edit"}
        onClose={() => !dialogBusy && setDialog({ kind: "none" })}
        title={dialog.kind === "edit" ? `Edit Mata Kuliah (${dialog.course.code})` : "Tambah Mata Kuliah Baru"}
        maxWidth={560}
      >
        <form onSubmit={handleCourseSubmit} noValidate style={{ display: "grid", gap: 12 }}>
          <div className="grid-2">
            <div className="admin-field">
              <label htmlFor="course-code">Kode MK</label>
              <input
                id="course-code"
                type="text"
                required
                minLength={3}
                maxLength={20}
                placeholder="21B01C499"
                value={fCode}
                onChange={(e) => setFCode(e.target.value.toUpperCase())}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
                className="mono"
              />
              <span className="admin-field-error">Kode MK wajib diisi (3–20 karakter).</span>
            </div>

            <div className="admin-field">
              <label htmlFor="course-no">No Urut (opsional)</label>
              <input
                id="course-no"
                type="number"
                min={1}
                placeholder="Otomatis"
                value={fNo}
                onChange={(e) => setFNo(e.target.value)}
                className="mono"
              />
            </div>
          </div>

          <div className="admin-field">
            <label htmlFor="course-name">Nama Mata Kuliah</label>
            <input
              id="course-name"
              type="text"
              required
              minLength={2}
              maxLength={160}
              placeholder="Contoh: Pemrograman FPGA"
              value={fName}
              onChange={(e) => setFName(e.target.value)}
              onInvalid={onFieldInvalid}
              onBlur={onFieldBlur}
              onInput={onFieldInput}
            />
            <span className="admin-field-error">Nama mata kuliah wajib diisi (2–160 karakter).</span>
          </div>

          <div className="grid-2">
            <div className="admin-field">
              <label htmlFor="course-sem">Semester</label>
              <select
                id="course-sem"
                value={fSemester}
                onChange={(e) => setFSemester(e.target.value)}
              >
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
                <option value="3">Semester 3</option>
                <option value="4">Semester 4</option>
              </select>
            </div>

            <div className="admin-field">
              <label htmlFor="course-sks">SKS</label>
              <input
                id="course-sks"
                type="number"
                min={1}
                max={6}
                required
                value={fCredits}
                onChange={(e) => setFCredits(e.target.value)}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
                className="mono"
              />
              <span className="admin-field-error">SKS harus antara 1 hingga 6.</span>
            </div>
          </div>

          <div style={{ display: "grid", gap: 8 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: "var(--navy)" }}>
                Beban / Bobot Peminatan (0.0 – 1.0)
              </span>
              <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => applyWeightPreset("COMMON")}
                >
                  Umum (0)
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => applyWeightPreset("ES-01")}
                >
                  Inti ES
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => applyWeightPreset("SC-02")}
                >
                  Inti SC
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => applyWeightPreset("JDF-03")}
                >
                  Inti JDF
                </button>
              </div>
            </div>

            <div className="grid-3">
              <div className="admin-field">
                <label htmlFor="course-w-es">ES-01</label>
                <input
                  id="course-w-es"
                  type="number"
                  min={0}
                  max={1}
                  step="0.1"
                  required
                  value={fWeightEs}
                  onChange={(e) => setFWeightEs(e.target.value)}
                  onInvalid={onFieldInvalid}
                  onBlur={onFieldBlur}
                  onInput={onFieldInput}
                  className="mono"
                />
              </div>
              <div className="admin-field">
                <label htmlFor="course-w-sc">SC-02</label>
                <input
                  id="course-w-sc"
                  type="number"
                  min={0}
                  max={1}
                  step="0.1"
                  required
                  value={fWeightSc}
                  onChange={(e) => setFWeightSc(e.target.value)}
                  onInvalid={onFieldInvalid}
                  onBlur={onFieldBlur}
                  onInput={onFieldInput}
                  className="mono"
                />
              </div>
              <div className="admin-field">
                <label htmlFor="course-w-jdf">JDF-03</label>
                <input
                  id="course-w-jdf"
                  type="number"
                  min={0}
                  max={1}
                  step="0.1"
                  required
                  value={fWeightJdf}
                  onChange={(e) => setFWeightJdf(e.target.value)}
                  onInvalid={onFieldInvalid}
                  onBlur={onFieldBlur}
                  onInput={onFieldInput}
                  className="mono"
                />
              </div>
            </div>
          </div>

          <div className="admin-field">
            <label htmlFor="course-aliases">Alias Kode (opsional, pisahkan koma)</label>
            <input
              id="course-aliases"
              type="text"
              placeholder="Contoh: 21B01C101"
              value={fAliases}
              onChange={(e) => setFAliases(e.target.value)}
              className="mono"
            />
          </div>

          {dialogError && (
            <div className="notice notice-danger" role="alert">
              {dialogError}
            </div>
          )}

          <div className="admin-dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDialog({ kind: "none" })}
              disabled={dialogBusy}
            >
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={dialogBusy}>
              {dialogBusy ? "Menyimpan…" : dialog.kind === "edit" ? "Simpan Perubahan" : "Tambah Mata Kuliah"}
            </button>
          </div>
        </form>
      </AdminDialog>

      {/* Dialog Konfirmasi Hapus Mata Kuliah */}
      <AdminDialog
        open={dialog.kind === "delete"}
        onClose={() => !dialogBusy && setDialog({ kind: "none" })}
        title="Hapus Mata Kuliah"
        maxWidth={460}
      >
        {dialog.kind === "delete" && (
          <div style={{ display: "grid", gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13.5 }}>
              Anda yakin ingin menghapus mata kuliah{" "}
              <strong className="mono">{dialog.course.code}</strong> —{" "}
              <strong>{dialog.course.name}</strong>?
            </p>
            {(dialog.course.gradesCount ?? 0) > 0 && (
              <div className="notice notice-gold" style={{ fontSize: 12.5 }}>
                Terdapat <strong>{dialog.course.gradesCount}</strong> entri nilai mahasiswa yang
                menggunakan kode MK ini dan akan ikut dihapus. Disarankan menekan{" "}
                <em>Hitung Ulang Hasil</em> setelahnya.
              </div>
            )}
            {dialogError && (
              <div className="notice notice-danger" role="alert">
                {dialogError}
              </div>
            )}
            <div className="admin-dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDialog({ kind: "none" })}
                disabled={dialogBusy}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void handleConfirmDeleteCourse()}
                disabled={dialogBusy}
              >
                {dialogBusy ? "Menghapus…" : "Ya, Hapus MK"}
              </button>
            </div>
          </div>
        )}
      </AdminDialog>

      {/* Dialog Konfirmasi Hitung Ulang Hasil Mahasiswa */}
      <AdminDialog
        open={dialog.kind === "recalculate"}
        onClose={() => !dialogBusy && setDialog({ kind: "none" })}
        title="Hitung Ulang Rekomendasi Mahasiswa"
        maxWidth={460}
      >
        <div style={{ display: "grid", gap: 12 }}>
          <p style={{ margin: 0, fontSize: 13.5 }}>
            Sistem akan menghitung ulang skor akademik dan rekomendasi Fuzzy Sugeno Orde-0 untuk
            seluruh mahasiswa berstatus <strong>Selesai (COMPLETED)</strong> menggunakan daftar
            mata kuliah serta bobot terbaru. Skor tes kompetensi yang sudah terkunci tetap
            dipertahankan.
          </p>
          {dialogError && (
            <div className="notice notice-danger" role="alert">
              {dialogError}
            </div>
          )}
          <div className="admin-dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDialog({ kind: "none" })}
              disabled={dialogBusy}
            >
              Batal
            </button>
            <button
              type="button"
              className="btn btn-gold"
              onClick={() => void handleConfirmRecalculate()}
              disabled={dialogBusy}
            >
              {dialogBusy ? "Menghitung ulang…" : "Ya, Hitung Ulang"}
            </button>
          </div>
        </div>
      </AdminDialog>

      {/* Dialog Tambah / Edit Soal Tes */}
      <AdminDialog
        open={qDialog.kind === "create" || qDialog.kind === "edit"}
        onClose={() => !qDialogBusy && setQDialog({ kind: "none" })}
        title={
          qDialog.kind === "edit"
            ? `Edit Soal Tes (${qDialog.question.code})`
            : "Tambah Soal Tes Baru"
        }
        maxWidth={640}
      >
        <form onSubmit={handleQuestionSubmit} noValidate style={{ display: "grid", gap: 12 }}>
          <div className="grid-2">
            <div className="admin-field">
              <label htmlFor="q-code">Kode Soal</label>
              <input
                id="q-code"
                type="text"
                required
                minLength={2}
                maxLength={32}
                placeholder="ES-11"
                disabled={qDialog.kind === "edit" && qDialog.question.usageCount > 0}
                value={qCode}
                onChange={(e) => setQCode(e.target.value.toUpperCase())}
                onInvalid={onFieldInvalid}
                onBlur={onFieldBlur}
                onInput={onFieldInput}
                className="mono"
              />
              {qDialog.kind === "edit" && qDialog.question.usageCount > 0 ? (
                <span style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 3, display: "block" }}>
                  Kode dikunci karena soal sudah dipakai pada {qDialog.question.usageCount} riwayat
                  tes mahasiswa.
                </span>
              ) : (
                <span className="admin-field-error">
                  Kode soal wajib diisi (2–32 karakter tanpa spasi).
                </span>
              )}
            </div>

            <div className="admin-field">
              <label htmlFor="q-spec">Peminatan</label>
              <select
                id="q-spec"
                value={qSpecCode}
                onChange={(e) => setQSpecCode(e.target.value as TrackCode)}
              >
                {data.specializations.map((sp) => (
                  <option key={sp.code} value={sp.code}>
                    {sp.code} — {sp.shortName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid-2">
            <div className="admin-field">
              <label htmlFor="q-topic">Topik (opsional)</label>
              <input
                id="q-topic"
                type="text"
                maxLength={120}
                placeholder="Contoh: Mikrokontroler & PWM"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
              />
            </div>

            <div className="admin-field">
              <label htmlFor="q-level">Tingkat Kesulitan</label>
              <select id="q-level" value={qLevel} onChange={(e) => setQLevel(e.target.value)}>
                {!QUESTION_LEVELS.includes(qLevel as (typeof QUESTION_LEVELS)[number]) && (
                  <option value={qLevel}>{qLevel}</option>
                )}
                {QUESTION_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="admin-field">
            <label htmlFor="q-prompt">Pertanyaan</label>
            <textarea
              id="q-prompt"
              rows={3}
              required
              placeholder="Tuliskan pertanyaan soal tes kompetensi…"
              value={qPrompt}
              onChange={(e) => setQPrompt(e.target.value)}
              onInvalid={onFieldInvalid}
              onBlur={onFieldBlur}
              onInput={onFieldInput}
            />
            <span className="admin-field-error">Pertanyaan wajib diisi.</span>
          </div>

          <div className="grid-2">
            {ANSWER_LETTERS.map((letter, idx) => (
              <div key={letter} className="admin-field">
                <label htmlFor={`q-opt-${letter}`}>Opsi {letter}</label>
                <input
                  id={`q-opt-${letter}`}
                  type="text"
                  required
                  placeholder={`Isi opsi jawaban ${letter}`}
                  value={qOptions[idx] ?? ""}
                  onChange={(e) => updateQuestionOption(idx, e.target.value)}
                  onInvalid={onFieldInvalid}
                  onBlur={onFieldBlur}
                  onInput={onFieldInput}
                />
                <span className="admin-field-error">Opsi {letter} wajib diisi.</span>
              </div>
            ))}
          </div>

          <div className="grid-2" style={{ alignItems: "end" }}>
            <div className="admin-field">
              <label htmlFor="q-answer">Kunci Jawaban</label>
              <select
                id="q-answer"
                value={qAnswerLetter}
                onChange={(e) => setQAnswerLetter(e.target.value as AnswerLetter)}
              >
                {ANSWER_LETTERS.map((letter) => (
                  <option key={letter} value={letter}>
                    Opsi {letter}
                  </option>
                ))}
              </select>
            </div>

            <label
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                minHeight: 38,
                fontSize: 13,
                fontWeight: 600,
                color: "var(--navy)",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={qIsActive}
                onChange={(e) => setQIsActive(e.target.checked)}
                style={{ width: "auto", minHeight: "auto" }}
              />
              <span>Aktif (ikut disampling ke paket tes)</span>
            </label>
          </div>

          <div className="admin-field">
            <label htmlFor="q-explanation">Penjelasan / Pembahasan (opsional)</label>
            <textarea
              id="q-explanation"
              rows={2}
              placeholder="Penjelasan singkat jawaban benar…"
              value={qExplanation}
              onChange={(e) => setQExplanation(e.target.value)}
            />
          </div>

          {qDialogError && (
            <div className="notice notice-danger" role="alert">
              {qDialogError}
            </div>
          )}

          <div className="admin-dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setQDialog({ kind: "none" })}
              disabled={qDialogBusy}
            >
              Batal
            </button>
            <button type="submit" className="btn btn-primary" disabled={qDialogBusy}>
              {qDialogBusy
                ? "Menyimpan…"
                : qDialog.kind === "edit"
                  ? "Simpan Perubahan"
                  : "Tambah Soal"}
            </button>
          </div>
        </form>
      </AdminDialog>

      {/* Dialog Konfirmasi Hapus Soal Tes */}
      <AdminDialog
        open={qDialog.kind === "delete"}
        onClose={() => !qDialogBusy && setQDialog({ kind: "none" })}
        title="Hapus Soal Tes"
        maxWidth={480}
      >
        {qDialog.kind === "delete" && (
          <div style={{ display: "grid", gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13.5 }}>
              Anda yakin ingin menghapus soal{" "}
              <strong className="mono">{qDialog.question.code}</strong>?
            </p>
            <div
              style={{
                padding: "8px 10px",
                borderRadius: 6,
                background: "var(--surface-alt)",
                border: "1px solid var(--border)",
                fontSize: 12.5,
              }}
            >
              {qDialog.question.prompt}
            </div>
            {qDialog.question.usageCount > 0 && (
              <div className="notice notice-gold" style={{ fontSize: 12.5 }}>
                Soal ini memiliki riwayat penggunaan pada{" "}
                <strong>{qDialog.question.usageCount}</strong> item tes mahasiswa.
              </div>
            )}
            {qDialog.question.activeTestingCount > 0 && (
              <div className="notice notice-danger" role="alert" style={{ fontSize: 12.5 }}>
                Tidak dapat dihapus saat ini: soal sedang digunakan oleh{" "}
                <strong>{qDialog.question.activeTestingCount}</strong> mahasiswa yang berstatus{" "}
                <strong>TESTING</strong>. Nonaktifkan soal terlebih dahulu bila tidak ingin dipakai
                di paket tes baru.
              </div>
            )}
            {qDialogError && (
              <div className="notice notice-danger" role="alert">
                {qDialogError}
              </div>
            )}
            <div className="admin-dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setQDialog({ kind: "none" })}
                disabled={qDialogBusy}
              >
                Batal
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => void handleConfirmDeleteQuestion()}
                disabled={qDialogBusy || qDialog.question.activeTestingCount > 0}
              >
                {qDialogBusy ? "Menghapus…" : "Ya, Hapus Soal"}
              </button>
            </div>
          </div>
        )}
      </AdminDialog>
    </>
  );
}
