import { redirect } from "next/navigation";
import Link from "next/link";
import { DashboardClient } from "@/components/DashboardClient";
import {
  getCurrentUserProfile,
  listAccessibleDocuments,
} from "@/lib/documents-server";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  if (!hasSupabasePublicEnv()) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f8f9fb] px-4">
        <div className="max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xs">
          <h1 className="text-lg font-semibold text-zinc-900">
            Configure Supabase to run Draftly
          </h1>
          <p className="mt-2 text-sm text-zinc-600">
            Copy <code className="font-mono">.env.example</code> to{" "}
            <code className="font-mono">.env.local</code>, set{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>,
            and run the SQL migration in{" "}
            <code className="font-mono">supabase/migrations/0001_initial_schema.sql</code>.
          </p>
          <Link
            href="/login"
            className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Go to Login
          </Link>
        </div>
      </main>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [profile, docsResult] = await Promise.all([
    getCurrentUserProfile(supabase, user),
    listAccessibleDocuments(supabase, user.id),
  ]);

  return (
    <DashboardClient
      profile={profile}
      initialOwned={docsResult.owned}
      initialShared={docsResult.shared}
      initialError={docsResult.error}
    />
  );
}
