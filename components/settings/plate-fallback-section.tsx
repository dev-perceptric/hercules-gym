'use client';

import { Disc } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type UserPreferences,
} from '@/lib/preferences';
import { Fold } from '@/components/shared/headings';
import { formatPlateList, parsePlateList } from '@/lib/plate-list';

// Editor for the plate-calculator fallback inventory (issue #285). When a
// saved gym is active the calculator uses that gym's bars and plates; these
// per-unit localStorage prefs are what it falls back to with no active gym,
// and the only place an lb plate inventory lives (gyms store kg only). The
// settings UI for them was removed with the gym profiles (#274); this
// restores it.
export function PlateFallbackSection() {
  const headings = useTranslations('headings');
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setPrefs(loadPreferences());
    setHydrated(true);
  }, []);

  function update<K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) {
    // Re-read before writing: other settings cards keep their own copy of the
    // prefs, so spreading this component's state could resurrect stale values
    // they changed since mount.
    const next = { ...loadPreferences(), [key]: value };
    savePreferences(next);
    setPrefs(next);
  }

  return (
    <Fold icon={Disc} title={headings('plates')}>
      <BarPlatesRow
        unitLabel="kg"
        barWeight={prefs.barWeightKg}
        plates={prefs.platesKg}
        onBarChange={(v) => update('barWeightKg', v)}
        onPlatesChange={(v) => update('platesKg', v)}
        disabled={!hydrated}
      />
      <BarPlatesRow
        unitLabel="lb"
        barWeight={prefs.barWeightLb}
        plates={prefs.platesLb}
        onBarChange={(v) => update('barWeightLb', v)}
        onPlatesChange={(v) => update('platesLb', v)}
        disabled={!hydrated}
      />
    </Fold>
  );
}

function BarPlatesRow({
  unitLabel,
  barWeight,
  plates,
  onBarChange,
  onPlatesChange,
  disabled,
}: {
  unitLabel: string;
  barWeight: number;
  plates: number[];
  onBarChange: (v: number) => void;
  onPlatesChange: (v: number[]) => void;
  disabled?: boolean;
}) {
  const t = useTranslations('settings');
  const locale = useLocale();
  // Edit plates as text; commit a cleaned, descending list on blur. Empty or
  // invalid entries are dropped so the calculator stays sane. The text uses the
  // locale's decimal mark, so "2,5" is one plate in French (issue #514).
  // The text is controlled and re-synced from the saved list, so the values
  // hydrated from localStorage after mount actually show up (the pre-#274
  // editor used defaultValue and silently displayed the defaults).
  const joinedPlates = formatPlateList(plates, locale);
  const [platesText, setPlatesText] = useState(joinedPlates);
  useEffect(() => {
    setPlatesText(joinedPlates);
  }, [joinedPlates]);

  function commitPlates(raw: string) {
    const parsed = parsePlateList(raw, locale);
    onPlatesChange(parsed);
    setPlatesText(formatPlateList(parsed, locale));
  }

  return (
    <div>
      <p className="mb-3 text-base font-semibold">{t('equipment', { unit: unitLabel })}</p>
      <div className="flex flex-col gap-3">
        <div className="space-y-2">
          <Label htmlFor={`bar-${unitLabel}`}>{t('barWeight', { unit: unitLabel })}</Label>
          <Input
            id={`bar-${unitLabel}`}
            type="number"
            inputMode="decimal"
            step="0.5"
            value={barWeight}
            disabled={disabled}
            onChange={(e) => onBarChange(parseFloat(e.target.value) || 0)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor={`plates-${unitLabel}`}>{t('platesPerSide', { unit: unitLabel })}</Label>
          <Input
            id={`plates-${unitLabel}`}
            type="text"
            inputMode="decimal"
            value={platesText}
            disabled={disabled}
            onChange={(e) => setPlatesText(e.target.value)}
            onBlur={(e) => commitPlates(e.target.value)}
            placeholder={t('platesPlaceholder')}
          />
        </div>
      </div>
    </div>
  );
}
