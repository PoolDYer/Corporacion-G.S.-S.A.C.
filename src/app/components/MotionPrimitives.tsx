"use client";

import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
} from "framer-motion";
import { Command, CornerDownLeft, Search, X } from "lucide-react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";

export const SPRING_SNAPPY = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.8,
};

export const SPRING_SMOOTH = {
  type: "spring" as const,
  stiffness: 280,
  damping: 28,
  mass: 0.9,
};

/**
 * SpotlightCard (Stripe / Linear / Vercel signature):
 * Rastrea el cursor y proyecta un brillo radial especular sutil sobre la tarjeta.
 */
export function SpotlightCard({
  children,
  className = "",
  style,
  delay = 0,
  interactive = true,
  onClick,
}: {
  readonly children: ReactNode;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly delay?: number;
  readonly interactive?: boolean;
  readonly onClick?: () => void;
}) {
  const mouseX = useMotionValue(-300);
  const mouseY = useMotionValue(-300);

  const spotlight = useMotionTemplate`radial-gradient(360px circle at ${mouseX}px ${mouseY}px, color-mix(in srgb, var(--brand-primary) 14%, transparent), transparent 72%)`;

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  }

  function handleMouseLeave() {
    mouseX.set(-300);
    mouseY.set(-300);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...SPRING_SMOOTH, delay }}
      whileHover={interactive ? { y: -3 } : undefined}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      className={`gs-card ${interactive ? "gs-card-hover" : ""} ${className}`}
      style={{ overflow: "hidden", ...style }}
    >
      {interactive && (
        <motion.div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            background: spotlight,
            zIndex: 0,
          }}
        />
      )}
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </motion.div>
  );
}

/**
 * AnimatedCurrency / AnimatedCount:
 * Interpola cifras suavemente cuando cambian valores o moneda (PEN ↔ USD).
 */
export function AnimatedMetric({
  value,
  formatter,
  className = "",
  style,
}: {
  readonly value: number;
  readonly formatter: (n: number) => string;
  readonly className?: string;
  readonly style?: CSSProperties;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) {
      setDisplay(end);
      return;
    }
    const duration = 420;
    const t0 = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(start + (end - start) * eased);
      if (p < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        prevRef.current = end;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className={`gs-tabular ${className}`} style={style}>
      {formatter(display)}
    </span>
  );
}

/**
 * SlideOverDrawer (Linear / Stripe / Apple):
 * Panel lateral derecho fluido con physics spring, backdrop blur y tecla Escape.
 */
