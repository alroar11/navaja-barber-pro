"use client";

import {
  CHAIR_STATUS_LABELS,
  formatPEN,
  type AppointmentDTO,
  type ChairDTO,
  type ChairStatus,
  type SessionUser,
} from "@/components/ui/types";

interface ChairFloorMapProps {
  chairs: ChairDTO[];
  appointments: AppointmentDTO[];
  selectedChairId: string | null;
  onSelectChair: (chairId: string) => void;
  onChangeChairStatus: (chairId: string, status: ChairStatus) => Promise<void>;
  currentUser: SessionUser;
  updatingChairId: string | null;
}

interface FloorSlot {
  x: number;
  y: number;
  zoneLabel: string;
}

const CHAIR_COORDINATES: Record<string, FloorSlot> = {
  "SILLON-01": { x: 75, y: 74, zoneLabel: "VENTANAL NORTE" },
  "SILLON-02": { x: 255, y: 74, zoneLabel: "VENTANAL SUR" },
  "SILLON-03": { x: 455, y: 74, zoneLabel: "SALÓN CENTRAL" },
  "SILLON-04": { x: 645, y: 74, zoneLabel: "SUITE PRIVADA" },
};

const STATUS_STYLE: Record<
  ChairStatus,
  { fill: string; stroke: string; badgeBg: string; dot: string }
> = {
  DISPONIBLE: {
    fill: "#E6EFE8",
    stroke: "#3A664B",
    badgeBg: "bg-sage/15 text-sage border-sage/30",
    dot: "#3A664B",
  },
  OCUPADO: {
    fill: "#F7E4DE",
    stroke: "#B44D32",
    badgeBg: "bg-terracotta/15 text-terracotta border-terracotta/30",
    dot: "#B44D32",
  },
  MANTENIMIENTO: {
    fill: "#E6E9EC",
    stroke: "#4A5562",
    badgeBg: "bg-slate-craft/15 text-slate-craft border-slate-craft/30",
    dot: "#4A5562",
  },
};

