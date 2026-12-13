// Stub with today's behaviour (first match in listing order), so the spec is red for the right reason.
export const pickLicenceFile = (names) => names.find((f) => /^(licen[cs]e|copying)([.-][\w.-]+)?$/i.test(f));
