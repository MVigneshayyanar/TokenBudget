'use client';

import { useEffect, useState } from 'react';
import { messageOf } from '@/lib/api';
import { getProfile, saveProfile } from '@/lib/storage';
import { LIMITS, type AvatarConfig, type Profile } from '@/lib/types';
import { Avatar, COLORS, FEATURES, PRESETS, randomAvatar } from './Avatar';

const same = (a: AvatarConfig, b: AvatarConfig) => FEATURES.every((f) => a[f.key] === b[f.key]);

export function ProfileForm({ action, busyLabel, onSubmit }: {
  action: string;
  busyLabel: string;
  onSubmit: (profile: Profile) => Promise<void>;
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
    if (!profile.name) return setError('Enter a name so your team knows who you are.');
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
    <form onSubmit={submit} className="profile" noValidate>
      <div className="profile-stage">
        <Avatar avatar={avatar} size={168} />
        <button type="button" className="btn quiet small" onClick={() => setAvatar(randomAvatar())}>Surprise me</button>
      </div>

      <div className="profile-fields">
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.nameChars}
            autoComplete="nickname" aria-invalid={!!error} aria-describedby={error ? 'profile-error' : undefined} />
        </div>

        <fieldset>
          <legend>Pick a character</legend>
          <div className="options">
            {PRESETS.map((preset, i) => (
              <label key={i} className="option">
                <input type="radio" name="preset" className="sr-only" checked={same(preset, avatar)} onChange={() => setAvatar(preset)} />
                <Avatar avatar={preset} size={48} />
                <span className="sr-only">Character {i + 1}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Or change the details</legend>
          <div className="tabs">
            {FEATURES.map((f) => (
              <button key={f.key} type="button" aria-pressed={f === feature} onClick={() => setFeature(f)}>{f.label}</button>
            ))}
          </div>
          <div className="options">
            {feature.options.map((label, i) => (
              <label key={`${feature.key}-${i}`} className="option" title={label}>
                <input type="radio" name="detail" className="sr-only" checked={avatar[feature.key] === i}
                  onChange={() => setAvatar({ ...avatar, [feature.key]: i })} />
                {feature.key === 'color'
                  ? <span className="swatch" style={{ background: COLORS[i] }} />
                  : <Avatar avatar={{ ...avatar, [feature.key]: i }} size={48} />}
                <span className="sr-only">{label}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && <p id="profile-error" className="error" role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? busyLabel : action}</button>
      </div>
    </form>
  );
}
