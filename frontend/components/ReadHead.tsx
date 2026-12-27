import { NAME, SITE } from '@/lib/site';
import { Facts } from './Facts';

/** The top of a page to read. It also tells search engines where the page sits in the site. */
export function ReadHead({ path, title, children }: { path: string; title: string; children: React.ReactNode }) {
  const steps = [{ name: NAME, item: `${SITE}/` }, { name: title, item: SITE + path }];
  return (
    <div className="read-head">
      <Facts data={{ '@type': 'BreadcrumbList', itemListElement: steps.map((step, i) => ({ '@type': 'ListItem', position: i + 1, ...step })) }} />
      <h1>{title}</h1>
      <p>{children}</p>
    </div>
  );
}
