const bases: Record<string, string> = {
  instagram: 'https://instagram.com/',
  snapchat: 'https://snapchat.com/add/',
  tiktok: 'https://tiktok.com/@',
  github: 'https://github.com/',
  youtube: 'https://youtube.com/@',
  linkedin: 'https://linkedin.com/in/',
  x: 'https://x.com/',
  facebook: 'https://facebook.com/',
  twitch: 'https://twitch.tv/',
  reddit: 'https://reddit.com/u/',
  telegram: 'https://t.me/',
  whatsapp: 'https://wa.me/',
  spotify: 'https://open.spotify.com/',
};

/** International numbers keep their country code. French national numbers are
 * accepted only when the caller explicitly supplies the France country choice. */
export function normalizePhone(
  value: string,
  country?: 'FR' | 'international',
) {
  const clean = value.replace(/^tel:/i, '').trim();
  if (!/^[+\d\s().-]+$/.test(clean)) return null;
  let number = clean.replace(/[\s().-]/g, '');
  if (number.startsWith('00')) number = `+${number.slice(2)}`;
  if (country === 'FR' && /^0[1-9]\d{8}$/.test(number))
    number = `+33${number.slice(1)}`;
  return /^\+[1-9]\d{6,14}$/.test(number) ? number : null;
}

export function normalizeSocialUrl(platform: string, value: string) {
  const clean = value.trim();
  if (platform === 'email')
    return clean.startsWith('mailto:') ? clean : `mailto:${clean}`;
  if (platform === 'phone')
    return `tel:${normalizePhone(clean) ?? clean.replace(/^tel:/i, '').replace(/\s/g, '')}`;
  if (platform === 'whatsapp')
    return /^https?:\/\//i.test(clean)
      ? clean
      : `https://wa.me/${(normalizePhone(clean) ?? clean).replace(/\D/g, '')}`;
  if (/^https?:\/\//i.test(clean)) return clean;
  return `${bases[platform] ?? 'https://'}${clean.replace(/^@/, '')}`;
}

export function contactInputError(
  platform: string,
  value: string,
): string | null {
  const clean = value.trim();
  if (!clean) return 'Ajoutez votre identifiant ou un lien.';
  if (
    ['phone', 'whatsapp', 'email', 'website', 'custom'].includes(platform) ||
    /^https?:\/\//i.test(clean)
  )
    return null;
  if (platform === 'discord')
    return 'Collez un lien discord.com ou discord.gg.';
  if (platform === 'spotify') return 'Collez le lien complet depuis Spotify.';
  const handle = clean.replace(/^@/, '');
  const pattern =
    platform === 'instagram' ? /^[a-zA-Z0-9._]{1,30}$/ : /^[\p{L}\p{N}._-]+$/u;
  return pattern.test(handle)
    ? null
    : 'Vérifiez votre identifiant, sans espace, ou collez le lien complet du profil.';
}

/** Validation of the destination, shared by editing, public rendering and export. */
export function contactUrlError(
  platform: string,
  value: string,
): string | null {
  try {
    const url = new URL(value);
    if (platform === 'email')
      return url.protocol === 'mailto:' &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url.pathname)
        ? null
        : 'Entrez une adresse e-mail valide.';
    if (platform === 'phone')
      return url.protocol === 'tel:' && normalizePhone(url.pathname)
        ? null
        : 'Ajoutez l’indicatif du pays, par exemple +33 6 12 34 56 78.';
    if (
      !['https:', 'http:'].includes(url.protocol) ||
      !url.hostname.includes('.') ||
      url.username ||
      url.password
    )
      return 'Entrez un lien complet, par exemple https://…';
    if (platform === 'whatsapp')
      return /^(www\.)?(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)$/.test(
        url.hostname,
      ) &&
        (url.hostname.endsWith('wa.me')
          ? /^[1-9]\d{6,14}$/.test(url.pathname.slice(1))
          : normalizePhone(`+${url.searchParams.get('phone') ?? ''}`))
        ? null
        : 'Utilisez un numéro avec son indicatif ou un lien WhatsApp valide.';
    if (
      !['website', 'custom'].includes(platform) &&
      !url.pathname.replace(/\//g, '').replace(/^@/, '').trim()
    )
      return 'Ajoutez votre identifiant ou le lien de votre profil.';
    if (['website', 'custom'].includes(platform)) return null;
    const hosts: Record<string, string[]> = {
      instagram: ['instagram.com'],
      snapchat: ['snapchat.com'],
      tiktok: ['tiktok.com'],
      github: ['github.com'],
      youtube: ['youtube.com', 'youtu.be'],
      linkedin: ['linkedin.com'],
      x: ['x.com', 'twitter.com'],
      facebook: ['facebook.com', 'fb.com'],
      twitch: ['twitch.tv'],
      reddit: ['reddit.com'],
      telegram: ['t.me', 'telegram.me'],
      spotify: ['open.spotify.com'],
      discord: ['discord.com', 'discord.gg'],
    };
    return hosts[platform]?.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
    )
      ? null
      : 'Ce lien ne correspond pas à la plateforme choisie.';
  } catch {
    return 'Entrez un lien ou un identifiant valide.';
  }
}
export function isSafePublicUrl(platform: string, value: string) {
  return contactUrlError(platform, value) === null;
}

export const platformLabels: Record<string, string> = {
  instagram: 'Instagram',
  snapchat: 'Snapchat',
  tiktok: 'TikTok',
  discord: 'Discord',
  github: 'GitHub',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  facebook: 'Facebook',
  twitch: 'Twitch',
  reddit: 'Reddit',
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  spotify: 'Spotify',
  email: 'Email',
  phone: 'Téléphone',
  website: 'Site web',
  custom: 'Lien',
};
