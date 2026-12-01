"use client";

import { useEffect, useMemo, useState } from "react";
import {
  COURSES,
  SPECIALIZATIONS,
  type CourseMaster,
  type SpecializationCode,
} from "@/lib/curriculum";

type SemesterFilter = "all" | 1 | 2 | 3 | 4;
type TrackFocusFilter = "all" | SpecializationCode;

const TRACK_OPTIONS: ReadonlyArray<{ value: TrackFocusFilter; label: string }> = [
  { value: "all", label: "Semua Bidang" },
  ...SPECIALIZATIONS.map((spec) => ({
    value: spec.code,
    label: `Fokus ${spec.code}`,
  })),
];

export function PublicCurriculumExplorer({
  courses: propCourses,
}: {
  courses?: CourseMaster[];
} = {}) {
  const [fetchedCourses, setFetchedCourses] = useState<CourseMaster[]>(COURSES);
  const [semesterFilter, setSemesterFilter] = useState<SemesterFilter>("all");
  const [trackFocus, setTrackFocus] = useState<TrackFocusFilter>("all");

  useEffect(() => {
    if (propCourses) return;
    let cancelled = false;
    fetch("/api/courses")
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled && json?.ok && Array.isArray(json.data?.courses) && json.data.courses.length > 0) {
          setFetchedCourses(json.data.courses as CourseMaster[]);
        }
      })
      .catch(() => {
        // Fallback ke COURSES statis jika API belum tersedia
      });
    return () => {
      cancelled = true;
    };
  }, [propCourses]);

  const activeCourses = propCourses && propCourses.length > 0 ? propCourses : fetchedCourses;

  const semesterOptions: ReadonlyArray<{ value: SemesterFilter; label: string }> = useMemo(
    () => [
      { value: "all", label: `Semua (${activeCourses.length} MK)` },
      { value: 1, label: "Semester 1" },
      { value: 2, label: "Semester 2" },
      { value: 3, label: "Semester 3" },
      { value: 4, label: "Semester 4" },
    ],
    [activeCourses.length]
  );

  const filtered = useMemo(() => {
    return activeCourses.filter((course) => {
      if (semesterFilter !== "all" && course.semester !== semesterFilter) {
        return false;
      }
      if (trackFocus !== "all" && course.weights[trackFocus] <= 0) {
        return false;
      }
      return true;
    });
  }, [activeCourses, semesterFilter, trackFocus]);

  const totalCredits = useMemo(
    () => filtered.reduce((sum, course) => sum + course.credits, 0),
    [filtered]
  );

  const renderWeightPill = (code: SpecializationCode, weight: number, showCode = false) => {
    const className = [
      "pub-weight-pill",
      weight > 0 ? "is-core" : "",
      trackFocus === code ? "is-focus" : "",
    ]
      .filter(Boolean)
      .join(" ");

    return (
      <span
        key={code}
        className={className}
        style={weight === 0 ? { opacity: 0.68 } : undefined}
      >
        {showCode
          ? `${code}: ${weight.toFixed(1).replace(".", ",")}`
          : weight.toFixed(1).replace(".", ",")}
      </span>
    );
  };

  return (
    <div>
      <div className="pub-curr-controls">
        <div className="pub-filter-group">
          <span className="pub-filter-label" id="pub-curr-sem-label">
            Semester
          </span>
          <div className="pub-filter-pills" role="group" aria-labelledby="pub-curr-sem-label">
            {semesterOptions.map((option) => {
              const active = semesterFilter === option.value;
              return (
                <button
                  key={String(option.value)}
                  type="button"
                  aria-pressed={active}
                  className={`pub-filter-pill${active ? " is-active" : ""}`}
                  onClick={() => setSemesterFilter(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="pub-filter-group">
          <span className="pub-filter-label" id="pub-curr-track-label">
            Fokus Peminatan
          </span>
          <div className="pub-filter-pills" role="group" aria-labelledby="pub-curr-track-label">
            {TRACK_OPTIONS.map((option) => {
              const active = trackFocus === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  className={`pub-filter-pill${active ? " is-active" : ""}`}
                  onClick={() => setTrackFocus(option.value)}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="pub-curr-summary">
        <span>
          Menampilkan <strong className="mono">{filtered.length}</strong> dari{" "}
          <strong className="mono">{activeCourses.length}</strong> mata kuliah •{" "}
          <strong className="mono">{totalCredits}</strong> SKS
        </span>
        <span>
          <span className="pub-weight-pill is-core">&gt; 0.0</span> = MK inti
        </span>
      </div>

      <div key={`${semesterFilter}-${trackFocus}`} className="pub-curr-stage">
      {filtered.length === 0 ? (
        <div className="pub-curr-empty">
          <p style={{ marginBottom: 12 }}>
            Tidak ada mata kuliah yang memenuhi kombinasi filter semester dan fokus peminatan ini.
          </p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setSemesterFilter("all");
              setTrackFocus("all");
            }}
          >
            Tampilkan Semua {activeCourses.length} Mata Kuliah
          </button>
        </div>
      ) : (
        <>
          <div
            className="pub-curr-table-wrap"
            role="region"
            aria-label="Tabel katalog 32 mata kuliah dan bobot relevansi peminatan"
          >
            <table className="pub-curr-table">
              <thead>
                <tr>
                  <th>No</th>
                  <th>Kode MK</th>
                  <th>Mata Kuliah</th>
                  <th>Sem</th>
                  <th>SKS</th>
                  <th>ES-01</th>
                  <th>SC-02</th>
                  <th>JDF-03</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((course) => (
                  <tr key={course.code}>
                    <td className="mono">{course.no}</td>
                    <td className="mono">{course.code}</td>
                    <td>{course.name}</td>
                    <td className="mono">{course.semester}</td>
                    <td className="mono">{course.credits}</td>
                    {SPECIALIZATIONS.map((spec) => (
                      <td key={spec.code}>
                        {renderWeightPill(spec.code, course.weights[spec.code])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="pub-curr-cards" aria-label="Daftar mata kuliah versi ringkas">
            {filtered.map((course) => (
              <article key={course.code} className="pub-curr-card">
                <div className="pub-curr-card-top">
                  <div>
                    <div
                      className="mono"
                      style={{ fontSize: 11.5, fontWeight: 600, color: "var(--text-muted)" }}
                    >
                      #{course.no} • {course.code} • Sem {course.semester} • {course.credits} SKS
                    </div>
                    <div style={{ fontWeight: 700, color: "var(--navy)", marginTop: 2 }}>
                      {course.name}
                    </div>
                  </div>
                </div>
                <div className="pub-curr-card-weights">
                  {SPECIALIZATIONS.map((spec) =>
                    renderWeightPill(spec.code, course.weights[spec.code], true)
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
      </div>
    </div>
  );
}

export default PublicCurriculumExplorer;
