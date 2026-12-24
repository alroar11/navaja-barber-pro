"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { ChairFloorMap } from "@/components/operations/ChairFloorMap";
import {
  APPOINTMENT_STATUS_LABELS,
  ApiClientError,
  ROLE_LABELS,
  TIME_SLOTS,
  apiRequest,
  formatPEN,
  getTodayLocalISO,
  type AppointmentDTO,
  type AppointmentStatus,
  type ChairStatus,
  type ClientStage,
  type CrmClientDTO,
  type DailyBoardResponse,
  type PaymentMethod,
  type SessionUser,
} from "@/components/ui/types";

interface OperationsWorkspaceProps {
  user: SessionUser;
  onLogout: () => Promise<void>;
}

type ActiveTab = "operacion" | "crm";

const PAYMENT_METHOD_OPTIONS: readonly PaymentMethod[] = [
  "YAPE",
  "PLIN",
  "TRANSFERENCIA",
  "TARJETA",
  "EFECTIVO",
] as const;

const CLIENT_STAGE_OPTIONS: readonly ClientStage[] = [
  "LEAD",
  "ACTIVO",
  "VIP",
  "INACTIVO",
] as const;

const APPT_BADGE_CLASS: Record<AppointmentStatus, string> = {
  CONFIRMADA: "border-brass/40 bg-brass/15 text-brass-deep",
  EN_ATENCION: "border-terracotta/40 bg-terracotta/15 text-terracotta",
  COMPLETADA: "border-sage/40 bg-sage/15 text-sage",
  CANCELADA: "border-sand bg-parchment text-muted line-through",
};

const STAGE_BADGE_CLASS: Record<ClientStage, string> = {
  LEAD: "border-brass/40 bg-brass/15 text-brass-deep",
  ACTIVO: "border-sage/40 bg-sage/15 text-sage",
  VIP: "border-espresso bg-espresso text-linen",
  INACTIVO: "border-sand bg-parchment text-muted",
};

