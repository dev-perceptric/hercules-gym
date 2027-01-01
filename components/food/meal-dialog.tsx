'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Plus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { MealEstimate, MealItem } from '@/lib/schemas/meal';

const FIELDS = [
  { key: 'calories', label: 'kcal', max: 5000 },
  { key: 'proteinG', label: 'protein', max: 500 },
  { key: 'carbsG', label: 'carbs', max: 1000 },
  { key: 'fatG', label: 'fat', max: 500 },
] as const;
type FieldKey = (typeof FIELDS)[number]['key'];

const MAX_ITEMS = 20;

// Numbers stay text while they are typed, so a field can be emptied.
interface Row extends Record<FieldKey, string> {
  id: number;
  name: string;
  portion?: string;
}

let nextId = 0;
function toRow(item?: MealItem): Row {
  return {
    id: nextId++,
    name: item?.name ?? '',
    portion: item?.portion,
    calories: item ? String(item.calories) : '',
    proteinG: item ? String(item.proteinG) : '',
    carbsG: item ? String(item.carbsG) : '',
    fatG: item ? String(item.fatG) : '',
  };
}

export type MealDialogMode = 'check' | 'add' | 'edit';

interface Props {
  mode: MealDialogMode;
  initial: MealEstimate | null;
  previewUrl?: string;
  onClose: () => void;
  // Resolves to false when the save failed, which keeps the dialog open.
  onSave: (meal: MealEstimate) => Promise<boolean>;
}

// Nothing is saved before the user has seen and confirmed the numbers here.
export function MealDialog({ mode, initial, previewUrl, onClose, onSave }: Props) {
  const t = useTranslations('food');
  const [name, setName] = useState(initial?.name ?? '');
  const [rows, setRows] = useState<Row[]>(() => initial?.items.map(toRow) ?? [toRow()]);
  const [busy, setBusy] = useState(false);

  const total = rows.reduce((sum, r) => sum + (Number(r.calories) || 0), 0);
  const patch = (id: number, change: Partial<Row>) =>
    setRows((current) => current.map((r) => (r.id === id ? { ...r, ...change } : r)));

  async function submit() {
    setBusy(true);
    const saved = await onSave({
      // A typed-in meal may be left unnamed: its first food names it.
      name: name.trim() || (rows[0]?.name.trim() ?? ''),
      items: rows.map((r) => ({
        name: r.name.trim(),
        ...(r.portion ? { portion: r.portion } : {}),
        calories: Number(r.calories) || 0,
        proteinG: Number(r.proteinG) || 0,
        carbsG: Number(r.carbsG) || 0,
        fatG: Number(r.fatG) || 0,
      })),
    });
    if (!saved) setBusy(false);
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto outline-none"
        // Focusing the first field would open the phone keyboard over the
        // numbers to check; the dialog itself takes the focus instead.
        onOpenAutoFocus={(e) => {
          if (mode === 'add') return;
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3 text-xl">
            {t('dialog.title')}
            {mode === 'check' && <Badge variant="secondary">{t('dialog.estimate')}</Badge>}
          </DialogTitle>
          <DialogDescription>
            {t(mode === 'check' ? 'dialog.checkDescription' : 'dialog.manualDescription')}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {previewUrl && (
            // A local blob URL: next/image has nothing to optimise here.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="" className="h-44 w-full rounded-2xl object-cover" />
          )}
          <div className="space-y-2">
            <Label htmlFor="meal-name">{t('dialog.mealName')}</Label>
            <Input
              id="meal-name"
              className="h-11"
              value={name}
              maxLength={80}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <ul className="flex flex-col gap-6">
            {rows.map((row) => (
              <li key={row.id} className="flex flex-col gap-3 border-t border-border pt-6">
                <div className="flex items-center gap-2">
                  <Input
                    aria-label={t('dialog.foodName')}
                    placeholder={t('dialog.foodName')}
                    className="h-11 font-medium"
                    value={row.name}
                    required
                    maxLength={80}
                    onChange={(e) => patch(row.id, { name: e.target.value })}
                  />
                  {rows.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="size-11 shrink-0 p-0"
                      aria-label={t('dialog.removeFood', { name: row.name })}
                      onClick={() => setRows((current) => current.filter((r) => r.id !== row.id))}
                    >
                      <X className="size-4" />
                    </Button>
                  )}
                </div>
                {row.portion && <p className="text-sm text-muted-foreground">{row.portion}</p>}
                <div className="grid grid-cols-4 gap-2">
                  {FIELDS.map((field) => (
                    <label
                      key={field.key}
                      className="flex min-w-0 flex-col gap-1 text-xs text-muted-foreground"
                    >
                      <span className="truncate">{t(field.label)}</span>
                      <Input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={field.max}
                        step={1}
                        className="h-11 px-2 text-center tabular-nums text-foreground"
                        value={row[field.key]}
                        onChange={(e) => patch(row.id, { [field.key]: e.target.value })}
                      />
                    </label>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          {rows.length < MAX_ITEMS && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setRows((current) => [...current, toRow()])}
            >
              <Plus aria-hidden />
              {t('dialog.addFood')}
            </Button>
          )}
          <p className="text-center text-lg font-semibold tabular-nums">
            {t('dialog.total', { calories: total })}
          </p>
          <div className="flex gap-2">
            <Button
              type="submit"
              className="min-h-tap flex-1 text-lg font-semibold"
              disabled={busy}
            >
              {t('dialog.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
