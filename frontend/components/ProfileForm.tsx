'use client';

import { useEffect, useState } from 'react';
import { messageOf } from '@/lib/api';
import { getProfile, saveProfile } from '@/lib/storage';
import { LIMITS, type AvatarConfig, type Profile } from '@/lib/types';
import { Avatar, COLORS, FEATURES, PRESETS, randomAvatar } from './Avatar';

const same = (a: AvatarConfig, b: AvatarConfig) => FEATURES.every((f) => a[f.key] === b[f.key]);

export function ProfileForm({ action, busyLabel, note, onSubmit, field, children }: {
  action: string;
  busyLabel: string;
  note: string;
  onSubmit: (profile: Profile) => Promise<void>;
  /** One more question, shown under the name. */
  field?: React.ReactNode;
  /** Extra choices, shown above the buttons. */
  children?: React.ReactNode;
}) {
  const [name, setName] = useState('');
  const [avatar, setAvatar] = useState<AvatarConfig>(PRESETS[0]!);
  const [feature, setFeature] = useState<(typeof FEATURES)[number]>(FEATURES[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = getProfile();
    if (!saved) return;
    setName(saved.name);
    setAvatar(saved.avatar);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const profile = { name: name.trim(), avatar };
    if (!profile.name) return setError('Enter a name first.');
    setBusy(true);
    setError(null);
    try {
      saveProfile(profile);
      await onSubmit(profile);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel profile" noValidate>
      <div className="look">
        <div className="look-stage"><Avatar avatar={avatar} size={200} /></div>
        <div className={field ? 'fields two' : 'fields'}>
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input id="name" value={name} onChange={(e) => { setName(e.target.value); setError(null); }} maxLength={LIMITS.nameChars}
            autoComplete="nickname" placeholder="Your name" aria-invalid={!!error} aria-describedby="profile-note" />
        </div>
        {field}
        </div>
      </div>

      <div className="pick">
        <fieldset>
          <legend>Pick a character</legend>
          <div className="options presets">
            {PRESETS.map((preset, i) => (
              <label key={i} className="option">
                <input type="radio" name="preset" className="sr-only" checked={same(preset, avatar)} onChange={() => setAvatar(preset)} />
                <Avatar avatar={preset} />
                <span className="sr-only">Character {i + 1}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Or build your own</legend>
          <div className="tabs">
            {FEATURES.map((f) => (
              <button key={f.key} type="button" aria-pressed={f === feature} onClick={() => setFeature(f)}>{f.label}</button>
            ))}
          </div>
          {/* Always two full rows, so switching tabs never moves the page. */}
          <div className="options details" style={{ gridTemplateColumns: `repeat(${feature.options.length / 2}, minmax(0, 1fr))` }}>
            {feature.options.map((label, i) => (
              <label key={`${feature.key}-${i}`} className="option" title={label}>
                <input type="radio" name="detail" className="sr-only" checked={avatar[feature.key] === i}
                  onChange={() => setAvatar({ ...avatar, [feature.key]: i })} />
                {feature.key === 'color'
                  ? <span className="swatch" style={{ background: COLORS[i] }} />
                  : <Avatar avatar={{ ...avatar, [feature.key]: i }} />}
                <span className="sr-only">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="submit">
        {children}
        <p id="profile-note" className={error ? 'error' : 'hint'} role={error ? 'alert' : undefined}>{error ?? note}</p>
        <div className="pair">
          <button type="button" className="btn" onClick={() => setAvatar(randomAvatar())}>Surprise me</button>
          <button className="btn primary" disabled={busy}>{busy ? busyLabel : action}</button>
        </div>
      </div>
    </form>
  );
}
