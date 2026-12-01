// The university named in an academic record is separate from the platform's
// configured issuer (university_id / SD-JWT iss). Never take this from a
// client-supplied credential payload when a reviewed request has a reference.
export function referencedUniversity(referenceJson: unknown): string | null {
  if (typeof referenceJson !== 'string') return null;
  try {
    const reference = JSON.parse(referenceJson);
    const institution = reference?.institution;
    if (reference?.version !== 1 || !institution || typeof institution.code !== 'string') return null;
    const name = typeof institution.alias === 'string' && institution.alias.trim()
      ? institution.alias : institution.name;
    return typeof name === 'string' && name.trim() ? name.trim() : null;
  } catch { return null; }
}

export function academicUniversity(referenceJson: unknown, confirmedName: unknown): string | null {
  const name = referencedUniversity(referenceJson)
    || (typeof confirmedName === 'string' ? confirmedName.trim() : '');
  if (!name || name.length > 300 || /[\u0000-\u001f]/.test(name)
    || /\b(?:demo|test|fictional|northbridge)\b/i.test(name)) return null;
  return name;
}
