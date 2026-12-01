import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { genreCoverColors } from '../lib/cover';
import { materialTypeLabel } from '../lib/labels';

export type CoverArtSize = 'small' | 'medium' | 'large';

export type CoverArtProps = {
  title: string;
  genre?: string | null;
  materialType?: string;
  seed?: string;
  size?: CoverArtSize;
  className?: string;
};

export function CoverArt({
  title,
  genre,
  materialType,
  seed,
  size = 'medium',
  className,
}: CoverArtProps) {
  const { t } = useTranslation();
  const { accentVar, wash } = genreCoverColors(genre, seed ?? title);
  const typeLabel = materialType ? materialTypeLabel(t, materialType) : null;
  const classes = ['cover-art', `cover-art--${size}`, className].filter(Boolean).join(' ');

  return (
    <div
      className={classes}
      style={
        {
          '--cover-accent': `var(${accentVar})`,
          '--cover-wash': wash,
        } as CSSProperties
      }
      data-genre={genre ?? undefined}
      aria-hidden={title ? undefined : true}
    >
      {typeLabel ? <span className="cover-art-type">{typeLabel}</span> : null}
      <span className="cover-art-title">{title}</span>
    </div>
  );
}

