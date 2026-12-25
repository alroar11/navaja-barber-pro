"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { AdminPanel } from "@/components/admin/AdminPanel";
import { LoginView } from "@/components/auth/LoginView";
import { CashClosingPanel } from "@/components/cash/CashClosingPanel";
import { OperationsWorkspace } from "@/components/operations/OperationsWorkspace";
import { ClientPortalView } from "@/components/portal/ClientPortalView";
import {
  apiRequest,
  type SessionUser,
  type ShopSettingsDTO,
} from "@/components/ui/types";

interface NavajaAppShellProps {
  initialUser: SessionUser | null;
}

type WorkspaceMode = "operations" | "cash" | "admin";

export function NavajaAppShell({ initialUser }: NavajaAppShellProps) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [mode, setMode] = useState<WorkspaceMode>("operations");
  const [settings, setSettings] = useState<ShopSettingsDTO | null>(null);
  const [workspaceVersion, setWorkspaceVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void apiRequest<{ settings: ShopSettingsDTO }>("/api/settings")
      .then((res) => {
        if (!cancelled) {
          setSettings(res.settings);
        }
      })
      .catch(() => {
        // Mantiene valores por defecto si aún no responde
      });

    return () => {
      cancelled = true;
    };
  }, [user?.userId]);

  async function handleLogout() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } finally {
      setMode("operations");
      setUser(null);
    }
  }

  function handleDataUpdated(updatedSettings?: ShopSettingsDTO) {
    if (updatedSettings) {
      setSettings(updatedSettings);
    }
    setWorkspaceVersion((v) => v + 1);
  }

  if (!user) {
    return (
      <LoginView
        onLoginSuccess={(loggedUser) => {
          setMode("operations");
          setUser(loggedUser);
        }}
      />
    );
  }

  if (user.role === "CLIENTE") {
    return <ClientPortalView user={user} onLogout={handleLogout} />;
  }

  const shopName = settings?.shopName ?? "Navaja & Co.";
  const canAccessCash = user.role === "ADMIN" || user.role === "RECEPCION";
  const isAdmin = user.role === "ADMIN";

  return (
    <div className="min-h-screen">
      {/* Barra superior de Gestión (ADMIN y RECEPCION) */}
      {canAccessCash ? (
        <div className="border-b border-brass/30 bg-espresso text-linen print:hidden">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-2.5 sm:px-8">
            <div className="flex items-center gap-3">
              {settings?.logoDataUrl ? (
                <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-lg border border-brass/50 bg-linen p-0.5">
                  <Image
                    src={settings.logoDataUrl}
                    alt={`Logo de ${shopName}`}
                    width={32}
                    height={32}
                    unoptimized
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : null}
              <div className="flex items-center gap-2">
                <span className="font-serif text-base font-semibold text-linen">
                  {shopName}
                </span>
                <span className="rounded bg-brass/25 px-2 py-0.5 font-mono text-[10px] tracking-wider text-parchment uppercase">
                  {isAdmin ? "Modo Dirección" : "Recepción & Caja"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMode("operations")}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "operations"
                    ? "bg-linen text-ink shadow-xs"
                    : "border border-linen/20 text-parchment hover:border-brass hover:text-linen"
                }`}
              >
                Operaciones &amp; CRM
              </button>

              <button
                type="button"
                onClick={() => setMode("cash")}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  mode === "cash"
                    ? "bg-brass text-linen shadow-xs"
                    : "border border-linen/20 text-parchment hover:border-brass hover:text-linen"
                }`}
              >
                Cierre de Caja
              </button>

              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => setMode("admin")}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    mode === "admin"
                      ? "bg-brass text-linen shadow-xs"
                      : "border border-linen/20 text-parchment hover:border-brass hover:text-linen"
                  }`}
                >
                  Administración
                </button>
              ) : null}

              {mode !== "operations" ? (
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="ml-1 cursor-pointer rounded-md border border-terracotta/50 bg-terracotta/20 px-3 py-1.5 text-xs font-semibold text-linen transition hover:bg-terracotta/40"
                >
                  Salir
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {isAdmin && mode === "admin" ? (
        <main className="mx-auto max-w-7xl px-5 py-7 sm:px-8">
          <AdminPanel
            currentUser={user}
            onDataUpdated={handleDataUpdated}
          />
        </main>
      ) : canAccessCash && mode === "cash" ? (
        <main className="mx-auto max-w-7xl px-5 py-7 sm:px-8">
          <CashClosingPanel
            currentUser={user}
            shopName={shopName}
            onCashClosed={() => handleDataUpdated()}
          />
        </main>
      ) : (
        <OperationsWorkspace
          key={workspaceVersion}
          user={user}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}