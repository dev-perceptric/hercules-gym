'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronDown, Pencil, Plus, Search, Star } from 'lucide-react';
import { toast } from 'sonner';
import type { Exercise, MuscleGroup } from '@/lib/prisma-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { GymFilter, MuscleFilter } from '@/components/exercises/catalog-filters';
import { ExerciseFormDialog } from '@/components/exercises/exercise-form-dialog';
import { ExerciseMediaDialog } from '@/components/exercises/exercise-media-dialog';
import { useExerciseName } from '@/components/shared/use-exercise-name';
import {
  catalogMuscleGroups,
  defaultFilterGym,
  filterCatalog,
  hasActiveFilters,
  toggleMuscle,
  type CatalogFilters,
  type GymInventory,
} from '@/lib/exercise-filters';
import { cn } from '@/lib/utils';
import { Page, PageTitle } from '@/components/shared/headings';
import { equipmentTypeMessageKeys, muscleGroupMessageKeys } from '@/i18n/enum-keys';

interface ExercisesViewProps {
  exercises: Exercise[];
  // Saved gyms, reduced to what the equipment filter reads (issue #402).
  gyms?: GymInventory[];
  activeGymId?: string | null;
}

const NO_GYMS: GymInventory[] = [];

export function ExercisesView({
  exercises,
  gyms = NO_GYMS,
  activeGymId = null,
}: ExercisesViewProps) {
  const t = useTranslations('exercises');
  const headings = useTranslations('headings');
  const common = useTranslations('common');
  const exerciseName = useExerciseName();
  const locale = useLocale();
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [query, setQuery] = useState('');
  // Catalog filters (issue #402). They live for the page visit only, like the
  // search box they combine with.
  const [muscles, setMuscles] = useState<ReadonlySet<MuscleGroup>>(new Set());
  const [musclesOpen, setMusclesOpen] = useState(false);
  const [gymOnly, setGymOnly] = useState(false);
  const [gymId, setGymId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const musclesToggleRef = useRef<HTMLButtonElement>(null);
  // Stars toggled on this page before the refreshed list arrives (issue #404),
  // so a starred row moves to the favourites section at once.
  const [favoriteOverrides, setFavoriteOverrides] = useState<Record<string, boolean>>({});
  // One star request at a time across the whole list: the reorder slides
  // another row's star under the finger, so a double tap must be ignored on
  // every star, not only the one being saved, and two PATCHes never race.
  const [pendingFavorites, setPendingFavorites] = useState<ReadonlySet<string>>(new Set());
  const pendingRef = useRef(new Set<string>());
  // Starring moves the row to another section, which remounts it; focus
  // follows the exercise's star to its new place.
  const starRefs = useRef(new Map<string, HTMLButtonElement>());
  const [focusStarId, setFocusStarId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!focusStarId) return;
    starRefs.current.get(focusStarId)?.focus();
    setFocusStarId(null);
  }, [focusStarId, favoriteOverrides]);

  // Drop an override once the refreshed list agrees with it, so a later server
  // value (another tab, a backup import) is not masked for the page's life.
  useEffect(() => {
    setFavoriteOverrides((current) => {
      const stale = exercises.filter(
        (ex) =>
          ex.id in current && current[ex.id] === ex.isFavorite && !pendingRef.current.has(ex.id),
      );
      if (stale.length === 0) return current;
      const rest = { ...current };
      for (const ex of stale) delete rest[ex.id];
      return rest;
    });
  }, [exercises]);

  function setPending(id: string, pending: boolean) {
    if (pending) pendingRef.current.add(id);
    else pendingRef.current.delete(id);
    setPendingFavorites(new Set(pendingRef.current));
  }

  const withFavorites = useMemo(
    () =>
      exercises.map((ex) =>
        ex.id in favoriteOverrides ? { ...ex, isFavorite: favoriteOverrides[ex.id]! } : ex,
      ),
    [exercises, favoriteOverrides],
  );

  async function toggleFavorite(exercise: Exercise) {
    if (pendingRef.current.size > 0) return;
    const next = !exercise.isFavorite;
    const hadOverride = exercise.id in favoriteOverrides;
    const previous = favoriteOverrides[exercise.id];
    setPending(exercise.id, true);
    setFavoriteOverrides((current) => ({ ...current, [exercise.id]: next }));
    setFocusStarId(exercise.id);
    const res = await fetch(`/api/exercises/${exercise.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isFavorite: next }),
    }).catch(() => null);
    setPending(exercise.id, false);
    if (!res?.ok) {
      // Put back exactly what was shown before this tap, not the server prop,
      // which may still predate an earlier successful toggle.
      setFavoriteOverrides((current) => {
        const rest = { ...current };
        if (hadOverride) rest[exercise.id] = previous!;
        else delete rest[exercise.id];
        return rest;
      });
      // Bring focus back to the star only if the user has not moved on.
      const active = document.activeElement;
      if (!active || active === document.body || active === starRefs.current.get(exercise.id)) {
        setFocusStarId(exercise.id);
      }
      toast.error(t('favoriteError'));
      return;
    }
    router.refresh();
  }

  function rowProps(ex: Exercise) {
    return {
      exercise: ex,
      onEdit: () => setEditing(ex),
      onToggleFavorite: () => void toggleFavorite(ex),
      favoritePending: pendingFavorites.size > 0,
      starRef: (node: HTMLButtonElement | null) => {
        // React detaches the old node before attaching the moved one.
        if (node) starRefs.current.set(ex.id, node);
        else starRefs.current.delete(ex.id);
      },
    };
  }

  // The gym the equipment filter reads: the one picked here while it is still
  // saved, otherwise the active gym, otherwise the first one.
  const filterGym = useMemo(
    () => gyms.find((gym) => gym.id === gymId) ?? defaultFilterGym(gyms, activeGymId),
    [gyms, gymId, activeGymId],
  );
  const gymFilterOn = gymOnly && filterGym !== null;
  const muscleGroups = useMemo(() => catalogMuscleGroups(exercises), [exercises]);
  // A selected group can leave the catalog (its last exercise deleted or
  // re-categorized); it then stops filtering instead of emptying the list
  // with no control left to unselect it.
  const activeMuscles = useMemo(
    () => new Set(muscleGroups.filter((group) => muscles.has(group))),
    [muscleGroups, muscles],
  );
  // The selection that stopped applying is also forgotten, so it does not
  // come back on its own when the group or a gym reappears later.
  useEffect(() => {
    setMuscles((current) =>
      [...current].every((group) => muscleGroups.includes(group))
        ? current
        : new Set(muscleGroups.filter((group) => current.has(group))),
    );
  }, [muscleGroups]);
  useEffect(() => {
    if (filterGym === null) setGymOnly(false);
  }, [filterGym]);
  const filters = useMemo<CatalogFilters>(
    () => ({ query, muscles: activeMuscles, gym: gymFilterOn ? filterGym : null }),
    [activeMuscles, filterGym, gymFilterOn, query],
  );
  const filtersActive = hasActiveFilters(filters);

  // Search is a case- and accent-insensitive substring match on the exercise
  // name, folded with the active locale (lib/search-fold.ts). Search, muscles
  // and gym equipment intersect (lib/exercise-filters.ts) and only narrow the
  // already-loaded list (no API call); with nothing set, everything shows.
  const filtered = useMemo(
    () => filterCatalog(withFavorites, filters, { locale, displayName: exerciseName }),
    [exerciseName, filters, locale, withFavorites],
  );

  function clearFilters() {
    setQuery('');
    setMuscles(new Set());
    setGymOnly(false);
    // The button that was pressed is about to unmount, so focus has to land
    // somewhere. Not in the search box, which would open the keyboard on a
    // phone, unless that is where the user already is (a tap on a button
    // leaves focus in the field on some mobile browsers).
    if (document.activeElement !== searchRef.current) musclesToggleRef.current?.focus();
  }

  // Favourites are pinned in their own section at the top and not repeated in
  // their muscle group below.
  const favorites = useMemo(() => filtered.filter((ex) => ex.isFavorite), [filtered]);
  const grouped = useMemo(() => groupByMuscle(filtered.filter((ex) => !ex.isFavorite)), [filtered]);

  return (
    <Page>
      <PageTitle
        title={headings('exercises')}
        back={{ href: '/session/new', label: common('actions.back') }}
      >
        <Button onClick={() => setCreateOpen(true)}>
          <Plus aria-hidden />
          {common('actions.add')}
        </Button>
      </PageTitle>

      {exercises.length > 0 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('search')}
            aria-label={t('search')}
            className="pl-12"
          />
        </div>
      )}

      {exercises.length > 0 && (
        <section aria-label={t('filters.title')} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Button
              ref={musclesToggleRef}
              type="button"
              variant="outline"
              onClick={() => setMusclesOpen((open) => !open)}
              aria-expanded={musclesOpen}
              aria-controls="exercise-muscle-filter"
              className="min-h-11"
            >
              {t('filters.muscles', { count: activeMuscles.size })}
              <ChevronDown
                className={cn('transition-transform', musclesOpen && 'rotate-180')}
                aria-hidden
              />
            </Button>
            {/* With no result, the empty state below carries this action. */}
            {filtersActive && filtered.length > 0 && (
              <Button type="button" variant="ghost" onClick={clearFilters} className="min-h-11">
                {t('filters.clear')}
              </Button>
            )}
          </div>
          <div id="exercise-muscle-filter" hidden={!musclesOpen}>
            {musclesOpen && (
              <MuscleFilter
                groups={muscleGroups}
                selected={activeMuscles}
                onToggle={(group) => setMuscles((current) => toggleMuscle(current, group))}
              />
            )}
          </div>
          <GymFilter
            gyms={gyms}
            enabled={gymFilterOn}
            onEnabledChange={setGymOnly}
            gym={filterGym}
            onGymChange={setGymId}
          />
          {/* Announces the effect of a filter that was just toggled. */}
          <p role="status" className="sr-only">
            {filtersActive ? t('filters.resultCount', { count: filtered.length }) : ''}
          </p>
        </section>
      )}

      {exercises.length === 0 ? (
        <p className="text-lg font-medium">{t('emptyTitle')}</p>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-start gap-6">
          <p className="text-lg font-medium">{t('noMatchTitle')}</p>
          <Button type="button" variant="secondary" onClick={clearFilters}>
            {t('filters.clear')}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-12">
          {favorites.length > 0 && (
            <section className="flex flex-col gap-2" aria-labelledby="exercise-favorites-heading">
              <h2 id="exercise-favorites-heading" className="text-xl font-semibold">
                {t('favorites')}
              </h2>
              <div className="flex flex-col divide-y divide-border">
                {favorites.map((ex) => (
                  <ExerciseRow key={ex.id} {...rowProps(ex)} />
                ))}
              </div>
            </section>
          )}
          {Object.entries(grouped).map(([group, list]) => (
            <section key={group} className="flex flex-col gap-2">
              <h2 className="text-xl font-semibold">
                {t(`muscleGroups.${muscleGroupMessageKeys[group as MuscleGroup]}`)}
              </h2>
              <div className="flex flex-col divide-y divide-border">
                {list.map((ex) => (
                  <ExerciseRow key={ex.id} {...rowProps(ex)} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <ExerciseFormDialog open={createOpen} onOpenChange={setCreateOpen} mode="create" />
      <ExerciseFormDialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
        mode="edit"
        exercise={editing ?? undefined}
      />
    </Page>
  );
}

function ExerciseRow({
  exercise,
  onEdit,
  onToggleFavorite,
  favoritePending,
  starRef,
}: {
  exercise: Exercise;
  onEdit: () => void;
  onToggleFavorite: () => void;
  favoritePending: boolean;
  starRef: (node: HTMLButtonElement | null) => void;
}) {
  const t = useTranslations('exercises');
  const exerciseName = useExerciseName();
  const displayName = exerciseName(exercise.name);

  return (
    <div className="flex items-center gap-4 py-4">
      <ExerciseMediaDialog
        exerciseName={exercise.name}
        displayName={displayName}
        equipmentType={exercise.equipmentType}
        compact
      />
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 font-medium leading-snug">{displayName}</p>
        <p className="text-sm text-muted-foreground">
          {t(`equipmentTypesShort.${equipmentTypeMessageKeys[exercise.equipmentType]}`)}
        </p>
      </div>
      <div className="-mr-3 flex shrink-0 items-center">
        <Button
          variant="ghost"
          size="icon"
          ref={starRef}
          onClick={onToggleFavorite}
          // aria-disabled rather than disabled, so the star keeps focus while
          // its save is in flight; the handler ignores the tap meanwhile.
          aria-disabled={favoritePending || undefined}
          aria-pressed={exercise.isFavorite}
          aria-label={t(exercise.isFavorite ? 'unfavorite' : 'favorite', { name: displayName })}
          className="rounded-full aria-disabled:opacity-50"
        >
          <Star
            className={cn('size-5', exercise.isFavorite && 'fill-current text-amber-500')}
            aria-hidden
          />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          aria-label={t('editTitle')}
          className="rounded-full"
        >
          <Pencil aria-hidden />
        </Button>
      </div>
    </div>
  );
}

function groupByMuscle(exercises: Exercise[]): Record<string, Exercise[]> {
  const out: Record<string, Exercise[]> = {};
  for (const ex of exercises) {
    if (!out[ex.muscleGroup]) out[ex.muscleGroup] = [];
    out[ex.muscleGroup]!.push(ex);
  }
  return out;
}
