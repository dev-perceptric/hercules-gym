'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  HeartPulse,
  ImageIcon,
  Loader2,
  Moon,
  Pencil,
  Plus,
  Repeat,
  RotateCw,
  Scale,
  ScanBarcode,
  Trash2,
  Utensils,
} from 'lucide-react';
import { toast } from 'sonner';
import { BarcodeDialog } from '@/components/food/barcode-dialog';
import { MacroSummary } from '@/components/food/macro-summary';
import { MealDialog, type MealDialogMode } from '@/components/food/meal-dialog';
import { shrinkPhoto } from '@/components/food/shrink-photo';
import { PageTitle, SectionTitle } from '@/components/shared/headings';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
  // Meals eaten often, to log again with one tap. Missing from an answer the
  // phone kept from an older version of the app.
  usual?: Meal[];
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

const DAY_ICONS = { REST: Moon, STRENGTH: Dumbbell, ENDURANCE: HeartPulse } as const;

export function FoodView() {
  const t = useTranslations('food');
  const headings = useTranslations('headings');
  const common = useTranslations('common');
  const format = useFormatter();
  // Set after mount: the server does not know the eater's day.
  const [day, setDay] = useState<string | null>(null);
  const [data, setData] = useState<DayData | null>(null);
  // The day that could not be loaded, which offers a retry.
  const [failedDay, setFailedDay] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  // The day the barcode scanner was opened for, or null while it is closed.
  const [barcodeDay, setBarcodeDay] = useState<string | null>(null);
  const [repeating, setRepeating] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  // The day asked for last, so a slow answer never replaces a newer one.
  const wantedDay = useRef<string | null>(null);

  const load = useCallback(
    async (target: string) => {
      wantedDay.current = target;
      setFailedDay(null);
      try {
        const query = new URLSearchParams({ day: target, tz: browserTimeZone() });
        const res = await fetch(`/api/meals?${query}`);
        if (!res.ok) throw new Error();
        const body = (await res.json()) as Omit<DayData, 'day'>;
        if (wantedDay.current === target) setData({ day: target, ...body });
      } catch {
        if (wantedDay.current !== target) return;
        setFailedDay(target);
        toast.error(t('errors.load'));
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

  async function save(
    target: Pick<Editor, 'day' | 'mealId'>,
    meal: MealEstimate,
  ): Promise<boolean> {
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
    setBarcodeDay(null);
    if (wantedDay.current === target.day) await load(target.day);
    return true;
  }

  // Saved as it was eaten last time, with a way back for a wrong tap.
  async function repeat(meal: Meal) {
    if (!day) return;
    setRepeating(true);
    try {
      const res = await fetch('/api/meals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ day, name: meal.name, items: meal.items }),
      });
      if (!res.ok) throw new Error();
      const { id } = (await res.json()) as { id: string };
      toast.success(meal.name, {
        action: { label: t('undo'), onClick: () => void undo(id, day) },
      });
      if (wantedDay.current === day) await load(day);
    } catch {
      toast.error(t('errors.save'));
    } finally {
      setRepeating(false);
    }
  }

  async function undo(id: string, from: string) {
    try {
      const res = await fetch(`/api/meals/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
    } catch {
      toast.error(t('errors.delete'));
    }
    if (wantedDay.current === from) await load(from);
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
  // Null until the meals are known: a zero would say nothing was eaten.
  const eaten = shown ? sumMacros(shown.meals) : null;
  const targets = shown?.plan.targets ?? null;
  const tip =
    shown && eaten
      ? foodTip({
          targets,
          eaten,
          mealCount: shown.meals.length,
          today: shown.plan.today,
          tomorrow: shown.plan.tomorrow,
        })
      : null;

  const DayIcon = DAY_ICONS[shown?.plan.today ?? 'REST'];
  const busy = !shown || scanning;
  // The plan's ask for the day, as a number: "Carbs +60 g".
  const gap =
    tip && 'grams' in tip
      ? { label: t(tip.code.startsWith('carbs') ? 'carbs' : 'protein'), grams: tip.grams }
      : null;

  return (
    <>
      <PageTitle title={headings('food')} />

      <section className="flex flex-col gap-8">
        <div className="-mx-3 -mt-6 flex items-center justify-between">
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={t('previousDay')}
            disabled={!day}
            onClick={() => day && setDay(shiftDay(day, -1))}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <p className="min-w-16 text-center font-medium" data-testid="food-day">
            {day &&
              (day === todayKey
                ? t('today')
                : format.dateTime(new Date(`${day}T12:00:00Z`), {
                    day: 'numeric',
                    month: 'short',
                    timeZone: 'UTC',
                  }))}
          </p>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            aria-label={t('nextDay')}
            disabled={!day || day === todayKey}
            onClick={() => day && setDay(shiftDay(day, 1))}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
        <MacroSummary eaten={eaten} targets={targets} />
        <div className="flex min-h-7 flex-wrap gap-2">
          {shown && (
            <Badge variant="secondary" className="gap-1.5">
              <DayIcon className="size-3.5" aria-hidden />
              {t(`kind.${shown.plan.today}`)}
            </Badge>
          )}
          {!shown && day && failedDay === day && (
            <Button variant="secondary" onClick={() => void load(day)}>
              <RotateCw aria-hidden />
              {common('actions.retry')}
            </Button>
          )}
          {gap && (
            <Badge className="gap-1" data-testid="food-gap">
              {gap.label} +{t('grams', { value: gap.grams })}
            </Badge>
          )}
          {tip?.code === 'needWeight' && (
            <Link href="/progress">
              <Badge className="gap-1.5" data-testid="food-weight">
                <Scale className="size-3.5" aria-hidden />
                {headings('weight')}
              </Badge>
            </Link>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        {photoInput(cameraRef, t('takePhoto'), true)}
        {photoInput(galleryRef, t('choosePhoto'), false)}
        <Button
          className="min-h-tap text-lg font-semibold"
          disabled={busy}
          onClick={() => cameraRef.current?.click()}
        >
          {scanning ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />}
          {t('takePhoto')}
        </Button>
        <div className="grid grid-cols-3 gap-3">
          <Button
            variant="secondary"
            className="h-14"
            disabled={busy}
            onClick={() => setBarcodeDay(day)}
          >
            <ScanBarcode aria-hidden />
            {t('barcode.title')}
          </Button>
          <Button
            variant="secondary"
            className="h-14"
            disabled={busy}
            onClick={() => galleryRef.current?.click()}
          >
            <ImageIcon aria-hidden />
            {t('choosePhoto')}
          </Button>
          <Button
            variant="secondary"
            className="h-14"
            disabled={busy}
            onClick={() => day && setEditor({ mode: 'add', initial: null, day })}
          >
            <Pencil aria-hidden />
            {t('manual')}
          </Button>
        </div>
      </section>

      {!!shown?.meals.length && (
        <section className="flex flex-col gap-4">
          <SectionTitle icon={Utensils}>{headings('meals')}</SectionTitle>
          <ul className="flex flex-col divide-y divide-border">
            {shown.meals.map((meal) => (
              <li key={meal.id} className="flex items-center gap-2 py-3">
                <button
                  type="button"
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-4 text-left"
                  aria-label={t('editMeal', { name: meal.name })}
                  onClick={() =>
                    setEditor({ mode: 'edit', initial: meal, mealId: meal.id, day: shown.day })
                  }
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{meal.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {format.number(meal.calories)} {t('kcal')}
                  </span>
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="-mr-3 shrink-0 rounded-full text-muted-foreground"
                  aria-label={t('deleteMeal', { name: meal.name })}
                  onClick={() => void remove(meal)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!!shown?.usual?.length && (
        <section className="flex flex-col gap-4">
          <SectionTitle icon={Repeat}>{headings('usual')}</SectionTitle>
          <ul className="flex flex-col divide-y divide-border">
            {shown.usual.map((meal) => (
              <li key={meal.id} className="py-3">
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center gap-4 text-left disabled:opacity-50"
                  aria-label={t('repeatMeal', { name: meal.name })}
                  disabled={repeating}
                  onClick={() => void repeat(meal)}
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{meal.name}</span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {format.number(meal.calories)} {t('kcal')}
                  </span>
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Plus className="size-5" aria-hidden />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {barcodeDay && (
        <BarcodeDialog
          onClose={() => setBarcodeDay(null)}
          onPhoto={() => {
            setBarcodeDay(null);
            cameraRef.current?.click();
          }}
          onManual={() => {
            setBarcodeDay(null);
            setEditor({ mode: 'add', initial: null, day: barcodeDay });
          }}
          onSave={(meal) => save({ day: barcodeDay }, meal)}
        />
      )}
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
