import React from 'react';
import { classNames } from '@helpers/classNames';
import { dFlexColumn, gap1, mb2 } from '@globalStyles';
import { Gallery, type GalleryChange, type MediaItemFile } from '@vanguard/Gallery/Gallery/Gallery';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface EditGalleryProps {
  onChange?: GalleryChange;
  photos: MediaItemFile[];
}

export const EditGallery = (props: EditGalleryProps) => {
  const { photos, onChange } = props;

  return (
    <>
      <div className={classNames(dFlexColumn, mb2, gap1)}>
        <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold}>
          Photo gallery
        </Text>

        <Text>
          You can upload multiple images at once. Some directories may allow more photos than others, and so it is
          important that you prioritize your images when uploading to ensure the most favored appears most often.
        </Text>

        <div>
          <Text
            display={'inline'}
            type={TextTypes.textCaption}
            replacements={{
              max_photos_nr: 30,
            }}
          >
            You can add up to %max_photos_nr% images.
          </Text>
          &nbsp;
          <Text
            display={'inline'}
            type={TextTypes.textCaption}
            replacements={{
              min_height: '720px',
              max_height: '3000px',
              min_width: '720px',
              max_width: '3000px',
            }}
          >
            {
              'Images must have a minimum size of %min_height% tall by %min_width% wide and a maximum size of %max_height% tall by %max_width% wide, and must be a PNG or JPG file format.'
            }
          </Text>
        </div>

        <Text type={TextTypes.textCaption} className={mb2}>
          File size must be between 10kb and 5MB.
        </Text>
      </div>

      <div className={classNames(dFlexColumn, mb2)}>
        <Gallery mediaItems={photos} onChange={onChange} editMode={true} />
      </div>
    </>
  );
};
