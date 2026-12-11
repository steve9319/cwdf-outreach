const NRIC_OR_FIN = /\b[STFGM]\d{7}[A-Z]\b/i;

export function containsProhibitedIdentifier(value: string): boolean {
  return NRIC_OR_FIN.test(value);
}

export function findProhibitedIdentifier(values: Array<string | null | undefined>): boolean {
  return values.some((value) => Boolean(value && containsProhibitedIdentifier(value)));
}

export const PROHIBITED_IDENTIFIER_MESSAGE =
  "Do not record NRIC numbers, FIN numbers, or other national identification numbers.";
