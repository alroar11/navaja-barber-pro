"use client";

import Image from "next/image";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ApiClientError,
  SERVICE_CATEGORY_LABELS,
  STAFF_ROLE_LABELS,
  apiRequest,
  formatPEN,
  type ServiceCategory,
  type ServiceDTO,
  type SessionUser,
  type ShopSettingsDTO,
  type StaffMemberDTO,
  type StaffRole,
} from "@/components/ui/types";

interface AdminPanelProps {
  currentUser: SessionUser;
  onDataUpdated?: (updatedSettings?: ShopSettingsDTO) => void;
}

type AdminSection = "brand" | "services" | "staff";

const MAX_LOGO_FILE_BYTES = 450 * 1024; // 450 KB
const ALLOWED_LOGO_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
];

export function AdminPanel({ currentUser, onDataUpdated }: AdminPanelProps) {
  const [section, setSection] = useState<AdminSection>("brand");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  // Estado 1: Marca y configuración
  const [shopName, setShopName] = useState("Navaja & Co.");
  const [tagline, setTagline] = useState("Atelier de Barbería Contemporánea");
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [address, setAddress] = useState("Av. Larco 450, Miraflores");
  const [phone, setPhone] = useState("+51 987 654 321");
  const [openHour, setOpenHour] = useState("09:00");
  const [closeHour, setCloseHour] = useState("20:00");
  const [defaultCommissionPct, setDefaultCommissionPct] = useState("40");

  // Estado 2: Catálogo de servicios
  const [services, setServices] = useState<ServiceDTO[]>([]);
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcName, setSvcName] = useState("");
  const [svcDescription, setSvcDescription] = useState("");
  const [svcDuration, setSvcDuration] = useState("45");
  const [svcPrice, setSvcPrice] = useState("50");
  const [svcCategory, setSvcCategory] = useState<ServiceCategory>("CORTE");

  // Estado 3: Personal (Barberos, Recepción, Admin)
  const [staff, setStaff] = useState<StaffMemberDTO[]>([]);
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [stfName, setStfName] = useState("");
  const [stfEmail, setStfEmail] = useState("");
  const [stfPassword, setStfPassword] = useState("");
  const [stfRole, setStfRole] = useState<StaffRole>("BARBERO");
  const [stfSpecialty, setStfSpecialty] = useState("");
  const [stfCommissionPct, setStfCommissionPct] = useState("40");

  useEffect(() => {
    let cancelled = false;

    async function loadAdminData() {
      try {
        const [settingsRes, servicesRes, staffRes] = await Promise.all([
          apiRequest<{ settings: ShopSettingsDTO }>("/api/settings"),
          apiRequest<{ services: ServiceDTO[] }>(
            "/api/services?includeInactive=true",
          ),
          apiRequest<{ staff: StaffMemberDTO[] }>("/api/staff"),
        ]);

        if (cancelled) return;

        const s = settingsRes.settings;
        setShopName(s.shopName);
        setTagline(s.tagline);
        setLogoDataUrl(s.logoDataUrl);
        setAddress(s.address);
        setPhone(s.phone);
        setOpenHour(s.openHour);
        setCloseHour(s.closeHour);
        setDefaultCommissionPct(
          String(Math.round(s.defaultCommissionRate * 100)),
        );
        setServices(servicesRes.services);
        setStaff(staffRes.staff);
      } catch (error: unknown) {
        if (cancelled) return;
        const msg =
          error instanceof ApiClientError
            ? error.message
            : "No se pudo cargar el módulo de administración.";
        setFeedback({ type: "error", text: msg });
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadAdminData();

    return () => {
      cancelled = true;
    };
  }, []);

  async function reloadServices() {
    const res = await apiRequest<{ services: ServiceDTO[] }>(
      "/api/services?includeInactive=true",
    );
    setServices(res.services);
  }

  async function reloadStaff() {
    const res = await apiRequest<{ staff: StaffMemberDTO[] }>("/api/staff");
    setStaff(res.staff);
  }

  // -------------------------------------------------------------------------
  // Handlers 1: Marca & Logo
  // -------------------------------------------------------------------------

  function handleLogoFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      setFeedback({
        type: "error",
        text: "Formato no permitido. Usa PNG, JPG, WEBP o SVG.",
      });
      event.target.value = "";
      return;
    }

    if (file.size > MAX_LOGO_FILE_BYTES) {
      setFeedback({
        type: "error",
        text: "La imagen supera los 450 KB. Comprímela un poco antes de subirla.",
      });
      event.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setLogoDataUrl(reader.result);
        setFeedback({
          type: "ok",
          text: "Vista previa del logo cargada. Haz clic en «Guardar identidad» para aplicarlo.",
        });
      }
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  }

  async function handleSaveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const pct = Number(defaultCommissionPct);
      const res = await apiRequest<{ settings: ShopSettingsDTO }>(
        "/api/settings",
        {
          method: "PATCH",
          body: JSON.stringify({
            shopName,
            tagline,
            logoDataUrl,
            address,
            phone,
            openHour,
            closeHour,
            defaultCommissionRate: Number((pct / 100).toFixed(2)),
          }),
        },
      );

      setFeedback({
        type: "ok",
        text: "Identidad y configuración de la barbería actualizadas correctamente.",
      });
      onDataUpdated?.(res.settings);
    } catch (error: unknown) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : "No se pudo guardar la configuración.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  }

  // -------------------------------------------------------------------------
  // Handlers 2: Catálogo de Servicios
  // -------------------------------------------------------------------------

  function startEditService(svc: ServiceDTO) {
    setEditingServiceId(svc.id);
    setSvcName(svc.name);
    setSvcDescription(svc.description);
    setSvcDuration(String(svc.durationMin));
    setSvcPrice(String(svc.basePrice));
    setSvcCategory(svc.category);
    setFeedback(null);
  }

  function resetServiceForm() {
    setEditingServiceId(null);
    setSvcName("");
    setSvcDescription("");
    setSvcDuration("45");
    setSvcPrice("50");
    setSvcCategory("CORTE");
  }

  async function handleSubmitService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const payload = {
        name: svcName,
        description: svcDescription,
        durationMin: Number(svcDuration),
        basePrice: Number(svcPrice),
        category: svcCategory,
      };

      if (editingServiceId) {
        await apiRequest<{ service: ServiceDTO }>(
          `/api/services/${editingServiceId}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          },
        );
        setFeedback({
          type: "ok",
          text: `Servicio "${svcName}" actualizado en el catálogo.`,
        });
      } else {
        await apiRequest<{ service: ServiceDTO }>("/api/services", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setFeedback({
          type: "ok",
          text: `Servicio "${svcName}" agregado al catálogo.`,
        });
      }

      resetServiceForm();
      await reloadServices();
      onDataUpdated?.();
    } catch (error: unknown) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : "No se pudo guardar el servicio.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleServiceActive(svc: ServiceDTO) {
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest<{ service: ServiceDTO }>(`/api/services/${svc.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !svc.active }),
      });
      await reloadServices();
      onDataUpdated?.();
      setFeedback({
        type: "ok",
        text: svc.active
          ? `Servicio "${svc.name}" pausado (ya no aparecerá en nuevas reservas).`
          : `Servicio "${svc.name}" reactivado en el catálogo.`,
      });
    } catch (error: unknown) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : "No se pudo cambiar el estado del servicio.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  }

  // -------------------------------------------------------------------------
  // Handlers 3: Personal (Equipo & Barberos)
  // -------------------------------------------------------------------------

  function startEditStaff(member: StaffMemberDTO) {
    setEditingStaffId(member.id);
    setStfName(member.name);
    setStfEmail(member.email);
    setStfPassword("");
    setStfRole(member.role);
    setStfSpecialty(member.specialty ?? "");
    setStfCommissionPct(String(Math.round(member.commissionRate * 100)));
    setFeedback(null);
  }

  function resetStaffForm() {
    setEditingStaffId(null);
    setStfName("");
    setStfEmail("");
    setStfPassword("");
    setStfRole("BARBERO");
    setStfSpecialty("");
    setStfCommissionPct(defaultCommissionPct || "40");
  }

  async function handleSubmitStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const rate = Number((Number(stfCommissionPct) / 100).toFixed(2));

      if (editingStaffId) {
        await apiRequest<{ member: StaffMemberDTO }>(
          `/api/staff/${editingStaffId}`,
          {
            method: "PATCH",
            body: JSON.stringify({
              name: stfName,
              role: stfRole,
              specialty: stfSpecialty.trim() || null,
              commissionRate: rate,
              ...(stfPassword.trim() ? { newPassword: stfPassword } : {}),
            }),
          },
        );
        setFeedback({
          type: "ok",
          text: `Datos de "${stfName}" actualizados correctamente.`,
        });
      } else {
        await apiRequest<{ member: StaffMemberDTO }>("/api/staff", {
          method: "POST",
          body: JSON.stringify({
            name: stfName,
            email: stfEmail,
            password: stfPassword,
            role: stfRole,
            specialty: stfSpecialty.trim() || null,
            commissionRate: rate,
          }),
        });
        setFeedback({
          type: "ok",
          text: `Nuevo miembro "${stfName}" creado con rol ${stfRole}.`,
        });
      }

      resetStaffForm();
      await reloadStaff();
      onDataUpdated?.();
    } catch (error: unknown) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : "No se pudo guardar el miembro del equipo.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStaffActive(member: StaffMemberDTO) {
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest<{ member: StaffMemberDTO }>(`/api/staff/${member.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !member.active }),
      });
      await reloadStaff();
      onDataUpdated?.();
      setFeedback({
        type: "ok",
        text: member.active
          ? `Cuenta de "${member.name}" desactivada.`
          : `Cuenta de "${member.name}" reactivada.`,
      });
    } catch (error: unknown) {
      const msg =
        error instanceof ApiClientError
          ? error.message
          : "No se pudo cambiar el estado del usuario.";
      setFeedback({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-sand bg-linen p-8 text-center">
        <p className="font-mono text-xs tracking-widest text-brass-deep uppercase">
          Cargando panel de administración...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Navegación interna de Administración */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-sand bg-linen p-5 shadow-xs">
        <div>
          <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
            Centro de Control · Dirección
          </p>
          <h2 className="font-serif text-2xl font-semibold text-ink">
            Administración de {shopName}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "brand", label: "Marca & Logo" },
              {
                id: "services",
                label: `Catálogo de Cortes (${services.length})`,
              },
              { id: "staff", label: `Equipo & Barberos (${staff.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSection(tab.id);
                setFeedback(null);
              }}
              className={`cursor-pointer rounded-lg px-4 py-2 text-xs font-semibold tracking-wide transition ${
                section === tab.id
                  ? "bg-ink text-linen shadow-xs"
                  : "border border-sand bg-bone/70 text-espresso hover:border-brass hover:bg-parchment/60"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mensaje de feedback global */}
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

      {/* ================================================================= */}
      {/* SECCIÓN 1: MARCA Y LOGO                                           */}
      {/* ================================================================= */}
      {section === "brand" ? (
        <form
          onSubmit={handleSaveSettings}
          className="grid gap-6 lg:grid-cols-12"
        >
          {/* Columna izquierda: Carga y vista previa del Logo */}
          <div className="flex flex-col justify-between rounded-2xl border border-sand bg-linen p-6 shadow-xs lg:col-span-5">
            <div>
              <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                Identidad visual
              </p>
              <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
                Logo de la barbería
              </h3>
              <p className="mt-1 text-xs text-muted">
                Se muestra automáticamente en el Login, la cabecera operativa y
                el Portal Cliente. Formatos PNG, JPG, WEBP o SVG (máx. 450 KB).
              </p>

              <div className="mt-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-sand bg-bone/70 p-6">
                {logoDataUrl ? (
                  <div className="relative h-28 w-28 overflow-hidden rounded-xl border border-sand bg-linen p-2 shadow-xs">
                    <Image
                      src={logoDataUrl}
                      alt={`Vista previa del logo de ${shopName}`}
                      width={112}
                      height={112}
                      unoptimized
                      className="h-full w-full object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex h-28 w-28 items-center justify-center rounded-xl border border-sand bg-espresso text-parchment">
                    <span className="font-serif text-3xl font-semibold">
                      {shopName.slice(0, 2).toUpperCase()}
                    </span>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <label className="cursor-pointer rounded-lg bg-ink px-3.5 py-2 text-xs font-semibold text-linen transition hover:bg-espresso">
                    {logoDataUrl ? "Cambiar imagen" : "Subir logo"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      onChange={handleLogoFileChange}
                      className="hidden"
                    />
                  </label>

                  {logoDataUrl ? (
                    <button
                      type="button"
                      onClick={() => {
                        setLogoDataUrl(null);
                        setFeedback({
                          type: "ok",
                          text: "Logo removido de la vista previa. Guarda para confirmar.",
                        });
                      }}
                      className="cursor-pointer rounded-lg border border-terracotta/40 bg-terracotta/10 px-3.5 py-2 text-xs font-semibold text-terracotta transition hover:bg-terracotta/20"
                    >
                      Quitar logo
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-xl border border-sand/80 bg-parchment/40 p-3.5 text-xs text-muted">
              Tip: Un logo cuadrado con fondo transparente (PNG o SVG) luce
              mucho más nítido tanto sobre el fondo oscuro del Login como en la
              barra superior clara.
            </div>
          </div>

          {/* Columna derecha: Datos del negocio y horario */}
          <div className="rounded-2xl border border-sand bg-linen p-6 shadow-xs lg:col-span-7">
            <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
              Datos generales
            </p>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              Información comercial y parámetros
            </h3>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Nombre de la barbería
                </label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Lema comercial
                </label>
                <input
                  type="text"
                  required
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Dirección del local
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Hora apertura (HH:mm)
                </label>
                <input
                  type="time"
                  required
                  value={openHour}
                  onChange={(e) => setOpenHour(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Hora cierre (HH:mm)
                </label>
                <input
                  type="time"
                  required
                  value={closeHour}
                  onChange={(e) => setCloseHour(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Comisión base para nuevos barberos (%)
                </label>
                <input
                  type="number"
                  min={5}
                  max={85}
                  required
                  value={defaultCommissionPct}
                  onChange={(e) => setDefaultCommissionPct(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-sand bg-bone/60 px-3.5 py-2.5 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen sm:w-44"
                />
                <p className="mt-1 text-[11px] text-muted">
                  Porcentaje sugerido al crear un barbero nuevo (cada barbero
                  puede tener su propio porcentaje en la pestaña Equipo).
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-sand pt-5">
              <button
                type="submit"
                disabled={saving}
                className="cursor-pointer rounded-lg bg-ink px-5 py-2.5 text-xs font-semibold tracking-wide text-linen transition hover:bg-espresso disabled:opacity-60"
              >
                {saving ? "Guardando..." : "Guardar identidad"}
              </button>
            </div>
          </div>
        </form>
      ) : null}

      {/* ================================================================= */}
      {/* SECCIÓN 2: CATÁLOGO DE CORTES Y PRECIOS                           */}
      {/* ================================================================= */}
      {section === "services" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Formulario crear / editar servicio */}
          <form
            onSubmit={handleSubmitService}
            className="rounded-2xl border border-sand bg-linen p-6 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                  {editingServiceId ? "Editando servicio" : "Nuevo servicio"}
                </p>
                <h3 className="font-serif text-xl font-semibold text-ink">
                  {editingServiceId
                    ? "Actualizar corte o precio"
                    : "Agregar al catálogo"}
                </h3>
              </div>
              {editingServiceId ? (
                <button
                  type="button"
                  onClick={resetServiceForm}
                  className="cursor-pointer text-xs font-semibold text-muted underline hover:text-ink"
                >
                  Cancelar edición
                </button>
              ) : null}
            </div>

            <div className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Nombre del corte o servicio
                </label>
                <input
                  type="text"
                  required
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                  placeholder="Ej. Skin Fade + Perfilado de Cejas"
                  className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Descripción breve
                </label>
                <textarea
                  rows={2}
                  required
                  value={svcDescription}
                  onChange={(e) => setSvcDescription(e.target.value)}
                  placeholder="Detalle de lo que incluye el servicio..."
                  className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                    Precio (S/)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    required
                    value={svcPrice}
                    onChange={(e) => setSvcPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                    Minutos
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={240}
                    step={5}
                    required
                    value={svcDuration}
                    onChange={(e) => setSvcDuration(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                    Categoría
                  </label>
                  <select
                    value={svcCategory}
                    onChange={(e) =>
                      setSvcCategory(e.target.value as ServiceCategory)
                    }
                    className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-2.5 py-2 text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                  >
                    {(
                      Object.keys(SERVICE_CATEGORY_LABELS) as ServiceCategory[]
                    ).map((cat) => (
                      <option key={cat} value={cat}>
                        {SERVICE_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full cursor-pointer rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold tracking-wide text-linen transition hover:bg-espresso disabled:opacity-60"
              >
                {saving
                  ? "Guardando..."
                  : editingServiceId
                    ? "Guardar cambios del servicio"
                    : "Crear servicio en catálogo"}
              </button>
            </div>
          </form>

          {/* Listado del catálogo */}
          <div className="rounded-2xl border border-sand bg-linen p-6 shadow-xs lg:col-span-7">
            <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
              Catálogo en SQLite
            </p>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              Cortes y tarifas vigentes
            </h3>

            <div className="mt-4 space-y-3">
              {services.map((svc) => (
                <div
                  key={svc.id}
                  className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition ${
                    svc.active
                      ? "border-sand bg-bone/50"
                      : "border-sand/60 bg-parchment/30 opacity-70"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-ink">
                        {svc.name}
                      </span>
                      <span className="rounded bg-ink/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-espresso">
                        {SERVICE_CATEGORY_LABELS[svc.category]}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          svc.active
                            ? "bg-sage/15 text-sage"
                            : "bg-terracotta/15 text-terracotta"
                        }`}
                      >
                        {svc.active ? "ACTIVO" : "PAUSADO"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">{svc.description}</p>
                    <p className="mt-1 font-mono text-[11px] text-espresso">
                      {formatPEN(svc.basePrice)} · {svc.durationMin} min ·{" "}
                      <span className="text-muted">{svc.code}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEditService(svc)}
                      className="cursor-pointer rounded-lg border border-sand bg-linen px-3 py-1.5 text-xs font-semibold text-espresso transition hover:border-brass hover:bg-parchment/50"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleToggleServiceActive(svc)}
                      className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                        svc.active
                          ? "border-terracotta/40 bg-terracotta/10 text-terracotta hover:bg-terracotta/20"
                          : "border-sage/40 bg-sage/10 text-sage hover:bg-sage/20"
                      }`}
                    >
                      {svc.active ? "Pausar" : "Activar"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* SECCIÓN 3: EQUIPO Y BARBEROS                                      */}
      {/* ================================================================= */}
      {section === "staff" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Formulario crear / editar personal */}
          <form
            onSubmit={handleSubmitStaff}
            className="rounded-2xl border border-sand bg-linen p-6 shadow-xs lg:col-span-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
                  {editingStaffId ? "Editando miembro" : "Nuevo integrante"}
                </p>
                <h3 className="font-serif text-xl font-semibold text-ink">
                  {editingStaffId
                    ? "Actualizar datos del equipo"
                    : "Registrar barbero o recepción"}
                </h3>
              </div>
              {editingStaffId ? (
                <button
                  type="button"
                  onClick={resetStaffForm}
                  className="cursor-pointer text-xs font-semibold text-muted underline hover:text-ink"
                >
                  Cancelar
                </button>
              ) : null}
            </div>

            <div className="mt-5 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={stfName}
                  onChange={(e) => setStfName(e.target.value)}
                  placeholder="Ej. Renzo Castillo"
                  className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Correo corporativo
                </label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editingStaffId)}
                  value={stfEmail}
                  onChange={(e) => setStfEmail(e.target.value)}
                  placeholder="barbero3@navajaco.pe"
                  className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 text-sm text-ink outline-none focus:border-brass focus:bg-linen disabled:opacity-60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                    Rol
                  </label>
                  <select
                    value={stfRole}
                    disabled={editingStaffId === currentUser.userId}
                    onChange={(e) => setStfRole(e.target.value as StaffRole)}
                    className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-2.5 py-2 text-sm text-ink outline-none focus:border-brass focus:bg-linen disabled:opacity-60"
                  >
                    {(Object.keys(STAFF_ROLE_LABELS) as StaffRole[]).map(
                      (r) => (
                        <option key={r} value={r}>
                          {STAFF_ROLE_LABELS[r]}
                        </option>
                      ),
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                    Comisión (%)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={85}
                    required
                    value={stfCommissionPct}
                    onChange={(e) => setStfCommissionPct(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  Especialidad (visible para clientes)
                </label>
                <input
                  type="text"
                  value={stfSpecialty}
                  onChange={(e) => setStfSpecialty(e.target.value)}
                  placeholder="Ej. Degradados, Barba a navaja, Tijera clásica"
                  className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold tracking-wider text-espresso uppercase">
                  {editingStaffId
                    ? "Nueva contraseña (opcional)"
                    : "Contraseña inicial"}
                </label>
                <input
                  type="password"
                  required={!editingStaffId}
                  minLength={6}
                  value={stfPassword}
                  onChange={(e) => setStfPassword(e.target.value)}
                  placeholder={
                    editingStaffId
                      ? "Dejar vacío para mantener la actual"
                      : "Mínimo 6 caracteres"
                  }
                  className="mt-1 w-full rounded-lg border border-sand bg-bone/60 px-3 py-2 font-mono text-sm text-ink outline-none focus:border-brass focus:bg-linen"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full cursor-pointer rounded-lg bg-ink px-4 py-2.5 text-xs font-semibold tracking-wide text-linen transition hover:bg-espresso disabled:opacity-60"
              >
                {saving
                  ? "Guardando..."
                  : editingStaffId
                    ? "Guardar cambios"
                    : "Crear integrante"}
              </button>
            </div>
          </form>

          {/* Listado del equipo */}
          <div className="rounded-2xl border border-sand bg-linen p-6 shadow-xs lg:col-span-7">
            <p className="font-mono text-[11px] tracking-widest text-brass-deep uppercase">
              Personal registrado
            </p>
            <h3 className="mt-1 font-serif text-xl font-semibold text-ink">
              Barberos, recepción y dirección
            </h3>

            <div className="mt-4 space-y-3">
              {staff.map((member) => {
                const isSelf = member.id === currentUser.userId;
                return (
                  <div
                    key={member.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 transition ${
                      member.active
                        ? "border-sand bg-bone/50"
                        : "border-sand/60 bg-parchment/30 opacity-70"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-ink">
                          {member.name}
                        </span>
                        <span className="rounded bg-ink/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-espresso">
                          {member.role}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            member.active
                              ? "bg-sage/15 text-sage"
                              : "bg-terracotta/15 text-terracotta"
                          }`}
                        >
                          {member.active ? "ACTIVO" : "INACTIVO"}
                        </span>
                        {isSelf ? (
                          <span className="rounded border border-brass/50 bg-brass/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brass-deep">
                            TÚ
                          </span>
                        ) : null}
                      </div>

                      <p className="mt-1 font-mono text-[11px] text-muted">
                        {member.email} · Comisión:{" "}
                        <strong className="text-espresso">
                          {Math.round(member.commissionRate * 100)}%
                        </strong>
                        {member._count
                          ? ` · ${member._count.barberAppointments} citas`
                          : ""}
                      </p>

                      {member.specialty ? (
                        <p className="mt-0.5 text-xs text-espresso/85">
                          Especialidad: {member.specialty}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startEditStaff(member)}
                        className="cursor-pointer rounded-lg border border-sand bg-linen px-3 py-1.5 text-xs font-semibold text-espresso transition hover:border-brass hover:bg-parchment/50"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={saving || isSelf}
                        title={
                          isSelf
                            ? "No puedes desactivar tu propia cuenta"
                            : undefined
                        }
                        onClick={() => void handleToggleStaffActive(member)}
                        className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                          member.active
                            ? "border-terracotta/40 bg-terracotta/10 text-terracotta hover:bg-terracotta/20"
                            : "border-sage/40 bg-sage/10 text-sage hover:bg-sage/20"
                        }`}
                      >
                        {member.active ? "Desactivar" : "Reactivar"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}