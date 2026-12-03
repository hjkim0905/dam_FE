/** @jsxImportSource @emotion/react */
'use client';

import { css } from '@emotion/react';
import { useEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { requestHaptic } from '@/lib/bridge';
import { snappedIndex } from '@/lib/carousel';

const ROW_REM = 2.75;

function rowPx() {
  return ROW_REM * parseFloat(getComputedStyle(document.documentElement).fontSize);
}

export function Column({
  values,
  suffix,
  chosen,
  onChoose,
  format = String,
  label,
}: {
  values: readonly number[];
  suffix: string;
  chosen: number;
  onChoose: (value: number) => void;
  format?: (value: number) => string;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const settling = useRef(0);
  const drag = useRef<{ y: number; top: number; moved: boolean } | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    const column = ref.current;
    const index = values.indexOf(chosen);
    if (!column || index < 0) return;

    // 고른 값이 바뀔 때마다 이 자리로 되돌리면, 손이 굴려 놓은 관성을 밀어친다.
    // 눈금 반 칸 넘게 어긋났을 때만 바로잡는다.
    const target = index * rowPx();
    if (Math.abs(column.scrollTop - target) < rowPx() / 2) return;

    column.style.scrollBehavior = 'auto';
    column.scrollTop = target;
    column.style.scrollBehavior = '';
  }, [values, chosen]);

  useEffect(() => () => window.clearTimeout(settling.current), []);

  const onScroll = () => {
    const column = ref.current;
    if (!column) return;

    const next = values[snappedIndex(column.scrollTop, rowPx(), values.length)];
    if (next === chosen) return;

    requestHaptic('selection');
    // 스크롤 중엔 매 눈금마다 고르지 않는다. 멈춘 자리가 고른 값이다.
    window.clearTimeout(settling.current);
    settling.current = window.setTimeout(() => onChoose(next), 90);
  };

  /* 누른 칸을 가운데로 굴린다. 고르는 일은 굴리기가 멈춘 뒤 onScroll 이 맡아서,
     손으로 굴렸을 때와 같은 길로 고른다. */
  const scrollToIndex = (index: number) => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    ref.current?.scrollTo({ top: index * rowPx(), behavior: reduce ? 'auto' : 'smooth' });
  };

  /* 손가락은 브라우저가 굴려 준다. 마우스는 끌어도 안 굴러서 직접 굴린다.
     끄는 동안은 스냅을 꺼야 한다. 켜 두면 한 픽셀 옮길 때마다 가까운 칸으로 튄다. */
  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const column = ref.current;
    if (event.pointerType !== 'mouse' || !column) return;
    drag.current = { y: event.clientY, top: column.scrollTop, moved: false };
    dragged.current = false;
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const column = ref.current;
    const start = drag.current;
    if (!start || !column) return;
    const dy = event.clientY - start.y;
    if (!start.moved) {
      if (Math.abs(dy) <= 4) return;
      start.moved = true;
      // 끌기가 시작된 뒤에만 붙잡는다. 누르자마자 붙잡으면 클릭이 칸이 아니라 휠로 가서
      // 칸을 눌러도 아무 일이 없다.
      try {
        column.setPointerCapture(event.pointerId);
      } catch {
        /* 이미 끝난 포인터 */
      }
      column.style.scrollSnapType = 'none';
    }
    column.scrollTop = start.top - dy;
  };

  const onPointerUp = () => {
    const column = ref.current;
    const start = drag.current;
    drag.current = null;
    if (!start || !column) return;
    column.style.scrollSnapType = '';
    dragged.current = start.moved;
    if (start.moved) scrollToIndex(snappedIndex(column.scrollTop, rowPx(), values.length));
  };

  /* 끌다가 놓은 자리의 칸이 눌린 것으로 치이면, 끈 위치를 버리고 그 칸으로 튄다. */
  const onClickCapture = (event: MouseEvent) => {
    if (!dragged.current) return;
    dragged.current = false;
    event.stopPropagation();
  };

  return (
    <div
      ref={ref}
      onScroll={onScroll}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClickCapture={onClickCapture}
      css={columnStyle}
      role="group"
      aria-label={label}
    >
      {values.map((value, index) => (
        <button
          type="button"
          key={value}
          css={rowStyle}
          data-chosen={value === chosen}
          aria-pressed={value === chosen}
          onClick={() => scrollToIndex(index)}
        >
          {format(value)}
          {suffix}
        </button>
      ))}
    </div>
  );
}


/* 고르는 자리. 눈금 뒤에 깔려서 어느 줄이 선택인지 말한다. */
export const bandStyle = css`
  position: absolute;
  top: 50%;
  left: 0;
  right: 0;
  height: ${ROW_REM}rem;
  transform: translateY(-50%);
  border-radius: var(--radius-thumb);
  background: var(--color-faint);
`;

/* 위아래로 흐려져야 기둥이 도는 것처럼 읽힌다. 그냥 잘리면 목록을 자른 것으로 보인다. */
const columnStyle = css`
  position: relative;
  height: ${ROW_REM * 5}rem;
  mask-image: linear-gradient(
    to bottom,
    transparent,
    #000 ${ROW_REM * 1.6}rem,
    #000 calc(100% - ${ROW_REM * 1.6}rem),
    transparent
  );
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  scrollbar-width: none;

  /* 첫 줄과 마지막 줄도 가운데 설 수 있으려면 위아래 여백이 필요하다. 패딩으로 주면
     WebKit 이 끝쪽 패딩을 scrollHeight 에 넣지 않아 그만큼 못 굴러간다. */
  &::before,
  &::after {
    content: '';
    display: block;
    height: ${ROW_REM * 2}rem;
  }

  &::-webkit-scrollbar {
    display: none;
  }
`;

const rowStyle = css`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: ${ROW_REM}rem;
  padding: 0 0.5rem;
  border: none;
  background: none;
  font: inherit;
  scroll-snap-align: center;
  font-size: 0.875rem;
  color: var(--color-muted);
  transition: color var(--duration-fast) linear;

  &[data-chosen='true'] {
    color: var(--color-foreground);
  }
`;
