import { useEffect } from 'react';

/**
 * The backdrop of the signed-in screens, drawn in code and kept simple: a field of thin gold diamonds on the
 * page's navy, lit from the top and fading to the page colour at the bottom. It sits fixed behind the page, which is made
 * transparent while this is mounted (see `html.account-backdrop` in index.css).
 */
export default function AccountBackdrop() {
  useEffect(() => {
    document.documentElement.classList.add('account-backdrop');
    return () => document.documentElement.classList.remove('account-backdrop');
  }, []);
  return (
    <div aria-hidden="true" data-account-backdrop className="pointer-events-none fixed inset-x-0 inset-y-0 -z-10 overflow-hidden bg-[var(--ui-bg)]">
      <span
        className="absolute inset-0"
        style={{
          background: [
            'repeating-linear-gradient(45deg, color-mix(in srgb, var(--ui-brand) 18%, transparent) 0 1px, transparent 1px 46px)',
            'repeating-linear-gradient(-45deg, color-mix(in srgb, var(--ui-brand) 18%, transparent) 0 1px, transparent 1px 46px)',
            'radial-gradient(100% 55% at 50% 0%, color-mix(in srgb, var(--ui-brand) 16%, transparent), transparent 72%)',
            'linear-gradient(180deg, var(--ui-surface-2) 0%, var(--ui-bg) 85%)',
          ].join(', '),
        }}
      />
    </div>
  );
}
