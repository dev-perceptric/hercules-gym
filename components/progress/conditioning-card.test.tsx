// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { renderOpen as render } from '@/components/shared/test-folds';
import { ConditioningCard, type ConditioningWeekView } from './conditioning-card';

// The chart itself renders inside Recharts' ResponsiveContainer (zero-sized
// in jsdom), so these tests assert the card chrome and the textual summary -
// the aggregation math is covered by lib/stats.test.ts (weeklyConditioning).

function week(over: Partial<ConditioningWeekView> = {}): ConditioningWeekView {
  return {
    weekKey: '2026-W24',
    weekStartIso: '2026-06-08T00:00:00.000Z',
    minutes: 0,
    distanceKm: 0,
    sessions: 0,
    ...over,
  };
}

describe('ConditioningCard', () => {
  it('shows the minutes of the current week next to the title', () => {
    render(
      <ConditioningCard
        weeks={[
          week({ weekKey: '2026-W23', weekStartIso: '2026-06-01T00:00:00.000Z', minutes: 90 }),
          week({ minutes: 45 }),
        ]}
      />,
    );
    const summary = screen.getByText('Cardio').closest('summary');
    expect(summary).toHaveTextContent('45 min');
    expect(summary).not.toHaveTextContent('90 min');
  });

  it('shows zero minutes without any week', () => {
    render(<ConditioningCard weeks={[]} />);
    expect(screen.getByText('Cardio').closest('summary')).toHaveTextContent('0 min');
  });
});
