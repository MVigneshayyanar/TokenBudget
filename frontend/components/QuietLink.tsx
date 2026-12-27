import Link from 'next/link';

/** A link that waits for the click. By default Next.js loads every page it links to in advance, and each of those is a request on the hosting plan. */
export function QuietLink(props: React.ComponentProps<typeof Link>) {
  return <Link prefetch={false} {...props} />;
}
