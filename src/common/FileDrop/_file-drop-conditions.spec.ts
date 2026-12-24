import { snackbarService } from '@vanguard/SnackbarRoot';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  buildAcceptedFilesSentence,
  FileDropConditions,
  findFileRejectionReason,
  formatMaxFileSizeMegabytes,
  openRejectedFilesSnackbar,
  splitFilesByConditions,
} from './file-drop-conditions';

const TWO_MEGABYTES = 2 * 1024 * 1024;

const CHAT_FILE_CONDITIONS: FileDropConditions = {
  acceptedContentTypes: ['image/jpeg', 'image/png'],
  acceptedFileTypesLabel: 'JPG, PNG',
  maxFileSizeBytes: TWO_MEGABYTES,
};

const buildFile = (fileName: string, contentType: string, sizeBytes = 5) =>
  new File([new Uint8Array(sizeBytes)], fileName, { type: contentType });

describe('findFileRejectionReason', () => {
  it('takes a file of an accepted type within the size limit', () => {
    expect(findFileRejectionReason(buildFile('shop.png', 'image/png'), CHAT_FILE_CONDITIONS)).toBeNull();
  });

  it('names the type before the size', () => {
    expect(
      findFileRejectionReason(buildFile('menu.pdf', 'application/pdf', TWO_MEGABYTES + 1), CHAT_FILE_CONDITIONS),
    ).toBe('unsupportedType');
    expect(findFileRejectionReason(buildFile('huge.jpg', 'image/jpeg', TWO_MEGABYTES + 1), CHAT_FILE_CONDITIONS)).toBe(
      'tooLarge',
    );
  });

  it('matches a type family and has no size limit without one', () => {
    const imageConditions: FileDropConditions = { acceptedContentTypes: ['image/*'], acceptedFileTypesLabel: 'images' };
    expect(
      findFileRejectionReason(buildFile('shop.webp', 'image/webp', TWO_MEGABYTES * 10), imageConditions),
    ).toBeNull();
    expect(findFileRejectionReason(buildFile('clip.mp4', 'video/mp4'), imageConditions)).toBe('unsupportedType');
  });
});

describe('splitFilesByConditions', () => {
  it('keeps the order of the taken files and the reason of the others', () => {
    const shop = buildFile('shop.png', 'image/png');
    const menu = buildFile('menu.pdf', 'application/pdf');
    const team = buildFile('team.jpg', 'image/jpeg');

    expect(splitFilesByConditions([shop, menu, team], CHAT_FILE_CONDITIONS)).toEqual({
      acceptedFiles: [shop, team],
      rejectedFiles: [{ file: menu, reason: 'unsupportedType' }],
    });
  });
});

describe('formatMaxFileSizeMegabytes', () => {
  it('reads whole and fractional limits', () => {
    expect(formatMaxFileSizeMegabytes(TWO_MEGABYTES)).toBe(2);
    expect(formatMaxFileSizeMegabytes(1.5 * 1024 * 1024)).toBe(1.5);
  });
});

describe('openRejectedFilesSnackbar', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens one short toast with the count and what the target takes', () => {
    // The plural lives on the key's `_other` export entry; the test env has no TranslationsData.
    (window as any).TranslationsData = {
      "%count% file wasn't added.": "%count% file wasn't added.",
      "%count% file wasn't added._other": "%count% files weren't added.",
    };
    onTestFinished(() => {
      delete (window as any).TranslationsData;
    });
    const openErrorSnackbar = vi.spyOn(snackbarService, 'openErrorSnackbar').mockImplementation(() => {});

    openRejectedFilesSnackbar(
      [
        { file: buildFile('IMG_2231.HEIC', 'image/heic'), reason: 'unsupportedType' },
        { file: buildFile('scan.png', 'image/png'), reason: 'tooLarge' },
      ],
      CHAT_FILE_CONDITIONS,
    );

    expect(openErrorSnackbar).toHaveBeenCalledTimes(1);
    expect(openErrorSnackbar).toHaveBeenCalledWith("2 files weren't added. Only JPG, PNG up to 2 MB are supported.");
  });

  it('reads an English plural exported only as the `_other` entry', () => {
    (window as any).TranslationsData = {
      "%count% file wasn't added._other": "%count% files weren't added.",
    };
    onTestFinished(() => {
      delete (window as any).TranslationsData;
    });
    const openErrorSnackbar = vi.spyOn(snackbarService, 'openErrorSnackbar').mockImplementation(() => {});

    openRejectedFilesSnackbar(
      [
        { file: buildFile('IMG_2231.HEIC', 'image/heic'), reason: 'unsupportedType' },
        { file: buildFile('scan.png', 'image/png'), reason: 'tooLarge' },
      ],
      CHAT_FILE_CONDITIONS,
    );

    expect(openErrorSnackbar).toHaveBeenCalledWith("2 files weren't added. Only JPG, PNG up to 2 MB are supported.");
  });

  it('leaves the size out for a target without a limit', () => {
    const openErrorSnackbar = vi.spyOn(snackbarService, 'openErrorSnackbar').mockImplementation(() => {});

    openRejectedFilesSnackbar([{ file: buildFile('menu.pdf', 'application/pdf'), reason: 'unsupportedType' }], {
      acceptedContentTypes: ['image/*'],
      acceptedFileTypesLabel: 'images',
    });

    expect(openErrorSnackbar).toHaveBeenCalledWith("1 file wasn't added. Only images are supported.");
  });

  it('opens nothing when every file was taken', () => {
    const openErrorSnackbar = vi.spyOn(snackbarService, 'openErrorSnackbar').mockImplementation(() => {});

    openRejectedFilesSnackbar([], CHAT_FILE_CONDITIONS);

    expect(openErrorSnackbar).not.toHaveBeenCalled();
  });
});

