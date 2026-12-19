import { useCallback, useRef, useState, type MouseEvent, type PointerEvent } from "react";

export function useMapPan() {
  const frame = useRef<HTMLElement>(null);
  const offset = useRef({ x: 0, y: 0 });
  const gesture = useRef<{ id: number; x: number; y: number; dragging: boolean } | null>(null);
  const [panned, setPanned] = useState(false);

  const resetPan = useCallback(() => {
    gesture.current = null;
    offset.current = { x: 0, y: 0 };
    frame.current?.style.removeProperty("--dx");
    frame.current?.style.removeProperty("--dy");
    setPanned(false);
  }, []);

  function start(event: PointerEvent<HTMLDivElement>) {
    if (event.isPrimary && event.button === 0) {
      gesture.current = { id: event.pointerId, x: event.clientX - offset.current.x, y: event.clientY - offset.current.y, dragging: false };
    }
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const drag = gesture.current;
    if (drag?.id !== event.pointerId || !event.buttons) return;
    const x = event.clientX - drag.x;
    const y = event.clientY - drag.y;
    // Let the browser handle taps on links until the pointer actually travels.
    if (!drag.dragging) {
      if (Math.hypot(x - offset.current.x, y - offset.current.y) < 7) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.dragging = true;
      setPanned(true);
    }
    const maxX = event.currentTarget.clientWidth * 0.38;
    const maxY = event.currentTarget.clientHeight * 0.35;
    offset.current.x = Math.max(-maxX, Math.min(maxX, x));
    offset.current.y = Math.max(-maxY, Math.min(maxY, y));
    frame.current?.style.setProperty("--dx", `${offset.current.x}px`);
    frame.current?.style.setProperty("--dy", `${offset.current.y}px`);
  }

  function preventAccidentalTap(event: MouseEvent<HTMLDivElement>) {
    if (event.detail && gesture.current?.dragging) event.preventDefault();
    gesture.current = null;
  }

  return {
    frame, panned, resetPan,
    events: { onPointerDown: start, onPointerMove: move, onClickCapture: preventAccidentalTap },
  };
}
