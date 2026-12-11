import styles from "./FotoPreview.module.scss";
import { classNames } from "@helpers/classNames";
import { px0 } from "@globalStyles";
import { ImgWithLoader } from '@vanguard/ImgWithLoader/ImgWithLoader';

export interface FotoPreviewMedia {
  src?: string | null;
  type?: string;
  videoDuration?: string;
}

export interface FotoPreviewProps {
  mediaItems: readonly FotoPreviewMedia[];
  platform?: "x" | "default";
  hasBorderRadius?: boolean;
}

export const FotoPreview = (props: FotoPreviewProps) => {
  const { mediaItems, platform = "default", hasBorderRadius } = props;

  const mediaItemsWithThumbnail = mediaItems.filter(
    (item): item is FotoPreviewMedia & { src: string } => Boolean(item.src),
  );

  switch (mediaItemsWithThumbnail.length) {
    case 0:
      return (
        <div className={classNames(styles.width100, px0)}>
          <div className={classNames(styles.noImage)}></div>
        </div>
      );
    case 1:
      return (
        <div className={classNames(styles.width100, px0)}>
          <ImgWithLoader
            width={"100%"}
            useBorderRadius={false}
            showMediaType={mediaItemsWithThumbnail[0].type === "video"}
            mediaType={mediaItemsWithThumbnail[0].type === "video" ? "video" : "photo"}
            additionalText={
              mediaItemsWithThumbnail[0].videoDuration
            }
            src={mediaItemsWithThumbnail[0].src}
            className={hasBorderRadius ? styles.fullBorderRadius : ""}
          />
        </div>
      );
    case 2:
      return (
        <div className={classNames(styles.fotoLayout2)}>
          <img
            className={classNames(
              hasBorderRadius ? `${styles.roundTopLeft} ${styles.roundBottomLeft} ${styles.image}` : `${styles.image}`,
            )}
            src={mediaItemsWithThumbnail[0].src}
            height={200}
            alt={"post-image"}
          />
          <img
            className={classNames(
              hasBorderRadius
                ? `${styles.roundTopRight} ${styles.roundBottomRight} ${styles.image}`
                : `${styles.image}`,
            )}
            src={mediaItemsWithThumbnail[1].src}
            height={200}
            alt={"post-image"}
          />
        </div>
      );
    case 3:
      if (platform === "x") {
        return (
          <div className={styles.xFotoLayout3}>
            <div className={classNames(styles.fotoLayoutColumn, styles.leftCol)}>
              <img
                className={classNames(
                  hasBorderRadius
                    ? `${styles.roundTopLeft} ${styles.roundBottomLeft} ${styles.image}`
                    : `${styles.image}`,
                )}
                src={mediaItemsWithThumbnail[0].src}
                alt="post-image"
              />
            </div>
            <div className={classNames(styles.fotoLayoutColumn, styles.rightCol)}>
              <img
                className={classNames(hasBorderRadius ? styles.roundTopRight : "", styles.image)}
                src={mediaItemsWithThumbnail[1].src}
                alt="post-image"
              />
              <img
                className={classNames(hasBorderRadius ? styles.roundBottomRight : "", styles.image)}
                src={mediaItemsWithThumbnail[2].src}
                alt="post-image"
              />
            </div>
          </div>
        );
      } else {
        return (
          <div className={styles.fotoLayoutColumn}>
            <img
              src={mediaItemsWithThumbnail[0].src}
              alt={"post-image"}
              className={styles.image}
            />
            <div className={classNames(styles.fotoLayout2)}>
              <img
                src={mediaItemsWithThumbnail[1].src}
                alt={"post-image"}
                className={styles.image}
              />
              <img
                src={mediaItemsWithThumbnail[2].src}
                alt={"post-image"}
                className={styles.image}
              />
            </div>
          </div>
        );
      }

    default:
      if (platform === "x") {
        return (
          <div className={styles.xFotoLayout4}>
            <div className={styles.fotoLayoutColumn}>
              <img
                className={classNames(hasBorderRadius ? styles.roundTopLeft : "", styles.image)}
                src={mediaItemsWithThumbnail[0].src}
                alt="post-image"
              />
              <img
                className={classNames(hasBorderRadius ? styles.roundBottomLeft : "", styles.image)}
                src={mediaItemsWithThumbnail[1].src}
                alt="post-image"
              />
            </div>
            <div className={styles.fotoLayoutColumn}>
              <img
                className={classNames(hasBorderRadius ? styles.roundTopRight : "", styles.image)}
                src={mediaItemsWithThumbnail[2].src}
                alt="post-image"
              />
              <img
                className={classNames(hasBorderRadius ? styles.roundBottomRight : "", styles.image)}
                src={mediaItemsWithThumbnail[3].src}
                alt="post-image"
              />
            </div>
          </div>
        );
      } else {
        return (
          <div className={styles.fotoLayoutColumn}>
            <img
              src={mediaItemsWithThumbnail[0].src}
              alt={"post-image"}
              className={styles.image}
            />
            <div className={classNames(styles.fotoLayout3)}>
              <img
                src={mediaItemsWithThumbnail[1].src}
                alt={"post-image"}
                className={styles.image}
              />
              <img
                src={mediaItemsWithThumbnail[2].src}
                alt={"post-image"}
                className={styles.image}
              />
              <img
                src={mediaItemsWithThumbnail[3].src}
                alt={"post-image"}
                className={styles.image}
              />
            </div>
          </div>
        );
      }
  }
};
