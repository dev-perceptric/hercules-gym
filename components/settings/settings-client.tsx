'use client';

import { AdvancedOnly } from '@/components/shared/advanced-provider';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Activity, Languages, Smartphone, Timer, Volume2, Zap } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type UserPreferences,
} from '@/lib/preferences';
import { Fold } from '@/components/shared/headings';
import { LanguageSelector } from '@/components/shared/language-selector';

export function SettingsClient() {
  const t = useTranslations('settings');
  const headings = useTranslations('headings');
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setPrefs(loadPreferences());
    setHydrated(true);
  }, []);

  function update<K extends keyof UserPreferences>(key: K, value: UserPreferences[K]) {
    // Re-read before writing: the plate-fallback card below keeps its own
    // copy of the prefs, so spreading this component's state could resurrect
    // stale values it changed since mount.
    const next = { ...loadPreferences(), [key]: value };
    savePreferences(next);
    setPrefs(next);
  }

  return (
    <>
      <Fold icon={Languages} title={headings('language')}>
        <LanguageSelector showLabel />
      </Fold>

      <AdvancedOnly>
        <Fold icon={Timer} title={headings('timer')}>
          <PrefRow
            icon={<Smartphone className="size-5" />}
            label={t('vibration')}
            checked={prefs.vibration}
            onChange={(v) => update('vibration', v)}
            disabled={!hydrated}
          />
          <PrefRow
            icon={<Volume2 className="size-5" />}
            label={t('timerSound')}
            checked={prefs.restTimerSound}
            onChange={(v) => update('restTimerSound', v)}
            disabled={!hydrated}
          />
          <PrefRow
            icon={<Zap className="size-5" />}
            label={t('restFlash')}
            checked={prefs.restEndFlash}
            onChange={(v) => update('restEndFlash', v)}
            disabled={!hydrated}
          />
          <PrefRow
            icon={<Activity className="size-5" />}
            label={t('readiness')}
            checked={prefs.readinessAutoRegulation}
            onChange={(v) => update('readinessAutoRegulation', v)}
            disabled={!hydrated}
          />
        </Fold>
      </AdvancedOnly>
    </>
  );
}

function PrefRow({
  icon,
  label,
  checked,
  onChange,
  disabled,
}: {
  icon: React.ReactNode;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-4">
        <span className="text-muted-foreground">{icon}</span>
        <div className="min-w-0">
          <p className="font-medium">{label}</p>
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </label>
  );
}
