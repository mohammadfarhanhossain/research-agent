import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@researchlab/auth";
import { db } from "@researchlab/database";
import { SignOutButton } from "@/components/sign-out-button";
import { projectMember, researchProject } from "@researchlab/database";
import { eq, and } from "drizzle-orm";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  const userId = session.user.id;

  const projects = await db
    .select({
      id: researchProject.id,
      name: researchProject.name,
      description: researchProject.description,
      status: researchProject.status,
      updatedAt: researchProject.updatedAt,
    })
    .from(researchProject)
    .innerJoin(
      projectMember,
      and(
        eq(projectMember.projectId, researchProject.id),
        eq(projectMember.userId, userId)
      )
    )
    .orderBy(researchProject.updatedAt);

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="font-semibold">Research Agent</span>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex items-center gap-2 mb-8">
          <h1 className="text-2xl font-semibold">Welcome, {session.user.name}</h1>
        </div>
        <p className="mb-6 text-zinc-600">
          Your research workspace. Create a project to get started.
        </p>
        <div className="rounded-lg border border-zinc-200 bg-white p-6 mb-8">
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-4">
            Projects
          </h2>
          {projects.length === 0 ? (
            <p className="text-sm text-zinc-500">
              No projects yet. Use the API to create your first project.
            </p>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {projects.map((p) => (
                <li key={p.id} className="py-3 text-sm">
                  <p className="font-medium">{p.name}</p>
                  {p.description && (
                    <p className="text-xs text-zinc-500">{p.description}</p>
                  )}
                  <p className="text-xs text-zinc-400">
                    Status: {p.status} &middot; Updated:{new Date(
                      p.updatedAt
                    ).toLocaleDateString()}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="rounded-lg border border-zinc-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-zinc-500 uppercase tracking-wider mb-4">
            Session
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-zinc-200 bg-white p-4">
              <p className="text-sm text-zinc-500">Signed in as</p>
              <p className="font-medium">{session.user.email}</p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-white p-4">
              <p className="text-sm text-zinc-500">Session expires</p>
              <p className="font-medium">
                {new Date(session.session.expiresAt).toLocaleString()}
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
