'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { Camera, ChevronLeft, ChevronRight, ImageIcon, Loader2, Pencil, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { MealDialog, type MealDialogMode } from '@/components/food/meal-dialog';
import { shrinkPhoto } from '@/components/food/shrink-photo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { getTrainingDisplayName } from '@/i18n/training-names';
import { aiErrorMessage, type AiErrorFields } from '@/lib/ai-error-message';
import type { DayPlan } from '@/lib/food-plan';
import { dateKeyInTimeZone } from '@/lib/history-calendar';
import { browserTimeZone } from '@/lib/last-done';
import { foodTip, shiftDay, sumMacros, type Macros } from '@/lib/nutrition';
import type { MealEstimate } from '@/lib/schemas/meal';

interface Meal extends Macros, MealEstimate {
  id: string;
}

interface DayData {
  day: string;
  meals: Meal[];
  plan: DayPlan;
}

interface Editor {
  mode: MealDialogMode;
  initial: MealEstimate | null;
  mealId?: string;
  previewUrl?: string;
  // The day the editor was opened for, kept if the page moves past midnight.
  day: string;
}

const MACROS = [
  { key: 'proteinG', label: 'protein' },
  { key: 'carbsG', label: 'carbs' },
  { key: 'fatG', label: 'fat' },
] as const;

function percent(value: number, target: number): number {
  return Math.min(100, Math.round((value / target) * 100));
}

