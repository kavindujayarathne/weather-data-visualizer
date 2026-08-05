/* Sinhala toponyms for the location labels we publish.
   Labels that are not a single place (e.g. "Mixed sites") are intentionally
   absent: the UI shows no Sinhala rather than a translated non-name. */
const SINHALA_TOPONYMS: Record<string, string> = {
  "Nuwara Eliya": "නුවර එළිය",
  Colombo: "කොළඹ",
  Kadawatha: "කඩවත",
  Galle: "ගාල්ල",
  Kandy: "මහනුවර",
  Jaffna: "යාපනය",
};

export function sinhalaName(label: string | null | undefined): string | null {
  if (!label) return null;
  return SINHALA_TOPONYMS[label.trim()] ?? null;
}
