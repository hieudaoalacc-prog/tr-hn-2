import {ChevronLeft, ChevronRight, X} from 'lucide-react';
import {useEffect, useState} from 'react';
import {resolveMediaUrl} from '../types/room';

interface LightboxProps {
  images: string[];
  initialIndex: number;
  onClose: () => void;
}

export function Lightbox({images, initialIndex, onClose}: LightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const count = images.length;
  const safeIndex = count > 0 ? ((index % count) + count) % count : 0;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight' && count > 1) {
        setIndex((prev) => (prev + 1) % count);
      } else if (e.key === 'ArrowLeft' && count > 1) {
        setIndex((prev) => (prev - 1 + count) % count);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [count, onClose]);

  if (count === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh phóng to"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4"
      onClick={onClose}
      onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchStartX === null || count <= 1) return;
        const delta = e.changedTouches[0].clientX - touchStartX;
        if (Math.abs(delta) > 48) {
          setIndex((prev) => (prev + (delta < 0 ? 1 : -1) + count) % count);
        }
        setTouchStartX(null);
      }}
    >
      <button
        type="button"
        aria-label="Đóng ảnh phóng to"
        onClick={onClose}
        className="absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors cursor-pointer"
      >
        <X className="h-6 w-6" aria-hidden="true" />
      </button>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label="Ảnh trước"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((prev) => (prev - 1 + count) % count);
            }}
            className="absolute left-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label="Ảnh sau"
            onClick={(e) => {
              e.stopPropagation();
              setIndex((prev) => (prev + 1) % count);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors cursor-pointer"
          >
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
        </>
      )}

      <img
        src={resolveMediaUrl(images[safeIndex])}
        alt={`Ảnh phòng ${safeIndex + 1} trên ${count}`}
        referrerPolicy="no-referrer"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[86vh] max-w-full rounded-md object-contain"
      />

      <div className="absolute bottom-5 left-0 right-0 text-center text-sm font-medium text-white/90 tabular-nums">
        {safeIndex + 1} / {count}
      </div>
    </div>
  );
}
