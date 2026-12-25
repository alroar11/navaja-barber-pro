"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";
import {
  ApiClientError,
  ROLE_LABELS,
  apiRequest,
  type SessionUser,
  type ShopSettingsDTO,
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
  badgeIcon: BarberToolKey;
}

type BarberToolKey = "scissors" | "razor" | "comb" | "mustache";

const TOOL_MESSAGES: Record<BarberToolKey, { title: string; quote: string }> = {
  scissors: {
    title: "Tijera Japonesa",
    quote: "Snip, snip… precisión milimétrica en cada cita agendada.",
  },
  razor: {
    title: "Navaja Clásica",
    quote: "Filo asentado en cuero: seguridad RBAC sin fisuras.",
  },
  comb: {
    title: "Peine de Carbono",
    quote: "Orden absoluto en los 4 sillones y agenda sin choques.",
  },
  mustache: {
    title: "Estilo Maestro",
    quote: "Elegancia artesanal por fuera, candado financiero por dentro.",
  },
};

const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    label: "Giancarlo Robles",
    role: "ADMIN",
    email: "admin@navajaco.pe",
    scope: "Logo, catálogo de cortes, equipo, descuentos y caja",
    badgeIcon: "razor",
  },
  {
    label: "Valeria Mendoza",
    role: "RECEPCION",
    email: "recepcion@navajaco.pe",
    scope: "Agenda, CRM de clientes y aprobación de vouchers",
    badgeIcon: "comb",
  },
  {
    label: "Mateo Vargas",
    role: "BARBERO",
    email: "barbero1@navajaco.pe",
    scope: "Solo sus citas, sillones asignados y comisiones",
    badgeIcon: "scissors",
  },
  {
    label: "Diego Salvatierra",
    role: "BARBERO",
    email: "barbero2@navajaco.pe",
    scope: "Segundo barbero para probar aislamiento RBAC",
    badgeIcon: "scissors",
  },
  {
    label: "Carlos Paredes",
    role: "CLIENTE",
    email: "cliente@navajaco.pe",
    scope: "Portal autoservicio: reservas propias, catálogo vivo y vouchers",
    badgeIcon: "mustache",
  },
] as const;

