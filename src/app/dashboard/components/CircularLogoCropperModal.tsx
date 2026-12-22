"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Loader2,
  Move,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from "react";
import { SPRING_SNAPPY } from "../../components/MotionPrimitives";

const STAGE_SIZE = 300;
const CROP_DIAMETER = 240;
const OUTPUT_SIZE = 512;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3.5;

interface NaturalDims {
  readonly width: number;
  readonly height: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function CircularLogoCropperModal({
  open,
  file,
  slotLabel,
  saving,
  onCancel,
  onConfirm,
}: {
  readonly open: boolean;
  readonly file: File | null;
  readonly slotLabel: string;
  readonly saving: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: (croppedFile: File) => Promise<void>;
}) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [dims, setDims] = useState<NaturalDims | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragStartRef = useRef<{
    pointerX: number;
    pointerY: number;
    originX: number;
    originY: number;
  } | null>(null);

  // Cargar archivo en ObjectURL de forma segura y limpiar al cerrar
  useEffect(() => {
    if (!open || !file) {
      setObjectUrl(null);
      setDims(null);
      setLoadError(null);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      return;
    }

    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    setLoadError(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });

    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 512;
      const h = img.naturalHeight || 512;
      imgRef.current = img;
      setDims({ width: w, height: h });
    };
    img.onerror = () => {
      setLoadError("No se pudo leer esta imagen. Prueba con otro archivo PNG, JPG, WebP o SVG.");
    };
    img.src = url;

