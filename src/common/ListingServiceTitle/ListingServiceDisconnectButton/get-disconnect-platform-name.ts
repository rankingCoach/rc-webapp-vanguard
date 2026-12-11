/**
 * The platform a disconnect button names in its label: "Disconnect Facebook" → "Facebook". A bare "Disconnect" (X,
 * LinkedIn) or no label names none: the caller then uses the card's title, so the confirm dialog never reads
 * "Disconnect Disconnect?".
 */
export const getDisconnectPlatformNameFromButtonText = (disconnectText?: string): string | undefined => {
  const platformName = disconnectText?.replace(/^Disconnect\b/, '').trim();
  return platformName ? platformName : undefined;
};
