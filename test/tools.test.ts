import { describe, it, expect } from 'vitest';
import { isAllowed } from '../src/iiko/client.js';
import { olapSum, period } from '../src/iiko/olap.js';
import { toShifts } from '../src/tools/team.js';
import { weekdayCounts, weekdayIndex, mmss, mergeTimes } from '../src/tools/service.js';
import { classify } from '../src/tools/menu.js';

describe('new read paths', () => {
  it('allows attendance and roles, nothing that writes', () => {
    expect(isAllowed('GET', 'employees/attendance')).toBe(true);
    expect(isAllowed('GET', 'employees/roles')).toBe(true);
    expect(isAllowed('POST', 'employees/attendance')).toBe(false);
    expect(isAllowed('GET', 'employees/attendance/byEmployee/1')).toBe(false);
  });
});

describe('olapSum averages', () => {
  it('weights averages by the given field across month chunks and skips empty values', async () => {
    const answers = [
      { data: [{ Department: 'A', DishAmountInt: 10, 'Cooking.GuestWaitTime.Avg': 60 }] },
      { data: [{ Department: 'A', DishAmountInt: 30, 'Cooking.GuestWaitTime.Avg': 120 }, { Department: 'B', DishAmountInt: 5, 'Cooking.GuestWaitTime.Avg': null }] },
    ];
    const fake: any = { postJson: async () => answers.shift() };
    const rows = await olapSum(fake, { reportType: 'SALES', groupBy: ['Department'], sum: ['DishAmountInt'], avg: { 'Cooking.GuestWaitTime.Avg': 'DishAmountInt' }, period: period('2026-11-20', '2026-12-10') });
    const a = rows.find((r) => r.Department === 'A')!;
    expect(a.DishAmountInt).toBe(40);
    expect(a['Cooking.GuestWaitTime.Avg']).toBe(105); // (10*60 + 30*120) / 40
    expect(rows.find((r) => r.Department === 'B')!['Cooking.GuestWaitTime.Avg']).toBeNull();
    expect(Object.keys(a).some((k) => k.startsWith('\u0000'))).toBe(false);
  });
});

describe('kitchen times', () => {
  it('points without a kitchen display (0) do not dilute the average', () => {
    const rows = mergeTimes(
      [
        { HourOpen: '13', Department: 'KDS', DishAmountInt: 100, 'Cooking.GuestWaitTime.Avg': 300 },
        { HourOpen: '13', Department: 'noKDS', DishAmountInt: 900, 'Cooking.GuestWaitTime.Avg': 0 },
      ],
      'HourOpen',
      ['Cooking.GuestWaitTime.Avg'],
    );
    expect(rows[0]['Cooking.GuestWaitTime.Avg']).toBe(300);
    expect(rows[0].DishAmountInt).toBe(1000);
  });
  it('formats seconds', () => {
    expect(mmss(125)).toBe('2:05');
    expect(mmss(null)).toBe('—');
  });
});

describe('busy hours', () => {
  it('counts weekdays in the period', () => {
    // 2026-12-07 is a Monday; two full weeks
    expect(weekdayCounts(period('2026-12-07', '2026-12-20'))).toEqual([2, 2, 2, 2, 2, 2, 2]);
    expect(weekdayCounts(period('2026-12-07', '2026-12-08'))).toEqual([1, 1, 0, 0, 0, 0, 0]);
  });
  it('reads iiko weekday labels in any language', () => {
    expect(weekdayIndex('1. Понедельник')).toBe(0);
    expect(weekdayIndex('7. Sunday')).toBe(6);
    expect(weekdayIndex(null)).toBe(-1);
  });
});

describe('labour', () => {
  it('turns clock-ins into shifts; open shifts have no hours', () => {
    const s = toShifts([
      { employeeId: 'e1', roleId: 'r1', departmentName: 'A', dateFrom: '2026-12-11T09:30:00+03:00', dateTo: '2026-12-12T00:00:00+03:00', paymentDetails: { regularPaymentSum: '1000', overtimePayedSum: '200', otherPaymentsSum: '0' } },
      { employeeId: 'e2', roleId: 'r1', departmentName: 'A', dateFrom: '2026-12-12T10:00:00+03:00' },
    ]);
    expect(s[0]).toMatchObject({ day: '2026-12-11', hours: 14.5, paid: 1200, point: 'A' });
    expect(s[1].hours).toBeNull();
  });
});

describe('menu engineering', () => {
  it('classifies by popularity and margin', () => {
    const res = classify([
      { dish: 'star', group: 'g', qty: 100, revenue: 100_000, cost: 20_000 }, // margin 800
      { dish: 'horse', group: 'g', qty: 100, revenue: 40_000, cost: 20_000 }, // margin 200
      { dish: 'puzzle', group: 'g', qty: 5, revenue: 6_000, cost: 1_000 }, // margin 1000
      { dish: 'dog', group: 'g', qty: 5, revenue: 1_500, cost: 1_000 }, // margin 100
    ]);
    expect(Object.fromEntries(res.map((r) => [r.dish, r.cls]))).toEqual({ star: 'star', horse: 'plowhorse', puzzle: 'puzzle', dog: 'dog' });
  });
});
