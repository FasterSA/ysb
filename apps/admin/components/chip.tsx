/** Small neutral label used in admin lists. */
export function Chip({ children }: { children: React.ReactNode }) {
  return <span className="rounded-md bg-ink-100 px-2 py-0.5 text-xs text-ink-700">{children}</span>;
}
