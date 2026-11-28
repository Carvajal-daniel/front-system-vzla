"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import { Sparkles } from "lucide-react";

const STORAGE_KEY = "atelier_assistant_position";
const BUTTON_SIZE = 48;
const EDGE_GAP = 16;
const HEADER_SAFE_TOP = 72;
const MOBILE_BOTTOM_SAFE = 92;

type Position = { x: number; y: number };
type DragOrigin = Position & { pointerX: number; pointerY: number };

function clampPosition(position: Position): Position {
  const bottomSafe = window.innerWidth < 1024 ? MOBILE_BOTTOM_SAFE : EDGE_GAP;
  return {
    x: Math.max(EDGE_GAP, Math.min(position.x, window.innerWidth - BUTTON_SIZE - EDGE_GAP)),
    y: Math.max(HEADER_SAFE_TOP, Math.min(position.y, window.innerHeight - BUTTON_SIZE - bottomSafe)),
  };
}

export function FloatingAssistantButton({ onActivate }: { onActivate: () => void }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const originRef = useRef<DragOrigin | null>(null);
  const positionRef = useRef<Position>({ x: 0, y: 0 });
  const draggedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const [position, setPosition] = useState<Position>({ x: 0, y: 0 });
  const [ready, setReady] = useState(false);
  const [dragging, setDragging] = useState(false);

  const applyPosition = useCallback((next: Position) => {
    const clamped = clampPosition(next);
    positionRef.current = clamped;
    const button = buttonRef.current;
    if (button) button.style.transform = `translate3d(${clamped.x}px, ${clamped.y}px, 0)`;
    return clamped;
  }, []);

  useEffect(() => {
    let stored: Position | null = null;
    try {
      const value: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
      if (value && typeof value === "object" && "x" in value && "y" in value &&
        typeof value.x === "number" && typeof value.y === "number") {
        stored = { x: value.x, y: value.y };
      }
    } catch {
      stored = null;
    }
    const initial = applyPosition(stored ?? {
      x: window.innerWidth - BUTTON_SIZE - EDGE_GAP,
      y: window.innerHeight - BUTTON_SIZE - 112,
    });
    setPosition(initial);
    setReady(true);

    const onResize = () => {
      const next = applyPosition(positionRef.current);
      setPosition(next);
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Storage may be disabled. */ }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [applyPosition]);

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    originRef.current = {
      ...positionRef.current,
      pointerX: event.clientX,
      pointerY: event.clientY,
    };
    draggedRef.current = false;
    setDragging(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const origin = originRef.current;
    if (!origin) return;
    const dx = event.clientX - origin.pointerX;
    const dy = event.clientY - origin.pointerY;
    if (!draggedRef.current && Math.hypot(dx, dy) > 5) draggedRef.current = true;
    if (draggedRef.current) applyPosition({ x: origin.x + dx, y: origin.y + dy });
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    const origin = originRef.current;
    if (!origin) return;
    if (draggedRef.current) {
      const next = positionRef.current;
      setPosition(next);
      suppressClickRef.current = true;
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Storage may be disabled. */ }
    }
    originRef.current = null;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      aria-label="Abrir assistente de IA"
      title="Assistente de IA · arraste para mover"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClick={() => {
        if (suppressClickRef.current) {
          suppressClickRef.current = false;
          return;
        }
        onActivate();
      }}
      className="fixed left-0 top-0 z-30 grid size-12 cursor-pointer select-none touch-none place-items-center rounded-full bg-accent text-accent-ink shadow-lg transition-[transform,opacity] duration-200 hover:opacity-90 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      style={{
        opacity: ready ? 1 : 0,
        transform: `translate3d(${position.x}px, ${position.y}px, 0)`,
        transitionDuration: dragging ? "0ms" : undefined,
      }}
    >
      <Sparkles className="size-5" strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}
