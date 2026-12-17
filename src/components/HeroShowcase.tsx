import {Building2, ChevronLeft, ChevronRight, Phone} from 'lucide-react';
import {useEffect, useState} from 'react';
import {resolveMediaUrl, TEL, type Room} from '../types/room';
import {formatPhone, formatPrice} from '../utils/format';

interface HeroShowcaseProps {
  rooms: Room[];
  paused: boolean;
  onSelectRoom: (room: Room) => void;
}

export function HeroShowcase({rooms, paused, onSelectRoom}: HeroShowcaseProps) {
  const featured = rooms.filter((r) => r.ok !== false).slice(0, 6);
  const [index, setIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [imgErrorKey, setImgErrorKey] = useState<string | null>(null);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const safeIndex = featured.length > 0 ? ((index % featured.length) + featured.length) % featured.length : 0;
  const current = featured[safeIndex];

  useEffect(() => {
    if (featured.length <= 1 || paused || isHovered) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % featured.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [featured.length, paused, isHovered]);

  if (!current) {
    return (
      <section
        id="hero"
        className="border-b border-[var(--line)] bg-gradient-to-b from-[var(--stone)] to-[var(--canvas)] px-4 py-8 sm:px-8"
      >
        <div className="mx-auto grid max-w-[1200px] gap-6 lg:grid-cols-[1.35fr_1fr] items-stretch">
          <div className="flex aspect-[4/3] lg:aspect-auto lg:min-h-[420px] flex-col items-center justify-center rounded-xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center text-[var(--muted)]">
            <Building2 className="mb-3 h-10 w-10 opacity-40" aria-hidden="true" />
            <p className="text-sm">Chưa có phòng trống nổi bật</p>
          </div>
          <div className="flex flex-col justify-between rounded-xl bg-[var(--stone)] p-7 sm:p-10">
            <div>
              <p className="text-xs font-medium tracking-wider uppercase text-[var(--muted)]">
                Hà Nội
              </p>
              <h1 className="font-display mt-3 text-3xl sm:text-4xl font-medium leading-tight text-[var(--ink)] [text-wrap:balance]">
                Tìm phòng trọ ưng ý tại Hà Nội
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[var(--muted)]">
                Liên hệ trực tiếp {formatPhone(TEL)} để được tư vấn phòng phù hợp với nhu cầu và ngân sách của bạn.
              </p>
            </div>
            <div className="mt-8">
              <a
                href={`tel:${TEL}`}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-md bg-[var(--ink)] px-6 py-3 text-sm font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Gọi ngay {formatPhone(TEL)}</span>
              </a>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const coverUrl = current.imgs[0] ? resolveMediaUrl(current.imgs[0]) : '';
  const showFallback = !coverUrl || imgErrorKey === `${current.id}-${coverUrl}`;
  const highlights = [...(current.fur || []), ...(current.ut || [])].slice(0, 5);

  return (
    <section
      id="hero"
      className="border-b border-[var(--line)] bg-gradient-to-b from-[var(--stone)] to-[var(--canvas)] px-4 py-6 sm:px-8 sm:py-10"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="mx-auto grid max-w-[1200px] gap-6 lg:grid-cols-[1.35fr_1fr] items-stretch">
        <div
          className="relative aspect-[4/3] lg:aspect-auto lg:min-h-[460px] overflow-hidden rounded-xl bg-[var(--line)]"
          onTouchStart={(e) => setTouchStartX(e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchStartX === null || featured.length <= 1) return;
            const delta = e.changedTouches[0].clientX - touchStartX;
            if (Math.abs(delta) > 48) {
              setIndex((prev) => (prev + (delta < 0 ? 1 : -1) + featured.length) % featured.length);
            }
            setTouchStartX(null);
          }}
        >
          {!showFallback ? (
            <img
              key={`${current.id}-${coverUrl}`}
              src={coverUrl}
              alt={`${current.addr} — ${current.dist}`}
              referrerPolicy="no-referrer"
              onError={() => setImgErrorKey(`${current.id}-${coverUrl}`)}
              className="animate-hero-fade absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#eae4db] to-[#dad2c6] p-6 text-center text-[var(--muted)]">
              <Building2 className="mb-2 h-10 w-10 opacity-45" aria-hidden="true" />
              <span className="text-sm font-medium">{current.addr}</span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/50 to-transparent" />

          <span className="absolute left-4 top-4 rounded-sm bg-[var(--surface)]/95 px-3 py-1.5 text-xs font-semibold tracking-wide text-[var(--ink)]">
            Phòng nổi bật
          </span>

          {featured.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Phòng trước"
                onClick={() => setIndex((prev) => (prev - 1 + featured.length) % featured.length)}
                className="absolute left-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[var(--ink)] shadow-sm hover:bg-white transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Phòng tiếp theo"
                onClick={() => setIndex((prev) => (prev + 1) % featured.length)}
                className="absolute right-3 top-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-[var(--ink)] shadow-sm hover:bg-white transition-colors cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2">
                {featured.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Xem phòng ${i + 1}`}
                    onClick={() => setIndex(i)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      i === safeIndex ? 'w-7 bg-white' : 'w-2 bg-white/65 hover:bg-white/90'
                    }`}
                  />
                ))}
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-[var(--line)] bg-[var(--stone)] p-6 sm:p-9">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4 text-xs font-medium text-[var(--muted)]">
              <span className="uppercase tracking-wider">{current.dist || 'Hà Nội'}</span>
              <span className="tabular-nums font-display text-sm text-[var(--ink)]">
                {String(safeIndex + 1).padStart(2, '0')} / {String(featured.length).padStart(2, '0')}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-4xl font-medium leading-[1.15] tracking-tight text-[var(--ink)] [text-wrap:balance]">
              {current.addr}
            </h1>

            <div className="font-display text-3xl sm:text-4xl font-semibold text-[var(--ink)] tabular-nums">
              {formatPrice(current.price)}
              <span className="ml-1.5 font-sans text-sm font-normal text-[var(--muted)]">
                / tháng
              </span>
            </div>

            <dl className="grid grid-cols-3 gap-4 border-y border-[var(--line)] py-4">
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[var(--muted)]">Loại phòng</dt>
                <dd className="mt-1 font-medium text-[var(--ink)]">{current.type}</dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[var(--muted)]">Diện tích</dt>
                <dd className="mt-1 font-medium text-[var(--ink)] tabular-nums">
                  {current.area ? `${current.area} m²` : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-[var(--muted)]">Mã phòng</dt>
                <dd className="mt-1 font-medium text-[var(--ink)] tabular-nums">{current.code}</dd>
              </div>
            </dl>

            {highlights.length > 0 && (
              <p className="text-sm leading-relaxed text-[var(--muted)]">
                {highlights.join(' · ')}
              </p>
            )}
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onSelectRoom(current)}
              className="min-h-[46px] flex-1 sm:flex-initial rounded-md bg-[var(--accent)] px-6 py-2.5 text-sm font-medium text-[var(--accent-ink)] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
            >
              Xem chi tiết
            </button>
            <a
              href={`tel:${TEL}`}
              className="inline-flex min-h-[46px] items-center justify-center rounded-md border border-[var(--ink)] px-5 py-2.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--ink)] hover:text-white transition-colors whitespace-nowrap"
            >
              Gọi ngay
            </a>
            <a
              href={`https://zalo.me/${TEL}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[46px] items-center justify-center rounded-md border border-[#0068ff] px-5 py-2.5 text-sm font-medium text-[#0068ff] hover:bg-[#0068ff] hover:text-white transition-colors whitespace-nowrap"
            >
              Zalo
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
