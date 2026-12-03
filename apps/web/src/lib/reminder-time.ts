export const MINUTE_STEP = 5;

export const HOURS: readonly number[] = Array.from({ length: 24 }, (_, i) => i);
export const MINUTES: readonly number[] = Array.from({ length: 60 / MINUTE_STEP }, (_, i) => i * MINUTE_STEP);

export const twoDigits = (value: number): string => `${value}`.padStart(2, '0');

/**
 * 휠은 5분 단위라 서버에 07분처럼 칸에 없는 값이 있으면 고른 칸이 사라진다.
 * 그 아래 칸으로 붙여서 휠이 늘 한 칸을 가리키게 한다.
 */
export function splitTime(time: string): { hour: number; minute: number } {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return { hour, minute: minute - (minute % MINUTE_STEP) };
}

export const joinTime = (hour: number, minute: number): string => `${twoDigits(hour)}:${twoDigits(minute)}`;
