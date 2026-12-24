"use client";

import { useState, type FormEvent } from "react";
import {
  ApiClientError,
  ROLE_LABELS,
  apiRequest,
  type SessionUser,
  type UserRole,
} from "@/components/ui/types";

interface LoginViewProps {
  onLoginSuccess: (user: SessionUser) => void;
}

interface DemoAccount {
  label: string;
  role: UserRole;
  email: string;
  scope: string;
}

const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    label: "Giancarlo Robles",
    role: "ADMIN",
    email: "admin@navajaco.pe",
    scope: "Control total, descuentos >15% sin aprobación y caja",
  },
  {
    label: "Valeria Mendoza",
    role: "RECEPCION",
    email: "recepcion@navajaco.pe",
    scope: "Agenda, CRM de clientes y aprobación de vouchers",
  },
  {
    label: "Mateo Vargas",
    role: "BARBERO",
    email: "barbero1@navajaco.pe",
    scope: "Solo sus citas, sillones asignados y comisiones",
  },
  {
    label: "Diego Salvatierra",
    role: "BARBERO",
    email: "barbero2@navajaco.pe",
    scope: "Segundo barbero para probar aislamiento RBAC",
  },
  {
    label: "Carlos Paredes",
    role: "CLIENTE",
    email: "cliente@navajaco.pe",
    scope: "Portal autoservicio: reservas propias y vouchers",
  },
] as const;

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [email, setEmail] = useState("admin@navajaco.pe");
  const [password, setPassword] = useState("Navaja2026!");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function executeLogin(targetEmail: string, targetPassword: string) {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await apiRequest<{ user: SessionUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: targetEmail,
          password: targetPassword,
        }),
      });
      onLoginSuccess(data.user);
    } catch (error: unknown) {
      if (error instanceof ApiClientError) {
        setErrorMsg(`${error.message} (${error.status})`);
      } else {
        setErrorMsg("No se pudo conectar con el servidor de autenticación.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await executeLogin(email, password);
  }

  function handleQuickSelect(account: DemoAccount) {
    setEmail(account.email);
    setPassword("Navaja2026!");
    setErrorMsg(null);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl items-center px-6 py-12">
      <div className="grid w-full gap-10 lg:grid-cols-12 lg:items-stretch">
        {/* Columna izquierda: Identidad Editorial Warm Craft */}
        <section className="flex flex-col justify-between rounded-2xl border border-sand bg-espresso p-8 text-linen shadow-sm lg:col-span-6 lg:p-11">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-brass/40 bg-brass/15 px-3 py-1 font-mono text-xs tracking-widest text-parchment uppercase">
              <span>Atelier &amp; Operaciones</span>
              <span className="h-1.5 w-1.5 rounded-full bg-brass" />
              <span>Est. 2026</span>
            </div>

            <h1 className="mt-6 font-serif text-5xl leading-tight font-semibold tracking-tight text-linen sm:text-6xl">
              Navaja &amp; Co.
            </h1>

            <p className="mt-4 max-w-md text-sm leading-relaxed text-parchment/85">
              Plataforma operativa de precisión artesanal para barbería: agenda
              con bloqueo atómico de horarios, control de 4 sillones en vivo,
              aprobación de vouchers y candado financiero de comisiones al 40%.
            </p>
          </div>

          <div className="mt-10 grid gap-4 border-t border-linen/15 pt-7 sm:grid-cols-3">
            <div>
              <p className="font-mono text-xs tracking-wider text-brass uppercase">
                Concurrencia
              </p>
              <p className="mt-1 text-sm font-medium text-linen">
                Transacción atómica
              </p>
              <p className="mt-0.5 text-xs text-parchment/70">
                Cero choques de sillón o barbero (409).
              </p>
            </div>
            <div>
              <p className="font-mono text-xs tracking-wider text-brass uppercase">
                Comisiones 40%
              </p>
              <p className="mt-1 text-sm font-medium text-linen">
                Candado doble
              </p>
              <p className="mt-0.5 text-xs text-parchment/70">
                Libera solo con cita completada y pago aprobado.
              </p>
            </div>
            <div>
              <p className="font-mono text-xs tracking-wider text-brass uppercase">
                Seguridad RBAC
              </p>
              <p className="mt-1 text-sm font-medium text-linen">
                4 roles aislados
              </p>
              <p className="mt-0.5 text-xs text-parchment/70">
                JWT en cookie httpOnly verificada en servidor.
              </p>
            </div>
          </div>
        </section>

        {/* Columna derecha: Formulario y selector rápido de roles */}
        <section className="flex flex-col justify-between rounded-2xl border border-sand bg-linen p-8 shadow-sm lg:col-span-6 lg:p-10">
          <div>
            <p className="font-mono text-xs tracking-widest text-brass-deep uppercase">
              Acceso al sistema
            </p>
            <h2 className="mt-1 font-serif text-3xl font-semibold text-ink">
              Iniciar sesión operativa
            </h2>
            <p className="mt-1 text-sm text-muted">
              Ingresa tus credenciales o elige una cuenta de prueba del seed.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold tracking-wider text-espresso uppercase"
                >
                  Correo corporativo o cliente
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 text-sm text-ink outline-none transition focus:border-brass focus:bg-linen"
                  placeholder="usuario@navajaco.pe"
                />
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold tracking-wider text-espresso uppercase"
                >
                  Contraseña
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 font-mono text-sm text-ink outline-none transition focus:border-brass focus:bg-linen"
                />
              </div>

              {errorMsg ? (
                <div
                  role="alert"
                  className="rounded-lg border border-terracotta/40 bg-terracotta/10 px-3.5 py-2.5 text-xs font-medium text-terracotta"
                >
                  {errorMsg}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={loading}
                className="w-full cursor-pointer rounded-lg bg-ink px-4 py-3 text-sm font-semibold tracking-wide text-linen transition hover:bg-espresso disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading ? "Verificando credenciales..." : "Entrar a Navaja & Co."}
              </button>
            </form>
          </div>

          {/* Selector rápido de roles QA */}
          <div className="mt-8 border-t border-sand pt-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold tracking-wider text-muted uppercase">
                Selector rápido de roles (clave: Navaja2026!)
              </span>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account) => {
                const isSelected = email === account.email;
                return (
                  <button
                    key={account.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickSelect(account)}
                    onDoubleClick={() =>
                      void executeLogin(account.email, "Navaja2026!")
                    }
                    className={`cursor-pointer rounded-lg border p-2.5 text-left transition ${
                      isSelected
                        ? "border-brass bg-parchment/80 shadow-xs"
                        : "border-sand/80 bg-bone/50 hover:border-brass/60 hover:bg-parchment/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-ink">
                        {account.label}
                      </span>
                      <span className="rounded bg-ink/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-espresso">
                        {account.role}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {ROLE_LABELS[account.role]} · {account.scope}
                    </p>
                  </button>
                );
              })}
            </div>
            <p className="mt-2.5 text-[11px] text-muted">
              Tip QA: un clic carga el rol en el formulario; doble clic inicia
              sesión de inmediato.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}