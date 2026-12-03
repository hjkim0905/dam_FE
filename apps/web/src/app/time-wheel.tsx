/** @jsxImportSource @emotion/react */
'use client';

import { css } from '@emotion/react';
import { HOURS, MINUTES, joinTime, splitTime, twoDigits } from '@/lib/reminder-time';
import { Column, bandStyle } from './wheel';

export default function TimeWheel({
  time,
  hourLabel,
  minuteLabel,
  onChange,
}: {
  time: string;
  hourLabel: string;
  minuteLabel: string;
  onChange: (time: string) => void;
}) {
  const { hour, minute } = splitTime(time);

  return (
    <div css={wheelStyle}>
      <div css={bandStyle} aria-hidden />
      <Column
        values={HOURS}
        suffix=""
        format={twoDigits}
        label={hourLabel}
        chosen={hour}
        onChoose={(h) => onChange(joinTime(h, minute))}
      />
      <span css={colonStyle} aria-hidden>
        :
      </span>
      <Column
        values={MINUTES}
        suffix=""
        format={twoDigits}
        label={minuteLabel}
        chosen={minute}
        onChoose={(m) => onChange(joinTime(hour, m))}
      />
    </div>
  );
}

const wheelStyle = css`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  margin: 0.5rem 0;
`;

const colonStyle = css`
  position: relative;
  font-size: 0.875rem;
`;
