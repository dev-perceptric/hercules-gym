import { requireSession } from '@/lib/auth';
import { FoodView } from '@/components/food/food-view';
import { Page } from '@/components/shared/headings';

export default async function FoodPage() {
  await requireSession();
  return (
    <Page>
      <FoodView />
    </Page>
  );
}
