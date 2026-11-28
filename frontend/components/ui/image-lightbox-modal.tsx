'use client';

import { ChevronLeft, ChevronRight, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

const MIN_ZOOM = 1;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.5;

export interface LightboxImageItem {
  url: string;
  alt?: string;
}

interface ImageLightboxModalProps {
  open: boolean;
  images: LightboxImageItem[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number(value.toFixed(2))));
}

export function ImageLightboxModal({
  open,
  images,
  activeIndex,
  onChangeIndex,
  onClose,
}: ImageLightboxModalProps) {
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
  }>({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  useEffect(() => {
    setZoom(MIN_ZOOM);
    setOffset({ x: 0, y: 0 });
  }, [open, activeIndex]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && images.length > 1) {
        onChangeIndex((activeIndex - 1 + images.length) % images.length);
      }
      if (e.key === 'ArrowRight' && images.length > 1) {
        onChangeIndex((activeIndex + 1) % images.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, activeIndex, images.length, onChangeIndex, onClose]);

  if (!open || images.length === 0) return null;

  const current = images[activeIndex] ?? images[0];
  if (!current) return null;

  const resetView = () => {
    setZoom(MIN_ZOOM);
    setOffset({ x: 0, y: 0 });
  };

  const updateZoom = (next: number) => {
    const clamped = clampZoom(next);
    setZoom(clamped);
    if (clamped === MIN_ZOOM) {
      setOffset({ x: 0, y: 0 });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={current.alt ?? 'Vista ampliada'}
      className="fixed inset-0 z-50 flex flex-col bg-slate-950/95 backdrop-blur-sm select-none"
      onClick={onClose}
    >
      {/* Barra superior de controles */}
      <div
        className="flex items-center justify-between gap-2 px-4 py-3 text-white border-b border-white/10"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-xs font-semibold text-slate-300 tabular-nums">
          {images.length > 1 ? `Foto ${activeIndex + 1} de ${images.length}` : 'Vista completa'}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Alejar"
            disabled={zoom <= MIN_ZOOM}
            onClick={() => updateZoom(zoom - ZOOM_STEP)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 disabled:opacity-40 active:scale-95 transition"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <span className="min-w-[46px] text-center font-mono text-xs font-bold tabular-nums text-slate-200">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Acercar"
            disabled={zoom >= MAX_ZOOM}
            onClick={() => updateZoom(zoom + ZOOM_STEP)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 disabled:opacity-40 active:scale-95 transition"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          {zoom > MIN_ZOOM ? (
            <button
              type="button"
              aria-label="Restablecer zoom"
              onClick={resetView}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 active:scale-95 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              1x
            </button>
          ) : null}
          <button
            type="button"
            aria-label="Cerrar vista ampliada"
            onClick={onClose}
            className="ml-1 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 active:scale-95 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Área de imagen completa con zoom y arrastre */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden p-4"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => {
          e.preventDefault();
          updateZoom(zoom + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP));
        }}
      >
        {images.length > 1 ? (
          <button
            type="button"
            aria-label="Foto anterior"
            onClick={() => onChangeIndex((activeIndex - 1 + images.length) % images.length)}
            className="absolute left-3 sm:left-5 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white border border-white/20 hover:bg-black/75 active:scale-95 transition"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        ) : null}

        <img
          src={current.url}
          alt={current.alt ?? 'Imagen ampliada'}
          draggable={false}
          onDoubleClick={() => updateZoom(zoom > MIN_ZOOM ? MIN_ZOOM : 2)}
          onPointerDown={(e) => {
            if (zoom <= MIN_ZOOM) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragRef.current = {
              active: true,
              startX: e.clientX,
              startY: e.clientY,
              originX: offset.x,
              originY: offset.y,
            };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            setOffset({
              x: dragRef.current.originX + (e.clientX - dragRef.current.startX),
              y: dragRef.current.originY + (e.clientY - dragRef.current.startY),
            });
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
          }}
          className={`max-h-[82vh] max-w-[92vw] object-contain rounded-lg transition-transform duration-150 ${
            zoom > MIN_ZOOM ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
          }`}
        />

        {images.length > 1 ? (
          <button
            type="button"
            aria-label="Foto siguiente"
            onClick={() => onChangeIndex((activeIndex + 1) % images.length)}
            className="absolute right-3 sm:right-5 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/50 text-white border border-white/20 hover:bg-black/75 active:scale-95 transition"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
