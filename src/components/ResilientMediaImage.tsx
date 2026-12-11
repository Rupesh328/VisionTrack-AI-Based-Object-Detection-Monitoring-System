import React, { useState, useEffect } from 'react';

interface ResilientMediaImageProps {
  src: string;
  alt: string;
  className?: string;
  imgRef?: React.RefObject<HTMLImageElement | null>;
  onDimensions?: (width: number, height: number) => void;
}

export const ResilientMediaImage: React.FC<ResilientMediaImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover block',
  imgRef,
  onDimensions,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full flex flex-col items-center justify-center gap-2 bg-surface-container-low text-on-surface-variant p-6 text-center"
      >
        <span className="material-symbols-outlined text-[32px] text-primary" aria-hidden="true">
          image_search
        </span>
        <span className="font-title text-title-md text-on-surface">Preview Frame Ready</span>
        <span className="font-body text-body-sm text-on-surface-variant max-w-md">{alt}</span>
      </div>
    );
  }

  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onLoad={(e) => {
        const img = e.currentTarget;
        if (onDimensions && img.naturalWidth > 0 && img.naturalHeight > 0) {
          onDimensions(img.naturalWidth, img.naturalHeight);
        }
      }}
      onError={() => setFailed(true)}
    />
  );
};