export function OperationsWorkspace({
  user,
  onLogout,
}: OperationsWorkspaceProps) {
  const canManageSales = user.role === "ADMIN" || user.role === "RECEPCION";

  const [activeTab, setActiveTab] = useState<ActiveTab>("operacion");
  const [selectedDate, setSelectedDate] = useState<string>(getTodayLocalISO);
  const [board, setBoard] = useState<DailyBoardResponse | null>(null);
  const [selectedChairId, setSelectedChairId] = useState<string | null>(null);
  const [loadingBoard, setLoadingBoard] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Formulario de nueva cita (ADMIN / RECEPCION)
  const [bookingClientId, setBookingClientId] = useState("");
  const [bookingBarberId, setBookingBarberId] = useState("");
  const [bookingChairId, setBookingChairId] = useState("");
  const [bookingServiceCode, setBookingServiceCode] = useState("COMBO_NAVAJA");
  const [bookingStartTime, setBookingStartTime] = useState("12:00");
  const [bookingDiscount, setBookingDiscount] = useState("0");
  const [bookingNotes, setBookingNotes] = useState("");

  // Registro rápido de voucher inline por cita
  const [voucherInputs, setVoucherInputs] = useState<Record<string, string>>(
    {},
  );
  const [methodInputs, setMethodInputs] = useState<
    Record<string, PaymentMethod>
  >({});

  // Estado del módulo CRM
  const [clients, setClients] = useState<CrmClientDTO[]>([]);
  const [loadingClients, setLoadingClients] = useState(false);
  const [crmSearch, setCrmSearch] = useState("");
  const [newFullName, setNewFullName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newStage, setNewStage] = useState<ClientStage>("LEAD");
  const [newNotes, setNewNotes] = useState("");

  const notifyError = useCallback((error: unknown, fallback: string) => {
    if (error instanceof ApiClientError) {
      setFeedback({
        type: "error",
        text: `[${error.status} · ${error.code}] ${error.message}`,
      });
    } else {
      setFeedback({ type: "error", text: fallback });
    }
  }, []);

  const loadBoard = useCallback(
    async (dateToLoad: string) => {
      setLoadingBoard(true);
      try {
        const data = await apiRequest<DailyBoardResponse>(
          `/api/board?date=${encodeURIComponent(dateToLoad)}`,
        );
        setBoard(data);
        setSelectedChairId((prev) => prev ?? data.chairs[0]?.id ?? null);
        setBookingClientId((prev) => prev || data.clients[0]?.id || "");
        setBookingBarberId((prev) => prev || data.barbers[0]?.id || "");
        setBookingChairId((prev) => prev || data.chairs[0]?.id || "");
      } catch (error: unknown) {
        notifyError(error, "No se pudo cargar el tablero operativo.");
      } finally {
        setLoadingBoard(false);
      }
    },
    [notifyError],
  );

  const loadClients = useCallback(
    async (query: string) => {
      setLoadingClients(true);
      try {
        const url = query.trim()
          ? `/api/clients?q=${encodeURIComponent(query.trim())}`
          : "/api/clients";
        const data = await apiRequest<{ clients: CrmClientDTO[] }>(url);
        setClients(data.clients);
      } catch (error: unknown) {
        notifyError(error, "No se pudo cargar la cartera de clientes CRM.");
      } finally {
        setLoadingClients(false);
      }
    },
    [notifyError],
  );
useEffect(() => {
    let active = true;

    apiRequest<DailyBoardResponse>(
      `/api/board?date=${encodeURIComponent(selectedDate)}`,
    )
      .then((data) => {
        if (!active) return;
        setBoard(data);
        setSelectedChairId((prev) => prev ?? data.chairs[0]?.id ?? null);
        setBookingClientId((prev) => prev || data.clients[0]?.id || "");
        setBookingBarberId((prev) => prev || data.barbers[0]?.id || "");
        setBookingChairId((prev) => prev || data.chairs[0]?.id || "");
      })
      .catch((error: unknown) => {
        if (!active) return;
        notifyError(error, "No se pudo cargar el tablero operativo.");
      })
      .finally(() => {
        if (active) setLoadingBoard(false);
      });

    return () => {
      active = false;
    };
  }, [selectedDate, notifyError]);

  useEffect(() => {
    if (activeTab !== "crm") return;
    let active = true;

    const url = crmSearch.trim()
      ? `/api/clients?q=${encodeURIComponent(crmSearch.trim())}`
      : "/api/clients";

    apiRequest<{ clients: CrmClientDTO[] }>(url)
      .then((data) => {
        if (active) setClients(data.clients);
      })
      .catch((error: unknown) => {
        if (active) {
          notifyError(error, "No se pudo cargar la cartera de clientes CRM.");
        }
      })
      .finally(() => {
        if (active) setLoadingClients(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, crmSearch, notifyError]);
  const selectedService = useMemo(() => {
    return (
      board?.services.find((s) => s.code === bookingServiceCode) ??
      board?.services[0] ??
      null
    );
  }, [board, bookingServiceCode]);

  const previewPricing = useMemo(() => {
    const base = selectedService?.basePrice ?? 0;
    const rawDiscount = Number(bookingDiscount);
    const safeDiscount =
      Number.isFinite(rawDiscount) && rawDiscount >= 0 && rawDiscount <= 100
        ? rawDiscount
        : 0;
    const net = Math.round(base * (1 - safeDiscount / 100) * 100) / 100;
    const commission = Math.round(net * 0.4 * 100) / 100;
    const requiresApproval = safeDiscount > 15 && user.role !== "ADMIN";
    return { base, safeDiscount, net, commission, requiresApproval };
  }, [selectedService, bookingDiscount, user.role]);

  async function handleChangeChairStatus(chairId: string, status: ChairStatus) {
    setBusyKey(`chair:${chairId}`);
    setFeedback(null);
    try {
      await apiRequest(`/api/chairs/${chairId}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setFeedback({
        type: "success",
        text: `Estado del sillón actualizado a ${status}.`,
      });
      await loadBoard(selectedDate);
    } catch (error: unknown) {
      notifyError(error, "No se pudo actualizar el estado del sillón.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyKey("create-appointment");
    setFeedback(null);
    try {
      const discountNumber = Number(bookingDiscount);
      const { appointment } = await apiRequest<{ appointment: AppointmentDTO }>(
        "/api/appointments",
        {
          method: "POST",
          body: JSON.stringify({
            date: selectedDate,
            startTime: bookingStartTime,
            serviceCode: bookingServiceCode,
            clientId: bookingClientId,
            barberId: bookingBarberId,
            chairId: bookingChairId,
            discountPercent: Number.isFinite(discountNumber)
              ? discountNumber
              : 0,
            notes: bookingNotes || undefined,
          }),
        },
      );
      setBookingNotes("");
      setBookingDiscount("0");
      setFeedback({
        type: "success",
        text: `Cita reservada para ${appointment.client.fullName} (${appointment.startTime}) · Comisión inicial ${formatPEN(appointment.commission?.amount ?? 0)} en estado BLOQUEADA.${appointment.approvalRequired ? " Requiere aprobación de descuento (>15%)." : ""}`,
      });
      await loadBoard(selectedDate);
    } catch (error: unknown) {
      notifyError(error, "No se pudo crear la cita.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUpdateAppointmentStatus(
    appointmentId: string,
    status: AppointmentStatus,
  ) {
    setBusyKey(`appt:${appointmentId}`);
    setFeedback(null);
    try {
      const { appointment } = await apiRequest<{ appointment: AppointmentDTO }>(
        `/api/appointments/${appointmentId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      const commState = appointment.commission?.status ?? "BLOQUEADA";
      setFeedback({
        type: "success",
        text: `Cita actualizada a ${APPOINTMENT_STATUS_LABELS[status]}. Estado de comisión: ${commState}.`,
      });
      await loadBoard(selectedDate);
    } catch (error: unknown) {
      notifyError(error, "No se pudo cambiar el estado de la cita.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRegisterPayment(appointment: AppointmentDTO) {
    const voucherCode = (voucherInputs[appointment.id] ?? "").trim();
    const method = methodInputs[appointment.id] ?? "YAPE";

    if (voucherCode.length < 4) {
      setFeedback({
        type: "error",
        text: "Ingresa un código de voucher válido (mínimo 4 caracteres).",
      });
      return;
    }

    setBusyKey(`pay:${appointment.id}`);
    setFeedback(null);
    try {
      await apiRequest("/api/payments", {
        method: "POST",
        body: JSON.stringify({
          appointmentId: appointment.id,
          method,
          voucherCode,
          amount: appointment.netPrice,
        }),
      });
      setVoucherInputs((prev) => ({ ...prev, [appointment.id]: "" }));
      setFeedback({
        type: "success",
        text: `Voucher ${voucherCode.toUpperCase()} registrado en estado REGISTRADO (pendiente de aprobación).`,
      });
      await loadBoard(selectedDate);
    } catch (error: unknown) {
      notifyError(error, "No se pudo registrar el voucher.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleApprovePayment(paymentId: string) {
    setBusyKey(`approve:${paymentId}`);
    setFeedback(null);
    try {
      const data = await apiRequest<{
        payment: {
          voucherCode: string;
          appointment: { commission: { status: string } | null };
        };
      }>(`/api/payments/${paymentId}/approve`, {
        method: "POST",
      });
      const commStatus = data.payment.appointment.commission?.status ?? "BLOQUEADA";
      setFeedback({
        type: "success",
        text: `Pago ${data.payment.voucherCode} APROBADO. Comisión actual: ${commStatus}.`,
      });
      await loadBoard(selectedDate);
    } catch (error: unknown) {
      notifyError(error, "No se pudo aprobar el pago.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleCreateClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusyKey("create-client");
    setFeedback(null);
    try {
      const { client } = await apiRequest<{ client: CrmClientDTO }>(
        "/api/clients",
        {
          method: "POST",
          body: JSON.stringify({
            fullName: newFullName,
            phone: newPhone,
            email: newEmail,
            stage: newStage,
            notes: newNotes || undefined,
          }),
        },
      );
      setNewFullName("");
      setNewPhone("");
      setNewEmail("");
      setNewStage("LEAD");
      setNewNotes("");
      setFeedback({
        type: "success",
        text: `Cliente ${client.fullName} registrado en el CRM (${client.stage}).`,
      });
      await Promise.all([loadClients(crmSearch), loadBoard(selectedDate)]);
    } catch (error: unknown) {
      notifyError(error, "No se pudo registrar el cliente.");
    } finally {
      setBusyKey(null);
    }
  }

  async function handleUpdateClientStage(clientId: string, stage: ClientStage) {
    setBusyKey(`stage:${clientId}`);
    setFeedback(null);
    try {
      await apiRequest(`/api/clients/${clientId}`, {
        method: "PATCH",
        body: JSON.stringify({ stage }),
      });
      setFeedback({
        type: "success",
        text: `Etapa CRM actualizada a ${stage}.`,
      });
      await loadClients(crmSearch);
    } catch (error: unknown) {
      notifyError(error, "No se pudo actualizar la etapa del cliente.");
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="min-h-screen pb-14">
      {/* Barra superior editorial */}
      <header className="sticky top-0 z-20 border-b border-sand bg-linen/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="font-serif text-2xl leading-none font-semibold text-ink">
                Navaja &amp; Co.
              </h1>
              <p className="mt-0.5 font-mono text-[10px] tracking-widest text-brass-deep uppercase">
                {ROLE_LABELS[user.role]}
              </p>
            </div>

            <nav className="ml-2 flex rounded-lg border border-sand bg-bone p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab("operacion")}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "operacion"
                    ? "bg-ink text-linen"
                    : "text-muted hover:text-ink"
                }`}
              >
                Operación &amp; Sillones
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("crm")}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  activeTab === "crm"
                    ? "bg-ink text-linen"
                    : "text-muted hover:text-ink"
                }`}
              >
                CRM Clientes
              </button>
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {board ? (
              <span
                title="Tiempo real de consulta paralela Promise.all en servidor"
                className={`rounded-full border px-2.5 py-1 font-mono text-[11px] font-medium ${
                  board.queryTimeMs < 100
                    ? "border-sage/35 bg-sage/10 text-sage"
                    : "border-terracotta/40 bg-terracotta/10 text-terracotta"
                }`}
              >
                Board {board.queryTimeMs} ms
              </span>
            ) : null}

            <div className="text-right">
              <p className="text-xs font-semibold text-ink">{user.name}</p>
              <p className="font-mono text-[10px] text-muted">{user.email}</p>
            </div>

            <button
              type="button"
              onClick={() => void onLogout()}
              className="cursor-pointer rounded-lg border border-sand bg-bone px-3 py-1.5 text-xs font-semibold text-espresso transition hover:border-terracotta/50 hover:text-terracotta"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-5 pt-6 sm:px-8">
        {/* Banner global de retroalimentación */}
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

        {activeTab === "operacion" ? (
          <>
            {/* Controles de fecha y métricas financieras */}
            <section className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                  Tablero diario · {user.role === "BARBERO" ? "Vista aislada del barbero" : "Vista consolidada"}
                </p>
                <h2 className="mt-0.5 font-serif text-3xl font-semibold text-ink">
                  Jornada del {selectedDate}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="board-date"
                  className="font-mono text-[11px] font-semibold text-muted uppercase"
                >
                  Fecha
                </label>
                <input
                  id="board-date"
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="rounded-lg border border-sand bg-linen px-3 py-1.5 font-mono text-xs text-ink outline-none focus:border-brass"
                />
                <button
                  type="button"
                  onClick={() => void loadBoard(selectedDate)}
                  disabled={loadingBoard}
                  className="cursor-pointer rounded-lg border border-sand bg-linen px-3 py-1.5 text-xs font-semibold text-espresso transition hover:border-brass disabled:opacity-50"
                >
                  {loadingBoard ? "Cargando..." : "Actualizar"}
                </button>
              </div>
            </section>

            {/* Tarjetas KPI */}
            {board ? (
              <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                <article className="rounded-xl border border-sand bg-linen p-4">
                  <p className="font-mono text-[10px] tracking-wider text-muted uppercase">
                    Citas del día
                  </p>
                  <p className="mt-1 font-serif text-3xl font-semibold text-ink">
                    {board.metrics.totalAppointments}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {board.metrics.completedAppointments} completadas ·{" "}
                    {board.metrics.pendingApprovalDiscounts} desc. &gt;15%
                  </p>
                </article>

                <article className="rounded-xl border border-sand bg-linen p-4">
                  <p className="font-mono text-[10px] tracking-wider text-muted uppercase">
                    Caja aprobada
                  </p>
                  <p className="mt-1 font-serif text-3xl font-semibold text-sage">
                    {formatPEN(board.metrics.approvedRevenue)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {board.metrics.pendingVouchers} voucher(s) por aprobar
                  </p>
                </article>

                <article className="rounded-xl border border-sand bg-linen p-4">
                  <p className="font-mono text-[10px] tracking-wider text-muted uppercase">
                    Comisiones bloqueadas (40%)
                  </p>
                  <p className="mt-1 font-serif text-3xl font-semibold text-brass-deep">
                    {formatPEN(board.metrics.blockedCommissions)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    En candado financiero activo
                  </p>
                </article>

                <article className="rounded-xl border border-sand bg-linen p-4">
                  <p className="font-mono text-[10px] tracking-wider text-muted uppercase">
                    Comisiones liberadas (40%)
                  </p>
                  <p className="mt-1 font-serif text-3xl font-semibold text-ink">
                    {formatPEN(board.metrics.releasedCommissions)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Cita completada + pago aprobado
                  </p>
                </article>
              </section>
            ) : null}

            {/* Mapa SVG interactivo de 4 sillones */}
            {board ? (
              <ChairFloorMap
                chairs={board.chairs}
                appointments={board.appointments}
                selectedChairId={selectedChairId}
                onSelectChair={setSelectedChairId}
                onChangeChairStatus={handleChangeChairStatus}
                currentUser={user}
                updatingChairId={
                  busyKey?.startsWith("chair:") ? busyKey.slice(6) : null
                }
              />
            ) : null}

            {/* Agenda y Nueva Reserva */}
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Columna izquierda: Nueva Reserva (solo ADMIN / RECEPCION) */}
              {canManageSales && board ? (
                <section className="rounded-2xl border border-sand bg-linen p-5 lg:col-span-4">
                  <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                    Reserva transaccional
                  </p>
                  <h3 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                    Agendar nueva cita
                  </h3>

                  <form
                    onSubmit={handleCreateAppointment}
                    className="mt-4 space-y-3.5"
                  >
                    <div>
                      <label className="block text-xs font-semibold text-espresso">
                        Cliente
                      </label>
                      <select
                        required
                        value={bookingClientId}
                        onChange={(e) => setBookingClientId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                      >
                        {board.clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.fullName} ({c.stage})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-espresso">
                          Barbero
                        </label>
                        <select
                          required
                          value={bookingBarberId}
                          onChange={(e) => setBookingBarberId(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                        >
                          {board.barbers.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-espresso">
                          Sillón
                        </label>
                        <select
                          required
                          value={bookingChairId}
                          onChange={(e) => setBookingChairId(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                        >
                          {board.chairs.map((ch) => (
                            <option key={ch.id} value={ch.id}>
                              {ch.code} ({ch.status})
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-espresso">
                        Servicio
                      </label>
                      <select
                        required
                        value={bookingServiceCode}
                        onChange={(e) => setBookingServiceCode(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                      >
                        {board.services.map((srv) => (
                          <option key={srv.code} value={srv.code}>
                            {srv.name} · {formatPEN(srv.basePrice)} (
                            {srv.durationMin} min)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-espresso">
                          Hora inicio
                        </label>
                        <select
                          value={bookingStartTime}
                          onChange={(e) => setBookingStartTime(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-brass"
                        >
                          {TIME_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-espresso">
                          Descuento (%)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          value={bookingDiscount}
                          onChange={(e) => setBookingDiscount(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-brass"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-espresso">
                        Notas operativas (opcional)
                      </label>
                      <input
                        type="text"
                        value={bookingNotes}
                        onChange={(e) => setBookingNotes(e.target.value)}
                        placeholder="Ej. Degradado bajo, toalla caliente..."
                        className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                      />
                    </div>

                    {/* Resumen financiero previo */}
                    <div className="rounded-xl border border-sand bg-bone/80 p-3 text-xs">
                      <div className="flex justify-between">
                        <span className="text-muted">Precio neto:</span>
                        <span className="font-mono font-semibold text-ink">
                          {formatPEN(previewPricing.net)}
                        </span>
                      </div>
                      <div className="mt-1 flex justify-between">
                        <span className="text-muted">
                          Comisión barbero (40%):
                        </span>
                        <span className="font-mono font-semibold text-brass-deep">
                          {formatPEN(previewPricing.commission)} · BLOQUEADA
                        </span>
                      </div>
                      {previewPricing.requiresApproval ? (
                        <p className="mt-2 rounded bg-terracotta/10 px-2 py-1 text-[11px] font-medium text-terracotta">
                          Descuento &gt;15%: se marcará con aprobación requerida
                          (no eres ADMIN).
                        </p>
                      ) : null}
                    </div>

                    <button
                      type="submit"
                      disabled={busyKey === "create-appointment"}
                      className="w-full cursor-pointer rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold tracking-wide text-linen transition hover:bg-espresso disabled:opacity-50"
                    >
                      {busyKey === "create-appointment"
                        ? "Reservando..."
                        : "Confirmar reserva"}
                    </button>
                  </form>
                </section>
              ) : null}

              {/* Columna derecha: Lista de agenda operativa, vouchers y candado de comisiones */}
              <section
                className={`rounded-2xl border border-sand bg-linen p-5 ${
                  canManageSales ? "lg:col-span-8" : "lg:col-span-12"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand/80 pb-3">
                  <div>
                    <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                      Agenda, Vouchers &amp; Candado Financiero
                    </p>
                    <h3 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                      Citas programadas ({board?.appointments.length ?? 0})
                    </h3>
                  </div>
                </div>

                {loadingBoard && !board ? (
                  <p className="py-10 text-center text-sm text-muted">
                    Cargando agenda del día...
                  </p>
                ) : board && board.appointments.length === 0 ? (
                  <p className="py-10 text-center text-sm text-muted">
                    No hay citas registradas para el {selectedDate}.
                  </p>
                ) : (
                  <div className="mt-4 space-y-4">
                    {board?.appointments.map((appt) => {
                      const isApptBusy =
                        busyKey === `appt:${appt.id}` ||
                        busyKey === `pay:${appt.id}` ||
                        (appt.payment &&
                          busyKey === `approve:${appt.payment.id}`);

                      return (
                        <article
                          key={appt.id}
                          className="rounded-xl border border-sand/90 bg-bone/55 p-4 transition hover:border-brass/60"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-sm font-bold text-ink">
                                  {appt.startTime} – {appt.endTime}
                                </span>
                                <span
                                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${APPT_BADGE_CLASS[appt.status]}`}
                                >
                                  {APPOINTMENT_STATUS_LABELS[appt.status]}
                                </span>
                                <span className="rounded border border-sand bg-linen px-2 py-0.5 font-mono text-[11px] text-espresso">
                                  {appt.chair.code}
                                </span>
                                {appt.approvalRequired ? (
                                  <span className="rounded border border-terracotta/40 bg-terracotta/15 px-2 py-0.5 text-[10px] font-semibold text-terracotta">
                                    Desc. {appt.discountPercent}% · Requiere
                                    aprobación
                                  </span>
                                ) : null}
                              </div>

                              <h4 className="mt-1.5 font-serif text-xl font-semibold text-ink">
                                {appt.client.fullName}{" "}
                                <span className="font-sans text-xs font-normal text-muted">
                                  · {appt.serviceName}
                                </span>
                              </h4>

                              <p className="mt-0.5 text-xs text-muted">
                                Barbero:{" "}
                                <span className="font-medium text-ink">
                                  {appt.barber.name}
                                </span>{" "}
                                · Neto:{" "}
                                <span className="font-mono font-semibold text-ink">
                                  {formatPEN(appt.netPrice)}
                                </span>
                                {appt.discountPercent > 0
                                  ? ` (base ${formatPEN(appt.basePrice)}, -${appt.discountPercent}%)`
                                  : ""}
                              </p>
                            </div>

                            {/* Tarjeta del candado financiero de comisión */}
                            {appt.commission ? (
                              <div
                                className={`rounded-lg border px-3 py-2 text-right ${
                                  appt.commission.status === "LIBERADA"
                                    ? "border-sage/40 bg-sage/10"
                                    : "border-brass/40 bg-brass/10"
                                }`}
                              >
                                <p className="font-mono text-[10px] tracking-wider text-muted uppercase">
                                  Comisión 40%
                                </p>
                                <p className="font-mono text-sm font-bold text-ink">
                                  {formatPEN(appt.commission.amount)}
                                </p>
                                <p
                                  className={`font-mono text-[10px] font-bold ${
                                    appt.commission.status === "LIBERADA"
                                      ? "text-sage"
                                      : "text-brass-deep"
                                  }`}
                                >
                                  {appt.commission.status === "LIBERADA"
                                    ? "LIBERADA"
                                    : "BLOQUEADA"}
                                </p>
                              </div>
                            ) : null}
                          </div>

                          {/* Botones de flujo de estado de cita */}
                          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-sand/70 pt-3">
                            <div className="flex flex-wrap gap-1.5">
                              {appt.status === "CONFIRMADA" ? (
                                <button
                                  type="button"
                                  disabled={Boolean(isApptBusy)}
                                  onClick={() =>
                                    void handleUpdateAppointmentStatus(
                                      appt.id,
                                      "EN_ATENCION",
                                    )
                                  }
                                  className="cursor-pointer rounded-md border border-brass bg-linen px-2.5 py-1 text-xs font-semibold text-brass-deep transition hover:bg-brass hover:text-linen disabled:opacity-50"
                                >
                                  Iniciar atención
                                </button>
                              ) : null}

                              {appt.status === "CONFIRMADA" ||
                              appt.status === "EN_ATENCION" ? (
                                <button
                                  type="button"
                                  disabled={Boolean(isApptBusy)}
                                  onClick={() =>
                                    void handleUpdateAppointmentStatus(
                                      appt.id,
                                      "COMPLETADA",
                                    )
                                  }
                                  className="cursor-pointer rounded-md bg-sage px-2.5 py-1 text-xs font-semibold text-linen transition hover:opacity-90 disabled:opacity-50"
                                >
                                  Marcar completada
                                </button>
                              ) : null}

                              {canManageSales &&
                              appt.status !== "COMPLETADA" &&
                              appt.status !== "CANCELADA" ? (
                                <button
                                  type="button"
                                  disabled={Boolean(isApptBusy)}
                                  onClick={() =>
                                    void handleUpdateAppointmentStatus(
                                      appt.id,
                                      "CANCELADA",
                                    )
                                  }
                                  className="cursor-pointer rounded-md border border-sand bg-linen px-2.5 py-1 text-xs font-medium text-muted transition hover:border-terracotta hover:text-terracotta disabled:opacity-50"
                                >
                                  Cancelar
                                </button>
                              ) : null}
                            </div>

                            {/* Flujo de pago / voucher */}
                            <div className="flex flex-wrap items-center gap-2">
                              {appt.payment ? (
                                <>
                                  <span className="rounded-md border border-sand bg-linen px-2.5 py-1 font-mono text-[11px] text-ink">
                                    {appt.payment.method} ·{" "}
                                    {appt.payment.voucherCode} ·{" "}
                                    <strong
                                      className={
                                        appt.payment.status === "APROBADO"
                                          ? "text-sage"
                                          : "text-brass-deep"
                                      }
                                    >
                                      {appt.payment.status}
                                    </strong>
                                  </span>

                                  {canManageSales &&
                                  appt.payment.status === "REGISTRADO" ? (
                                    <button
                                      type="button"
                                      disabled={Boolean(isApptBusy)}
                                      onClick={() =>
                                        void handleApprovePayment(
                                          appt.payment!.id,
                                        )
                                      }
                                      className="cursor-pointer rounded-md bg-ink px-3 py-1 text-xs font-semibold text-linen transition hover:bg-espresso disabled:opacity-50"
                                    >
                                      Aprobar pago
                                    </button>
                                  ) : null}
                                </>
                              ) : canManageSales &&
                                appt.status !== "CANCELADA" ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <select
                                    value={methodInputs[appt.id] ?? "YAPE"}
                                    onChange={(e) =>
                                      setMethodInputs((prev) => ({
                                        ...prev,
                                        [appt.id]: e.target
                                          .value as PaymentMethod,
                                      }))
                                    }
                                    className="rounded-md border border-sand bg-linen px-2 py-1 font-mono text-[11px] text-ink"
                                  >
                                    {PAYMENT_METHOD_OPTIONS.map((m) => (
                                      <option key={m} value={m}>
                                        {m}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="text"
                                    placeholder="Código voucher"
                                    value={voucherInputs[appt.id] ?? ""}
                                    onChange={(e) =>
                                      setVoucherInputs((prev) => ({
                                        ...prev,
                                        [appt.id]: e.target.value,
                                      }))
                                    }
                                    className="w-36 rounded-md border border-sand bg-linen px-2.5 py-1 font-mono text-[11px] text-ink outline-none focus:border-brass"
                                  />
                                  <button
                                    type="button"
                                    disabled={Boolean(isApptBusy)}
                                    onClick={() =>
                                      void handleRegisterPayment(appt)
                                    }
                                    className="cursor-pointer rounded-md border border-ink bg-linen px-2.5 py-1 text-xs font-semibold text-ink transition hover:bg-ink hover:text-linen disabled:opacity-50"
                                  >
                                    Registrar voucher
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[11px] text-muted">
                                  Sin voucher registrado aún
                                </span>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          </>
        ) : (
          /* Pestaña CRM de Clientes */
          <section className="grid gap-6 lg:grid-cols-12">
            {canManageSales ? (
              <div className="rounded-2xl border border-sand bg-linen p-5 lg:col-span-4">
                <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                  Alta con control anti-duplicados (409)
                </p>
                <h2 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                  Nuevo cliente / lead
                </h2>

                <form onSubmit={handleCreateClient} className="mt-4 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Nombre completo
                    </label>
                    <input
                      type="text"
                      required
                      value={newFullName}
                      onChange={(e) => setNewFullName(e.target.value)}
                      placeholder="Ej. Alonso Quiroga"
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Teléfono (único)
                    </label>
                    <input
                      type="text"
                      required
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="+51988111222"
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-brass"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Correo electrónico (único)
                    </label>
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="alonso@correo.pe"
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Etapa CRM
                    </label>
                    <select
                      value={newStage}
                      onChange={(e) =>
                        setNewStage(e.target.value as ClientStage)
                      }
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                    >
                      {CLIENT_STAGE_OPTIONS.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-espresso">
                      Preferencias / Notas
                    </label>
                    <textarea
                      rows={2}
                      value={newNotes}
                      onChange={(e) => setNewNotes(e.target.value)}
                      placeholder="Estilo habitual, alergias, bebidas..."
                      className="mt-1 w-full rounded-lg border border-sand bg-bone/70 px-3 py-2 text-xs text-ink outline-none focus:border-brass"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busyKey === "create-client"}
                    className="w-full cursor-pointer rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold text-linen transition hover:bg-espresso disabled:opacity-50"
                  >
                    {busyKey === "create-client"
                      ? "Guardando..."
                      : "Guardar en CRM"}
                  </button>
                </form>
              </div>
            ) : null}

            <div
              className={`rounded-2xl border border-sand bg-linen p-5 ${
                canManageSales ? "lg:col-span-8" : "lg:col-span-12"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand/80 pb-4">
                <div>
                  <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                    Directorio &amp; Segmentación
                  </p>
                  <h2 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                    Cartera de clientes ({clients.length})
                  </h2>
                </div>

                <input
                  type="search"
                  value={crmSearch}
                  onChange={(e) => setCrmSearch(e.target.value)}
                  placeholder="Buscar por nombre, teléfono o correo..."
                  className="w-full rounded-lg border border-sand bg-bone/70 px-3.5 py-2 text-xs text-ink outline-none focus:border-brass sm:w-72"
                />
              </div>

              {loadingClients ? (
                <p className="py-10 text-center text-sm text-muted">
                  Consultando clientes...
                </p>
              ) : clients.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted">
                  No se encontraron clientes con ese criterio.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {clients.map((client) => (
                    <article
                      key={client.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sand/90 bg-bone/55 p-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-serif text-xl font-semibold text-ink">
                            {client.fullName}
                          </h3>
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${STAGE_BADGE_CLASS[client.stage]}`}
                          >
                            {client.stage}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-muted">
                          {client.phone} · {client.email} ·{" "}
                          {client._count?.appointments ?? 0} cita(s)
                        </p>
                        {client.notes ? (
                          <p className="mt-1 text-xs text-espresso/85">
                            {client.notes}
                          </p>
                        ) : null}
                      </div>

                      {canManageSales ? (
                        <div className="flex flex-wrap gap-1">
                          {CLIENT_STAGE_OPTIONS.map((stage) => (
                            <button
                              key={stage}
                              type="button"
                              disabled={
                                client.stage === stage ||
                                busyKey === `stage:${client.id}`
                              }
                              onClick={() =>
                                void handleUpdateClientStage(client.id, stage)
                              }
                              className={`cursor-pointer rounded border px-2 py-1 font-mono text-[10px] font-semibold transition ${
                                client.stage === stage
                                  ? "border-ink bg-ink text-linen"
                                  : "border-sand bg-linen text-muted hover:border-brass hover:text-ink disabled:opacity-40"
                              }`}
                            >
                              {stage}
                            </button>
                          ))}
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}