export function ChairFloorMap({
  chairs,
  appointments,
  selectedChairId,
  onSelectChair,
  onChangeChairStatus,
  currentUser,
  updatingChairId,
}: ChairFloorMapProps) {
  const selectedChair =
    chairs.find((chair) => chair.id === selectedChairId) ?? chairs[0] ?? null;

  const selectedChairAppointments = selectedChair
    ? appointments.filter((appt) => appt.chairId === selectedChair.id)
    : [];

  const canEditSelectedChair =
    selectedChair !== null &&
    (currentUser.role === "ADMIN" ||
      currentUser.role === "RECEPCION" ||
      (currentUser.role === "BARBERO" &&
        selectedChair.barberId === currentUser.userId));

  return (
    <section className="rounded-2xl border border-sand bg-linen p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sand/80 pb-4">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
            Planta operativa · SVG nativo en tiempo real
          </p>
          <h2 className="mt-0.5 font-serif text-2xl font-semibold text-ink">
            Mapa de Sillones del Salón
          </h2>
        </div>

        {/* Leyenda de estados */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          {(["DISPONIBLE", "OCUPADO", "MANTENIMIENTO"] as const).map(
            (status) => (
              <span key={status} className="inline-flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: STATUS_STYLE[status].dot }}
                />
                {CHAIR_STATUS_LABELS[status]}
              </span>
            ),
          )}
        </div>
      </div>

      {/* Plano SVG interactivo de los 4 sillones */}
      <div className="mt-5 overflow-hidden rounded-xl border border-sand/90 bg-bone/70 p-3">
        <svg
          viewBox="0 0 820 270"
          role="img"
          aria-label="Mapa interactivo de los cuatro sillones de Navaja & Co."
          className="h-auto w-full select-none"
        >
          {/* Suelo cálido con retícula arquitectónica sutil */}
          <defs>
            <pattern
              id="craftGrid"
              width="28"
              height="28"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 28 0 L 0 0 0 28"
                fill="none"
                stroke="#D8CAB6"
                strokeWidth="0.6"
                strokeOpacity="0.55"
              />
            </pattern>
          </defs>
          <rect
            x="8"
            y="8"
            width="804"
            height="254"
            rx="14"
            fill="#FCF9F3"
            stroke="#CBB9A0"
            strokeWidth="1.5"
          />
          <rect
            x="16"
            y="16"
            width="788"
            height="238"
            rx="10"
            fill="url(#craftGrid)"
          />

          {/* Ventanal izquierdo y divisoria de Suite Privada */}
          <line
            x1="44"
            y1="26"
            x2="386"
            y2="26"
            stroke="#A67438"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <text
            x="215"
            y="43"
            textAnchor="middle"
            fill="#7F5523"
            fontSize="10"
            fontFamily="var(--font-mono)"
            letterSpacing="2"
          >
            VENTANAL PRINCIPAL · LUZ NATURAL
          </text>

          <line
            x1="598"
            y1="26"
            x2="598"
            y2="244"
            stroke="#CBB9A0"
            strokeWidth="1.5"
            strokeDasharray="5 5"
          />
          <text
            x="704"
            y="43"
            textAnchor="middle"
            fill="#7F5523"
            fontSize="10"
            fontFamily="var(--font-mono)"
            letterSpacing="1.8"
          >
            ZONA PRIVADA VIP
          </text>

          <text
            x="505"
            y="43"
            textAnchor="middle"
            fill="#6C5E52"
            fontSize="10"
            fontFamily="var(--font-mono)"
            letterSpacing="1.8"
          >
            SALÓN CENTRAL
          </text>

          {/* Barra de recepción inferior */}
          <rect
            x="278"
            y="220"
            width="264"
            height="24"
            rx="6"
            fill="#332720"
          />
          <text
            x="410"
            y="236"
            textAnchor="middle"
            fill="#F5EFE6"
            fontSize="10"
            fontFamily="var(--font-mono)"
            letterSpacing="2.2"
          >
            RECEPCIÓN &amp; BARRA DE CAFÉ
          </text>

          {/* Renderizado de los 4 sillones interactivos */}
          {chairs.map((chair, index) => {
            const fallbackX = 75 + index * 185;
            const slot = CHAIR_COORDINATES[chair.code] ?? {
              x: fallbackX,
              y: 74,
              zoneLabel: chair.zone,
            };
            const palette = STATUS_STYLE[chair.status];
            const isSelected = selectedChair?.id === chair.id;
            const chairAppts = appointments.filter(
              (a) => a.chairId === chair.id && a.status !== "CANCELADA",
            );
            const activeAppt = chairAppts.find(
              (a) => a.status === "EN_ATENCION",
            );

            return (
              <g
                key={chair.id}
                transform={`translate(${slot.x}, ${slot.y})`}
                role="button"
                tabIndex={0}
                aria-label={`${chair.name}, estado ${CHAIR_STATUS_LABELS[chair.status]}`}
                onClick={() => onSelectChair(chair.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    onSelectChair(chair.id);
                  }
                }}
                className="cursor-pointer outline-none"
              >
                {/* Halo de selección */}
                {isSelected ? (
                  <rect
                    x="-7"
                    y="-7"
                    width="134"
                    height="136"
                    rx="16"
                    fill="none"
                    stroke="#A67438"
                    strokeWidth="2.4"
                    strokeDasharray="6 3"
                  />
                ) : null}

                {/* Base de la estación */}
                <rect
                  x="0"
                  y="0"
                  width="120"
                  height="122"
                  rx="12"
                  fill={palette.fill}
                  stroke={palette.stroke}
                  strokeWidth={isSelected ? "2.2" : "1.5"}
                />

                {/* Espejo frontal de madera */}
                <rect
                  x="22"
                  y="10"
                  width="76"
                  height="8"
                  rx="4"
                  fill="#332720"
                  fillOpacity="0.82"
                />

                {/* Silueta vectorial del sillón de barbero */}
                <g transform="translate(33, 27)">
                  {/* Respaldo */}
                  <rect
                    x="10"
                    y="0"
                    width="34"
                    height="11"
                    rx="4"
                    fill="#332720"
                  />
                  {/* Asiento */}
                  <rect
                    x="8"
                    y="14"
                    width="38"
                    height="24"
                    rx="6"
                    fill={palette.stroke}
                  />
                  {/* Apoyabrazos */}
                  <rect
                    x="0"
                    y="12"
                    width="6"
                    height="26"
                    rx="3"
                    fill="#7F5523"
                  />
                  <rect
                    x="48"
                    y="12"
                    width="6"
                    height="26"
                    rx="3"
                    fill="#7F5523"
                  />
                  {/* Reposapiés metálico */}
                  <rect
                    x="15"
                    y="41"
                    width="24"
                    height="4"
                    rx="2"
                    fill="#7F5523"
                  />
                </g>

                {/* Código del sillón */}
                <text
                  x="60"
                  y="88"
                  textAnchor="middle"
                  fill="#1F1915"
                  fontSize="11"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {chair.code}
                </text>

                {/* Barbero asignado */}
                <text
                  x="60"
                  y="103"
                  textAnchor="middle"
                  fill="#5A4D42"
                  fontSize="9.5"
                  fontFamily="var(--font-sans)"
                >
                  {chair.barber ? chair.barber.name.split(" ")[0] : "Libre"}
                </text>

                {/* Indicador de citas del día */}
                <circle
                  cx="104"
                  cy="16"
                  r="9"
                  fill={activeAppt ? "#B44D32" : "#332720"}
                />
                <text
                  x="104"
                  y="19.5"
                  textAnchor="middle"
                  fill="#FCF9F3"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="var(--font-mono)"
                >
                  {chairAppts.length}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Panel inspector del sillón seleccionado */}
      {selectedChair ? (
        <div className="mt-4 grid gap-4 rounded-xl border border-sand/80 bg-bone/60 p-4 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-semibold text-brass-deep">
                {selectedChair.code}
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[selectedChair.status].badgeBg}`}
              >
                {CHAIR_STATUS_LABELS[selectedChair.status]}
              </span>
            </div>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              {selectedChair.name}
            </h3>
            <p className="text-xs text-muted">
              Zona: <span className="font-medium text-ink">{selectedChair.zone}</span> ·
              Barbero titular:{" "}
              <span className="font-medium text-ink">
                {selectedChair.barber?.name ?? "Sin asignar"}
              </span>
            </p>
          </div>

          {/* Control rápido de estado del sillón */}
          <div className="lg:col-span-4">
            <p className="font-mono text-[10px] tracking-wider text-muted uppercase">
              Cambiar estado del sillón
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {(["DISPONIBLE", "OCUPADO", "MANTENIMIENTO"] as const).map(
                (status) => {
                  const active = selectedChair.status === status;
                  const disabled =
                    !canEditSelectedChair ||
                    active ||
                    updatingChairId === selectedChair.id;
                  return (
                    <button
                      key={status}
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        void onChangeChairStatus(selectedChair.id, status)
                      }
                      className={`cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                        active
                          ? "border-ink bg-ink text-linen"
                          : "border-sand bg-linen text-espresso hover:border-brass disabled:cursor-not-allowed disabled:opacity-45"
                      }`}
                    >
                      {CHAIR_STATUS_LABELS[status]}
                    </button>
                  );
                },
              )}
            </div>
            {!canEditSelectedChair ? (
              <p className="mt-1.5 text-[11px] text-muted">
                Solo puedes modificar el estado de tus sillones asignados.
              </p>
            ) : null}
          </div>

          {/* Resumen de agenda del sillón */}
          <div className="border-t border-sand/70 pt-3 lg:col-span-3 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-4">
            <p className="font-mono text-[10px] tracking-wider text-muted uppercase">
              Agenda del sillón ({selectedChairAppointments.length})
            </p>
            {selectedChairAppointments.length === 0 ? (
              <p className="mt-1 text-xs text-muted">
                Sin citas registradas para esta fecha.
              </p>
            ) : (
              <ul className="mt-1.5 space-y-1">
                {selectedChairAppointments.slice(0, 2).map((appt) => (
                  <li
                    key={appt.id}
                    className="flex items-center justify-between text-xs text-ink"
                  >
                    <span className="truncate font-mono text-[11px]">
                      {appt.startTime} · {appt.client.fullName.split(" ")[0]}
                    </span>
                    <span className="font-mono text-[11px] text-brass-deep">
                      {formatPEN(appt.netPrice)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}