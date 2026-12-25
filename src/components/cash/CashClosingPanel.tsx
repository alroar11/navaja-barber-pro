"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  ApiClientError,
  apiRequest,
  formatPEN,
  getTodayLocalISO,
  type DailyCashSummaryResponse,
  type SessionUser,
} from "@/components/ui/types";

interface CashClosingPanelProps {
  currentUser: SessionUser;
  shopName?: string;
  onCashClosed?: () => void;
}

export function CashClosingPanel({
  currentUser,
  shopName = "Navaja & Co.",
  onCashClosed,
}: CashClosingPanelProps) {
  const [date, setDate] = useState<string>(getTodayLocalISO);
  const [summary, setSummary] = useState<DailyCashSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Campos del arqueo físico
  const [openingBalance, setOpeningBalance] = useState("100");
  const [countedCash, setCountedCash] = useState("");
  const [notes, setNotes] = useState("");
  const [settleCommissions, setSettleCommissions] = useState(
    currentUser.role === "ADMIN",
  );

  useEffect(() => {
    let cancelled = false;

    async function fetchCashSummary() {
      try {
        const data = await apiRequest<DailyCashSummaryResponse>(
          `/api/cash-closing?date=${encodeURIComponent(date)}`,
        );
        if (cancelled) return;
        setSummary(data);
        setCountedCash((prev) => {
          if (data.closing) return String(data.closing.countedCash);
          return prev === "" ? String(100 + data.snapshot.totalCash) : prev;
        });
      } catch (error: unknown) {
        if (cancelled) return;
        const msg =
          error instanceof ApiClientError
            ? error.message
            : "No se pudo cargar el resumen de caja.";
        setFeedback({ type: "error", text: msg });
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void fetchCashSummary();

    return () => {
      cancelled = true;
    };
  }, [date, reloadTick]);

  function handleDateChange(nextDate: string) {
    setDate(nextDate);
    setLoading(true);
    setCountedCash("");
    setNotes("");
    setFeedback(null);
  }

  function handleManualRefresh() {
    setLoading(true);
    setFeedback(null);
    setReloadTick((n) => n + 1);
  }

  async function handleCloseCash(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const openingNum = Number(openingBalance);
      const countedNum = Number(countedCash);

      await apiRequest("/api/cash-closing", {
        method: "POST",
        body: JSON.stringify({
          date,
          openingBalance: openingNum,
          countedCash: countedNum,
          notes: notes.trim() || undefined,
          settleCommissions:
            currentUser.role === "ADMIN" ? settleCommissions : false,
        }),
      });

      setFeedback({
        type: "ok",
        text: `Cierre de caja del ${date} registrado oficialmente.`,
      });
      setReloadTick((n) => n + 1);
      onCashClosed?.();
    } catch (error: unknown) {
      const msg =
        error instanceof ApiClientError
          ? `[${error.status}] ${error.message}`
          : "No se pudo registrar el cierre de caja.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSubmitting(false);
    }
  }

  const snapshot = summary?.snapshot;
  const closing = summary?.closing ?? null;

  const openingNum = Number(openingBalance) || 0;
  const countedNum = Number(countedCash) || 0;
  const expectedCashLive = Number(
    (openingNum + (snapshot?.totalCash ?? 0)).toFixed(2),
  );
  const diffLive = Number((countedNum - expectedCashLive).toFixed(2));
  const digitalTotal = snapshot
    ? Number(
        (
          snapshot.totalYape +
          snapshot.totalPlin +
          snapshot.totalCard +
          snapshot.totalTransfer
        ).toFixed(2),
      )
    : 0;

  return (
    <div className="space-y-6">
      {/* Cabecera y selector de fecha */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sand bg-linen p-5 shadow-xs">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
            Tesorería &amp; Arqueo Diario · {shopName}
          </p>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Cierre de Caja del {date}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <input
            type="date"
            value={date}
            onChange={(e) => handleDateChange(e.target.value)}
            className="rounded-lg border border-sand bg-bone/70 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-brass"
          />
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={loading}
            className="cursor-pointer rounded-lg border border-sand bg-bone px-3.5 py-2 text-xs font-semibold text-espresso transition hover:border-brass disabled:opacity-50"
          >
            Actualizar
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="cursor-pointer rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-linen transition hover:bg-espresso"
          >
            Imprimir reporte
          </button>
        </div>
      </div>

      {/* Feedback */}
      {feedback ? (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            feedback.type === "ok"
              ? "border-sage/40 bg-sage/10 text-sage"
              : "border-terracotta/40 bg-terracotta/10 text-terracotta"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      {/* Alerta de vouchers pendientes */}
      {snapshot && snapshot.pendingVouchersCount > 0 && !closing ? (
        <div className="rounded-xl border border-brass/50 bg-brass/10 px-4 py-3 text-xs text-espresso">
          <strong>Atención:</strong> Hay{" "}
          <span className="font-mono font-bold">
            {snapshot.pendingVouchersCount}
          </span>{" "}
          voucher(s) en estado <strong>REGISTRADO</strong> sin aprobar en esta
          fecha. Apruébalos en <em>Operaciones &amp; CRM</em> antes de cerrar
          caja para que sumen al ingreso oficial.
        </div>
      ) : null}

      {loading && !summary ? (
        <div className="rounded-2xl border border-sand bg-linen p-8 text-center">
          <p className="font-mono text-xs tracking-widest text-brass-deep uppercase">
            Calculando arqueo del día...
          </p>
        </div>
      ) : snapshot ? (
        <>
          {/* 4 KPIs simétricos */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-sand bg-linen p-5 shadow-xs">
              <p className="font-mono text-[10px] tracking-widest text-muted uppercase">
                Ingresos aprobados
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-ink">
                {formatPEN(snapshot.totalRevenue)}
              </p>
              <p className="mt-1 text-xs text-muted">
                {snapshot.approvedPaymentsCount} pago(s) ·{" "}
                {snapshot.completedAppointmentsCount}/{snapshot.appointmentsCount}{" "}
                citas completadas
              </p>
            </div>

            <div className="rounded-2xl border border-sand bg-linen p-5 shadow-xs">
              <p className="font-mono text-[10px] tracking-widest text-muted uppercase">
                Efectivo vs Digital
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-espresso">
                {formatPEN(snapshot.totalCash)}
              </p>
              <p className="mt-1 text-xs text-muted">
                Digital (Yape/Plin/Tarj/Transf):{" "}
                <span className="font-mono font-semibold text-ink">
                  {formatPEN(digitalTotal)}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-sand bg-linen p-5 shadow-xs">
              <p className="font-mono text-[10px] tracking-widest text-muted uppercase">
                Comisiones barberos
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-brass-deep">
                {formatPEN(
                  snapshot.releasedCommissions + snapshot.paidCommissions,
                )}
              </p>
              <p className="mt-1 text-xs text-muted">
                Bloqueadas pendientes:{" "}
                <span className="font-mono font-semibold text-terracotta">
                  {formatPEN(snapshot.blockedCommissions)}
                </span>
              </p>
            </div>

            <div className="rounded-2xl border border-sage/40 bg-sage/10 p-5 shadow-xs">
              <p className="font-mono text-[10px] tracking-widest text-sage uppercase">
                Neto para la barbería
              </p>
              <p className="mt-2 font-mono text-2xl font-bold text-sage">
                {formatPEN(snapshot.netForShop)}
              </p>
              <p className="mt-1 text-xs text-sage/85">
                Ingresos aprobados menos comisiones ganadas
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Columna izquierda: Desglose por método + Comisiones por barbero */}
            <div className="space-y-6 lg:col-span-7">
              {/* Desglose por método de pago */}
              <section className="rounded-2xl border border-sand bg-linen p-6 shadow-xs">
                <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                  Medios de pago aprobados
                </p>
                <h3 className="mt-0.5 font-serif text-xl font-semibold text-ink">
                  Desglose de caja por canal
                </h3>

                <div className="mt-4 grid gap-3 sm:grid-cols-5">
                  {(
                    [
                      { label: "Efectivo", amount: snapshot.totalCash },
                      { label: "Yape", amount: snapshot.totalYape },
                      { label: "Plin", amount: snapshot.totalPlin },
                      { label: "Tarjeta", amount: snapshot.totalCard },
                      { label: "Transf.", amount: snapshot.totalTransfer },
                    ] as const
                  ).map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-sand/80 bg-bone/60 p-3 text-center"
                    >
                      <p className="font-mono text-[10px] tracking-wider text-muted uppercase">
                        {item.label}
                      </p>
                      <p className="mt-1 font-mono text-sm font-bold text-ink">
                        {formatPEN(item.amount)}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {/* Liquidación por barbero */}
              <section className="rounded-2xl border border-sand bg-linen p-6 shadow-xs">
                <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                  Liquidación del equipo
                </p>
                <h3 className="mt-0.5 font-serif text-xl font-semibold text-ink">
                  Comisiones por barbero
                </h3>

                {snapshot.barberBreakdown.length === 0 ? (
                  <p className="mt-4 text-xs text-muted">
                    No hay citas ni comisiones registradas para esta fecha.
                  </p>
                ) : (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-sand font-mono text-[10px] tracking-wider text-muted uppercase">
                          <th className="py-2 pr-3">Barbero</th>
                          <th className="py-2 px-2 text-center">Completadas</th>
                          <th className="py-2 px-2 text-right">Liberada</th>
                          <th className="py-2 px-2 text-right">Pagada</th>
                          <th className="py-2 pl-2 text-right">Bloqueada</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-sand/60">
                        {snapshot.barberBreakdown.map((row) => (
                          <tr key={row.barberId}>
                            <td className="py-2.5 pr-3 font-semibold text-ink">
                              {row.barberName}
                            </td>
                            <td className="py-2.5 px-2 text-center font-mono">
                              {row.completedCount}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-semibold text-sage">
                              {formatPEN(row.releasedAmount)}
                            </td>
                            <td className="py-2.5 px-2 text-right font-mono font-semibold text-brass-deep">
                              {formatPEN(row.paidAmount)}
                            </td>
                            <td className="py-2.5 pl-2 text-right font-mono text-muted">
                              {formatPEN(row.blockedAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            {/* Columna derecha: Formulario de cierre o Acta oficial cerrada */}
            <div className="lg:col-span-5">
              {closing ? (
                <section className="rounded-2xl border-2 border-sage/50 bg-linen p-6 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-sage/40 bg-sage/15 px-3 py-0.5 font-mono text-[10px] font-bold tracking-wider text-sage uppercase">
                      Caja Cerrada · Acta Oficial
                    </span>
                    <span className="font-mono text-[11px] text-muted">
                      {closing.date}
                    </span>
                  </div>

                  <h3 className="mt-3 font-serif text-2xl font-semibold text-ink">
                    Resumen de Arqueo Confirmado
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    Cerrado por{" "}
                    <strong className="text-ink">{closing.closedBy.name}</strong>{" "}
                    ({closing.closedBy.role}) el{" "}
                    <span className="font-mono">
                      {new Date(closing.closedAt).toLocaleString("es-PE")}
                    </span>
                  </p>

                  <dl className="mt-5 space-y-2.5 border-t border-sand pt-4 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-muted">Fondo inicial de caja</dt>
                      <dd className="font-mono font-semibold text-ink">
                        {formatPEN(closing.openingBalance)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-muted">Ingresos en efectivo</dt>
                      <dd className="font-mono font-semibold text-ink">
                        {formatPEN(closing.totalCash)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-sand/60 pt-2">
                      <dt className="font-semibold text-espresso">
                        Efectivo esperado
                      </dt>
                      <dd className="font-mono font-bold text-ink">
                        {formatPEN(closing.expectedCash)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="font-semibold text-espresso">
                        Efectivo contado físico
                      </dt>
                      <dd className="font-mono font-bold text-ink">
                        {formatPEN(closing.countedCash)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-sand/60 pt-2">
                      <dt className="font-semibold text-espresso">
                        Diferencia de arqueo
                      </dt>
                      <dd
                        className={`font-mono font-bold ${
                          closing.cashDifference === 0
                            ? "text-sage"
                            : closing.cashDifference > 0
                              ? "text-brass-deep"
                              : "text-terracotta"
                        }`}
                      >
                        {closing.cashDifference === 0
                          ? "S/ 0.00 (Cuadra exacto)"
                          : closing.cashDifference > 0
                            ? `+${formatPEN(closing.cashDifference)} (Sobrante)`
                            : `${formatPEN(closing.cashDifference)} (Faltante)`}
                      </dd>
                    </div>
                    <div className="flex justify-between pt-1">
                      <dt className="text-muted">Comisiones liquidadas</dt>
                      <dd className="font-mono font-semibold text-ink">
                        {closing.commissionsSettled ? "SÍ (PAGADAS)" : "NO"}
                      </dd>
                    </div>
                  </dl>

                  {closing.notes ? (
                    <div className="mt-4 rounded-xl border border-sand/80 bg-bone/60 p-3 text-xs text-espresso">
                      <span className="font-mono text-[10px] tracking-wider text-muted uppercase">
                        Observaciones:
                      </span>
                      <p className="mt-1">{closing.notes}</p>
                    </div>
                  ) : null}
                </section>
              ) : (
                <form
                  onSubmit={handleCloseCash}
                  className="rounded-2xl border border-sand bg-linen p-6 shadow-xs"
                >
                  <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                    Arqueo físico de efectivo
                  </p>
                  <h3 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
                    Registrar cierre del día
                  </h3>
                  <p className="mt-1 text-xs text-muted">
                    El cierre bloquea la fecha contable ({date}) y deja un acta
                    permanente con firma del responsable.
                  </p>

                  <div className="mt-5 space-y-4">
                    <div>
                      <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                        Fondo inicial / sencillo en caja (S/)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        required
                        value={openingBalance}
                        onChange={(e) => setOpeningBalance(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                      />
                    </div>

                    <div className="rounded-xl border border-sand/80 bg-parchment/40 p-3.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-muted">
                          Efectivo esperado en caja:
                        </span>
                        <span className="font-mono font-bold text-ink">
                          {formatPEN(expectedCashLive)}
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-muted">
                        ({formatPEN(openingNum)} fondo +{" "}
                        {formatPEN(snapshot.totalCash)} cobros efectivo)
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                        Efectivo contado físicamente (S/)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        required
                        value={countedCash}
                        onChange={(e) => setCountedCash(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                      />
                    </div>

                    {/* Indicador de cuadre en vivo */}
                    <div
                      className={`rounded-xl border px-3.5 py-2.5 font-mono text-xs font-semibold ${
                        diffLive === 0
                          ? "border-sage/40 bg-sage/10 text-sage"
                          : diffLive > 0
                            ? "border-brass/50 bg-brass/10 text-brass-deep"
                            : "border-terracotta/40 bg-terracotta/10 text-terracotta"
                      }`}
                    >
                      {diffLive === 0
                        ? "Cuadre exacto: diferencia S/ 0.00"
                        : diffLive > 0
                          ? `Sobrante en caja: +${formatPEN(diffLive)}`
                          : `Faltante en caja: ${formatPEN(diffLive)}`}
                    </div>

                    {currentUser.role === "ADMIN" ? (
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-sand/80 bg-bone/50 p-3 text-xs text-espresso">
                        <input
                          type="checkbox"
                          checked={settleCommissions}
                          onChange={(e) =>
                            setSettleCommissions(e.target.checked)
                          }
                          className="mt-0.5 accent-ink"
                        />
                        <span>
                          <strong>
                            Liquidar comisiones liberadas (
                            {formatPEN(snapshot.releasedCommissions)})
                          </strong>{" "}
                          y marcarlas como <strong>PAGADAS</strong> al cerrar
                          caja.
                        </span>
                      </label>
                    ) : null}

                    <div>
                      <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                        Observaciones del cierre (opcional)
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Ej. Sin incidencias, sencillo dejado para mañana..."
                        className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 text-xs text-ink outline-none focus:border-brass focus:bg-linen"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full cursor-pointer rounded-lg bg-ink px-4 py-3 text-xs font-semibold tracking-wide text-linen transition hover:bg-espresso disabled:opacity-60"
                    >
                      {submitting
                        ? "Registrando cierre..."
                        : `Confirmar cierre de caja (${date})`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Historial de cierres recientes */}
          <section className="rounded-2xl border border-sand bg-linen p-6 shadow-xs print:hidden">
            <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
              Auditoría histórica
            </p>
            <h3 className="mt-0.5 font-serif text-xl font-semibold text-ink">
              Últimos cierres registrados ({summary?.history.length ?? 0})
            </h3>

            {!summary?.history.length ? (
              <p className="mt-3 text-xs text-muted">
                Todavía no existen cierres de caja registrados en el historial.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-sand font-mono text-[10px] tracking-wider text-muted uppercase">
                      <th className="py-2 pr-3">Fecha</th>
                      <th className="py-2 px-2 text-right">Ingresos</th>
                      <th className="py-2 px-2 text-right">Efectivo</th>
                      <th className="py-2 px-2 text-right">Diferencia</th>
                      <th className="py-2 px-2 text-right">Neto Salón</th>
                      <th className="py-2 pl-2">Responsable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand/60">
                    {summary.history.map((item) => (
                      <tr
                        key={item.id}
                        onClick={() => handleDateChange(item.date)}
                        className="cursor-pointer transition hover:bg-parchment/40"
                      >
                        <td className="py-2.5 pr-3 font-mono font-semibold text-ink">
                          {item.date}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">
                          {formatPEN(item.totalRevenue)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono">
                          {formatPEN(item.countedCash)}
                        </td>
                        <td
                          className={`py-2.5 px-2 text-right font-mono font-semibold ${
                            item.cashDifference === 0
                              ? "text-sage"
                              : item.cashDifference > 0
                                ? "text-brass-deep"
                                : "text-terracotta"
                          }`}
                        >
                          {item.cashDifference === 0
                            ? "S/ 0.00"
                            : formatPEN(item.cashDifference)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono font-semibold text-sage">
                          {formatPEN(item.netForShop)}
                        </td>
                        <td className="py-2.5 pl-2 text-muted">
                          {item.closedBy.name}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}