'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { Camera, Loader2, Pencil, ScanBarcode, Search } from 'lucide-react';
import { BarcodeCamera } from '@/components/food/barcode-camera';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { normalizeBarcode } from '@/lib/barcode';
import { productPortion, type FoodProduct } from '@/lib/food-product';
import type { MealEstimate } from '@/lib/schemas/meal';

type Step =
  | { name: 'scan' }
  | { name: 'search' }
  // No product to show. Waits for a tap: with the barcode still in view, going
  // straight back to the camera would fail again and again.
  | { name: 'stuck'; reason: 'missing' | 'failed' | 'tooMany' }
  | { name: 'product'; product: FoodProduct };

const MACROS = [
  { key: 'proteinG', label: 'protein' },
  { key: 'carbsG', label: 'carbs' },
  { key: 'fatG', label: 'fat' },
] as const;

interface Props {
  onClose: () => void;
  onPhoto: () => void;
  onManual: () => void;
  // Resolves to false when the save failed, which keeps the dialog open.
  onSave: (meal: MealEstimate) => Promise<boolean>;
}

// Barcode to product to amount. Nothing is saved before the last step.
export function BarcodeDialog({ onClose, onPhoto, onManual, onSave }: Props) {
  const t = useTranslations('food');
  const [step, setStep] = useState<Step>({ name: 'scan' });
  const [busy, setBusy] = useState(false);
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  async function search(code: string) {
    setStep({ name: 'search' });
    let next: Step;
    try {
      const res = await fetch(`/api/foods/barcode/${code}`);
      if (res.status === 404) next = { name: 'stuck', reason: 'missing' };
      else if (res.status === 429) next = { name: 'stuck', reason: 'tooMany' };
      else if (!res.ok) throw new Error();
      else next = { name: 'product', ...((await res.json()) as { product: FoodProduct }) };
    } catch {
      next = { name: 'stuck', reason: 'failed' };
    }
    if (open.current) setStep(next);
  }

  async function save(meal: MealEstimate) {
    setBusy(true);
    if (!(await onSave(meal))) setBusy(false);
  }

  return (
    <Dialog open onOpenChange={(next) => !next && !busy && onClose()}>
      <DialogContent
        className="max-h-[92dvh] overflow-y-auto outline-none"
        // Focusing a field would open the phone keyboard over the camera.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement | null)?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="pr-8 text-xl">
            {step.name === 'product' ? step.product.name : t('barcode.title')}
          </DialogTitle>
          <DialogDescription className="sr-only">{t('barcode.description')}</DialogDescription>
          {step.name === 'product' && step.product.brand && (
            <p className="text-muted-foreground">{step.product.brand}</p>
          )}
        </DialogHeader>

        {step.name === 'scan' && (
          <div className="flex flex-col gap-6">
            <BarcodeCamera onCode={(code) => void search(code)} />
            <NumberForm onCode={(code) => void search(code)} />
          </div>
        )}
        {step.name === 'search' && (
          <div role="status" className="flex h-48 items-center justify-center">
            <Loader2 className="size-8 animate-spin" aria-hidden />
            <span className="sr-only">{t('barcode.searching')}</span>
          </div>
        )}
        {step.name === 'stuck' && (
          <div className="flex flex-col gap-6">
            <p role="status" className="py-6 text-center text-lg font-medium">
              {t(`barcode.${step.reason}`)}
            </p>
            <div className="grid grid-cols-3 gap-3">
              <Button className="h-14" onClick={onPhoto}>
                <Camera aria-hidden />
                {t('takePhoto')}
              </Button>
              <Button variant="secondary" className="h-14" onClick={onManual}>
                <Pencil aria-hidden />
                {t('manual')}
              </Button>
              <Button
                variant="secondary"
                className="h-14"
                onClick={() => setStep({ name: 'scan' })}
              >
                <ScanBarcode aria-hidden />
                {t('barcode.again')}
              </Button>
            </div>
          </div>
        )}
        {step.name === 'product' && (
          <AmountForm product={step.product} busy={busy} onSave={(meal) => void save(meal)} />
        )}
      </DialogContent>
    </Dialog>
  );
}

// The digits under the bars, for a torn label or a phone with no camera.
function NumberForm({ onCode }: { onCode: (code: string) => void }) {
  const t = useTranslations('food');
  const [text, setText] = useState('');
  const code = normalizeBarcode(text);
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (code) onCode(code);
      }}
    >
      <Input
        aria-label={t('barcode.number')}
        placeholder={t('barcode.number')}
        className="h-12 tabular-nums"
        inputMode="numeric"
        autoComplete="off"
        maxLength={20}
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button
        type="submit"
        variant="secondary"
        className="size-12 shrink-0 p-0"
        aria-label={t('barcode.search')}
        disabled={!code}
      >
        <Search aria-hidden />
      </Button>
    </form>
  );
}

function AmountForm({
  product,
  busy,
  onSave,
}: {
  product: FoodProduct;
  busy: boolean;
  onSave: (meal: MealEstimate) => void;
}) {
  const t = useTranslations('food');
  const format = useFormatter();
  const [amount, setAmount] = useState(String(product.servingG ?? 100));
  const unit = product.liquid ? 'ml' : 'g';
  const item = productPortion(product, Number(amount));
  const choices = [
    ...(product.servingG
      ? [
          { label: t('barcode.serving'), amount: product.servingG },
          { label: t('barcode.servings', { count: 2 }), amount: product.servingG * 2 },
        ]
      : []),
    ...(product.servingG === 100 ? [] : [{ label: `100 ${unit}`, amount: 100 }]),
  ];

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (item) onSave({ name: item.name, items: [item] });
      }}
    >
      <div className="flex items-center justify-center gap-3">
        <Input
          aria-label={t('barcode.amount')}
          type="number"
          inputMode="decimal"
          min={0}
          step="any"
          className="h-16 w-32 text-center text-3xl font-semibold tabular-nums"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <span className="text-xl text-muted-foreground">{unit}</span>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {choices.map((choice) => (
          <Button
            key={choice.label}
            type="button"
            variant={Number(amount) === choice.amount ? 'default' : 'secondary'}
            className="h-11 rounded-full px-5"
            aria-pressed={Number(amount) === choice.amount}
            onClick={() => setAmount(String(choice.amount))}
          >
            {choice.label}
          </Button>
        ))}
      </div>
      <div className="flex flex-col gap-4 text-center">
        <p className="text-4xl font-bold tabular-nums" data-testid="barcode-calories">
          {format.number(item?.calories ?? 0)}{' '}
          <span className="text-lg font-normal text-muted-foreground">{t('kcal')}</span>
        </p>
        <dl className="grid grid-cols-3">
          {MACROS.map((macro) => (
            <div key={macro.key} className="flex flex-col-reverse">
              <dt className="text-sm text-muted-foreground">{t(macro.label)}</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {t('grams', { value: item?.[macro.key] ?? 0 })}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <Button type="submit" className="min-h-tap text-lg font-semibold" disabled={busy || !item}>
        {t('dialog.save')}
      </Button>
      {/* The credit its open licence asks for. */}
      <a
        href={`https://world.openfoodfacts.org/product/${product.barcode}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-center text-xs text-muted-foreground underline"
      >
        Open Food Facts
      </a>
    </form>
  );
}
