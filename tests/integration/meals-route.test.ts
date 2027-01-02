import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db';
import { getCurrentUserId } from '@/lib/auth';
import { LlmError } from '@/lib/llm';
import { DemoProvider } from '@/lib/llm/demo';
import { resetRateLimits } from '@/lib/rate-limit';
import { buildCoachPayload } from '@/lib/coach';

vi.mock('@/lib/auth', () => ({ getCurrentUserId: vi.fn() }));
const mockUserId = vi.mocked(getCurrentUserId);

import { GET as getDay, POST as postMeal } from '@/app/api/meals/route';
import { DELETE as deleteMeal, PUT as putMeal } from '@/app/api/meals/[id]/route';
import { POST as scanMeal } from '@/app/api/meals/scan/route';

const FRIDAY = '2027-01-01';
const rice = { name: 'Rice', calories: 200, proteinG: 4, carbsG: 45, fatG: 0 };
const meal = (over: object = {}) => ({ day: FRIDAY, name: 'Lunch', items: [rice], ...over });

const url = 'http://test.local/api/meals';
const jsonReq = (method: string, body: unknown) =>
  new Request(url, { method, body: JSON.stringify(body) });
const dayReq = (query: string) => new Request(`${url}?${query}`);
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });
const jpeg = () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const scanReq = (body: Uint8Array<ArrayBuffer>) =>
  new Request(`${url}/scan`, { method: 'POST', body });

async function seed() {
  const [a, b] = await Promise.all([
    db.user.create({
      data: { email: 'eater@test.dev', passwordHash: 'x', bodyweight: 80, heightCm: 180 },
    }),
    db.user.create({ data: { email: 'stranger@test.dev', passwordHash: 'x' } }),
  ]);
  mockUserId.mockResolvedValue(a.id);
  return { a, b };
}

async function planRun(userId: string, dayOfWeek: number) {
  const run = await db.exercise.create({
    data: { userId, name: 'Running', muscleGroup: 'OTHER', category: 'CARDIO' },
  });
  await db.program.create({
    data: {
      userId,
      name: 'Plan',
      phase: 'Base',
      isActive: true,
      workouts: {
        create: {
          name: 'Long run',
          order: 0,
          dayOfWeek,
          exercises: {
            create: {
              exerciseId: run.id,
              order: 0,
              targetSets: 1,
              targetRepsMin: 1,
              targetRepsMax: 1,
              targetRIR: 0,
              restSec: 60,
              targetDurationSec: 3600,
            },
          },
        },
      },
    },
  });
  return run;
}

beforeEach(() => {
  mockUserId.mockReset();
  resetRateLimits();
  vi.stubEnv('LLM_PROVIDER', 'demo');
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe('saving meals', () => {
  it('computes the totals and lists the meal on its day only', async () => {
    const { a } = await seed();
    const res = await postMeal(jsonReq('POST', meal({ items: [rice, rice], calories: 1 })));
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ userId: a.id, calories: 400, carbsG: 90 });
    const today = await (await getDay(dayReq(`day=${FRIDAY}`))).json();
    expect(today.meals).toHaveLength(1);
    const other = await (await getDay(dayReq('day=2027-01-02'))).json();
    expect(other.meals).toHaveLength(0);
  });

  it('offers the usual meals of the caller only', async () => {
    const { b } = await seed();
    for (const [day, name] of [
      ['2026-12-30', 'Oats'],
      ['2026-12-31', 'Oats'],
      ['2026-12-31', 'Soup'],
      [FRIDAY, 'Lunch'],
    ]) {
      await postMeal(jsonReq('POST', meal({ day, name })));
    }
    const usual = async () => (await (await getDay(dayReq(`day=${FRIDAY}`))).json()).usual;
    expect((await usual()).map((m: { name: string }) => m.name)).toEqual(['Oats', 'Soup']);
    mockUserId.mockResolvedValue(b.id);
    expect(await usual()).toEqual([]);
  });

  it('refuses bad input and signed-out callers', async () => {
    await seed();
    expect((await postMeal(jsonReq('POST', meal({ day: '2027-02-30' })))).status).toBe(400);
    expect((await postMeal(jsonReq('POST', meal({ items: [] })))).status).toBe(400);
    expect((await getDay(dayReq('day=nope'))).status).toBe(400);
    mockUserId.mockResolvedValue(null);
    expect((await postMeal(jsonReq('POST', meal()))).status).toBe(401);
    expect((await scanMeal(scanReq(jpeg()))).status).toBe(401);
    expect(await db.meal.count()).toBe(0);
  });

  it('edits and deletes for the owner only', async () => {
    const { a, b } = await seed();
    const { id } = await (await postMeal(jsonReq('POST', meal()))).json();

    mockUserId.mockResolvedValue(b.id);
    expect((await putMeal(jsonReq('PUT', meal({ name: 'Mine' })), ctx(id))).status).toBe(404);
    expect((await deleteMeal(jsonReq('DELETE', {}), ctx(id))).status).toBe(404);
    expect((await (await getDay(dayReq(`day=${FRIDAY}`))).json()).meals).toHaveLength(0);

    mockUserId.mockResolvedValue(a.id);
    const edited = await putMeal(
      jsonReq('PUT', meal({ items: [{ ...rice, calories: 250 }] })),
      ctx(id),
    );
    expect(await edited.json()).toMatchObject({ name: 'Lunch', calories: 250 });
    expect((await deleteMeal(jsonReq('DELETE', {}), ctx(id))).status).toBe(200);
    expect(await db.meal.count()).toBe(0);
  });
});

