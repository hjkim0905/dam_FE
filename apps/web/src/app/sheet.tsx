/** @jsxImportSource @emotion/react */
'use client';

import { css } from '@emotion/react';
import { useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { requestHaptic } from '@/lib/bridge';
import { rubberBand, settleDuration, sheetGesture, shouldDismiss } from '@/lib/sheet';

const RISE_MS = 320;

type SheetProps = {
  open: boolean;
  label: string;
  onClose: () => void;
  /** 화면을 가득 채운다. 끄면 내용 높이만큼만 올라온다. */
  fill?: boolean;
  children: ReactNode;
};

/** 시트는 콘텐츠다. 유리가 아니므로 웹이 그린다 — 크롬만 네이티브가 맡는다. */
export default function Sheet({ open, label, onClose, fill = true, children }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ from: 0, at: 0, time: 0, speed: 0 });

  const place = useCallback((offset: number, ms?: number) => {
    const panel = panelRef.current;
    if (!panel) return;

    panel.style.transition = ms ? `transform ${ms}ms cubic-bezier(0.2, 0.8, 0.2, 1)` : 'none';
    panel.style.transform = `translate3d(0, ${offset}px, 0)`;
  }, []);

  // 올라오는 것도 끄는 것과 같은 방식으로 움직인다. CSS 애니메이션으로 띄우면
  // 올라오는 동안 손을 대도 그쪽이 계속 보간해서 손이 깔끔히 넘겨받지 못한다.
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;

    place(panel.offsetHeight);
    const frame = requestAnimationFrame(() => place(0, RISE_MS));
    return () => cancelAnimationFrame(frame);
  }, [open, place]);

  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [open, onClose]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  /* 손잡이만이 아니라 시트 어디를 잡아도 끈다. 시트가 곧 스크롤 상자라 손가락이 브라우저
     스크롤과 겨룬다. 아래로 끄는 순간 내용이 맨 위면 시트가 가져가고, 아니면 스크롤에 넘긴다.
     React 의 onTouchMove 는 passive 라 스크롤을 막을 수 없어서 직접 붙인다. */
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return undefined;

    let gesture: { y: number; fromHandle: boolean; dragging: boolean } | null = null;
    let justDragged = false;

    const press = (y: number, target: EventTarget | null) => {
      gesture = null;
      if (!(target instanceof Element) || ownsVerticalDrag(target, panel)) return;
      gesture = { y, fromHandle: Boolean(target.closest('[data-sheet-handle]')), dragging: false };
    };

    const slide = (y: number, time: number, holdScroll: () => void) => {
      if (!gesture) return;
      if (!gesture.dragging) {
        const step = sheetGesture(y - gesture.y, panel.scrollTop, gesture.fromHandle);
        if (step === 'wait') return;
        if (step === 'scroll') {
          gesture = null;
          return;
        }
        gesture.dragging = true;
        // 진행 중인 전환을 그 자리에서 끊어 손이 이어받는다. 끝날 때까지 기다리면 놓친 느낌이 난다.
        const at = panel.getBoundingClientRect().top - panel.offsetTop;
        dragRef.current = { from: y, at, time, speed: 0 };
        place(at);
      }
      holdScroll();
      const drag = dragRef.current;
      const offset = rubberBand(drag.at + y - drag.from);
      const elapsed = time - drag.time;
      if (elapsed > 0) drag.speed = (offset - rubberBand(drag.at)) / elapsed;
      place(offset);
    };

    const lift = (y: number) => {
      const wasDragging = gesture?.dragging;
      gesture = null;
      if (!wasDragging) return;
      justDragged = true;

      const drag = dragRef.current;
      const offset = rubberBand(drag.at + y - drag.from);
      const height = panel.offsetHeight;
      if (shouldDismiss(offset, drag.speed, height)) {
        requestHaptic('light');
        place(height, settleDuration(height - offset, drag.speed));
        onCloseRef.current();
        return;
      }
      place(0, settleDuration(offset, drag.speed));
    };

    const onTouchStart = (e: TouchEvent) => press(e.touches[0].clientY, e.target);
    const onTouchMove = (e: TouchEvent) => slide(e.touches[0].clientY, e.timeStamp, () => e.preventDefault());
    const onTouchEnd = (e: TouchEvent) => lift(e.changedTouches[0].clientY);
    const onMouseDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') press(e.clientY, e.target);
    };
    const onMouseMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') slide(e.clientY, e.timeStamp, () => {});
    };
    const onMouseUp = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') lift(e.clientY);
    };
    // 끌다가 놓은 자리의 버튼이 눌린 것으로 치이지 않게 한다.
    const onClick = (e: MouseEvent) => {
      if (!justDragged) return;
      justDragged = false;
      e.stopPropagation();
      e.preventDefault();
    };

    panel.addEventListener('touchstart', onTouchStart, { passive: true });
    panel.addEventListener('touchmove', onTouchMove, { passive: false });
    panel.addEventListener('touchend', onTouchEnd);
    panel.addEventListener('touchcancel', onTouchEnd);
    panel.addEventListener('pointerdown', onMouseDown);
    window.addEventListener('pointermove', onMouseMove);
    window.addEventListener('pointerup', onMouseUp);
    panel.addEventListener('click', onClick, true);
    return () => {
      panel.removeEventListener('touchstart', onTouchStart);
      panel.removeEventListener('touchmove', onTouchMove);
      panel.removeEventListener('touchend', onTouchEnd);
      panel.removeEventListener('touchcancel', onTouchEnd);
      panel.removeEventListener('pointerdown', onMouseDown);
      window.removeEventListener('pointermove', onMouseMove);
      window.removeEventListener('pointerup', onMouseUp);
      panel.removeEventListener('click', onClick, true);
    };
  }, [open, place]);

  if (!open) return null;

  return (
    <div css={backdropStyle} onPointerDown={onClose} role="presentation">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal
        aria-label={label}
        onPointerDown={(e) => e.stopPropagation()}
        css={[panelStyle, fill ? fillStyle : holdStyle]}
      >
        <div data-sheet-handle css={handleStyle}>
          <span />
        </div>
        {children}
      </div>
    </div>
  );
}

