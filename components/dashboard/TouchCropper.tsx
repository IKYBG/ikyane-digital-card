'use client';

// This custom two-dimensional crop surface supports pointers and keyboard arrows.
/* eslint-disable jsx-a11y/no-noninteractive-element-interactions */

import Image from 'next/image';
import { useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';

export type Crop = { zoom: number; x: number; y: number };
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
type Point = { x: number; y: number };

export function TouchCropper({
  src,
  bucket,
  crop,
  onChange,
  disabled = false,
  animated = false,
}: {
  src: string;
  bucket: 'avatars' | 'banners';
  crop: Crop;
  onChange: (crop: Crop) => void;
  disabled?: boolean;
  animated?: boolean;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const points = useRef(new Map<number, Point>());
  const current = useRef(crop);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  function update(next: Crop) {
    current.current = next;
    onChange(next);
  }
  function geometry(zoom: number) {
    const rect = stage.current!.getBoundingClientRect();
    const scale =
      Math.max(rect.width / size.width, rect.height / size.height) * zoom;
    return { rect, width: size.width * scale, height: size.height * scale };
  }
  function pan(dx: number, dy: number) {
    const c = current.current;
    const g = geometry(c.zoom);
    update({
      ...c,
      x:
        g.width > g.rect.width + 0.1
          ? clamp(c.x - (dx * 200) / (g.width - g.rect.width), -100, 100)
          : 0,
      y:
        g.height > g.rect.height + 0.1
          ? clamp(c.y - (dy * 200) / (g.height - g.rect.height), -100, 100)
          : 0,
    });
  }
  function zoomTo(zoom: number, anchor?: Point) {
    if (!size.width || disabled || animated) return;
    const c = current.current;
    const z = clamp(zoom, 1, 3);
    const before = geometry(c.zoom),
      after = geometry(z);
    const ax = anchor ? anchor.x - before.rect.left : before.rect.width / 2;
    const ay = anchor ? anchor.y - before.rect.top : before.rect.height / 2;
    const position = (
      p: number,
      a: number,
      old: number,
      next: number,
      frame: number,
    ) =>
      next > frame + 0.1
        ? clamp(
            ((((a + ((old - frame) * (p + 100)) / 200) * z) / c.zoom - a) /
              (next - frame)) *
              200 -
              100,
            -100,
            100,
          )
        : 0;
    update({
      zoom: z,
      x: position(c.x, ax, before.width, after.width, before.rect.width),
      y: position(c.y, ay, before.height, after.height, before.rect.height),
    });
  }
  function release(id: number) {
    points.current.delete(id);
    setDragging(points.current.size > 0);
  }
  return (
    <>
      <div
        ref={stage}
        className={`cropper-stage ${bucket === 'banners' ? 'banner' : 'avatar'}`}
        data-dragging={dragging}
        data-interactive={!animated && !disabled}
        tabIndex={animated ? undefined : 0}
        role="application"
        aria-label="Cadrage : déplacez l’image, pincez pour zoomer. Au clavier : flèches et touches plus ou moins."
        onPointerDown={(event) => {
          if (disabled || animated || !size.width) return;
          event.preventDefault();
          event.currentTarget.focus();
          event.currentTarget.setPointerCapture(event.pointerId);
          current.current = crop;
          points.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          });
          setDragging(true);
        }}
        onPointerMove={(event) => {
          if (!points.current.has(event.pointerId) || disabled) return;
          const previous = [...points.current.values()];
          const old = points.current.get(event.pointerId)!;
          points.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          });
          const next = [...points.current.values()];
          if (next.length === 2) {
            const distance = (p: Point[]) =>
              Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
            const midpoint = (p: Point[]) => ({
              x: (p[0].x + p[1].x) / 2,
              y: (p[0].y + p[1].y) / 2,
            });
            const a = midpoint(previous),
              b = midpoint(next);
            if (distance(previous) > 1)
              zoomTo(
                (current.current.zoom * distance(next)) / distance(previous),
                a,
              );
            pan(b.x - a.x, b.y - a.y);
          } else if (next.length === 1)
            pan(event.clientX - old.x, event.clientY - old.y);
        }}
        onPointerUp={(e) => release(e.pointerId)}
        onPointerCancel={(e) => release(e.pointerId)}
        onLostPointerCapture={(e) => release(e.pointerId)}
        onKeyDown={(e) => {
          if (disabled || animated || !size.width) return;
          const offsets: Record<string, [number, number]> = {
            ArrowLeft: [-12, 0],
            ArrowRight: [12, 0],
            ArrowUp: [0, -12],
            ArrowDown: [0, 12],
          };
          if (offsets[e.key]) {
            e.preventDefault();
            pan(...offsets[e.key]);
          }
          if (['+', '=', '-'].includes(e.key)) {
            e.preventDefault();
            zoomTo(current.current.zoom + (e.key === '-' ? -0.15 : 0.15));
          }
        }}
      >
        <Image
          src={src}
          alt="Aperçu du cadrage"
          fill
          unoptimized
          sizes="520px"
          draggable={false}
          onLoad={(e) =>
            setSize({
              width: e.currentTarget.naturalWidth,
              height: e.currentTarget.naturalHeight,
            })
          }
          style={{
            objectPosition: `${(crop.x + 100) / 2}% ${(crop.y + 100) / 2}%`,
            transformOrigin: `${(crop.x + 100) / 2}% ${(crop.y + 100) / 2}%`,
            transform: `scale(${crop.zoom})`,
          }}
        />
        <i aria-hidden="true" />
      </div>
      {!animated && (
        <div className="cropper-gestures">
          <small>Glissez pour cadrer · Pincez pour zoomer</small>
          <div>
            <button
              type="button"
              aria-label="Dézoomer"
              disabled={disabled || crop.zoom <= 1}
              onClick={() => zoomTo(crop.zoom - 0.2)}
            >
              <Minus size={18} />
            </button>
            <button
              type="button"
              aria-label="Recentrer l’image"
              disabled={disabled}
              onClick={() => update({ zoom: 1, x: 0, y: 0 })}
            >
              <RotateCcw size={17} />
            </button>
            <button
              type="button"
              aria-label="Zoomer"
              disabled={disabled || crop.zoom >= 3}
              onClick={() => zoomTo(crop.zoom + 0.2)}
            >
              <Plus size={18} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
