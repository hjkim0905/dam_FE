import assert from 'node:assert/strict';
import test from 'node:test';
import { HOURS, MINUTES, joinTime, splitTime } from './reminder-time';

test('시각을 시와 분으로 나눈다', () => {
  assert.deepEqual(splitTime('21:00'), { hour: 21, minute: 0 });
  assert.deepEqual(splitTime('09:30'), { hour: 9, minute: 30 });
});

test('5분 칸에 없는 분은 그 아래 칸으로 붙인다', () => {
  assert.deepEqual(splitTime('22:07'), { hour: 22, minute: 5 });
  assert.deepEqual(splitTime('07:59'), { hour: 7, minute: 55 });
});

test('서버가 받는 HH:mm 으로 붙인다', () => {
  assert.equal(joinTime(9, 5), '09:05');
  assert.equal(joinTime(21, 0), '21:00');
});

test('휠은 0시부터 23시, 0분부터 55분까지 5분 단위다', () => {
  assert.equal(HOURS.length, 24);
  assert.equal(MINUTES.at(-1), 55);
  assert.ok(MINUTES.every((m) => m % 5 === 0));
});
