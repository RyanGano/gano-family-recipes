import { useMemo } from 'react';
import type { RecipeHost } from '../../../lib/recipeHost';
import { previewRecipe } from '../../../lib/share/api';
import { DraftCookMode } from '../../CookMode';
import { AdminGate } from './AdminGate';
import { useAdminSubmission } from './AdminReview';
import type { AdminApi } from '../../../lib/share/api';

/** /admin/<id>/cook/<n>: the draft in the real cook mode, with the photos as they'd ship. */
export function AdminCook({ id, step }: { id: string; step: number }) {
  return (
    <AdminGate title="Review" back={{ kind: 'admin-item', id }}>
      {(api) => <Cook api={api} id={id} step={step} />}
    </AdminGate>
  );
}

function Cook({ api, id, step }: { api: AdminApi; id: string; step: number }) {
  const [state] = useAdminSubmission(api, id);
  const host = useMemo<RecipeHost>(
    () => ({
      key: `admin:${id}`,
      draft: true,
      card: { kind: 'admin-item', id },
      cook: (n) => ({ kind: 'admin-cook', id, step: n }),
      back: { label: '‹ Back to the review', to: { kind: 'admin-item', id } },
    }),
    [id],
  );
  const recipe = useMemo(() => (state.kind === 'ready' ? previewRecipe(state.value) : undefined), [state]);
  if (state.kind === 'loading') return <div className="cook" />;
  if (!recipe) return <p className="share-error admin-loading">{state.kind === 'error' ? state.error.message : 'There is no draft yet.'}</p>;
  return <DraftCookMode recipe={recipe} host={host} step={step} />;
}
