import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';

export function KeyMissing({ provider, variable }: { provider: string; variable: string }) {
  const t = useTranslations('coach');
  return (
    <div className="flex items-start gap-3" role="status">
      <AlertTriangle className="size-6 shrink-0 text-amber-600" aria-hidden />
      <div>
        <p className="font-medium">{t('client.keyMissing', { provider })}</p>
        <code className="text-sm text-muted-foreground">{variable}</code>
      </div>
    </div>
  );
}
