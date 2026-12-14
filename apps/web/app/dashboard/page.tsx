import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@researchlab/auth";
import { SignOutButton } from "@/components/sign-out-button";

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");

  return (
    <div className="min-h-screen bg-zinc-50">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <span className="font-semibold">ResearchLab AI</span>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="text-2xl font-semibold">
          Welcome, {session.user.name}
        </h1>
        <p className="mt-2 text-zinc-600">
          Your research workspace foundation is ready. Projects arrive in M2.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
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
      </main>
    </div>
  );
}
