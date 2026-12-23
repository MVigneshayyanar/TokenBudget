import { pieces } from '@/lib/tokens';

/** Text split into coloured token pieces. */
export function Chips({ text }: { text: string }) {
  return (
    <span className="chips">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="chips-row">
        {pieces(text).map((piece, i) => (
          <span key={i} className={`chip t${(i % 5) + 1}`}>{piece}</span>
        ))}
      </span>
    </span>
  );
}
