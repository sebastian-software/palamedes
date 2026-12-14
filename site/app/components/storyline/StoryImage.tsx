import type { ImgHTMLAttributes } from "ardo/react";

type StoryImageProps = ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string };

const avif = (value: string) => value.replace(/\.jpg\b/gu, ".avif");

/**
 * A photograph of the home page: the JPEG the draft uses, with an AVIF of the same crops
 * and widths in front of it (see `scripts/storyline-images.mjs`). The picture element takes
 * no box of its own, so the draft's rules on the image still apply.
 */
export function StoryImage({ src, srcSet, sizes, alt, ...rest }: StoryImageProps) {
  return (
    <picture style={{ display: "contents" }}>
      <source type="image/avif" srcSet={avif(srcSet ?? src)} sizes={sizes} />
      <img src={src} srcSet={srcSet} sizes={sizes} alt={alt} {...rest} />
    </picture>
  );
}
