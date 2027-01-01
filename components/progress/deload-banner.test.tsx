// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DeloadBanner } from './deload-banner';

// next/navigation is a client hook; stub the router used for refresh-on-action.
const refresh = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}));

beforeEach(() => {
  refresh.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('DeloadBanner (recommendation state)', () => {
  it('renders nothing without reasons and without an active deload', () => {
    const { container } = render(<DeloadBanner reasons={[]} deloadUntil={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('offers to start the recovery week, whatever the reason', () => {
    for (const reason of [
      { kind: 'stalled-lifts', exerciseNames: ['Bench press', 'Squat'] },
      { kind: 'low-readiness', averageReadiness: 1.7, checkins: 5 },
    ] as const) {
      const { unmount } = render(
        <DeloadBanner
          reasons={[
            reason.kind === 'stalled-lifts'
              ? { ...reason, exerciseNames: [...reason.exerciseNames] }
              : reason,
          ]}
          deloadUntil={null}
        />,
      );
      expect(screen.getByRole('heading', { name: 'Recovery week' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
      unmount();
    }
  });

  it('starts the deload via POST /api/deload and refreshes', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ deloadUntil: '2026-06-18T00:00:00.000Z' }), {
        status: 201,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(
      <DeloadBanner
        reasons={[{ kind: 'low-readiness', averageReadiness: 2, checkins: 4 }]}
        deloadUntil={null}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Start' }));

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/deload',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(refresh).toHaveBeenCalled();
  });
});

describe('DeloadBanner (active state)', () => {
  it('shows the end date and an end button while a deload is active', () => {
    render(<DeloadBanner reasons={[]} deloadUntil="2026-06-18T12:00:00.000Z" />);
    expect(screen.getByText('Jun 18')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
  });

  it('takes precedence over the recommendation copy when both apply', () => {
    render(
      <DeloadBanner
        reasons={[{ kind: 'stalled-lifts', exerciseNames: ['Squat', 'Bench'] }]}
        deloadUntil="2026-06-18T12:00:00.000Z"
      />,
    );
    expect(screen.getByRole('button', { name: 'Finish' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Start' })).not.toBeInTheDocument();
  });

  it('ends the deload via DELETE /api/deload and refreshes', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ deloadUntil: null }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    render(<DeloadBanner reasons={[]} deloadUntil="2026-06-18T12:00:00.000Z" />);

    await user.click(screen.getByRole('button', { name: 'Finish' }));

    expect(fetchMock).toHaveBeenCalledWith('/api/deload', { method: 'DELETE' });
    expect(refresh).toHaveBeenCalled();
  });
});
