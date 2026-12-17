import {MessageCircle, Phone, X} from 'lucide-react';
import {useEffect} from 'react';
import {resolveMediaUrl, TEL, type Room} from '../types/room';
import {formatPrice} from '../utils/format';

interface RoomDetailModalProps {
  room: Room;
  onClose: () => void;
  onOpenLightbox: (images: string[], index: number) => void;
}

export function RoomDetailModal({
  room,
  onClose,
  onOpenLightbox,
}: RoomDetailModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const policyItems = [
    room.beds,
    room.wash,
    room.ev === 'y' ? 'Nhận xe điện' : room.ev === 'n' ? 'Không nhận xe điện' : '',
    room.pet === 'y' ? 'Cho nuôi thú cưng' : room.pet === 'n' ? 'Không nuôi thú cưng' : '',
  ].filter(Boolean);

  const videoUrl = room.vid ? resolveMediaUrl(room.vid) : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chi tiết phòng ${room.code}`}
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-[740px] flex-col overflow-hidden rounded-t-2xl bg-[var(--surface)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-label="Đóng chi tiết phòng"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/65 text-white hover:bg-black/80 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="overflow-y-auto">
          {(room.imgs.length > 0 || videoUrl) && (
            <div className="grid grid-cols-3 gap-1.5 bg-[var(--canvas)] p-2">
              {room.imgs.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => onOpenLightbox(room.imgs, idx)}
                  className={`overflow-hidden rounded-lg bg-[var(--stone)] cursor-zoom-in ${
                    idx === 0 ? 'col-span-3 aspect-[16/10]' : 'aspect-[4/3]'
                  }`}
                >
                  <img
                    src={resolveMediaUrl(img)}
                    alt={`${room.addr} — ảnh ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                  />
                </button>
              ))}

              {videoUrl && (
                <div className="col-span-3 overflow-hidden rounded-lg bg-black">
                  <video
                    controls
                    preload="metadata"
                    playsInline
                    src={videoUrl}
                    className="aspect-video w-full"
                  />
                </div>
              )}
            </div>
          )}

          <div className="space-y-6 p-5 sm:p-7">
            <div>
              {room.imgs.length > 0 && (
                <p className="mb-2 text-xs text-[var(--muted)]">
                  Bấm vào ảnh để phóng to và xem thư viện đầy đủ
                </p>
              )}

              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="font-display text-3xl font-semibold text-[var(--ink)] tabular-nums">
                  {formatPrice(room.price)}
                  <span className="ml-1.5 font-sans text-sm font-normal text-[var(--muted)]">
                    /tháng
                  </span>
                </div>
                <span className="text-sm font-medium text-[var(--muted)] tabular-nums">
                  Mã MT: {room.code}
                </span>
              </div>

              <h2 className="font-display mt-2 text-2xl font-medium leading-snug text-[var(--ink)]">
                {room.addr}
              </h2>

              <p className="mt-1.5 text-sm text-[var(--muted)]">
                {[room.type, room.area ? `${room.area} m²` : '', room.dist]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            {policyItems.length > 0 && (
              <div className="border-t border-[var(--line)] pt-4">
                <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  Thông tin phòng
                </h3>
                <p className="mt-2 text-sm text-[var(--ink)]">
                  {policyItems.join(' · ')}
                </p>
              </div>
            )}

            {room.fur.length > 0 && (
              <div className="border-t border-[var(--line)] pt-4">
                <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  Nội thất trong phòng
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
                  {room.fur.map((item) => (
                    <span key={item} className="text-sm text-[var(--ink)]">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {room.ut.length > 0 && (
              <div className="border-t border-[var(--line)] pt-4">
                <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  Tiện ích tòa nhà
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3">
                  {room.ut.map((item) => (
                    <span key={item} className="text-sm text-[var(--ink)]">
                      {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {room.fee && (
              <div className="border-t border-[var(--line)] pt-4">
                <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  Chi phí điện, nước, dịch vụ
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--ink)]">{room.fee}</p>
              </div>
            )}

            {room.desc && (
              <div className="border-t border-[var(--line)] pt-4">
                <h3 className="text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
                  Mô tả chi tiết
                </h3>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--ink)]">
                  {room.desc}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-3 border-t border-[var(--line)] bg-[var(--surface)] px-5 py-3.5">
          <a
            href={`tel:${TEL}`}
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-ink)] hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>Gọi ngay</span>
          </a>
          <a
            href={`https://zalo.me/${TEL}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-md bg-[#0068ff] px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>Nhắn Zalo</span>
          </a>
        </div>
      </div>
    </div>
  );
}