export function FoodView() {
  const t = useTranslations('food');
  const common = useTranslations('common');
  const format = useFormatter();
  const locale = useLocale();
  // Set after mount: the server does not know the eater's day.
  const [day, setDay] = useState<string | null>(null);
  const [data, setData] = useState<DayData | null>(null);
  const [scanning, setScanning] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  // The day asked for last, so a slow answer never replaces a newer one.
  const wantedDay = useRef<string | null>(null);

  const load = useCallback(
    async (target: string) => {
      wantedDay.current = target;
      try {
        const query = new URLSearchParams({ day: target, tz: browserTimeZone() });
        const res = await fetch(`/api/meals?${query}`);
        if (!res.ok) throw new Error();
        const body = (await res.json()) as Omit<DayData, 'day'>;
        if (wantedDay.current === target) setData({ day: target, ...body });
      } catch {
        if (wantedDay.current === target) toast.error(t('errors.load'));
      }
    },
    [t],
  );

  useEffect(() => setDay(dateKeyInTimeZone(new Date())), []);
  useEffect(() => {
    if (day) void load(day);
  }, [day, load]);

  const previewUrl = editor?.previewUrl;
  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function scan(file: File) {
    if (!day) return;
    setScanning(true);
    try {
      let photo: Blob;
      try {
        photo = await shrinkPhoto(file);
      } catch {
        toast.error(t('errors.image'));
        return;
      }
      const res = await fetch('/api/meals/scan', { method: 'POST', body: photo });
      const body = (await res.json().catch(() => ({}))) as AiErrorFields & {
        estimate?: MealEstimate | null;
      };
      if (!res.ok) {
        toast.error(
          res.status === 429
            ? t('errors.tooMany')
            : (aiErrorMessage(common, body) ?? t('errors.scan')),
        );
        return;
      }
      if (!body.estimate) {
        toast.error(t('errors.noFood'));
        return;
      }
      setEditor({
        mode: 'check',
        initial: body.estimate,
        previewUrl: URL.createObjectURL(photo),
        day,
      });
    } catch {
      toast.error(t('errors.scan'));
    } finally {
      setScanning(false);
    }
  }

  async function save(target: Editor, meal: MealEstimate): Promise<boolean> {
    try {
      const res = await fetch(target.mealId ? `/api/meals/${target.mealId}` : '/api/meals', {
        method: target.mealId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day: target.day, ...meal }),
      });
      if (!res.ok) throw new Error();
    } catch {
      toast.error(t('errors.save'));
      return false;
    }
    setEditor(null);
    if (wantedDay.current === target.day) await load(target.day);
    return true;
  }

  async function remove(meal: Meal) {
    if (!day || !confirm(t('deleteConfirm', { name: meal.name }))) return;
    try {
      const res = await fetch(`/api/meals/${meal.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
    } catch {
      toast.error(t('errors.delete'));
      return;
    }
    await load(day);
  }

  const photoInput = (ref: typeof cameraRef, label: string, camera: boolean) => (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      {...(camera ? { capture: 'environment' as const } : {})}
      className="hidden"
      aria-label={label}
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Cleared so the same photo can be picked again.
        e.target.value = '';
        if (file) void scan(file);
      }}
    />
  );

  const shown = data && data.day === day ? data : null;
  const todayKey = day ? dateKeyInTimeZone(new Date()) : null;
  const eaten = sumMacros(shown?.meals ?? []);
  const targets = shown?.plan.targets ?? null;
  const tip = shown
    ? foodTip({
        targets,
        eaten,
        mealCount: shown.meals.length,
        today: shown.plan.today,
        tomorrow: shown.plan.tomorrow,
      })
    : null;

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Button
          variant="outline"
          className="size-11 p-0"
          aria-label={t('previousDay')}
          disabled={!day}
          onClick={() => day && setDay(shiftDay(day, -1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <p className="font-medium" data-testid="food-day">
          {day &&
            (day === todayKey
              ? t('today')
              : format.dateTime(new Date(`${day}T12:00:00Z`), {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  timeZone: 'UTC',
                }))}
        </p>
        <Button
          variant="outline"
          className="size-11 p-0"
          aria-label={t('nextDay')}
          disabled={!day || day === todayKey}
          onClick={() => day && setDay(shiftDay(day, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>

      <div className="flex flex-col gap-2">
        {photoInput(cameraRef, t('takePhoto'), true)}
        {photoInput(galleryRef, t('choosePhoto'), false)}
        <Button
          className="min-h-tap text-base"
          disabled={!shown || scanning}
          onClick={() => cameraRef.current?.click()}
        >
          {scanning ? (
            <Loader2 className="mr-2 size-5 animate-spin" />
          ) : (
            <Camera className="mr-2 size-5" />
          )}
          {scanning ? t('reading') : t('takePhoto')}
        </Button>
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="h-12 flex-1"
            disabled={!shown || scanning}
            onClick={() => galleryRef.current?.click()}
          >
            <ImageIcon className="mr-2 size-4" />
            {t('choosePhoto')}
          </Button>
          <Button
            variant="outline"
            className="h-12 flex-1"
            disabled={!shown || scanning}
            onClick={() => day && setEditor({ mode: 'add', initial: null, day })}
          >
            <Pencil className="mr-2 size-4" />
            {t('manual')}
          </Button>
        </div>
        <p className="text-center text-xs text-muted-foreground">{t('privacy')}</p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-4 p-5">
          <div className="flex min-h-6 flex-wrap gap-2">
            {shown && <Badge variant="secondary">{t(`kind.${shown.plan.today}`)}</Badge>}
            {shown?.plan.workoutName && (
              <Badge variant="outline">
                {getTrainingDisplayName(shown.plan.workoutName, locale)}
              </Badge>
            )}
            {shown?.plan.tomorrow === 'ENDURANCE' && (
              <Badge variant="outline">{t('tomorrowEndurance')}</Badge>
            )}
          </div>
          <div>
            <p className="flex items-baseline gap-2">
              <span className="text-5xl font-bold tabular-nums tracking-tight" data-testid="food-calories">
                {format.number(eaten.calories)}
              </span>
              <span className="text-muted-foreground">
                {t('kcal')}{' '}
                {targets && t('ofTarget', { target: format.number(targets.calories) })}
              </span>
            </p>
            {targets && (
              <Progress
                className="mt-3"
                aria-label={t('calories')}
                value={percent(eaten.calories, targets.calories)}
              />
            )}
          </div>
          <dl className="grid grid-cols-3 gap-4">
            {MACROS.map(({ key, label }) => (
              <div key={key} className="min-w-0">
                <dt className="text-sm text-muted-foreground">{t(label)}</dt>
                <dd className="text-sm font-semibold tabular-nums">
                  {targets
                    ? t('gramsOf', { value: eaten[key], target: targets[key] })
                    : t('grams', { value: eaten[key] })}
                </dd>
                {targets && (
                  <Progress
                    className="mt-1.5 h-1.5"
                    aria-label={t(label)}
                    value={percent(eaten[key], targets[key])}
                  />
                )}
              </div>
            ))}
          </dl>
          {tip && (
            <div className="rounded-md bg-secondary px-4 py-3 text-sm" data-testid="food-tip">
              {'grams' in tip
                ? t(`tips.${tip.code}`, { grams: tip.grams })
                : t(`tips.${tip.code}`)}
              {tip.code === 'needWeight' && (
                <Link href="/progress" className="mt-1 block font-medium underline">
                  {t('tips.addWeight')}
                </Link>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-base font-semibold">{t('meals')}</h2>
        {shown?.meals.length === 0 && (
          <p className="text-sm text-muted-foreground">{t('noMeals')}</p>
        )}
        <ul className="flex flex-col divide-y divide-border">
          {shown?.meals.map((meal) => (
            <li key={meal.id} className="flex items-center gap-1 py-2">
              <button
                type="button"
                className="min-h-11 min-w-0 flex-1 text-left"
                aria-label={t('editMeal', { name: meal.name })}
                onClick={() =>
                  setEditor({ mode: 'edit', initial: meal, mealId: meal.id, day: shown.day })
                }
              >
                <span className="block truncate font-medium">{meal.name}</span>
                <span className="block text-sm tabular-nums text-muted-foreground">
                  {format.number(meal.calories)} {t('kcal')} · {t('protein')}{' '}
                  {t('grams', { value: meal.proteinG })}
                </span>
              </button>
              <Button
                variant="ghost"
                className="size-11 shrink-0 p-0"
                aria-label={t('deleteMeal', { name: meal.name })}
                onClick={() => void remove(meal)}
              >
                <Trash2 className="size-4" />
              </Button>
            </li>
          ))}
        </ul>
      </section>

      {editor && (
        <MealDialog
          mode={editor.mode}
          initial={editor.initial}
          previewUrl={editor.previewUrl}
          onClose={() => setEditor(null)}
          onSave={(meal) => save(editor, meal)}
        />
      )}
    </>
  );
}
