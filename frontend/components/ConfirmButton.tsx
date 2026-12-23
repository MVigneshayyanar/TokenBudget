'use client';

import { useEffect, useState } from 'react';

/** Asks for a second press instead of opening a dialog. */
export function ConfirmButton({ label, confirm, onConfirm, className = 'btn quiet small', ariaLabel }: {
  label: string;
  confirm: string;
  onConfirm: () => void;
  className?: string;
  ariaLabel?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button type="button" className={`${className}${armed ? ' armed' : ''}`} aria-label={armed ? undefined : ariaLabel}
      onClick={() => (armed ? (setArmed(false), onConfirm()) : setArmed(true))}>
      {armed ? confirm : label}
    </button>
  );
}
