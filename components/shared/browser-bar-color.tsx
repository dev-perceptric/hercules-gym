'use client';

import { useEffect } from 'react';
import { useTheme } from 'next-themes';

// Keeps the browser bar around the page the same colour as the page itself.
export function BrowserBarColor() {
  const { resolvedTheme } = useTheme();
  useEffect(() => {
    if (!resolvedTheme) return;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', resolvedTheme === 'dark' ? '#09090b' : '#ffffff');
  }, [resolvedTheme]);
  return null;
}
