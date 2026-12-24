import { Suspense } from "react";
import { NavajaAppShell } from "@/components/NavajaAppShell";
import { getFreshSessionUser } from "@/modules/auth/auth.service";
import { getServerSession } from "@/modules/auth/session";

async function AuthenticatedApp() {
  const session = await getServerSession();
  const initialUser = session
    ? await getFreshSessionUser(session.userId)
    : null;

  return <NavajaAppShell initialUser={initialUser} />;
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-bone px-6">
          <div className="text-center">
            <p className="font-mono text-xs tracking-widest text-brass-deep uppercase">
              Navaja &amp; Co.
            </p>
            <p className="mt-2 font-serif text-2xl text-ink">
              Preparando el atelier...
            </p>
          </div>
        </main>
      }
    >
      <AuthenticatedApp />
    </Suspense>
  );
}