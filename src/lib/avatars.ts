export const PRESET_AVATAR_PREFIX = 'preset:';

export interface PresetAvatar {
  id: string;
  label: string;
  svg: string;
}

function wrapSvg(bg: string, inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${bg}${inner}</svg>`;
}

export const PRESET_AVATARS: PresetAvatar[] = [
  {
    id: 'crescent-gold',
    label: 'Crescent',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E352A"/><stop offset="100%" stop-color="#0D1913"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="60" r="34" fill="#D4AF6A" opacity="0.14"/>
       <path d="M68 28a31 31 0 1 0 22 52A25 25 0 1 1 68 28Z" fill="#E3C17B"/>
       <path d="M77 36l2.4 5.2 5.6.6-4.2 3.8 1.2 5.5-5-2.9-5 2.9 1.2-5.5-4.2-3.8 5.6-.6L77 36Z" fill="#F6E5BD"/>
       <circle cx="34" cy="36" r="2" fill="#F6E5BD" opacity="0.7"/>
       <circle cx="88" cy="70" r="1.6" fill="#F6E5BD" opacity="0.6"/>`
    ),
  },
  {
    id: 'hijab-sage',
    label: 'Noor',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#D7E2D4"/><stop offset="100%" stop-color="#A8BFA4"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="60" r="44" fill="#FFFFFF" opacity="0.22"/>
       <path d="M31 120c2-26 11-40 29-40s27 14 29 40H31Z" fill="#2F5241"/>
       <path d="M36 62c0-20 11-34 24-34s24 14 24 34c0 17-7 34-12 42-4-2-8-3-12-3s-8 1-12 3c-5-8-12-25-12-42Z" fill="#3C6852"/>
       <ellipse cx="60" cy="59" rx="15" ry="18" fill="#F4DAC4"/>
       <path d="M45 55c4-7 10-10 15-10s11 3 15 10c-2-12-8-18-15-18s-13 6-15 18Z" fill="#3C6852"/>
       <path d="M51 64c2.5 2.5 6 3.5 9 3.5s6.5-1 9-3.5" fill="none" stroke="#9C6B50" stroke-width="2" stroke-linecap="round"/>
       <circle cx="54" cy="56" r="1.8" fill="#3A2D25"/>
       <circle cx="66" cy="56" r="1.8" fill="#3A2D25"/>`
    ),
  },
  {
    id: 'kufi-emerald',
    label: 'Zayd',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#274637"/><stop offset="100%" stop-color="#162A20"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="60" r="44" fill="#D4AF6A" opacity="0.1"/>
       <path d="M28 120c3-25 14-39 32-39s29 14 32 39H28Z" fill="#EAE4D3"/>
       <rect x="53" y="70" width="14" height="14" rx="6" fill="#E4C1A3"/>
       <path d="M53 81l7 10 7-10" fill="none" stroke="#C7BA9D" stroke-width="2"/>
       <ellipse cx="60" cy="55" rx="16" ry="19" fill="#EBC9AD"/>
       <path d="M44 48c0-11 7-19 16-19s16 8 16 19H44Z" fill="#F4F0E6"/>
       <rect x="43" y="45" width="34" height="5" rx="2.5" fill="#D4AF6A"/>
       <path d="M46 60c2 10 8 15 14 15s12-5 14-15c-2 4-5 7-14 7s-12-3-14-7Z" fill="#2A241E"/>
       <circle cx="54" cy="53" r="1.8" fill="#2A241E"/>
       <circle cx="66" cy="53" r="1.8" fill="#2A241E"/>
       <path d="M54 64c2 2 4 2.5 6 2.5s4-.5 6-2.5" fill="none" stroke="#F4F0E6" stroke-width="1.6" stroke-linecap="round" opacity="0.7"/>`
    ),
  },
  {
    id: 'hijab-rose',
    label: 'Wardah',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#F2DDD9"/><stop offset="100%" stop-color="#D9B2AB"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="60" r="44" fill="#FFFFFF" opacity="0.25"/>
       <path d="M31 120c2-26 11-40 29-40s27 14 29 40H31Z" fill="#6E4644"/>
       <path d="M36 62c0-20 11-34 24-34s24 14 24 34c0 17-7 34-12 42-4-2-8-3-12-3s-8 1-12 3c-5-8-12-25-12-42Z" fill="#8C5B58"/>
       <ellipse cx="60" cy="59" rx="15" ry="18" fill="#F6DEC9"/>
       <path d="M45 55c4-7 10-10 15-10s11 3 15 10c-2-12-8-18-15-18s-13 6-15 18Z" fill="#8C5B58"/>
       <path d="M52 64c2.5 2 5.5 3 8 3s5.5-1 8-3" fill="none" stroke="#A66B60" stroke-width="2" stroke-linecap="round"/>
       <circle cx="54" cy="56" r="1.8" fill="#3A2D25"/>
       <circle cx="66" cy="56" r="1.8" fill="#3A2D25"/>
       <circle cx="49" cy="61" r="2.6" fill="#E39B96" opacity="0.5"/>
       <circle cx="71" cy="61" r="2.6" fill="#E39B96" opacity="0.5"/>`
    ),
  },
  {
    id: 'kufi-slate',
    label: 'Sami',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#33434E"/><stop offset="100%" stop-color="#1D272F"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="60" r="44" fill="#E3C17B" opacity="0.08"/>
       <path d="M28 120c3-25 14-39 32-39s29 14 32 39H28Z" fill="#2A5866"/>
       <rect x="53" y="70" width="14" height="14" rx="6" fill="#E0BC9E"/>
       <path d="M52 81l8 12 8-12" fill="none" stroke="#E3C17B" stroke-width="2"/>
       <ellipse cx="60" cy="55" rx="16" ry="19" fill="#E7C4A8"/>
       <path d="M44 48c0-11 7-19 16-19s16 8 16 19H44Z" fill="#1F2933"/>
       <rect x="43" y="45" width="34" height="5" rx="2.5" fill="#C9A258"/>
       <circle cx="54" cy="54" r="1.8" fill="#2A241E"/>
       <circle cx="66" cy="54" r="1.8" fill="#2A241E"/>
       <path d="M54 64c2.2 2 4.2 2.5 6 2.5s3.8-.5 6-2.5" fill="none" stroke="#8C624A" stroke-width="2" stroke-linecap="round"/>`
    ),
  },
  {
    id: 'hijab-navy',
    label: 'Layla',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#283556"/><stop offset="100%" stop-color="#151D33"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="60" r="44" fill="#E3C17B" opacity="0.1"/>
       <circle cx="30" cy="30" r="1.8" fill="#F6E5BD" opacity="0.8"/>
       <circle cx="92" cy="34" r="2" fill="#F6E5BD" opacity="0.7"/>
       <path d="M31 120c2-26 11-40 29-40s27 14 29 40H31Z" fill="#3B4D78"/>
       <path d="M36 62c0-20 11-34 24-34s24 14 24 34c0 17-7 34-12 42-4-2-8-3-12-3s-8 1-12 3c-5-8-12-25-12-42Z" fill="#202D4F"/>
       <path d="M40 50c6-13 13-17 20-17s14 4 20 17" fill="none" stroke="#E3C17B" stroke-width="1.8" opacity="0.8"/>
       <ellipse cx="60" cy="59" rx="15" ry="18" fill="#F2D7C0"/>
       <path d="M45 55c4-7 10-10 15-10s11 3 15 10c-2-12-8-18-15-18s-13 6-15 18Z" fill="#202D4F"/>
       <path d="M52 64c2.5 2 5.5 3 8 3s5.5-1 8-3" fill="none" stroke="#9C6B50" stroke-width="2" stroke-linecap="round"/>
       <circle cx="54" cy="56" r="1.8" fill="#3A2D25"/>
       <circle cx="66" cy="56" r="1.8" fill="#3A2D25"/>`
    ),
  },
  {
    id: 'mosque-dawn',
    label: 'Masjid',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F2D7B6"/><stop offset="60%" stop-color="#E5B98A"/><stop offset="100%" stop-color="#304E3E"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="48" r="22" fill="#FFF3DC" opacity="0.7"/>
       <rect x="25" y="54" width="8" height="44" fill="#1F362A"/>
       <path d="M25 54l4-12 4 12Z" fill="#1F362A"/>
       <rect x="87" y="54" width="8" height="44" fill="#1F362A"/>
       <path d="M87 54l4-12 4 12Z" fill="#1F362A"/>
       <path d="M35 80c0-20 11-31 25-31s25 11 25 31H35Z" fill="#1F362A"/>
       <line x1="60" y1="36" x2="60" y2="49" stroke="#1F362A" stroke-width="2.5"/>
       <circle cx="60" cy="36" r="3" fill="#D4AF6A"/>
       <rect x="20" y="78" width="80" height="42" fill="#172A20"/>
       <path d="M51 102v-11a9 9 0 0 1 18 0v11H51Z" fill="#E3C17B" opacity="0.85"/>`
    ),
  },
  {
    id: 'lantern-warm',
    label: 'Lantern',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1E273B"/><stop offset="100%" stop-color="#0F1522"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="64" r="32" fill="#F0B85A" opacity="0.18"/>
       <circle cx="60" cy="64" r="20" fill="#F0B85A" opacity="0.22"/>
       <line x1="60" y1="0" x2="60" y2="28" stroke="#D4AF6A" stroke-width="2.5"/>
       <circle cx="60" cy="29" r="4" fill="none" stroke="#D4AF6A" stroke-width="2.5"/>
       <path d="M44 46l16-14 16 14H44Z" fill="#C9A258"/>
       <rect x="44" y="46" width="32" height="36" rx="4" fill="#F8D284"/>
       <path d="M52 46v36M68 46v36M44 64h32" stroke="#1E273B" stroke-width="2.2" opacity="0.55"/>
       <path d="M41 82h38l-6 10H47l-6-10Z" fill="#C9A258"/>
       <circle cx="60" cy="64" r="6" fill="#FFF7DE"/>`
    ),
  },
  {
    id: 'quran-open',
    label: 'Al-Quran',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#294335"/><stop offset="100%" stop-color="#16261D"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="56" r="36" fill="#E3C17B" opacity="0.12"/>
       <path d="M26 96l34-26 34 26" fill="none" stroke="#B68B4C" stroke-width="5" stroke-linecap="round"/>
       <path d="M28 76l32-12 32 12-4-24-28-8-28 8-4 24Z" fill="#8C6330"/>
       <path d="M32 72c10-6 20-6 28 0V46c-8-6-18-6-28 0v26Z" fill="#F6F0E1"/>
       <path d="M88 72c-10-6-20-6-28 0V46c8-6 18-6 28 0v26Z" fill="#EAE2CE"/>
       <path d="M38 52h15M38 58h15M38 64h12M67 52h15M67 58h15M67 64h12" stroke="#5E7565" stroke-width="1.8" stroke-linecap="round" opacity="0.7"/>
       <path d="M60 22l2 5 5 .5-3.8 3.3 1.2 5L60 33l-4.4 2.8 1.2-5-3.8-3.3 5-.5 2-5Z" fill="#E3C17B"/>`
    ),
  },
  {
    id: 'olive-branch',
    label: 'Salam',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#E7EDE3"/><stop offset="100%" stop-color="#C9D8C3"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="60" r="44" fill="#FFFFFF" opacity="0.3"/>
       <path d="M34 92C44 68 62 46 86 28" fill="none" stroke="#2D523F" stroke-width="3.2" stroke-linecap="round"/>
       <ellipse cx="48" cy="64" rx="11" ry="5.5" transform="rotate(-35 48 64)" fill="#3F7056"/>
       <ellipse cx="64" cy="48" rx="11" ry="5.5" transform="rotate(-35 64 48)" fill="#4D8266"/>
       <ellipse cx="56" cy="74" rx="11" ry="5.5" transform="rotate(20 56 74)" fill="#2D523F"/>
       <ellipse cx="72" cy="56" rx="11" ry="5.5" transform="rotate(20 72 56)" fill="#3F7056"/>
       <ellipse cx="82" cy="34" rx="10" ry="5" transform="rotate(-55 82 34)" fill="#4D8266"/>
       <circle cx="46" cy="78" r="4.2" fill="#B89146"/>
       <circle cx="64" cy="62" r="4" fill="#B89146"/>`
    ),
  },
  {
    id: 'star-rub',
    label: 'Geometry',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1E4B4A"/><stop offset="100%" stop-color="#0E2A2B"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<rect x="34" y="34" width="52" height="52" rx="4" fill="none" stroke="#E3C17B" stroke-width="3.5"/>
       <rect x="34" y="34" width="52" height="52" rx="4" transform="rotate(45 60 60)" fill="none" stroke="#E3C17B" stroke-width="3.5"/>
       <circle cx="60" cy="60" r="14" fill="#E3C17B" opacity="0.22"/>
       <circle cx="60" cy="60" r="7" fill="#F2D89D"/>`
    ),
  },
  {
    id: 'kaaba-night',
    label: 'Makkah',
    svg: wrapSvg(
      `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#182032"/><stop offset="100%" stop-color="#0B101B"/></linearGradient></defs><rect width="120" height="120" fill="url(#g)"/>`,
      `<circle cx="60" cy="66" r="40" fill="#E3C17B" opacity="0.08"/>
       <circle cx="30" cy="28" r="1.6" fill="#F6E5BD" opacity="0.8"/>
       <circle cx="88" cy="24" r="2" fill="#F6E5BD" opacity="0.85"/>
       <circle cx="78" cy="36" r="1.2" fill="#F6E5BD" opacity="0.6"/>
       <polygon points="60,34 90,48 90,88 60,100 30,88 30,48" fill="#14181E" stroke="#39404A" stroke-width="1.5"/>
       <polygon points="60,34 90,48 60,60 30,48" fill="#232931"/>
       <polygon points="30,57 60,69 60,75 30,63" fill="#D4AF6A"/>
       <polygon points="60,69 90,57 90,63 60,75" fill="#B58E47"/>
       <rect x="70" y="75" width="9" height="15" transform="skewY(-22) translate(0,30)" fill="#E3C17B" opacity="0.85"/>`
    ),
  },
];

export function isPresetAvatar(path?: string | null): boolean {
  return Boolean(path && path.startsWith(PRESET_AVATAR_PREFIX));
}

export function getPresetAvatarId(path?: string | null): string | null {
  if (!path || !path.startsWith(PRESET_AVATAR_PREFIX)) return null;
  return path.slice(PRESET_AVATAR_PREFIX.length);
}

export function getPresetAvatarDataUri(pathOrId?: string | null): string | null {
  if (!pathOrId) return null;
  const id = pathOrId.startsWith(PRESET_AVATAR_PREFIX)
    ? pathOrId.slice(PRESET_AVATAR_PREFIX.length)
    : pathOrId;
  const found = PRESET_AVATARS.find((a) => a.id === id);
  if (!found) return null;
  return `data:image/svg+xml;utf8,${encodeURIComponent(found.svg)}`;
}
