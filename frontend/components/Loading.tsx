/** Token blocks lighting up in turn. The label is read aloud, and shown when motion is turned off. */
export function Loading({ label }: { label?: string }) {
  return (
    <>
      <div className="writing" aria-hidden="true">
        {[3, 2, 4, 2, 3].map((width, i) => <span key={i} className={`chip t${i + 1}`} style={{ width: `${width * 1.1}rem`, animationDelay: `${i * 130}ms` }} />)}
      </div>
      {label && <p className="lede motion-label">{label}</p>}
    </>
  );
}
