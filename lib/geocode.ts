const NOMINATIM = 'https://nominatim.openstreetmap.org/reverse';
const USER_AGENT = 'KalagunayaObservatory/1.0 (Sri Lanka weather data platform)';
const TIMEOUT_MS = 6000;
// Nominatim allows at most one request per second.
const THROTTLE_MS = 1100;

export interface PlaceName {
  label: string | null;
  labelSi: string | null;
}

interface NominatimAddress {
  state_district?: string;
  city?: string;
  town?: string;
  village?: string;
}

// "Nuwara Eliya District" / "නුවර එලිය දිස්ත්‍රික්කය" -> "Nuwara Eliya" / "නුවර එලිය"
const DISTRICT_SUFFIX = /\s*(?:District|දිස්ත්‍රික්කය)\s*$/;

const SINHALA = /[඀-෿]/;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/* zoom=10 resolves to the administrative district. Finer zooms are unreliable
   here: at zoom 12 a point 3.5 km from Nuwara Eliya resolves to a town 7.4 km
   away, and zoom 13+ returns street and hamlet names. */
async function lookup(latitude: number, longitude: number, lang: string): Promise<string | null> {
  const url = `${NOMINATIM}?lat=${latitude}&lon=${longitude}&format=json&zoom=10&accept-language=${lang}`;
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;

    const address = ((await res.json())?.address ?? {}) as NominatimAddress;
    const place =
      address.state_district?.replace(DISTRICT_SUFFIX, '') ??
      address.city ??
      address.town ??
      address.village;

    return place?.trim() || null;
  } catch {
    return null;
  }
}

/* Resolves a coordinate to the settlement it sits in, in English and Sinhala.
   Returns nulls on any failure: the label is cosmetic and must never fail an
   upload. */
export async function reverseGeocodePlace(
  latitude: number | null | undefined,
  longitude: number | null | undefined,
): Promise<PlaceName> {
  if (latitude == null || longitude == null) return { label: null, labelSi: null };

  const label = await lookup(latitude, longitude, 'en');
  if (!label) return { label: null, labelSi: null };

  await sleep(THROTTLE_MS);
  const si = await lookup(latitude, longitude, 'si');

  // Nominatim echoes the English name when no Sinhala name is tagged.
  const labelSi = si && si !== label && SINHALA.test(si) ? si : null;

  return { label, labelSi };
}
