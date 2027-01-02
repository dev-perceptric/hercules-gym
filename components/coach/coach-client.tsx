'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { History as HistoryIcon, Loader2, Sparkles } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { extractAdjustments, type Adjustment } from '@/lib/coach-adjustments';
import { aiErrorMessage, type AiErrorFields } from '@/lib/ai-error-message';
import type { CardioPrescription } from '@/lib/schemas/cardio-target';
import { KeyMissing } from '@/components/coach/key-missing';
import { SectionTitle } from '@/components/shared/headings';
import { CoachAdjustments } from './coach-adjustments';

interface DebriefItem {
  id: string;
  weekStart: string;
  weekEnd: string;
  response: string;
  appliedAt: string | null;
  createdAt: string;
}

export interface ProgramExerciseDefaults {
  targetRepsMin: number;
  targetRepsMax: number;
  targetSets: number;
  targetRIR: number;
  restSec: number;
  // Set on a cardio exercise (issue #558): its current cardio target, empty
  // when it has none yet. Null or absent on any other exercise.
  cardio?: CardioPrescription | null;
}

interface Props {
  initialHistory: DebriefItem[];
  hasApiKey: boolean;
  providerLabel: string;
  apiKeyEnvVar: string;
  programDefaults: Record<string, ProgramExerciseDefaults>;
}

export function CoachClient({
  initialHistory,
  hasApiKey,
  providerLabel,
  apiKeyEnvVar,
  programDefaults,
}: Props) {
  const t = useTranslations('coach');
  const headings = useTranslations('headings');
  const format = useFormatter();
  const formatDate = (iso: string) =>
    format.dateTime(new Date(iso), { day: '2-digit', month: 'long', year: 'numeric' });
  const common = useTranslations('common');
  const [history, setHistory] = useState(initialHistory);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(initialHistory[0]?.id ?? null);

  async function requestDebrief() {
    setPending(true);
    setError(null);
    try {
      const res = await fetch('/api/coach', { method: 'POST' });
      if (res.status === 429) {
        throw new Error(t('client.tooManyDebriefs'));
      }
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string } & AiErrorFields;
        // A provider failure carries a stable code: show its translation.
        throw new Error(aiErrorMessage(common, j) ?? j.error ?? `Error ${res.status}`);
      }
      const j = (await res.json()) as { id: string; response: string; createdAt: string };
      const newItem: DebriefItem = {
        id: j.id,
        weekStart: new Date().toISOString(),
        weekEnd: new Date().toISOString(),
        response: j.response,
        appliedAt: null,
        createdAt: j.createdAt,
      };
      setHistory((h) => [newItem, ...h]);
      setActiveId(newItem.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : t('client.unknownError'));
    } finally {
      setPending(false);
    }
  }

  const active = history.find((h) => h.id === activeId) ?? history[0];

  return (
    <div className="flex flex-col gap-10">
      {!hasApiKey && <KeyMissing provider={providerLabel} variable={apiKeyEnvVar} />}

      <div className="flex flex-col gap-3">
        <Button
          onClick={requestDebrief}
          disabled={pending || !hasApiKey}
          className="min-h-tap text-lg font-semibold"
        >
          {pending ? (
            <>
              <Loader2 className="size-5 animate-spin" />
              <span>{t('client.generating')}</span>
            </>
          ) : (
            <>
              <Sparkles className="size-5" />
              <span>{headings('review')}</span>
            </>
          )}
        </Button>
        {error && <p className="text-sm text-rose-600">{error}</p>}
      </div>

      {active && (
        <ActiveDebrief
          active={active}
          programDefaults={programDefaults}
          onApplied={(appliedAt) => {
            setHistory((h) =>
              h.map((item) => (item.id === active.id ? { ...item, appliedAt } : item)),
            );
          }}
        />
      )}

      {history.length > 1 && (
        <div>
          <SectionTitle icon={HistoryIcon}>{headings('history')}</SectionTitle>
          <ul className="panel mt-3 flex flex-col divide-y divide-border">
            {history.map((h) => {
              const isActive = h.id === active?.id;
              return (
                <li key={h.id}>
                  <button
                    type="button"
                    onClick={() => setActiveId(h.id)}
                    aria-current={isActive || undefined}
                    className="block w-full py-4 text-left aria-[current]:text-brand"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{formatDate(h.createdAt)}</span>
                      {h.appliedAt && (
                        <Badge variant="secondary" className="text-xs">
                          {t('client.applied')}
                        </Badge>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function ActiveDebrief({
  active,
  programDefaults,
  onApplied,
}: {
  active: DebriefItem;
  programDefaults: Record<string, ProgramExerciseDefaults>;
  onApplied: (appliedAt: string) => void;
}) {
  const t = useTranslations('coach');
  const format = useFormatter();
  const formatDate = (iso: string) =>
    format.dateTime(new Date(iso), { day: '2-digit', month: 'long', year: 'numeric' });
  const { cleaned, adjustments, parseErrors } = extractAdjustments(active.response);
  return (
    <div className="flex flex-col gap-10">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-xl font-semibold">{formatDate(active.createdAt)}</h2>
            </div>
            {active.appliedAt && (
              <Badge variant="secondary" className="shrink-0">
                {t('client.applied')}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <article className="prose max-w-none dark:prose-invert">
            <ReactMarkdown>{cleaned}</ReactMarkdown>
          </article>
          {parseErrors.length > 0 && (
            <p className="mt-3 text-xs text-amber-600">
              Adjustments block ignored: {parseErrors[0]}
            </p>
          )}
        </CardContent>
      </Card>

      {adjustments.length > 0 && (
        <CoachAdjustments
          debriefId={active.id}
          initialAdjustments={adjustments as Adjustment[]}
          programDefaults={programDefaults}
          alreadyApplied={!!active.appliedAt}
          onApplied={onApplied}
        />
      )}
    </div>
  );
}
