"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useParams } from "next/navigation";

type Section = {
  id: string;
  manuscriptId: string;
  title: string;
  content: unknown;
  order: number;
  version: number;
  status: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};
type Manuscript = {
  id: string;
  projectId: string;
  title: string;
  status: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};
type Citation = {
  id: string;
  manuscriptId: string;
  sectionId: string | null;
  sourceId: string;
  citationKey: string;
  createdAt: string;
};
type Source = {
  id: string;
  projectId: string;
  paperId: string | null;
  title: string;
  url: string | null;
  type: string;
  createdAt: string;
  updatedAt: string;
};

function cn(...classes: (string | undefined | null | false)[]) {
  return classes.filter(Boolean).join(" ");
}

export default function ManuscriptPage() {
  const params = useParams();
  const projectId = params.id as string;
  const [manuscript, setManuscript] = useState<Manuscript | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<Section | null>(null);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [sources, setSources] = useState<Source[]>([]);
  const [content, setContent] = useState("");
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  const selectSection = useCallback(
    (id: string) => {
      const section = sections.find((s) => s.id === id);
      if (!section) return;
      setActiveSectionId(id);
      setActiveSection(section);
      setContent(
        typeof section.content === "string"
          ? section.content
          : JSON.stringify(section.content, null, 2),
      );
      setDirty(false);
    },
    [sections],
  );

  const loadSections = useCallback(
    async (manuscriptId: string) => {
      try {
        const [sRes, cRes] = await Promise.all([
          fetch(
            `/api/projects/${projectId}/manuscripts/${manuscriptId}/sections`,
          ),
          fetch(
            `/api/projects/${projectId}/manuscripts/${manuscriptId}/citations`,
          ),
        ]);
        const sData = (await sRes.json()) as { sections: Section[] };
        const cData = (await cRes.json()) as { citations: Citation[] };
        setSections(sData.sections);
        setCitations(cData.citations);
        if (sData.sections.length > 0) {
          selectSection(sData.sections[0].id);
        }
      } catch {
        setError("Failed to load sections");
      }
    },
    [projectId, selectSection],
  );

  const load = useCallback(async () => {
    try {
      const [mRes, srcRes] = await Promise.all([
        fetch(`/api/projects/${projectId}/manuscripts`),
        fetch(`/api/projects/${projectId}/sources`),
      ]);
      const mData = (await mRes.json()) as { manuscripts: Manuscript[] };
      const srcData = (await srcRes.json()) as { sources: Source[] };
      setSources(srcData.sources);

      if (mData.manuscripts.length === 0) {
        const created = await fetch(
          `/api/projects/${projectId}/manuscripts`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              projectId,
              title: "Untitled manuscript",
            }),
          },
        );
        const createdData = (await created.json()) as {
          manuscript: Manuscript;
        };
        setManuscript(createdData.manuscript);
        loadSections(createdData.manuscript.id);
        return;
      }
      setManuscript(mData.manuscripts[0]);
      loadSections(mData.manuscripts[0].id);
    } catch {
      setError("Failed to load manuscript");
    }
  }, [projectId, loadSections]);

  useEffect(() => {
    load();
  }, [load]);

  async function addSection() {
    if (!activeSectionId) return;
    const nextOrder = (sections.reduce((m, s) => Math.max(m, s.order), -1) +
      1) as number;
    const res = await fetch(
      `/api/projects/${projectId}/manuscripts/${manuscript?.id}/sections`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manuscriptId: manuscript?.id,
          title: "New section",
          content: {},
          order: nextOrder,
        }),
      },
    );
    if (!res.ok) {
      setError("Failed to create section");
      return;
    }
    const data = (await res.json()) as { section: Section };
    setSections([...sections, data.section]);
    selectSection(data.section.id);
  }

  async function saveContent() {
    if (!activeSection || !manuscript) return;
    setSaving(true);
    try {
      let contentValue: unknown;
      try {
        contentValue = JSON.parse(content);
      } catch {
        contentValue = content;
      }
      const res = await fetch(
        `/api/projects/${projectId}/manuscripts/${manuscript.id}/sections/${activeSection.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: contentValue }),
        },
      );
      if (!res.ok) {
        setError("Failed to save section");
        return;
      }
      const data = (await res.json()) as { section: Section };
      setActiveSection(data.section);
      setSections(
        sections.map((s) =>
          s.id === data.section.id ? data.section : s,
        ),
      );
      setDirty(false);
    } finally {
      setSaving(false);
    }
  }

  async function addCitation() {
    if (!manuscript) return;
    const key = prompt("Citation key (e.g. smith2024):");
    if (!key) return;
    const source = sources[0];
    if (!source) {
      setError("No sources available. Add evidence sources first.");
      return;
    }
    const res = await fetch(
      `/api/projects/${projectId}/manuscripts/${manuscript.id}/citations`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manuscriptId: manuscript.id,
          sectionId: activeSectionId ?? null,
          sourceId: source.id,
          citationKey: key,
        }),
      },
    );
    if (!res.ok) {
      setError("Failed to add citation");
      return;
    }
    const data = (await res.json()) as { citation: Citation };
    setCitations([...citations, data.citation]);
  }

  async function exportDoc(format: "docx" | "latex") {
    if (!manuscript) return;
    const res = await fetch(
      `/api/projects/${projectId}/manuscripts/${manuscript.id}/export/${format}`,
    );
    if (!res.ok) {
      setError("Export failed");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${manuscript.title}.${format === "docx" ? "docx" : "tex"}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const activeCitations = useMemo(
    () =>
      citations.filter(
        (c) => c.sectionId === activeSectionId || !activeSectionId,
      ),
    [citations, activeSectionId],
  );

  const contentNode: ReactNode = (
    <textarea
      ref={contentRef}
      className="w-full h-96 rounded-lg border border-zinc-300 bg-white p-4 font-mono text-sm resize-y focus:ring-2 focus:ring-blue-500 focus:border-transparent"
      value={content}
      onChange={(e) => {
        setContent(e.target.value);
        setDirty(true);
      }}
      disabled={!activeSection}
      placeholder="Select a section to edit..."
    />
  );

  if (!manuscript) {
    return (
      <div className="min-h-screen bg-zinc-50 p-6">
        <div className="max-w-2xl mx-auto rounded-lg border border-zinc-200 bg-white p-8">
          <h1 className="text-xl font-semibold">Loading manuscript...</h1>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white sticky top-0 z-10">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <h1 className="text-lg font-semibold">{manuscript.title}</h1>
            <p className="text-sm text-zinc-500">
              Project {projectId} &middot; Status: {manuscript.status}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => exportDoc("docx")}
              className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 shadow-sm hover:bg-zinc-50 disabled:opacity-50"
              disabled={saving}
            >
              Export DOCX
            </button>
            <button
              onClick={() => exportDoc("latex")}
              className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 shadow-sm hover:bg-zinc-50 disabled:opacity-50"
            >
              Export LaTeX
            </button>
          </div>
        </div>
      </header>
      <div className="mx-auto flex max-w-6xl flex-1 px-6">
        <aside className="hidden w-80 flex-col border-r border-zinc-200 bg-white px-6 lg:block">
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-4">
            Sections
          </h2>
          <div className="flex flex-col gap-1">
            {sections.map((s) => (
              <button
                key={s.id}
                onClick={() => selectSection(s.id)}
                className={cn(
                  "w-full flex items-center gap-2 rounded-lg border px-3 py-2 text-sm text-left transition-colors",
                  activeSectionId === s.id
                    ? "border-blue-500 bg-blue-50 text-blue-700"
                    : "border-transparent text-zinc-600 hover:bg-zinc-50 hover:border-zinc-300",
                )}
              >
                <span className="font-medium">{s.title}</span>
                <span className="ml-auto text-xs text-zinc-400">
                  v{s.version} &middot; {s.status}
                </span>
              </button>
            ))}
            <button
              onClick={addSection}
              className="mt-4 w-full rounded-lg border border-dashed border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-500 hover:bg-zinc-50"
            >
              + Add section
            </button>
          </div>
        </aside>
        <div className="flex-1">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold">
              {activeSection ? activeSection.title : "No section selected"}
            </h2>
            <div className="flex items-center gap-2">
              {activeSection && (
                <>
                  <span className="text-xs font-medium text-zinc-500">
                    v{activeSection.version} &middot; {activeSection.status}
                  </span>
                  <button
                    onClick={saveContent}
                    disabled={!dirty || saving}
                    className="inline-flex items-center gap-2 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 disabled:pointer-events-none"
                  >
                    {saving ? "Saving…" : "Save"}
                  </button>
                </>
              )}
            </div>
          </div>
          {error && (
            <div className="rounded-lg bg-red-50 p-4 mb-6">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}
          <div className="rounded-lg border border-zinc-200 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider">
                Content
              </h3>
              <p className="text-xs text-zinc-400">
                Approved sections create a new version on edit — never silently
                rewritten.
              </p>
            </div>
            {contentNode}
            {dirty && !saving && (
              <p className="mt-2 text-xs text-zinc-500">
                Unsaved changes. Press Save to create a new version.
              </p>
            )}
          </div>
          {activeSection && (
            <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-4">
                Citations
              </h3>
              <div className="space-y-2">
                {activeCitations.length === 0 ? (
                  <p className="text-sm text-zinc-500">
                    No citations in this section.
                  </p>
                ) : (
                  <ul className="divide-y divide-zinc-100">
                    {activeCitations.map((c) => (
                      <li key={c.id} className="py-2 text-sm">
                        <span className="font-mono text-xs text-blue-600">
                          [{c.citationKey}]
                        </span>{" "}
                        <span className="text-zinc-600">
                          {sources.find((s) => s.id === c.sourceId)?.title ??
                            "Unknown source"}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <button
                  onClick={addCitation}
                  className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-sm hover:bg-zinc-50"
                >
                  + Add citation
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
