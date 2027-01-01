'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import { applyPalette, currentPalette, PALETTES, type Palette } from '@/lib/palette';
import { cn } from '@/lib/utils';

export function PalettePicker() {
  const t = useTranslations('common.palette');
  // Read after mount: the server render of this component has no document.
  const [active, setActive] = useState<Palette | null>(null);
  useEffect(() => setActive(currentPalette()), []);

  return (
    <div role="group" aria-label={t('label')} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {PALETTES.map((palette) => (
        <button
          key={palette}
          type="button"
          aria-pressed={active === palette}
          onClick={() => {
            applyPalette(palette);
            setActive(palette);
          }}
          className={cn(
            'flex min-h-14 items-center gap-3 rounded-md border px-3 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            active === palette ? 'border-brand ring-1 ring-brand' : 'border-border hover:bg-accent',
          )}
        >
          {/* Carries its own palette, so it always shows that theme's colour. */}
          <span
            data-palette={palette}
            className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
          >
            {active === palette && <Check className="size-4" />}
          </span>
          {t(palette)}
        </button>
      ))}
    </div>
  );
}
