'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Check, Copy, MoreHorizontal, Pause, Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import type { Exercise, Program, ProgramExercise, Workout } from '@/lib/prisma-client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PageTitle } from '@/components/shared/headings';
import { ProgramEditDialog } from '@/components/programs/program-edit-dialog';
import { copyName } from '@/lib/programs/copy';
import { ProgramDeleteDialog } from '@/components/programs/program-delete-dialog';
import { WorkoutCard } from '@/components/programs/workout-card';
import { WorkoutFormDialog } from '@/components/programs/workout-form-dialog';
import { useTrainingName } from '@/components/shared/use-training-name';
import { hasDefaultGeneratedName, programDisplayName } from '@/lib/generated-sessions';

type ProgramExerciseWithExercise = ProgramExercise & { exercise: Exercise };
type WorkoutWithExercises = Workout & { exercises: ProgramExerciseWithExercise[] };
export type ProgramFull = Program & { workouts: WorkoutWithExercises[] };

interface Props {
  program: ProgramFull;
  catalog: Exercise[];
}

export function ProgramDetailView({ program, catalog }: Props) {
  const t = useTranslations('programs');
  const headings = useTranslations('headings');
  const common = useTranslations('common');
  const trainingName = useTrainingName();
  // The generated sessions program shows under its translated label while it
  // keeps its default name (issue #611); a copy is an ordinary program, named
  // from that label.
  const displayName = programDisplayName(program, common('generatedSessionsProgram'), trainingName);
  const copySource = hasDefaultGeneratedName(program)
    ? common('generatedSessionsProgram')
    : program.name;
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [addWorkoutOpen, setAddWorkoutOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [activating, setActivating] = useState(false);
  const [duplicating, setDuplicating] = useState(false);

  // Duplicate (issue #394): an independent deep copy, created inactive; the
  // trainee lands on the copy to rename or adjust it.
  async function duplicate() {
    setDuplicating(true);
    try {
      const res = await fetch(`/api/programs/${program.id}/duplicate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: copyName(copySource, t('copySuffix')) }),
      }).catch(() => null);
      if (!res?.ok) {
        toast.error(t('duplicateError'));
        return;
      }
      const copy = (await res.json()) as { id: string };
      toast.success(t('duplicated'));
      router.push(`/programs/${copy.id}`);
    } finally {
      setDuplicating(false);
    }
  }

  async function toggleActive() {
    setActivating(true);
    try {
      const res = await fetch(`/api/programs/${program.id}/activate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !program.isActive }),
      });
      if (!res.ok) {
        toast.error(t('saveError'));
        return;
      }
      toast.success(program.isActive ? t('deactivated') : t('activated'));
      router.refresh();
    } finally {
      setActivating(false);
    }
  }

  return (
    <>
      <PageTitle title={displayName} back={{ href: '/programs', label: common('actions.back') }}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={headings('more')} className="-mr-3">
              <MoreHorizontal aria-hidden />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => setEditOpen(true)}>
              <Pencil className="mr-2 size-4" />
              {common('actions.edit')}
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={`/programs/${program.id}/print`}>
                <Printer className="mr-2 size-4" />
                {t('print.action')}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={duplicate} disabled={duplicating}>
              <Copy className="mr-2 size-4" />
              {t('duplicate')}
            </DropdownMenuItem>
            {program.isActive && (
              <DropdownMenuItem onSelect={toggleActive} disabled={activating}>
                <Pause className="mr-2 size-4" />
                {t('deactivate')}
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() => setDeleteOpen(true)}
            >
              <Trash2 className="mr-2 size-4" />
              {common('actions.delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </PageTitle>

      {program.isActive ? (
        <Badge variant="secondary" className="-mt-4 self-start">
          {t('active')}
        </Badge>
      ) : (
        <Button
          onClick={toggleActive}
          disabled={activating}
          className="-mt-4 min-h-tap text-lg font-semibold"
        >
          <Check aria-hidden />
          {t('activate')}
        </Button>
      )}

      <div className="panel flex flex-col divide-y divide-border">
        {program.workouts.map((w) => (
          <div key={w.id} className="py-5">
            <WorkoutCard
              workout={w}
              catalog={catalog}
              defaultOpen={program.workouts.length === 1 || w.exercises.length === 0}
            />
          </div>
        ))}
      </div>

      <Button
        variant="secondary"
        onClick={() => setAddWorkoutOpen(true)}
        className="min-h-tap text-base"
      >
        <Plus aria-hidden />
        {headings('workout')}
      </Button>

      <ProgramDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        programId={program.id}
        programName={displayName}
      />
      <ProgramEditDialog open={editOpen} onOpenChange={setEditOpen} program={program} />
      <WorkoutFormDialog
        open={addWorkoutOpen}
        onOpenChange={setAddWorkoutOpen}
        mode="create"
        programId={program.id}
      />
    </>
  );
}