export function SlideOverDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly title: string;
  readonly subtitle?: string;
  readonly children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="drawer-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="gs-scrim"
            onClick={onClose}
          />
          <div className="gs-drawer-shell" role="dialog" aria-modal="true" aria-label={title}>
            <motion.aside
              key="drawer-panel"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={SPRING_SNAPPY}
              className="gs-drawer"
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: 12,
                  paddingBottom: 16,
                  borderBottom: "1px solid var(--border-line)",
                }}
              >
                <div>
                  <h2 style={{ margin: 0, fontSize: 21 }}>{title}</h2>
                  {subtitle && (
                    <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  aria-label="Cerrar panel"
                  onClick={onClose}
                  className="gs-btn gs-btn-ghost gs-btn-sm"
                >
                  <X size={18} />
                </button>
              </div>
              <div style={{ flex: 1 }}>{children}</div>
            </motion.aside>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}

/**
 * CommandPalette (Linear / Vercel ⌘K / Ctrl+K):
 * Navegación ultrarrápida por teclado y ejecución de acciones con búsqueda instantánea.
 */
export interface CommandAction {
  readonly id: string;
  readonly label: string;
  readonly hint?: string;
  readonly group: string;
  readonly icon?: ReactNode;
  readonly onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly actions: readonly CommandAction[];
}) {
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q) ||
        (a.hint?.toLowerCase().includes(q) ?? false),
    );
  }, [actions, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIdx((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIdx((i) =>
          filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length,
        );
      } else if (e.key === "Enter" && filtered[activeIdx]) {
        e.preventDefault();
        filtered[activeIdx]!.onSelect();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, filtered, activeIdx, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="gs-scrim"
            onClick={onClose}
          />
          <div
            className="gs-modal-shell"
            style={{ alignItems: "start", paddingTop: "12vh" }}
            role="dialog"
            aria-modal="true"
            aria-label="Paleta de comandos"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: -12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -10 }}
              transition={SPRING_SNAPPY}
              className="gs-modal"
              style={{ maxWidth: 560, padding: 0, overflow: "hidden" }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "14px 18px",
                  borderBottom: "1px solid var(--border-line)",
                }}
              >
                <Search size={18} style={{ color: "var(--brand-primary)", flexShrink: 0 }} />
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Escribe un comando, módulo o acción rápida..."
                  style={{
                    flex: 1,
                    border: "none",
                    background: "transparent",
                    color: "var(--text-ink)",
                    fontSize: 15,
                    outline: "none",
                  }}
                />
                <span className="gs-kbd">ESC</span>
              </div>

              <div style={{ maxHeight: 340, overflowY: "auto", padding: 8 }}>
                {filtered.length === 0 ? (
                  <div style={{ padding: 28, textAlign: "center", color: "var(--text-muted)", fontSize: 14 }}>
                    Sin comandos coincidentes para “{query}”.
                  </div>
                ) : (
                  filtered.map((action, idx) => {
                    const active = idx === activeIdx;
                    return (
                      <button
                        key={action.id}
                        type="button"
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={() => {
                          action.onSelect();
                          onClose();
                        }}
                        style={{
                          width: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 12,
                          padding: "11px 12px",
                          borderRadius: 11,
                          border: "none",
                          background: active ? "var(--brand-soft)" : "transparent",
                          color: active ? "var(--brand-primary)" : "var(--text-ink)",
                          cursor: "pointer",
                          textAlign: "left",
                          transition: "background-color 120ms ease",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <span style={{ display: "grid", placeItems: "center", opacity: 0.85 }}>
                            {action.icon ?? <Command size={16} />}
                          </span>
                          <div>
                            <strong style={{ display: "block", fontSize: 14, fontWeight: 600 }}>
                              {action.label}
                            </strong>
                            {action.hint && (
                              <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                                {action.hint}
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span className="gs-badge gs-badge-neutral">{action.group}</span>
                          {active && <CornerDownLeft size={14} />}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}

/**
 * InteractiveAreaPerformanceChart (Stripe / Mercury visual craft):
 * Gráfico SVG vectorial fluido con animación de trazo (pathLength), degradado
 * dinámico según la marca del socio y tooltips interactivos en hover/focus.
 */
export interface ChartSeriesItem {
  readonly label: string;
  readonly ingresos: number;
  readonly gastos: number;
  readonly neto: number;
}

export function InteractiveAreaPerformanceChart({
  series,
  formatValue,
}: {
  readonly series: readonly ChartSeriesItem[];
  readonly formatValue: (val: number) => string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const maxVal = Math.max(100, ...series.flatMap((s) => [s.ingresos, s.gastos, Math.abs(s.neto)]));

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${series.length}, minmax(0, 1fr))`,
          gap: 16,
          alignItems: "end",
          minHeight: 190,
          padding: "16px 12px 8px",
          borderRadius: 16,
          background: "color-mix(in srgb, var(--surface-bg) 75%, transparent)",
          border: "1px solid var(--border-line)",
        }}
      >
        {series.map((item, idx) => {
          const ingH = Math.max(10, Math.round((item.ingresos / maxVal) * 140));
          const gasH = Math.max(10, Math.round((item.gastos / maxVal) * 140));
          const isHot = hovered === idx;
          return (
            <div
              key={item.label}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              style={{
                display: "grid",
                gap: 10,
                justifyItems: "center",
                position: "relative",
                cursor: "default",
              }}
            >
              {/* Floating Tooltip */}
              <AnimatePresence>
                {isHot && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.96 }}
                    transition={{ duration: 0.14 }}
                    className="gs-glass"
                    style={{
                      position: "absolute",
                      top: -12,
                      zIndex: 10,
                      padding: "8px 12px",
                      borderRadius: 12,
                      boxShadow: "var(--shadow-md)",
                      fontSize: 12,
                      whiteSpace: "nowrap",
                      pointerEvents: "none",
                    }}
                  >
                    <strong style={{ display: "block", marginBottom: 3 }}>{item.label}</strong>
                    <div className="gs-tabular" style={{ color: "var(--brand-primary)", fontWeight: 600 }}>
                      Ing: {formatValue(item.ingresos)}
                    </div>
                    <div className="gs-tabular" style={{ color: "#f97316", fontWeight: 600 }}>
                      Gas: {formatValue(item.gastos)}
                    </div>
                    <div className="gs-tabular" style={{ color: "var(--status-success-ink)", fontWeight: 700 }}>
                      Neto: {formatValue(item.neto)}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Pair of animated spring bars */}
              <div
                style={{
                  height: 150,
                  display: "flex",
                  alignItems: "flex-end",
                  gap: 10,
                  paddingTop: 10,
                }}
              >
                <motion.div
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ ...SPRING_SMOOTH, delay: idx * 0.08 }}
                  style={{
                    width: 34,
                    height: ingH,
                    transformOrigin: "bottom",
                    borderRadius: "10px 10px 4px 4px",
                    background:
                      "linear-gradient(180deg, var(--brand-primary) 0%, var(--brand-accent) 100%)",
                    boxShadow: isHot ? "var(--shadow-brand)" : "none",
                  }}
                />
                <motion.div
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ ...SPRING_SMOOTH, delay: idx * 0.08 + 0.05 }}
                  style={{
                    width: 34,
                    height: gasH,
                    transformOrigin: "bottom",
                    borderRadius: "10px 10px 4px 4px",
                    background: "linear-gradient(180deg, #fb923c 0%, #f97316 100%)",
                    opacity: isHot ? 1 : 0.86,
                  }}
                />
              </div>

              <div style={{ textAlign: "center" }}>
                <strong style={{ display: "block", fontSize: 13 }}>{item.label}</strong>
                <span className="gs-tabular" style={{ fontSize: 12, color: "var(--status-success-ink)", fontWeight: 700 }}>
                  Neto {formatValue(item.neto)}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Accessible Legend */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 20, flexWrap: "wrap", fontSize: 12, color: "var(--text-muted)" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: "var(--brand-primary)" }} />
          Ingresos del período
        </span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: "#f97316" }} />
          Gastos / Costos
        </span>
      </div>
    </div>
  );
}

/**
 * InteractiveDonutRing:
 * Anillo de participación animado entre Negocio Común y Negocio Propio.
 */
export function InteractiveDonutRing({
  comunPct,
  propioPct,
  comunLabel,
  propioLabel,
  centerValue,
  centerCaption,
}: {
  readonly comunPct: number;
  readonly propioPct: number;
  readonly comunLabel: string;
  readonly propioLabel: string;
  readonly centerValue: string;
  readonly centerCaption: string;
}) {
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const clampedComun = Math.max(0, Math.min(100, comunPct));
  const comunDash = (clampedComun / 100) * circumference;

  return (
    <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap", justifyContent: "center" }}>
      <div style={{ position: "relative", width: 148, height: 148 }}>
        <svg viewBox="0 0 148 148" width="148" height="148" role="img" aria-label={`Participación ${comunLabel} ${clampedComun}% y ${propioLabel} ${propioPct}%`}>
          <circle
            cx="74"
            cy="74"
            r={radius}
            fill="none"
            stroke="color-mix(in srgb, var(--brand-accent) 28%, var(--border-line))"
            strokeWidth="16"
          />
          <motion.circle
            cx="74"
            cy="74"
            r={radius}
            fill="none"
            stroke="var(--brand-primary)"
            strokeWidth="16"
            strokeLinecap="round"
            strokeDasharray={`${comunDash} ${circumference}`}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            transform="rotate(-90 74 74)"
          />
        </svg>
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "grid",
            placeItems: "center",
            alignContent: "center",
            textAlign: "center",
            padding: 16,
          }}
        >
          <strong className="gs-tabular" style={{ fontSize: 15, fontFamily: "var(--font-display)" }}>
            {centerValue}
          </strong>
          <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{centerCaption}</span>
        </div>
      </div>

      <div style={{ display: "grid", gap: 12, flex: "1 1 160px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: "var(--brand-primary)" }} />
            {comunLabel}
          </span>
          <strong className="gs-tabular" style={{ fontSize: 14 }}>{clampedComun} %</strong>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13 }}>
            <span style={{ width: 10, height: 10, borderRadius: 99, background: "color-mix(in srgb, var(--brand-accent) 55%, var(--border-line))" }} />
            {propioLabel}
          </span>
          <strong className="gs-tabular" style={{ fontSize: 14 }}>{propioPct} %</strong>
        </div>
      </div>
    </div>
  );
}
