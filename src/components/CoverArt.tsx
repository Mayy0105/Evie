import { useEffect, useState } from 'react';
import { resolveCoverImageSrc } from '../lib/storage';
import { COVER_TONES, type CoverTone } from '../types/review';

interface CoverArtProps {
  title: string;
  creator?: string;
  categoryName?: string;
  coverUrl: string;
  coverTone: CoverTone;
  size?: 'card' | 'detail' | 'thumb';
  className?: string;
}

export function CoverArt({
  title,
  creator,
  categoryName,
  coverUrl,
  coverTone,
  size = 'card',
  className = '',
}: CoverArtProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedSrc = resolveCoverImageSrc(coverUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [coverUrl]);

  const tone = COVER_TONES.find((t) => t.id === coverTone) || COVER_TONES[0];

  if (resolvedSrc && !imgFailed) {
    return (
      <div
        className={`relative aspect-[3/4] w-full overflow-hidden bg-[#EAE9E4] ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={`Cover artwork for ${title}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  // Intentional typographic monograph bookplate cover when no image is provided
  const isThumb = size === 'thumb';

  return (
    <div
      className={`relative aspect-[3/4] w-full overflow-hidden ${tone.bg} ${tone.ink} flex flex-col justify-between ${
        isThumb ? 'p-3' : 'p-5'
      } border ${tone.border} ${className}`}
      aria-label={`Typographic cover for ${title}`}
    >
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
        aria-hidden="true"
        viewBox="0 0 300 400"
        preserveAspectRatio="none"
      >
        <rect
          x="16"
          y="16"
          width="268"
          height="368"
          fill="none"
          stroke="currentColor"
          strokeWidth="1"
        />
        <line x1="16" y1="68" x2="284" y2="68" stroke="currentColor" strokeWidth="0.75" />
        <line x1="16" y1="336" x2="284" y2="336" stroke="currentColor" strokeWidth="0.75" />
      </svg>

      <div
        className={`relative z-10 flex items-center justify-between tracking-wide opacity-75 ${
          isThumb ? 'text-[10px]' : 'text-[11px] pr-8'
        }`}
      >
        <span className="truncate">{categoryName || 'Entry'}</span>
      </div>

      <div className={`relative z-10 my-auto ${isThumb ? 'py-1.5' : 'py-3'}`}>
        <p
          className={`font-editorial font-semibold leading-tight tracking-tight break-words line-clamp-4 ${
            size === 'detail'
              ? 'text-2xl sm:text-3xl'
              : isThumb
              ? 'text-sm'
              : 'text-xl'
          }`}
        >
          {title}
        </p>
      </div>

      <div
        className={`relative z-10 flex items-center justify-between gap-2 opacity-75 ${
          isThumb ? 'pt-1 text-[10px]' : 'pt-2 text-xs'
        }`}
      >
        <p className="truncate">{creator || 'Personal Archive'}</p>
        {!isThumb && (
          <span className="font-editorial italic text-[11px] tracking-wide shrink-0">EVIE</span>
        )}
      </div>
    </div>
  );
}
