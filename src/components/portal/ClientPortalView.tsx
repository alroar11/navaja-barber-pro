"use client";

import Image from "next/image";
import { useEffect, useState, type FormEvent } from "react";import {
  APPOINTMENT_STATUS_LABELS,
  ApiClientError,
  TIME_SLOTS,
  apiRequest,
  formatPEN,
  getTodayLocalISO,
  type AppointmentStatus,
  type ClientPortalResponse,
  type PaymentMethod,
  type PortalAppointmentDTO,
  type SessionUser,
} from "@/components/ui/types";

interface ClientPortalViewProps {
  user: SessionUser;
  onLogout: () => Promise<void>;
}

const CLIENT_PAYMENT_METHODS: readonly PaymentMethod[] = [
  "YAPE",
  "PLIN",
  "TRANSFERENCIA",
  "TARJETA",
] as const;

const STATUS_PILL: Record<AppointmentStatus, string> = {
  CONFIRMADA: "border-brass/40 bg-brass/15 text-brass-deep",
  EN_ATENCION: "border-terracotta/40 bg-terracotta/15 text-terracotta",
  COMPLETADA: "border-sage/40 bg-sage/15 text-sage",
  CANCELADA: "border-sand bg-parchment text-muted",
};

export function ClientPortalView({ user, onLogout }: ClientPortalViewProps) {
  const [portal, setPortal] = useState<ClientPortalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Formulario de reserva del cliente
  const [date, setDate] = useState<string>(getTodayLocalISO);
  const [startTime, setStartTime] = useState("16:00");
  const [serviceCode, setServiceCode] = useState("");
  const [barberId, setBarberId] = useState("");
  const [chairId, setChairId] = useState("");
  const [notes, setNotes] = useState("");

  // Subida de voucher por cita
  const [voucherCodes, setVoucherCodes] = useState<Record<string, string>>({});
  const [voucherMethods, setVoucherMethods] = useState<
    Record<string, PaymentMethod>
  >({});
async function loadPortal() {
    setLoading(true);
    try {
      const data = await apiRequest<ClientPortalResponse>("/api/portal");
      setPortal(data);
      setServiceCode((prev) => {
        if (prev && data.services.some((s) => s.code === prev)) return prev;
        return data.services[0]?.code ?? "";
      });
      setBarberId((prev) => prev || data.barbers[0]?.id || "");
      setChairId((prev) => prev || data.chairs[0]?.id || "");
    } catch (error: unknown) {
      if (error instanceof ApiClientError) {
        setFeedback({
          type: "error",
          text: `[${error.status}] ${error.message}`,
        });
      } else {
        setFeedback({
          type: "error",
          text: "No se pudo cargar tu portal de cliente.",
        });
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function initPortal() {
      try {
        const data = await apiRequest<ClientPortalResponse>("/api/portal");
        if (cancelled) return;
        setPortal(data);
        setServiceCode((prev) => {
          if (prev && data.services.some((s) => s.code === prev)) return prev;
          return data.services[0]?.code ?? "";
        });
        setBarberId((prev) => prev || data.barbers[0]?.id || "");
        setChairId((prev) => prev || data.chairs[0]?.id || "");
      } catch (error: unknown) {
        if (cancelled) return;
        if (error instanceof ApiClientError) {
          setFeedback({
            type: "error",
            text: `[${error.status}] ${error.message}`,
          });
        } else {
          setFeedback({
            type: "error",
            text: "No se pudo cargar tu portal de cliente.",
          });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void initPortal();

    return () => {
      cancelled = true;
    };
  }, []);
  
  async function handleBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyKey("book");
    setFeedback(null);
    try {
      await apiRequest("/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          date,
          startTime,
          serviceCode,
          barberId,
          chairId,
          notes: notes || undefined,
        }),
      });
      setNotes("");
      setFeedback({
        type: "success",
        text: `¡Reserva confirmada para el ${date} a las ${startTime}! Ahora puedes registrar tu voucher si deseas adelantar el pago.`,
      });
      await loadPortal();
    } catch (error: unknown) {
      if (error instanceof ApiClientError) {
        setFeedback({
          type: "error",
          text: `[${error.status} · ${error.code}] ${error.message}`,
        });
      } else {
        setFeedback({ type: "error", text: "No se pudo registrar tu reserva." });
      }
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUploadVoucher(appt: PortalAppointmentDTO) {
    const voucherCode = (voucherCodes[appt.id] ?? "").trim();
    const method = voucherMethods[appt.id] ?? "YAPE";

    if (voucherCode.length < 4) {
      setFeedback({
        type: "error",
        text: "Escribe un código de operación válido (mínimo 4 caracteres).",
      });
      return;
    }

    setBusyKey(`voucher:${appt.id}`);
    setFeedback(null);
    try {
      await apiRequest("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          appointmentId: appt.id,
          method,
          voucherCode,
          amount: appt.netPrice,
        }),
      });
      setVoucherCodes((prev) => ({ ...prev, [appt.id]: "" }));
      setFeedback({
        type: "success",
        text: `Voucher ${voucherCode.toUpperCase()} enviado. Recepción lo verificará y aprobará en breve.`,
      });
      await loadPortal();
    } catch (error: unknown) {
      if (error instanceof ApiClientError) {
        setFeedback({
          type: "error",
          text: `[${error.status} · ${error.code}] ${error.message}`,
        });
      } else {
        setFeedback({ type: "error", text: "No se pudo registrar tu voucher." });
      }
    } finally {
      setBusyKey(null);
    }
  }

  const shopName = portal?.settings?.shopName ?? "Navaja & Co.";
  const logoDataUrl = portal?.settings?.logoDataUrl ?? null;

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-20 border-b border-sand bg-linen/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            {logoDataUrl ? (
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-sand bg-bone p-1">
                <Image
                  src={logoDataUrl}
                  alt={`Logo de ${shopName}`}
                  width={40}
                  height={40}
                  unoptimized
                  className="h-full w-full object-contain"
                />
              </div>
            ) : null}
            <div>
              <h1 className="font-serif text-2xl leading-none font-semibold text-ink">
                {shopName}
              </h1>
              <p className="mt-0.5 font-mono text-[10px] tracking-widest text-brass-deep uppercase">
                Portal Personal del Cliente
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs font-semibold text-ink">
                {portal?.client.fullName ?? user.name}
              </p>
              <p className="font-mono text-[10px] text-muted">
                {portal?.client.stage ?? "CLIENTE"} · {user.email}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void onLogout()}
              className="cursor-pointer rounded-lg border border-sand bg-bone px-3 py-1.5 text-xs font-semibold text-espresso transition hover:border-terracotta hover:text-terracotta"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-5 pt-6 sm:px-8">
        {feedback ? (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-xs font-medium ${
              feedback.type === "success"
                ? "border-sage/40 bg-sage/10 text-sage"
                : "border-terracotta/40 bg-terracotta/10 text-terracotta"
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="cursor-pointer font-mono text-[11px] underline"
            >
              Cerrar
            </button>
          </div>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Reserva autoservicio */}
          <section className="rounded-2xl border border-sand bg-linen p-6 lg:col-span-5">
            <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
              Reserva directa
            </p>
            <h2 className="mt-0.5 font-serif text-3xl font-semibold text-ink">
              Agendar mi próxima visita
            </h2>
            <p className="mt-1 text-xs text-muted">
              Elige tu ritual, maestro barbero y sillón. El bloqueo de horario
              es inmediato.
            </p>

            {portal ? (
              <form onSubmit={handleBook} className="mt-5 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-espresso">
                    Servicio
                  </label>
                  <select
                    value={serviceCode}
                    onChange={(e) => setServiceCode(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                  >
                    {portal.services.map((srv) => (
                      <option key={srv.code} value={srv.code}>
                        {srv.name} · {formatPEN(srv.basePrice)} ({srv.durationMin}{" "}
                        min)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Fecha
                    </label>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-brass"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Horario
                    </label>
                    <select
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-brass"
                    >
                      {TIME_SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Maestro Barbero
                    </label>
                    <select
                      value={barberId}
                      onChange={(e) => setBarberId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                    >
                      {portal.barbers.map((barber) => (
                        <option key={barber.id} value={barber.id}>
                          {barber.specialty
                            ? `${barber.name} · ${barber.specialty}`
                            : barber.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Sillón
                    </label>
                    <select
                      value={chairId}
                      onChange={(e) => setChairId(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                    >
                      {portal.chairs.map((chair) => (
                        <option key={chair.id} value={chair.id}>
                          {chair.code} · {chair.zone}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-espresso">
                    Preferencia para tu barbero (opcional)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ej. Perfilado natural, café americano..."
                    className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyKey === "book" || !serviceCode}
                  className="w-full cursor-pointer rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold tracking-wide text-linen transition hover:bg-espresso disabled:opacity-50"
                >
                  {busyKey === "book" ? "Confirmando..." : "Reservar mi cita"}
                </button>
              </form>
            ) : (
              <p className="mt-6 text-xs text-muted">Cargando catálogo...</p>
            )}
          </section>

          {/* Historial de citas propias y carga de vouchers */}
          <section className="rounded-2xl border border-sand bg-linen p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-sand/80 pb-3">
              <div>
                <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                  Aislamiento de cuenta · Solo tus registros
                </p>
                <h2 className="mt-0.5 font-serif text-3xl font-semibold text-ink">
                  Mis citas y vouchers ({portal?.appointments.length ?? 0})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => void loadPortal()}
                disabled={loading}
                className="cursor-pointer rounded-lg border border-sand bg-bone px-3 py-1.5 text-xs font-semibold text-espresso hover:border-brass disabled:opacity-50"
              >
                Actualizar
              </button>
            </div>

            {loading && !portal ? (
              <p className="py-10 text-center text-sm text-muted">
                Cargando tus citas...
              </p>
            ) : portal && portal.appointments.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted">
                Todavía no tienes citas registradas. Reserva tu primera visita
                desde el panel izquierdo.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {portal?.appointments.map((appt) => (
                  <article
                    key={appt.id}
                    className="rounded-xl border border-sand/90 bg-bone/55 p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-ink">
                            {appt.date} · {appt.startTime} – {appt.endTime}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${STATUS_PILL[appt.status]}`}
                          >
                            {APPOINTMENT_STATUS_LABELS[appt.status]}
                          </span>
                        </div>
                        <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
                          {appt.serviceName}
                        </h3>
                        <p className="text-xs text-muted">
                          Con <strong className="text-ink">{appt.barber.name}</strong>{" "}
                          en {appt.chair.name} ({appt.chair.code})
                        </p>
                      </div>

                      <div className="text-right">
                        <p className="font-mono text-base font-bold text-ink">
                          {formatPEN(appt.netPrice)}
                        </p>
                        <p className="text-[11px] text-muted">
                          {appt.durationMin} min
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 border-t border-sand/70 pt-3">
                      {appt.payment ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-mono text-espresso">
                            Voucher: <strong>{appt.payment.voucherCode}</strong>{" "}
                            ({appt.payment.method})
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                              appt.payment.status === "APROBADO"
                                ? "border-sage/40 bg-sage/15 text-sage"
                                : "border-brass/40 bg-brass/15 text-brass-deep"
                            }`}
                          >
                            {appt.payment.status === "APROBADO"
                              ? "PAGO APROBADO"
                              : "REGISTRADO · EN REVISIÓN"}
                          </span>
                        </div>
                      ) : appt.status !== "CANCELADA" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={voucherMethods[appt.id] ?? "YAPE"}
                            onChange={(e) =>
                              setVoucherMethods((prev) => ({
                                ...prev,
                                [appt.id]: e.target.value as PaymentMethod,
                              }))
                            }
                            className="rounded-md border border-sand bg-linen px-2.5 py-1.5 font-mono text-xs text-ink"
                          >
                            {CLIENT_PAYMENT_METHODS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            placeholder="Ej. YAPE-998877"
                            value={voucherCodes[appt.id] ?? ""}
                            onChange={(e) =>
                              setVoucherCodes((prev) => ({
                                ...prev,
                                [appt.id]: e.target.value,
                              }))
                            }
                            className="min-w-44 flex-1 rounded-md border border-sand bg-linen px-3 py-1.5 font-mono text-xs text-ink outline-none focus:border-brass"
                          />
                          <button
                            type="button"
                            disabled={busyKey === `voucher:${appt.id}`}
                            onClick={() => void handleUploadVoucher(appt)}
                            className="cursor-pointer rounded-md bg-ink px-3.5 py-1.5 text-xs font-semibold text-linen transition hover:bg-espresso disabled:opacity-50"
                          >
                            {busyKey === `voucher:${appt.id}`
                              ? "Enviando..."
                              : "Subir voucher"}
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}