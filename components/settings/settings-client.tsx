'use client';

import { AdvancedOnly } from '@/components/shared/advanced-provider';
import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { useTranslations } from 'next-intl';
import {
  Activity,
  Languages,
  Monitor,
  Moon,
  Palette,
  Smartphone,
  Sun,
  Timer,
  Volume2,
  Zap,
} from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import { Button } from '@/components/ui/button';
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type UserPreferences,
} from '@/lib/preferences';
import { PalettePicker } from './palette-picker';
import { Fold } from '@/components/shared/headings';
import { LanguageSelector } from '@/components/shared/language-selector';

export function SettingsClient() {
  const t = useTranslations('settings');
  const headings = useTranslations('headings');
  const common = useTranslations('common');
  const { theme, setTheme } = useTheme();
  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [hydrated, setHydrated] = useState(false);
  // The server cannot know the theme. Marking a choice during hydration would
  // leave it looking unselected, so wait for the mount.
  const shownTheme = hydrated ? theme : undefined;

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

      <Fold icon={Palette} title={headings('theme')}>
        <PalettePicker />
        <div className="grid grid-cols-3 gap-2">
          <ThemeChoice
            current={shownTheme}
            value="dark"
            icon={<Moon className="size-5" />}
            label={common('theme.dark')}
            onClick={() => setTheme('dark')}
          />
          <ThemeChoice
            current={shownTheme}
            value="light"
            icon={<Sun className="size-5" />}
            label={common('theme.light')}
            onClick={() => setTheme('light')}
          />
          <ThemeChoice
            current={shownTheme}
            value="system"
            icon={<Monitor className="size-5" />}
            label={common('theme.system')}
            onClick={() => setTheme('system')}
          />
        </div>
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

function ThemeChoice({
  current,
  value,
  icon,
  label,
  onClick,
}: {
  current: string | undefined;
  value: 'dark' | 'light' | 'system';
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) {
  const active = current === value;
  return (
    <Button
      type="button"
      variant={active ? 'default' : 'outline'}
      aria-pressed={active}
      onClick={onClick}
      className="min-h-tap min-w-0 flex-col gap-1 px-2"
    >
      {icon}
      <span>{label}</span>
    </Button>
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