    return () => {
      URL.revokeObjectURL(url);
      imgRef.current = null;
    };
  }, [open, file]);

  // Tecla Escape para cancelar
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, saving, onCancel]);

  const computeRenderMetrics = useCallback(
    (z: number) => {
      if (!dims) {
        return { renderW: CROP_DIAMETER, renderH: CROP_DIAMETER, maxX: 0, maxY: 0 };
      }
      // Mantiene estrictamente las proporciones naturales (sin deformar jamás la imagen)
      const baseScale = Math.max(CROP_DIAMETER / dims.width, CROP_DIAMETER / dims.height);
      const renderW = dims.width * baseScale * z;
      const renderH = dims.height * baseScale * z;
      const maxX = Math.max(0, (renderW - CROP_DIAMETER) / 2);
      const maxY = Math.max(0, (renderH - CROP_DIAMETER) / 2);
      return { renderW, renderH, maxX, maxY };
    },
    [dims],
  );

  const metrics = computeRenderMetrics(zoom);
  const clampedX = clamp(offset.x, -metrics.maxX, metrics.maxX);
  const clampedY = clamp(offset.y, -metrics.maxY, metrics.maxY);

  function updateZoom(nextZoom: number) {
    const z = clamp(Number(nextZoom.toFixed(2)), MIN_ZOOM, MAX_ZOOM);
    const nextMetrics = computeRenderMetrics(z);
    setZoom(z);
    setOffset((prev) => ({
      x: clamp(prev.x, -nextMetrics.maxX, nextMetrics.maxX),
      y: clamp(prev.y, -nextMetrics.maxY, nextMetrics.maxY),
    }));
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (!dims || saving) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      pointerX: e.clientX,
      pointerY: e.clientY,
      originX: clampedX,
      originY: clampedY,
    };
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.pointerX;
    const dy = e.clientY - dragStartRef.current.pointerY;
    setOffset({
      x: clamp(dragStartRef.current.originX + dx, -metrics.maxX, metrics.maxX),
      y: clamp(dragStartRef.current.originY + dy, -metrics.maxY, metrics.maxY),
    });
  }

  function handlePointerUp(e: PointerEvent<HTMLDivElement>) {
    if (dragStartRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragStartRef.current = null;
      setDragging(false);
    }
  }

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.12 : 0.12;
    updateZoom(zoom + delta);
  }

  async function handleExportAndConfirm() {
    const img = imgRef.current;
    if (!img || !dims) return;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.save();
    // Recorte circular exacto con fondo transparente fuera del círculo
    ctx.beginPath();
    ctx.arc(OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, OUTPUT_SIZE / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();

    const scaleToOutput = OUTPUT_SIZE / CROP_DIAMETER;
    const drawW = metrics.renderW * scaleToOutput;
    const drawH = metrics.renderH * scaleToOutput;
    const drawX = (OUTPUT_SIZE - drawW) / 2 + clampedX * scaleToOutput;
    const drawY = (OUTPUT_SIZE - drawH) / 2 + clampedY * scaleToOutput;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    ctx.restore();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/png", 0.96),
    );
    if (!blob) {
      setLoadError("No se pudo generar el recorte circular.");
      return;
    }

    const croppedFile = new File([blob], "logo-circular.png", { type: "image/png" });
    await onConfirm(croppedFile);
  }

  // Helper para renderizar miniaturas en vivo (44px, 64px) con exactamente el mismo encuadre
  function renderCircularMiniPreview(sizePx: number, bg: string) {
    const ratio = sizePx / CROP_DIAMETER;
    const miniW = metrics.renderW * ratio;
    const miniH = metrics.renderH * ratio;
    return (
      <div
        style={{
          width: sizePx,
          height: sizePx,
          borderRadius: "50%",
          overflow: "hidden",
          position: "relative",
          background: bg,
          border: "1px solid var(--border-line)",
          boxShadow: "var(--shadow-sm)",
          flexShrink: 0,
        }}
      >
        {objectUrl && dims && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={objectUrl}
            alt="Vista previa circular"
            draggable={false}
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: miniW,
              height: miniH,
              maxWidth: "none",
              maxHeight: "none",
              transform: `translate(calc(-50% + ${clampedX * ratio}px), calc(-50% + ${clampedY * ratio}px))`,
              pointerEvents: "none",
              userSelect: "none",
            }}
          />
        )}
      </div>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="crop-scrim"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="gs-scrim"
            onClick={() => {
              if (!saving) onCancel();
            }}
          />
          <div
            className="gs-modal-shell"
            role="dialog"
            aria-modal="true"
            aria-label={`Recortar ${slotLabel}`}
          >
            <motion.div
              key="crop-modal"
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 10 }}
              transition={SPRING_SNAPPY}
              className="gs-modal"
              style={{ maxWidth: 720, display: "grid", gap: 22 }}
            >
              {/* Header */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
                <div>
                  <span className="gs-badge gs-badge-brand" style={{ marginBottom: 6 }}>
                    <Move size={12} /> Editor interactivo circular
                  </span>
                  <h2 style={{ margin: 0, fontSize: 21 }}>Posicionar recorte — {slotLabel}</h2>
                  <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-muted)" }}>
                    Arrastra la imagen para ubicarla exactamente dentro del círculo y ajusta el zoom
                    manteniendo sus proporciones originales.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  aria-label="Cancelar recorte"
                  onClick={onCancel}
                  className="gs-btn gs-btn-ghost gs-btn-sm"
                >
                  <X size={18} />
                </button>
              </div>

              {loadError && (
                <div role="alert" className="gs-alert gs-alert-danger">
                  <span>{loadError}</span>
                </div>
              )}

              {/* Interactive Stage + Live Circular Previews */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))",
                  gap: 24,
                  alignItems: "center",
                }}
              >
                {/* Drag & Zoom Stage */}
                <div style={{ display: "grid", justifyItems: "center", gap: 10 }}>
                  <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    onWheel={handleWheel}
                    style={{
                      position: "relative",
                      width: STAGE_SIZE,
                      height: STAGE_SIZE,
                      borderRadius: 20,
                      overflow: "hidden",
                      background:
                        "repeating-conic-gradient(rgba(148,163,184,0.14) 0% 25%, transparent 0% 50%) 50% / 18px 18px",
                      backgroundColor: "#0b1120",
                      border: "1px solid var(--border-line)",
                      cursor: dragging ? "grabbing" : "grab",
                      touchAction: "none",
                      userSelect: "none",
                    }}
                  >
                    {/* Imagen con proporciones exactas */}
                    {objectUrl && dims && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={objectUrl}
                        alt="Área de recorte"
                        draggable={false}
                        style={{
                          position: "absolute",
                          left: "50%",
                          top: "50%",
                          width: metrics.renderW,
                          height: metrics.renderH,
                          maxWidth: "none",
                          maxHeight: "none",
                          transform: `translate(calc(-50% + ${clampedX}px), calc(-50% + ${clampedY}px))`,
                          pointerEvents: "none",
                          userSelect: "none",
                        }}
                      />
                    )}

                    {/* Máscara circular oscura alrededor del recorte */}
                    <div
                      aria-hidden="true"
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "50%",
                        width: CROP_DIAMETER,
                        height: CROP_DIAMETER,
                        transform: "translate(-50%, -50%)",
                        borderRadius: "50%",
                        boxShadow: "0 0 0 9999px rgba(2, 6, 23, 0.68)",
                        border: dragging
                          ? "2px solid var(--brand-accent)"
                          : "2px solid rgba(255, 255, 255, 0.9)",
                        pointerEvents: "none",
                        transition: "border-color 150ms ease",
                      }}
                    >
                      {/* Guías de centrado sutiles al arrastrar */}
                      <div
                        style={{
                          position: "absolute",
                          inset: 0,
                          borderRadius: "50%",
                          opacity: dragging ? 0.65 : 0.18,
                          transition: "opacity 160ms ease",
                          backgroundImage:
                            "linear-gradient(to right, transparent calc(50% - 0.5px), rgba(255,255,255,0.6) 50%, transparent calc(50% + 0.5px)), linear-gradient(to bottom, transparent calc(50% - 0.5px), rgba(255,255,255,0.6) 50%, transparent calc(50% + 0.5px))",
                        }}
                      />
                    </div>
                  </div>

                  <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
                    Arrastra con el mouse o dedo · Rueda para zoom
                  </span>
                </div>

                {/* Right Controls & Multi-Context Live Previews */}
                <div style={{ display: "grid", gap: 18 }}>
                  <div
                    style={{
                      padding: 16,
                      borderRadius: 16,
                      background: "var(--surface-bg)",
                      border: "1px solid var(--border-line)",
                      display: "grid",
                      gap: 12,
                    }}
                  >
                    <strong style={{ fontSize: 13 }}>Vista previa en vivo</strong>
                    <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
                      <div style={{ display: "grid", justifyItems: "center", gap: 5 }}>
                        {renderCircularMiniPreview(72, "#0b1120")}
                        <small style={{ color: "var(--text-muted)", fontSize: 11 }}>Oscuro</small>
                      </div>
                      <div style={{ display: "grid", justifyItems: "center", gap: 5 }}>
                        {renderCircularMiniPreview(72, "#ffffff")}
                        <small style={{ color: "var(--text-muted)", fontSize: 11 }}>Claro</small>
                      </div>
                      <div style={{ display: "grid", justifyItems: "center", gap: 5 }}>
                        {renderCircularMiniPreview(44, "var(--surface-card)")}
                        <small style={{ color: "var(--text-muted)", fontSize: 11 }}>Barra</small>
                      </div>
                    </div>
                    {dims && (
                      <span className="gs-mono" style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        Original: {dims.width}×{dims.height}px · Salida: 512×512px PNG circular
                      </span>
                    )}
                  </div>

                  {/* Zoom Slider + Quick Buttons */}
                  <div style={{ display: "grid", gap: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <label htmlFor="logo-zoom-slider" style={{ fontSize: 13, fontWeight: 600 }}>
                        Acercamiento (Zoom)
                      </label>
                      <span className="gs-badge gs-badge-neutral gs-tabular">{zoom.toFixed(2)}×</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <button
                        type="button"
                        aria-label="Alejar"
                        onClick={() => updateZoom(zoom - 0.15)}
                        className="gs-btn gs-btn-secondary gs-btn-sm"
                        style={{ padding: "0 9px" }}
                      >
                        <ZoomOut size={15} />
                      </button>
                      <input
                        id="logo-zoom-slider"
                        type="range"
                        min={MIN_ZOOM}
                        max={MAX_ZOOM}
                        step={0.02}
                        value={zoom}
                        onChange={(e) => updateZoom(Number(e.target.value))}
                        style={{ flex: 1, accentColor: "var(--brand-primary)", cursor: "pointer" }}
                      />
                      <button
                        type="button"
                        aria-label="Acercar"
                        onClick={() => updateZoom(zoom + 0.15)}
                        className="gs-btn gs-btn-secondary gs-btn-sm"
                        style={{ padding: "0 9px" }}
                      >
                        <ZoomIn size={15} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setOffset({ x: 0, y: 0 });
                      }}
                      className="gs-btn gs-btn-ghost gs-btn-sm"
                      style={{ justifySelf: "start" }}
                    >
                      <RotateCcw size={14} /> Centrar encuadre
                    </button>
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: 10,
                  paddingTop: 14,
                  borderTop: "1px solid var(--border-line)",
                }}
              >
                <button
                  type="button"
                  disabled={saving}
                  onClick={onCancel}
                  className="gs-btn gs-btn-secondary"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={saving || !dims}
                  onClick={() => void handleExportAndConfirm()}
                  className="gs-btn gs-btn-primary"
                >
                  {saving ? (
                    <>
                      <Loader2 size={16} className="gs-spin" /> Guardando recorte...
                    </>
                  ) : (
                    <>
                      <Check size={16} /> Aplicar recorte circular
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
}
