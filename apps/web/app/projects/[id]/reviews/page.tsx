"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";

type ReviewReport = {
  id: string;
  projectId: string;
  manuscriptId: string | null;
  sectionId: string | null;
  severity: string;
  explanation: string;
  status: string;
  sources: string[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

function severityBadge(severity: string) {
  const style =
    severity === "critical"
      ? "bg-red-100 text-red-700 border-red-200"
      : severity === "major"
        ? "bg-amber-100 text-amber-700 border-amber-200"
        : "bg-zinc-100 text-zinc-600 border-zinc-200";
  return (
    <span className={cn("inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold", style)}>
      {severity}
    </span>
  );
}

export default function ReviewsPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [reports, setReports] = useState<ReviewReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    manuscriptId: "",
    sectionId: "",
    severity: "minor" as string,
    explanation: "",
    status: "open" as string,
    sources: "" as string,
  });

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/projects/${projectId}/reviews`);
      if (!res.ok) throw new Error("Failed to load reviews");
      const data = (await res.json()) as { reports: ReviewReport[] };
      setReports(data.reports);
    } catch {
      setError("Failed to load review reports");
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    load();
  }, [load]);

  const severityOptions = ["minor", "major", "critical"] as const;
  const statusOptions = ["open", "resolved", "dismissed"] as const;

  async function createReport() {
    setCreating(true);
    try {
      const sources = form.sources
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch(`/api/projects/${projectId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          manuscriptId: form.manuscriptId || undefined,
          sectionId: form.sectionId || undefined,
          severity: form.severity,
          explanation: form.explanation,
          status: form.status,
          sources,
        }),
      });
      if (!res.ok) throw new Error("Failed to create review report");
      const data = (await res.json()) as { report: ReviewReport };
      setReports([data.report, ...reports]);
      setForm({
        manuscriptId: "",
        sectionId: "",
        severity: "minor",
        explanation: "",
        status: "open",
        sources: "",
      });
    } catch {
      setError("Failed to create review report");
    } finally {
      setCreating(false);
    }
  }

  async function updateStatus(id: string, status: string) {
    try {
      const res = await fetch(
        `/api/projects/${projectId}/reviews/${id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      if (!res.ok) throw new Error("Failed to update review report");
      const data = (await res.json()) as { report: ReviewReport };
      setReports(
        reports.map((r) => (r.id === id ? data.report : r)),
      );
    } catch {
      setError("Failed to update review report");
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-50 p-6">
        <div className="max-w-2xl mx-auto rounded-lg border border-zinc-200 bg-white p-8">
          <h1 className="text-xl font-semibold">Loading reviews...</h1>
        </div>
      </div>
    );
  }

  const criticalCount = reports.filter((r) => r.severity === "critical").length;
  const majorCount = reports.filter((r) => r.severity === "major").length;
  const openCount = reports.filter((r) => r.status === "open").length;

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white sticky top-0 z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold">Critical review</h1>
            <p className="text-sm text-zinc-500">
              Structured review reports for project {projectId}
            </p>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-6 py-6">
        <div className="grid gap-4 sm:grid-cols-3 mb-6">
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              Total reports
            </p>
            <p className="text-2xl font-semibold">{reports.length}</p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500 uppercase tracking-wider">
              Open
            </p>
            <p className="text-2xl font-semibold text-zinc-600">{openCount}</p>
          </div>
          <div className="rounded-lg border border-red-200 bg-red-50 p-4">
            <p className="text-xs font-semibold text-red-600 uppercase tracking-wider">
              Critical
            </p>
            <p className="text-2xl font-semibold text-red-700">{criticalCount}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-semibold text-amber-600 uppercase tracking-wider">
              Major
            </p>
            <p className="text-2xl font-semibold text-amber-700">{majorCount}</p>
          </div>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-white p-6 mb-6">
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-4">
            New review report
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Explanation
              </label>
              <textarea
                className="w-full rounded-lg border border-zinc-300 bg-white p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={form.explanation}
                onChange={(e) =>
                  setForm({ ...form, explanation: e.target.value })
                }
                rows={3}
                placeholder="Describe the issue and why it matters..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Severity
              </label>
              <select
                className="rounded-lg border border-zinc-300 bg-white p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={form.severity}
                onChange={(e) =>
                  setForm({ ...form, severity: e.target.value })
                }
              >
                {severityOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Status
              </label>
              <select
                className="rounded-lg border border-zinc-300 bg-white p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value })
                }
              >
                {statusOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Evidence source IDs (comma-separated)
              </label>
              <input
                className="rounded-lg border border-zinc-300 bg-white p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={form.sources}
                onChange={(e) => setForm({ ...form, sources: e.target.value })}
                placeholder="src_abc, src_def"
              />
            </div>
            <div className="col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Manuscript ID (optional)
              </label>
              <input
                className="rounded-lg border border-zinc-300 bg-white p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={form.manuscriptId}
                onChange={(e) =>
                  setForm({ ...form, manuscriptId: e.target.value })
                }
                placeholder="msc_..."
              />
            </div>
            <div className="col-span-2 lg:col-span-3">
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Section ID (optional)
              </label>
              <input
                className="rounded-lg border border-zinc-300 bg-white p-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                value={form.sectionId}
                onChange={(e) => setForm({ ...form, sectionId: e.target.value })}
                placeholder="sec_..."
              />
            </div>
            <div className="col-span-2 lg:col-span-3">
              <button
                onClick={createReport}
                disabled={creating || !form.explanation.trim()}
                className="w-full inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none"
              >
                {creating ? "Creating…" : "Create report"}
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 p-4 mb-6">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        <div className="rounded-lg border border-zinc-200 bg-white">
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-4">
            Review reports
          </h2>
          {reports.length === 0 ? (
            <p className="text-sm text-zinc-500">
              No review reports yet. Create your first report above.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {reports.map((r) => (
                <div key={r.id} className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {severityBadge(r.severity)}
                      <span
                        className={cn(
                          "text-xs font-medium",
                          r.status === "open"
                            ? "text-zinc-600"
                            : r.status === "resolved"
                              ? "text-green-600"
                              : "text-zinc-400",
                        )}
                      >
                        {r.status}
                      </span>
                    </div>
                    <span className="text-xs text-zinc-400">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-sm text-zinc-700 mb-2">
                    {r.explanation}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-zinc-500 mb-2">
                    <span>Manuscript: {r.manuscriptId ?? "—"}</span>
                    <span>Section: {r.sectionId ?? "—"}</span>
                    {r.sources.length > 0 && (
                      <>
                        <span>Sources:</span>
                        {r.sources.map((s) => (
                          <span key={s} className="font-mono text-blue-600">
                            [{s}]
                          </span>
                        ))}
                      </>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    {r.status === "open" && (
                      <button
                        onClick={() => updateStatus(r.id, "resolved")}
                        className="rounded-md border border-zinc-300 bg-white px-3 py-1 text-xs text-zinc-700 shadow-sm hover:bg-zinc-50"
                      >
                        Mark resolved
                      </button>
                    )}
                    {r.status === "resolved" && (
                      <button
                        onClick={() => updateStatus(r.id, "open")}
                        className="rounded-md border border-zinc-300 bg-white px-3 py-1 text-xs text-zinc-700 shadow-sm hover:bg-zinc-50"
                      >
                        Reopen
                      </button>
                    )}
                    <button
                      onClick={() => updateStatus(r.id, "dismissed")}
                      className="rounded-md border border-zinc-300 bg-white px-3 py-1 text-xs text-zinc-700 shadow-sm hover:bg-zinc-50"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-6">
          <h3 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-2">
            How to read severity
          </h3>
          <p className="text-sm text-zinc-600">
            Severity is an independent assessment — a high severity report does
            not by itself prove the underlying claim is false. Always cross-check
            against the linked evidence sources before acting on a report.
          </p>
        </div>
      </div>
    </div>
  );
}