describe('the plan of the day', () => {
  it('sees the planned long run on its day and the day before', async () => {
    const { a } = await seed();
    await planRun(a.id, 6);
    const friday = await (await getDay(dayReq(`day=${FRIDAY}`))).json();
    expect(friday.plan).toMatchObject({ today: 'REST', tomorrow: 'ENDURANCE', workoutName: null });
    expect(friday.plan.targets.carbsG).toBe(400);
    const saturday = await (await getDay(dayReq('day=2027-01-02'))).json();
    expect(saturday.plan).toMatchObject({ today: 'ENDURANCE', workoutName: 'Long run' });
  });

  it('counts an unplanned run on the day it was in the time zone of the eater', async () => {
    const { a } = await seed();
    const run = await planRun(a.id, 3);
    await db.session.create({
      data: {
        userId: a.id,
        // Still January 1 in Los Angeles.
        startedAt: new Date('2027-01-02T03:00:00Z'),
        sets: {
          create: { exerciseId: run.id, setNumber: 1, weight: 0, reps: 1, rir: 0, durationSec: 3600 },
        },
      },
    });
    const kind = async (tz: string) =>
      (await (await getDay(dayReq(`day=${FRIDAY}&tz=${tz}`))).json()).plan.today;
    expect(await kind('America/Los_Angeles')).toBe('ENDURANCE');
    expect(await kind('UTC')).toBe('REST');
  });

  it('has no targets without a bodyweight', async () => {
    const { b } = await seed();
    mockUserId.mockResolvedValue(b.id);
    expect((await (await getDay(dayReq(`day=${FRIDAY}`))).json()).plan.targets).toBeNull();
  });
});

describe('POST /api/meals/scan', () => {
  it('returns an estimate and saves nothing', async () => {
    await seed();
    const res = await scanMeal(scanReq(jpeg()));
    expect(res.status).toBe(200);
    expect((await res.json()).estimate.items).toHaveLength(3);
    expect(await db.meal.count()).toBe(0);
  });

  it('refuses a file that is not a picture', async () => {
    await seed();
    expect((await scanMeal(scanReq(new TextEncoder().encode('hello')))).status).toBe(415);
  });

  it('answers null for a picture without food', async () => {
    await seed();
    vi.spyOn(DemoProvider.prototype, 'complete').mockResolvedValue({
      text: '{"error":"no_food"}',
      modelUsed: 'demo',
    });
    expect(await (await scanMeal(scanReq(jpeg()))).json()).toEqual({ estimate: null });
  });

  it('reports a provider failure with its code', async () => {
    await seed();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(DemoProvider.prototype, 'complete').mockRejectedValue(
      new LlmError(503, 'secret detail', 'outage'),
    );
    const res = await scanMeal(scanReq(jpeg()));
    expect(res.status).toBeGreaterThanOrEqual(500);
    const body = await res.json();
    expect(body.code).toBe('ai_outage');
    expect(JSON.stringify(body)).not.toContain('secret detail');
  });

  it('limits how fast photos can be sent', async () => {
    await seed();
    vi.spyOn(DemoProvider.prototype, 'complete').mockResolvedValue({ text: '{}', modelUsed: 'd' });
    for (let i = 0; i < 6; i++) expect((await scanMeal(scanReq(jpeg()))).status).toBe(200);
    const res = await scanMeal(scanReq(jpeg()));
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBeTruthy();
  });
});

describe('the coach', () => {
  it('sees recent food next to its target, and nothing without a log', async () => {
    const { a, b } = await seed();
    const today = new Date().toISOString().slice(0, 10);
    await postMeal(jsonReq('POST', meal({ day: today })));
    await postMeal(jsonReq('POST', meal({ day: today })));
    await postMeal(jsonReq('POST', meal({ day: '2020-01-01' })));
    const { nutrition } = await buildCoachPayload(a.id);
    expect(nutrition?.days).toHaveLength(1);
    expect(nutrition?.days[0]).toMatchObject({
      day: today,
      mealsLogged: 2,
      eaten: { calories: 400 },
      target: { proteinG: 145 },
    });
    expect(await buildCoachPayload(b.id)).not.toHaveProperty('nutrition');
  });
});
