import Link from "next/link";

export default function Home() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-950 text-zinc-50">
      <div className="text-center">
        <h1 className="text-3xl font-bold">Research Agent</h1>
        <p className="mt-3 text-zinc-400">
          Evidence-grounded academic research workspace.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/sign-in" className="rounded-md bg-white px-4 py-2 text-sm font-medium text-zinc-900">
            Sign in
          </Link>
          <Link href="/sign-up" className="rounded-md border border-zinc-600 px-4 py-2 text-sm">
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}