export function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [email, setEmail] = useState("admin@navajaco.pe");
  const [password, setPassword] = useState("Navaja2026!");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [settings, setSettings] = useState<ShopSettingsDTO | null>(null);
  const [activeTool, setActiveTool] = useState<BarberToolKey>("scissors");
  const [animTick, setAnimTick] = useState(0);
  const [passwordFocused, setPasswordFocused] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void apiRequest<{ settings: ShopSettingsDTO }>("/api/settings")
      .then((res) => {
        if (!cancelled) {
          setSettings(res.settings);
        }
      })
      .catch(() => {
        // Si falla la carga inicial, mantenemos los valores editoriales por defecto
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function triggerTool(tool: BarberToolKey) {
    setActiveTool(tool);
    setAnimTick((n) => n + 1);
  }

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
    triggerTool(account.badgeIcon);
  }

  const shopName = settings?.shopName ?? "Navaja & Co.";
  const tagline = settings?.tagline ?? "Atelier de Barbería Contemporánea";
  const schedule = settings
    ? `${settings.openHour} – ${settings.closeHour}`
    : "09:00 – 20:00";
  const address = settings?.address ?? "Av. Larco 450, Miraflores";
  const phone = settings?.phone ?? "+51 987 654 321";

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl items-center px-6 py-10">
      <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-stretch">
        {/* Columna izquierda: Identidad simétrica + Barber Pole lento + Herramientas SVG */}
        <section className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-2xl border border-sand bg-espresso p-8 text-linen shadow-sm lg:col-span-6 lg:p-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-brass/15 blur-3xl"
          />

          {/* 1. Cabecera: Logo + Marca + Barber Pole lento */}
          <div className="relative z-10">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                {settings?.logoDataUrl ? (
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-brass/50 bg-linen/95 p-1.5 shadow-sm">
                    <Image
                      src={settings.logoDataUrl}
                      alt={`Logo de ${shopName}`}
                      width={64}
                      height={64}
                      unoptimized
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="animate-float-gentle flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-brass/50 bg-brass/15 shadow-sm">
                    <svg
                      viewBox="0 0 48 48"
                      className="h-10 w-10 text-parchment"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="14" cy="34" r="5" />
                      <circle cx="34" cy="34" r="5" />
                      <line x1="17.5" y1="30.5" x2="35" y2="11" />
                      <line x1="30.5" y1="30.5" x2="13" y2="11" />
                      <circle cx="24" cy="23" r="1.5" fill="currentColor" />
                    </svg>
                  </div>
                )}

                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-brass/40 bg-brass/15 px-3 py-0.5 font-mono text-[11px] tracking-widest text-parchment uppercase">
                    <span>Atelier &amp; Operaciones</span>
                    <span className="h-1.5 w-1.5 rounded-full bg-brass" />
                    <span>v2.0</span>
                  </div>
                  <h1 className="mt-2 font-serif text-4xl leading-tight font-semibold tracking-tight text-linen sm:text-5xl">
                    {shopName}
                  </h1>
                </div>
              </div>

              {/* Barber Pole clásico de giro lento y continuo */}
              <div
                aria-hidden="true"
                className="flex shrink-0 items-center justify-center rounded-xl border border-linen/15 bg-ink/35 px-2.5 py-2"
              >
                <svg viewBox="0 0 36 86" className="h-20 w-9 drop-shadow-sm">
                  <defs>
                    <clipPath id="poleGlassClip">
                      <rect x="8" y="16" width="20" height="54" rx="4" />
                    </clipPath>
                  </defs>

                  <circle cx="18" cy="8" r="5.5" fill="#A67438" />
                  <rect x="6" y="12" width="24" height="5" rx="2.5" fill="#D8CAB6" />

                  <rect x="8" y="16" width="20" height="54" rx="4" fill="#FCF9F3" />
                  <g clipPath="url(#poleGlassClip)">
                    <g className="animate-barber-pole">
                      {[0, 28, 56, 84, 112].map((y) => (
                        <g key={y}>
                          <path
                            d={`M 4 ${y + 10} L 32 ${y - 4} L 32 ${y + 6} L 4 ${y + 20} Z`}
                            fill="#B44D32"
                          />
                          <path
                            d={`M 4 ${y + 24} L 32 ${y + 10} L 32 ${y + 18} L 4 ${y + 32} Z`}
                            fill="#1F1915"
                          />
                        </g>
                      ))}
                    </g>
                    <rect
                      x="11"
                      y="16"
                      width="3.5"
                      height="54"
                      fill="#FFFFFF"
                      opacity="0.32"
                    />
                  </g>

                  <rect x="6" y="69" width="24" height="5" rx="2.5" fill="#D8CAB6" />
                  <circle cx="18" cy="78" r="4.5" fill="#A67438" />
                </svg>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-parchment/85">
              {tagline}. Plataforma integral de precisión artesanal: agenda con
              bloqueo atómico de horarios, catálogo editable, control de 4
              sillones en vivo y candado financiero de comisiones.
            </p>
          </div>

          {/* 2. Mesa interactiva de símbolos de barbería (4 columnas simétricas) */}
          <div className="relative z-10 rounded-xl border border-linen/15 bg-ink/35 p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-widest text-brass uppercase">
                Mesa de herramientas · Haz clic para interactuar
              </span>
              <span className="font-mono text-[10px] text-parchment/65">
                {TOOL_MESSAGES[activeTool].title}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-4 gap-2.5">
              {/* Tijeras */}
              <button
                type="button"
                onClick={() => triggerTool("scissors")}
                className={`flex cursor-pointer flex-col items-center rounded-lg border px-2 py-2.5 transition ${
                  activeTool === "scissors"
                    ? "border-brass bg-brass/20 text-linen"
                    : "border-linen/10 bg-linen/5 text-parchment/80 hover:border-brass/50 hover:bg-linen/10"
                }`}
              >
                <svg
                  key={`scissors-${activeTool === "scissors" ? animTick : 0}`}
                  viewBox="0 0 48 48"
                  className="h-8 w-8"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <g
                    className={
                      activeTool === "scissors" ? "animate-scissor-top" : ""
                    }
                  >
                    <circle cx="14" cy="34" r="4.5" />
                    <line x1="17.5" y1="30.5" x2="36" y2="11" />
                  </g>
                  <g
                    className={
                      activeTool === "scissors" ? "animate-scissor-bottom" : ""
                    }
                  >
                    <circle cx="34" cy="34" r="4.5" />
                    <line x1="30.5" y1="30.5" x2="12" y2="11" />
                  </g>
                  <circle cx="24" cy="24" r="1.6" fill="currentColor" />
                </svg>
                <span className="mt-1 font-mono text-[10px]">Tijeras</span>
              </button>

              {/* Navaja */}
              <button
                type="button"
                onClick={() => triggerTool("razor")}
                className={`flex cursor-pointer flex-col items-center rounded-lg border px-2 py-2.5 transition ${
                  activeTool === "razor" || passwordFocused
                    ? "border-brass bg-brass/20 text-linen"
                    : "border-linen/10 bg-linen/5 text-parchment/80 hover:border-brass/50 hover:bg-linen/10"
                }`}
              >
                <svg
                  key={`razor-${activeTool === "razor" ? animTick : 0}`}
                  viewBox="0 0 48 48"
                  className={`h-8 w-8 ${
                    activeTool === "razor" || passwordFocused
                      ? "animate-razor-flip"
                      : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    d="M12 22 L36 12 L38 17 L15 26 Z"
                    fill="currentColor"
                    fillOpacity="0.18"
                  />
                  <path d="M13 24 L34 36 C37 38 40 35 38 32 L18 22" />
                  <circle cx="14" cy="24" r="2" fill="currentColor" />
                </svg>
                <span className="mt-1 font-mono text-[10px]">Navaja</span>
              </button>

              {/* Peine */}
              <button
                type="button"
                onClick={() => triggerTool("comb")}
                className={`flex cursor-pointer flex-col items-center rounded-lg border px-2 py-2.5 transition ${
                  activeTool === "comb"
                    ? "border-brass bg-brass/20 text-linen"
                    : "border-linen/10 bg-linen/5 text-parchment/80 hover:border-brass/50 hover:bg-linen/10"
                }`}
              >
                <svg
                  key={`comb-${activeTool === "comb" ? animTick : 0}`}
                  viewBox="0 0 48 48"
                  className={`h-8 w-8 ${
                    activeTool === "comb" ? "animate-comb-glide" : ""
                  }`}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                >
                  <rect
                    x="8"
                    y="15"
                    width="32"
                    height="5"
                    rx="2"
                    fill="currentColor"
                    fillOpacity="0.18"
                  />
                  <line x1="12" y1="20" x2="12" y2="33" />
                  <line x1="17" y1="20" x2="17" y2="33" />
                  <line x1="22" y1="20" x2="22" y2="33" />
                  <line x1="27" y1="20" x2="27" y2="33" />
                  <line x1="32" y1="20" x2="32" y2="33" />
                  <line x1="36" y1="20" x2="36" y2="31" />
                </svg>
                <span className="mt-1 font-mono text-[10px]">Peine</span>
              </button>

              {/* Bigote */}
              <button
                type="button"
                onClick={() => triggerTool("mustache")}
                className={`flex cursor-pointer flex-col items-center rounded-lg border px-2 py-2.5 transition ${
                  activeTool === "mustache"
                    ? "border-brass bg-brass/20 text-linen"
                    : "border-linen/10 bg-linen/5 text-parchment/80 hover:border-brass/50 hover:bg-linen/10"
                }`}
              >
                <svg
                  key={`mustache-${activeTool === "mustache" ? animTick : 0}`}
                  viewBox="0 0 48 48"
                  className={`h-8 w-8 ${
                    activeTool === "mustache" ? "animate-mustache-wiggle" : ""
                  }`}
                  fill="currentColor"
                >
                  <path d="M24 23 C20 18 13 18 10 23 C8 26 5 25 4 22 C4 28 9 32 15 31 C19 30.5 22 28.5 24 26.5 C26 28.5 29 30.5 33 31 C39 32 44 28 44 22 C43 25 40 26 38 23 C35 18 28 18 24 23 Z" />
                </svg>
                <span className="mt-1 font-mono text-[10px]">Estilo</span>
              </button>
            </div>

            <p className="mt-3 text-xs italic text-parchment/90">
              “{TOOL_MESSAGES[activeTool].quote}”
            </p>
          </div>

          {/* 3. Ficha del Atelier (2 columnas simétricas: Horario y Ubicación) */}
          <div className="relative z-10 grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-linen/15 bg-linen/5 p-4">
              <p className="font-mono text-[10px] tracking-widest text-brass uppercase">
                Horario del salón
              </p>
              <p className="mt-1.5 font-mono text-base font-semibold text-linen">
                {schedule}
              </p>
              <p className="mt-0.5 text-xs text-parchment/70">
                Lunes a domingo · 4 sillones activos
              </p>
            </div>

            <div className="rounded-xl border border-linen/15 bg-linen/5 p-4">
              <p className="font-mono text-[10px] tracking-widest text-brass uppercase">
                Dirección &amp; contacto
              </p>
              <p className="mt-1.5 text-sm font-medium text-linen">{address}</p>
              <p className="mt-0.5 font-mono text-xs text-parchment/75">
                {phone}
              </p>
            </div>
          </div>

          {/* 4. Pilares técnicos al pie (3 columnas simétricas) */}
          <div className="relative z-10 grid gap-4 border-t border-linen/15 pt-5 sm:grid-cols-3">
            <div>
              <p className="font-mono text-[11px] tracking-wider text-brass uppercase">
                Concurrencia
              </p>
              <p className="mt-0.5 text-sm font-medium text-linen">
                Transacción atómica
              </p>
              <p className="mt-0.5 text-xs text-parchment/70">
                Cero choques de sillón o barbero (409).
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] tracking-wider text-brass uppercase">
                Comisiones
              </p>
              <p className="mt-0.5 text-sm font-medium text-linen">
                Candado doble
              </p>
              <p className="mt-0.5 text-xs text-parchment/70">
                Libera con cita completada y pago aprobado.
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] tracking-wider text-brass uppercase">
                Seguridad RBAC
              </p>
              <p className="mt-0.5 text-sm font-medium text-linen">
                4 roles aislados
              </p>
              <p className="mt-0.5 text-xs text-parchment/70">
                JWT en cookie httpOnly validada en servidor.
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
              Ingresa tus credenciales o elige un perfil de prueba.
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
                  onFocus={() => {
                    setPasswordFocused(true);
                    triggerTool("razor");
                  }}
                  onBlur={() => setPasswordFocused(false)}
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
                className="w-full cursor-pointer rounded-lg bg-ink px-4 py-3 text-sm font-semibold tracking-wide text-linen transition hover:-translate-y-0.5 hover:bg-espresso active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading
                  ? "Afilando navaja y verificando..."
                  : `Entrar a ${shopName}`}
              </button>
            </form>
          </div>

          {/* Selector rápido de roles QA (cuadrícula 100% simétrica) */}
          <div className="mt-8 border-t border-sand pt-6">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold tracking-wider text-muted uppercase">
                Selector rápido de roles (clave: Navaja2026!)
              </span>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((account, index) => {
                const isSelected = email === account.email;
                const isFullWidth = index === DEMO_ACCOUNTS.length - 1;
                return (
                  <button
                    key={account.email}
                    type="button"
                    disabled={loading}
                    onClick={() => handleQuickSelect(account)}
                    onDoubleClick={() =>
                      void executeLogin(account.email, "Navaja2026!")
                    }
                    className={`cursor-pointer rounded-lg border p-2.5 text-left transition duration-150 hover:-translate-y-0.5 ${
                      isFullWidth ? "sm:col-span-2" : ""
                    } ${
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
              Tip: un clic carga el rol y anima su herramienta; doble clic inicia
              sesión de inmediato.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}