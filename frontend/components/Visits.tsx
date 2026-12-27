'use client';

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';

/** A team's code lets anyone join it, so codes never leave the page. */
function hideCode(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url);
  return { ...event, url: url.origin + url.pathname.replace(/^\/room\/.+/, '/room/team') };
}

/** Counts page visits with Vercel Web Analytics, without cookies. */
export function Visits() {
  return <Analytics beforeSend={hideCode} />;
}
