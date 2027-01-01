import { render } from '@testing-library/react';

// Test helper: content of a closed <details> is hidden from role queries, as
// it is from a reader. This renders and opens every fold, the way a user who
// wants that section does.
export function openFolds() {
  document.querySelectorAll('details').forEach((details) => {
    details.open = true;
  });
}

export const renderOpen = ((...args: Parameters<typeof render>) => {
  const view = render(...args);
  openFolds();
  return view;
}) as typeof render;
