'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { Camera, ImageIcon, Pencil, Plus, ScanBarcode } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { Macros } from '@/lib/nutrition';

// Every way to log food, rising from the bottom of the phone: a photo first,
// then the meals eaten often, which take one tap. Each choice closes the sheet.
export function AddSheet<T extends Macros & { id: string; name: string }>({
  usual,
  onClose,
  onPhoto,
  onGallery,
  onBarcode,
  onManual,
  onRepeat,
}: {
  usual: readonly T[];
  onClose: () => void;
  onPhoto: () => void;
  onGallery: () => void;
  onBarcode: () => void;
  onManual: () => void;
  onRepeat: (meal: T) => void;
}) {
  const t = useTranslations('food');
  const headings = useTranslations('headings');
  const common = useTranslations('common');
  const format = useFormatter();
  const pick = (action: () => void) => () => {
    onClose();
    action();
  };
  const others = [
    { label: t('barcode.title'), icon: ScanBarcode, action: onBarcode },
    { label: t('choosePhoto'), icon: ImageIcon, action: onGallery },
    { label: t('manual'), icon: Pencil, action: onManual },
  ];

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bottom-0 top-auto max-h-[85dvh] translate-y-0 gap-6 rounded-b-none pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:bottom-auto sm:top-[50%] sm:translate-y-[-50%] sm:rounded-b-3xl">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">{common('actions.add')}</DialogTitle>
          <DialogDescription>{headings('meals')}</DialogDescription>
        </DialogHeader>
        <Button className="min-h-tap w-full text-lg font-semibold" onClick={pick(onPhoto)}>
          <Camera aria-hidden />
          {t('takePhoto')}
        </Button>
        {usual.length > 0 && (
          <section className="flex flex-col">
            <h3 className="text-sm text-muted-foreground">{headings('usual')}</h3>
            <ul className="flex flex-col divide-y divide-border">
              {usual.map((meal) => (
                <li key={meal.id}>
                  <button
                    type="button"
                    className="flex min-h-14 w-full items-center gap-4 text-left"
                    aria-label={t('repeatMeal', { name: meal.name })}
                    onClick={pick(() => onRepeat(meal))}
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">{meal.name}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {format.number(meal.calories)} {t('kcal')}
                    </span>
                    <Plus className="size-5 shrink-0" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="grid grid-cols-3 gap-3">
          {others.map(({ label, icon: Icon, action }) => (
            <Button
              key={label}
              variant="secondary"
              className="h-20 min-w-0 flex-col gap-1.5 px-1"
              onClick={pick(action)}
            >
              <Icon aria-hidden />
              <span className="max-w-full truncate">{label}</span>
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
