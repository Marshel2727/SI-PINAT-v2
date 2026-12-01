"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Clock, Lock, Send } from "lucide-react";
import type { ClientTestItem } from "@/lib/types";
import { pickNextUnansweredQuestionIndex } from "@/lib/test-helpers";

interface Props {
  activeQuestionCount?: number;
  attemptNumber?: number;
  maxAttempts?: number;
  autoResume?: boolean;
  onCompleted: () => Promise<void>;
}

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

export function CompetencyTestView({
  activeQuestionCount = 30,
  attemptNumber = 1,
  maxAttempts = 3,
  autoResume = false,
  onCompleted,
}: Props) {
  const [items, setItems] = useState<ClientTestItem[] | null>(null);
  const itemsRef = useRef<ClientTestItem[] | null>(null);
  itemsRef.current = items;
  const [remainingSeconds, setRemainingSeconds] = useState<number>(15 * 60);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [loading, setLoading] = useState(false);
  const [savingItemId, setSavingItemId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timeoutSubmittedRef = useRef(false);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoResumedRef = useRef(false);

  function clearAutoAdvance() {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }

  useEffect(() => {
    return () => clearAutoAdvance();
  }, []);

  useEffect(() => {
    if (autoResume && !autoResumedRef.current && !items && !loading) {
      autoResumedRef.current = true;
      void startOrResumeTest();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoResume]);

  function navigateToQuestion(idx: number) {
    clearAutoAdvance();
    setCurrentIdx(idx);
  }

  async function startOrResumeTest() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/test", { method: "POST" });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Gagal memulai tes kompetensi.");
        return;
      }
      itemsRef.current = json.data.items;
      setItems(json.data.items);
      setRemainingSeconds(json.data.remainingSeconds);
      const firstUnanswered = (json.data.items as ClientTestItem[]).findIndex(
        (i) => i.selectedDisplayIndex === null
      );
      if (firstUnanswered >= 0) setCurrentIdx(firstUnanswered);
    } catch {
      setErrorMsg("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  // Hitung mundur timer server
  useEffect(() => {
    if (!items) return;
    const timer = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (!timeoutSubmittedRef.current) {
            timeoutSubmittedRef.current = true;
            void submitTest(true);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(items)]);

  async function selectOption(itemId: number, displayIndex: number) {
    clearAutoAdvance();
    setErrorMsg(null);
    setSavingItemId(itemId);

    const snapshot = itemsRef.current;
    if (snapshot) {
      const updated = snapshot.map((it) =>
        it.id === itemId ? { ...it, selectedDisplayIndex: displayIndex } : it
      );
      itemsRef.current = updated;
      setItems(updated);

      const answeredIdx = updated.findIndex((it) => it.id === itemId);
      if (answeredIdx >= 0) {
        const nextIdx = pickNextUnansweredQuestionIndex(updated, answeredIdx);
        if (nextIdx >= 0) {
          autoAdvanceTimerRef.current = setTimeout(() => {
            setCurrentIdx(nextIdx);
            autoAdvanceTimerRef.current = null;
          }, 180);
        }
      }
    }

    try {
      const res = await fetch("/api/test", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, selectedDisplayIndex: displayIndex }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Gagal menyimpan jawaban.");
      }
    } catch {
      setErrorMsg("Gagal menyimpan jawaban ke server.");
    } finally {
      setSavingItemId((curr) => (curr === itemId ? null : curr));
    }
  }

  async function submitTest(isTimeout = false) {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/test/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ timeout: isTimeout }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setErrorMsg(json.error || "Belum bisa menyelesaikan tes.");
        setConfirmOpen(false);
        return;
      }
      setConfirmOpen(false);
      await onCompleted();
    } catch {
      setErrorMsg("Gagal menghubungi server saat menyelesaikan tes.");
    } finally {
      setSubmitting(false);
    }
  }

  const answeredCount = useMemo(
    () => (items ? items.filter((i) => i.selectedDisplayIndex !== null).length : 0),
    [items]
  );

  if (!items) {
    return (
      <section className="card card-accent-gold" data-tour="tour-step-test">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 4 }}>
          <span className="eyebrow" style={{ marginBottom: 0 }}>TAHAP 3: TES KOMPETENSI AKADEMIK</span>
          <span className="badge mono">
            Percobaan {attemptNumber} / {maxAttempts}
          </span>
        </div>
        <h2 style={{ margin: "0 0 8px", fontSize: 20, color: "var(--navy)" }}>
          Petunjuk Tes Kompetensi ({activeQuestionCount} Soal)
        </h2>
        <div className="notice notice-gold" style={{ marginBottom: 16 }}>
          <strong>Ketentuan Penting Sebelum Memulai:</strong>
          <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
            <li>Tes terdiri dari <strong>{activeQuestionCount} soal pilihan ganda</strong>.</li>
            <li>Waktu pengerjaan <strong>15 menit</strong> sejak tombol Mulai Tes ditekan.</li>
            <li>
              Anda dapat mengikuti tes maksimal <strong>{maxAttempts} kali</strong>; skor kompetensi yang digunakan pada Fuzzy Sugeno Orde-0 adalah <strong>nilai rata-rata</strong> dari seluruh percobaan, dan tes dikunci permanen setelah percobaan ke-{maxAttempts}.
            </li>
          </ul>
        </div>
        {errorMsg && (
          <div className="notice notice-danger" style={{ marginBottom: 14 }}>
            {errorMsg}
          </div>
        )}
        <button
          type="button"
          className="btn btn-primary"
          onClick={startOrResumeTest}
          disabled={loading}
        >
          <Lock size={15} />
          {loading ? "Menyiapkan Soal Tes…" : "Mulai Tes Kompetensi Sekarang →"}
        </button>
      </section>
    );
  }

  const activeItem = items[currentIdx];
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  const timeText = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

  return (
    <section data-tour="tour-step-test">
      <div className="test-sticky-bar" aria-label="Ringkasan progres dan sisa waktu tes">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="badge">
            Percobaan {attemptNumber}/{maxAttempts} · Soal {String(activeItem.orderNo).padStart(2, "0")}/{items.length}
          </span>
          <span className="mono" style={{ fontSize: 12.5, fontWeight: 600, color: "var(--navy)" }}>
            Terjawab {answeredCount}/{items.length}
          </span>
        </div>
        <span
          className={`badge ${
            remainingSeconds <= 120 ? "badge-danger test-timer-urgent" : "badge-gold"
          }`}
        >
          <Clock size={16} strokeWidth={1.5} /> Sisa Waktu: {timeText}
        </span>
        <div className="test-progress-track" aria-hidden="true">
          <div
            className="test-progress-fill"
            style={{
              transform: `scaleX(${Math.min(1, answeredCount / Math.max(1, items.length))})`,
            }}
          />
        </div>
      </div>

      <div className="test-layout">
        {/* Soal Aktif */}
        <div className="card card-accent-top">
          <div key={activeItem.id} className="question-stage">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
                flexWrap: "wrap",
                gap: 12,
              }}
            >
              <span className="badge">
                Pertanyaan {activeItem.orderNo} / {items.length}
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {savingItemId === activeItem.id && (
                  <span className="mono" style={{ fontSize: 12, color: "var(--periwinkle)" }}>
                    Menyimpan…
                  </span>
                )}
                <span
                  className={`badge ${remainingSeconds <= 120 ? "badge-danger" : "badge-gold"}`}
                >
                  <Clock size={16} strokeWidth={1.5} /> Sisa Waktu: {timeText}
                </span>
              </div>
            </div>

            <div
              style={{
                background: "var(--surface-alt)",
                border: "1px solid var(--border)",
                borderRadius: 6,
                padding: "16px 18px",
                marginBottom: 16,
                fontSize: 15,
                fontWeight: 600,
                color: "var(--navy)",
              }}
            >
              {activeItem.prompt}
            </div>

            <div style={{ display: "grid", gap: 10 }}>
              {activeItem.options.map((optText, idx) => {
                const selected = activeItem.selectedDisplayIndex === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    className={`option-item ${selected ? "selected" : ""}`}
                    onClick={() => void selectOption(activeItem.id, idx)}
                  >
                    <span className="option-key">{OPTION_LETTERS[idx]}</span>
                    <span>{optText}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {errorMsg && (
            <div className="notice notice-danger" style={{ marginTop: 14 }}>
              <AlertCircle size={15} style={{ verticalAlign: "text-bottom", marginRight: 6 }} />
              {errorMsg}
            </div>
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 18,
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={currentIdx === 0}
              onClick={() => navigateToQuestion(Math.max(0, currentIdx - 1))}
            >
              ← Soal Sebelumnya
            </button>

            {currentIdx < items.length - 1 ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => navigateToQuestion(Math.min(items.length - 1, currentIdx + 1))}
              >
                Soal Berikutnya →
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-gold btn-sm"
                onClick={() => setConfirmOpen(true)}
              >
                <Send size={14} /> Selesaikan Tes
              </button>
            )}
          </div>
        </div>

        {/* Navigator Soal & Ringkasan */}
        <aside className="card">
          <h3 style={{ margin: "0 0 6px", fontSize: 15, color: "var(--navy)" }}>
            Navigasi Soal
          </h3>
          <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "var(--text-muted)" }}>
            Terjawab: <strong>{answeredCount}</strong> / {items.length} soal
          </p>

          <div className="q-grid" style={{ marginBottom: 14 }}>
            {items.map((it, idx) => {
              const cls =
                idx === currentIdx
                  ? "q-num-btn current"
                  : it.selectedDisplayIndex !== null
                    ? "q-num-btn answered"
                    : "q-num-btn";
              return (
                <button
                  key={it.id}
                  type="button"
                  className={cls}
                  onClick={() => navigateToQuestion(idx)}
                >
                  {String(it.orderNo).padStart(2, "0")}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            style={{ width: "100%", marginBottom: 10 }}
            disabled={answeredCount === items.length}
            onClick={() => {
              const nextEmpty = pickNextUnansweredQuestionIndex(items, -1);
              if (nextEmpty >= 0) navigateToQuestion(nextEmpty);
            }}
          >
            Lompat ke Belum Terjawab
          </button>

          <button
            type="button"
            className="btn btn-gold"
            style={{ width: "100%" }}
            disabled={submitting}
            onClick={() => setConfirmOpen(true)}
          >
            <CheckCircle2 size={15} /> Selesaikan &amp; Hitung Fuzzy
          </button>
        </aside>
      </div>

      {/* Modal Konfirmasi Selesai */}
      {confirmOpen && (
        <div className="modal-backdrop">
          <div className="modal-box" style={{ maxWidth: 480 }}>
            <span className="eyebrow">KONFIRMASI PENYELESAIAN TES</span>
            <h3 style={{ margin: "0 0 10px", color: "var(--navy)" }}>
              Kunci Jawaban &amp; Hitung Rekomendasi?
            </h3>
            <p style={{ fontSize: 13.5, color: "var(--text-muted)" }}>
              Anda telah menjawab <strong>{answeredCount}</strong> dari <strong>{items.length}</strong> soal untuk{" "}
              <strong>Percobaan ke-{attemptNumber} dari {maxAttempts}</strong>.
              {attemptNumber >= maxAttempts
                ? " Setelah dikonfirmasi, tes kompetensi dikunci permanen dan sistem menghitung rata-rata akhir."
                : ` Setelah dikonfirmasi, hasil percobaan #${attemptNumber} digabungkan ke rata-rata skor tes dan Anda masih memiliki sisa ${maxAttempts - attemptNumber} kesempatan mengulang.`}
            </p>
            {answeredCount < items.length && (
              <div className="notice notice-danger" style={{ marginBottom: 12 }}>
                Masih ada <strong>{items.length - answeredCount} soal</strong> yang belum dijawab. Silakan lengkapi seluruh soal sebelum menyelesaikan tes.
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={submitting}
                onClick={() => setConfirmOpen(false)}
              >
                Periksa Kembali
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={submitting || answeredCount < items.length}
                onClick={() => void submitTest(false)}
              >
                {submitting ? "Menghitung Fuzzy Sugeno…" : "Ya, Kunci & Hitung Hasil"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
