"use client";

import { useCallback, useState } from "react";
import { LoginView } from "@/components/auth/LoginView";
import { OperationsWorkspace } from "@/components/operations/OperationsWorkspace";
import { ClientPortalView } from "@/components/portal/ClientPortalView";
import { apiRequest, type SessionUser } from "@/components/ui/types";

interface NavajaAppShellProps {
  initialUser: SessionUser | null;
}

export function NavajaAppShell({ initialUser }: NavajaAppShellProps) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);

  const handleLogout = useCallback(async () => {
    try {
      await apiRequest<{ ok: boolean }>("/api/auth/logout", {
        method: "POST",
      });
    } finally {
      setUser(null);
    }
  }, []);

  if (!user) {
    return <LoginView onLoginSuccess={setUser} />;
  }

  if (user.role === "CLIENTE") {
    return <ClientPortalView user={user} onLogout={handleLogout} />;
  }

  return <OperationsWorkspace user={user} onLogout={handleLogout} />;
}