const backdropStyle = css`
  position: fixed;
  inset: 0;
  /* 양모 테두리(body::before, z-index 10) 위다. 시트는 화면을 통째로 넘겨받는다. */
  z-index: 20;
  display: flex;
  align-items: flex-end;
  background: oklch(from var(--color-foreground) l c h / 0.35);
  animation: dim var(--duration-fast) linear both;

  @keyframes dim {
    from {
      opacity: 0;
    }
  }
`;

/* 위로 한 뼘 남겨 뒤 화면이 비친다. 그래야 덮은 것이지 넘어온 것이 아니다.
   아래 여백에 안전영역을 더하는 이유: 탭바는 시스템이 웹뷰 위에 그리므로
   시트를 끝까지 채워도 그 아래에 깔린다. 콘텐츠가 그만큼 비켜서야 한다. */
const panelStyle = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  padding: 0 var(--space-edge)
    calc(2rem + var(--inset-bottom, env(safe-area-inset-bottom)));
  border-radius: var(--radius-card) var(--radius-card) 0 0;
  background: var(--color-background);
  overflow-y: auto;
  overscroll-behavior: contain;
`;

const fillStyle = css`
  height: calc(100% - var(--inset-top, env(safe-area-inset-top)) - 2.5rem);
`;

/* 내용이 적을 땐 채우지 않는다. 빈 자리가 넓으면 무엇을 하라는 자리인지 흐려진다. */
const holdStyle = css`
  max-height: calc(100% - var(--inset-top, env(safe-area-inset-top)) - 2.5rem);
`;

/* 잡는 자리는 손가락만 하다. 그래버 자체는 작아도 그 둘레가 다 잡힌다.
   내용과 같이 스크롤돼 사라지면, 길게 내려간 뒤엔 닫으려고 위까지 되돌아가야 한다. */
const handleStyle = css`
  position: sticky;
  top: 0;
  z-index: 1;
  flex: 0 0 auto;
  background: var(--color-background);
  display: flex;
  align-items: center;
  justify-content: center;
  height: 2.5rem;
  margin: 0 calc(var(--space-edge) * -1);
  touch-action: none;
  cursor: grab;

  span {
    width: 2.25rem;
    height: 0.3125rem;
    border-radius: var(--radius-pill);
    background: var(--color-faint);
  }

  &:active span {
    background: var(--color-muted);
  }
`;

/**
 * 시트를 끌면 안 되는 자리. 글자를 고르는 칸과, 시트 안에서 따로 위아래로 굴러가는 것
 * (년월, 시각 휠)은 그 자체가 세로 손짓을 쓴다.
 */
function ownsVerticalDrag(target: Element, panel: HTMLElement): boolean {
  if (target.closest('input, textarea, select, [contenteditable="true"]')) return true;
  for (let el: Element | null = target; el && el !== panel; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    const scrolls = overflowY === 'auto' || overflowY === 'scroll';
    if (scrolls && el.scrollHeight > el.clientHeight) return true;
  }
  return false;
}
