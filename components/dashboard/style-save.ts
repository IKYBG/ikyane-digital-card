import { createClient } from '@/lib/supabase/client';
import { appearanceSchema } from '@/lib/qard/validation';
import type { Appearance } from '@/types/database';

// Limit the write to the controls in Style. Visibility belongs to the editor.
const styleFields = appearanceSchema.pick({
  ornament: true,
  theme: true,
  text_color: true,
  accent_color: true,
  button_style: true,
  font_family: true,
  avatar_shape: true,
  card_radius: true,
  card_opacity: true,
  card_blur: true,
});

type Snapshot = {
  appearance: Appearance;
  status: 'idle' | 'pending' | 'saving' | 'saved' | 'error';
};

// A selection survives leaving Style, including while a previous update is in flight.
const pending = new Map<string, StyleSave>();
export function styleSave(
  profileId: string,
  initial: Appearance,
  refresh: () => void,
) {
  return pending.get(profileId) ?? new StyleSave(profileId, initial, refresh);
}

class StyleSave {
  private snapshot: Snapshot;
  private saved: Appearance;
  private listeners = new Set<() => void>();
  private timer?: ReturnType<typeof setTimeout>;
  private writing = false;

  constructor(
    private profileId: string,
    initial: Appearance,
    private refresh: () => void,
  ) {
    this.saved = initial;
    this.snapshot = { appearance: initial, status: 'idle' };
  }

  read = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  private publish(appearance: Appearance, status: Snapshot['status']) {
    this.snapshot = { appearance, status };
    this.listeners.forEach((listener) => listener());
  }

  choose(next: Appearance) {
    pending.set(this.profileId, this);
    clearTimeout(this.timer);
    this.publish(next, 'pending');
    // Keep fast browsing local. Only the last selection needs a round trip.
    this.timer = setTimeout(this.flush, 230);
  }

  discard = () => {
    if (this.snapshot.status !== 'error') return;
    pending.delete(this.profileId);
    this.publish(this.saved, 'idle');
    this.refresh();
  };

  flush = async () => {
    if (this.writing || pending.get(this.profileId) !== this) return;
    clearTimeout(this.timer);
    const next = this.snapshot.appearance;
    this.writing = true;
    this.publish(next, 'saving');
    try {
      const payload = styleFields.parse(next);
      const { data, error } = await createClient()
        .from('qard_appearance')
        .update(payload)
        .eq('id', next.id)
        .eq('profile_id', this.profileId)
        .select()
        .single();
      if (error || !data) throw new Error('Style non enregistré');
      this.saved = { ...next, ...data };
      if (next !== this.snapshot.appearance) return;
      pending.delete(this.profileId);
      this.publish(this.saved, 'saved');
      this.refresh();
    } catch {
      if (next === this.snapshot.appearance) this.publish(next, 'error');
    } finally {
      this.writing = false;
      if (
        next !== this.snapshot.appearance &&
        this.snapshot.status === 'pending'
      )
        void this.flush();
    }
  };
}
