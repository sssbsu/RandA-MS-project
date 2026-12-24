import { useState } from 'react';
import { Landmark } from 'lucide-react';

interface PlaceImageProps {
  src: string;
  alt: string;
  accentTone?: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function PlaceImage({
  src,
  alt,
  accentTone = 'from-[#1f4d3a] to-[#346951]',
  className = '',
  loading = 'lazy',
}: PlaceImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br ${accentTone} p-6 text-center text-white ${className}`}
        role="img"
        aria-label={alt}
      >
        <Landmark className="mb-2 h-8 w-8 opacity-80" strokeWidth={1.6} />
        <span className="text-sm font-semibold tracking-tight opacity-95">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