describe('host writing style in the file drop texts', () => {
  const hostWindow = window as unknown as {
    TranslationsData?: Record<string, string>;
    translationsWritingStyle?: 'personal' | 'impersonal';
  };
  const setHost = (writingStyle: 'personal' | 'impersonal') => {
    hostWindow.TranslationsData = {
      images: 'images (personal)',
      images_impersonal: 'images (impersonal)',
      'Only %acceptedFileTypes% are supported.': 'Only %acceptedFileTypes% - personal.',
      'Only %acceptedFileTypes% are supported._impersonal': 'Only %acceptedFileTypes% - impersonal.',
      'Only %acceptedFileTypes% up to %maxFileSizeMegabytes% MB are supported.':
        'Only %acceptedFileTypes% up to %maxFileSizeMegabytes% MB - personal.',
      'Only %acceptedFileTypes% up to %maxFileSizeMegabytes% MB are supported._impersonal':
        'Only %acceptedFileTypes% up to %maxFileSizeMegabytes% MB - impersonal.',
      "%count% file wasn't added.": '%count% file - personal.',
      "%count% file wasn't added._other": '%count% files - personal.',
      "%count% file wasn't added._other_impersonal": '%count% files - impersonal.',
    };
    hostWindow.translationsWritingStyle = writingStyle;
  };

  afterEach(() => {
    delete hostWindow.TranslationsData;
    delete hostWindow.translationsWritingStyle;
    vi.restoreAllMocks();
  });

  it.each(['impersonal', 'personal'] as const)('uses the %s wording of the accepted files sentence', (writingStyle) => {
    setHost(writingStyle);

    expect(buildAcceptedFilesSentence({ acceptedContentTypes: ['image/*'], acceptedFileTypesLabel: 'images' })).toBe(
      `Only images (${writingStyle}) - ${writingStyle}.`,
    );
  });

  it.each(['impersonal', 'personal'] as const)(
    'uses the %s wording of the sentence with a size limit',
    (writingStyle) => {
      setHost(writingStyle);

      expect(buildAcceptedFilesSentence({ ...CHAT_FILE_CONDITIONS, acceptedFileTypesLabel: 'images' })).toBe(
        `Only images (${writingStyle}) up to 2 MB - ${writingStyle}.`,
      );
    },
  );

  it.each(['impersonal', 'personal'] as const)('uses the %s wording of the rejected files snackbar', (writingStyle) => {
    setHost(writingStyle);
    const openErrorSnackbar = vi.spyOn(snackbarService, 'openErrorSnackbar').mockImplementation(() => {});

    openRejectedFilesSnackbar(
      [
        { file: buildFile('IMG_2231.HEIC', 'image/heic'), reason: 'unsupportedType' },
        { file: buildFile('scan.png', 'image/png'), reason: 'tooLarge' },
      ],
      { acceptedContentTypes: ['image/*'], acceptedFileTypesLabel: 'images' },
    );

    expect(openErrorSnackbar).toHaveBeenCalledWith(
      `2 files - ${writingStyle}. Only images (${writingStyle}) - ${writingStyle}.`,
    );
  });
});
