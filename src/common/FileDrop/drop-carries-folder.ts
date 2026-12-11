/**
 * The drop hands over at least one folder (a directory entry, `webkitGetAsEntry`), not only files. Ask it inside the
 * drop handler: the drop's items are gone once the handler returned.
 */
export const dropCarriesFolder = (dataTransfer: DataTransfer | null | undefined): boolean =>
  Array.from(dataTransfer?.items ?? []).some(
    (item) =>
      item.kind === 'file' &&
      typeof item.webkitGetAsEntry === 'function' &&
      item.webkitGetAsEntry()?.isDirectory === true,
  );
