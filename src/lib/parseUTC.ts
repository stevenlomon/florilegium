// Root of all date issues: timestamps from json_build_object arrive as strings without timezone 
// info (e.g. "2026-12-02 23:30:00"). Without the Z suffix, new Date() treats them as local time, 
// which shifts the date by the user's UTC offset. If the string already has a timezone indicator 
// (Z, +00:00, +00), parse as-is.
export function parseUTC(dateString: string): Date {
  const s = dateString.replace(' ', 'T');
  if (/[Zz]$|[+-]\d{2}(:\d{2})?$/.test(s)) return new Date(s);
  return new Date(s + 'Z');
}
