/**
 * Normalize profile.is_available_for_hire from API (boolean or occasional string).
 */
export function parseIsAvailableForHire(value) {
  if (value === true || value === false) return value;
  if (typeof value === 'string') {
    const s = value.trim().toLowerCase();
    if (s === 'true' || s === '1' || s === 'yes' || s === 'on') return true;
    if (s === 'false' || s === '0' || s === 'no' || s === 'off' || s === '') return false;
  }
  if (value == null) return false;
  return Boolean(value);
}