/** A padlock: closed for private, open for public. */
export function Lock({ open }: { open: boolean }) {
  return (
    <svg className="lock" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={open ? 'M7 11V7a5 5 0 0 1 9.6-2' : 'M7 11V7a5 5 0 0 1 10 0v4'} />
      <rect x="4" y="11" width="16" height="10" rx="2.5" fill="currentColor" />
    </svg>
  );
}
