import { hostWritingStyle, translationService } from '@services/translation.service';
import { snackbarService } from '@vanguard/SnackbarRoot';

/** The files one drop target takes: a pick, a drop on it or on the window it owns. */
export interface FileDropConditions {
  /** MIME types the target takes, exactly (`image/png`) or by family (`image/*`). */
  acceptedContentTypes: string[];
  /**
   * The accepted types as the customer reads them in the overlay's hint and in the toast: a list of formats ("JPG,
   * PNG"), or a translation key when it is a word ("images").
   */
  acceptedFileTypesLabel: string;
  /** Larger files are left out. No limit when absent. */
  maxFileSizeBytes?: number;
}

/** Why a file was left out of a pick or a drop. */
export type FileRejectionReason = 'unsupportedType' | 'tooLarge';

export interface RejectedFile {
  file: File;
  reason: FileRejectionReason;
}

const BYTES_PER_MEGABYTE = 1024 * 1024;

const isContentTypeAccepted = (contentType: string, acceptedContentTypes: string[]): boolean =>
  acceptedContentTypes.some((acceptedContentType) =>
    acceptedContentType.endsWith('/*')
      ? contentType.startsWith(acceptedContentType.slice(0, -1))
      : contentType === acceptedContentType,
  );

/** Null when the target takes the file; otherwise the first condition it fails, the type before the size. */
export const findFileRejectionReason = (file: File, conditions: FileDropConditions): FileRejectionReason | null => {
  if (!isContentTypeAccepted(file.type, conditions.acceptedContentTypes)) {
    return 'unsupportedType';
  }
  if (conditions.maxFileSizeBytes !== undefined && file.size > conditions.maxFileSizeBytes) {
    return 'tooLarge';
  }
  return null;
};

/** The files the target takes, in their order, and the ones it leaves out with the reason. */
export const splitFilesByConditions = (
  files: File[],
  conditions: FileDropConditions,
): { acceptedFiles: File[]; rejectedFiles: RejectedFile[] } => {
  const acceptedFiles: File[] = [];
  const rejectedFiles: RejectedFile[] = [];
  for (const file of files) {
    const reason = findFileRejectionReason(file, conditions);
    if (reason === null) {
      acceptedFiles.push(file);
    } else {
      rejectedFiles.push({ file, reason });
    }
  }
  return { acceptedFiles, rejectedFiles };
};

/** The size limit in MB as the customer reads it: 2, or 1.5 for a limit that is not a whole number. */
export const formatMaxFileSizeMegabytes = (maxFileSizeBytes: number): number =>
  Math.round((maxFileSizeBytes / BYTES_PER_MEGABYTE) * 10) / 10;

/** What the target takes, as one translated sentence: "Only JPG, PNG up to 2 MB are supported." */
export const buildAcceptedFilesSentence = (conditions: FileDropConditions): string => {
  const writingStyle = hostWritingStyle();
  const acceptedFileTypes = translationService.get(
    conditions.acceptedFileTypesLabel,
    undefined,
    undefined,
    writingStyle,
  ).value;
  if (conditions.maxFileSizeBytes !== undefined) {
    return translationService.get(
      'Only %acceptedFileTypes% up to %maxFileSizeMegabytes% MB are supported.',
      {
        acceptedFileTypes,
        maxFileSizeMegabytes: formatMaxFileSizeMegabytes(conditions.maxFileSizeBytes),
      },
      undefined,
      writingStyle,
    ).value;
  }
  return translationService.get(
    'Only %acceptedFileTypes% are supported.',
    { acceptedFileTypes },
    undefined,
    writingStyle,
  ).value;
};

/**
 * One short error toast for the files one pick or drop left out: how many, then what the target takes ("3 files
 * weren't added. Only JPG, PNG up to 2 MB are supported."). It names no file, so a large drop stays a two-line toast.
 * Nothing when every file was taken. Each sentence is a whole translated key; the snackbar takes the joined text as it
 * is.
 */
export const openRejectedFilesSnackbar = (rejectedFiles: RejectedFile[], conditions: FileDropConditions): void => {
  if (rejectedFiles.length === 0) {
    return;
  }
  const rejectedFileCount = rejectedFiles.length;
  const summarySentence = translationService.get(
    "%count% file wasn't added.",
    { count: rejectedFileCount },
    rejectedFileCount === 1 ? 'one' : 'other',
    hostWritingStyle(),
  ).value;
  snackbarService.openErrorSnackbar(`${summarySentence} ${buildAcceptedFilesSentence(conditions)}`);
};
