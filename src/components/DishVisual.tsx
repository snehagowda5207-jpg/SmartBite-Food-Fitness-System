import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface DishVisualProps {
  src: string;
  alt: string;
  category?: string;
  dietType?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function DishVisual({
  src,
  alt,
  category,
  className = 'w-full h-full object-cover',
  loading = 'lazy',
}: DishVisualProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const isSafeSrc =
    typeof src === 'string' &&
    src.length > 0 &&
    !src.startsWith('svg:') &&
    (src.startsWith('/') || src.startsWith('https://') || src.startsWith('http://'));

  if (!isSafeSrc || failed) {
    return (
      <div
        className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-[#F2EFE8] text-[#6B7970] px-3 text-center select-none"
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-5 h-5 opacity-60" />
        <span className="text-[11px] font-medium leading-tight line-clamp-2">
          {category || 'Photo unavailable'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
