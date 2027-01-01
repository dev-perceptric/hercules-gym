import { getTranslations } from 'next-intl/server';
import { requireSession } from '@/lib/auth';
import { FoodView } from '@/components/food/food-view';

export default async function FoodPage() {
  await requireSession();
  const t = await getTranslations('food');
  return (
    <main className="flex-1 px-4 py-6">
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('title')}</h1>
          <p className="text-sm text-muted-foreground">{t('subtitle')}</p>
        </div>
        <FoodView />
      </div>
    </main>
  );
}
