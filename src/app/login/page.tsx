import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { hasSupabasePublicEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{ redirectTo?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const supabaseConfigured = hasSupabasePublicEnv();

  if (supabaseConfigured) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      redirect("/");
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f8f9fb] px-4 py-12">
      <AuthForm
        supabaseConfigured={supabaseConfigured}
        redirectTo={params.redirectTo}
      />
    </main>
  );
}
