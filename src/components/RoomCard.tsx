import {Building2, Pencil, Trash2} from 'lucide-react';
import {useState} from 'react';
import {resolveMediaUrl, type Room} from '../types/room';
import {formatPrice} from '../utils/format';

interface RoomCardProps {
  room: Room;
  isAdmin: boolean;
  onView: (room: Room) => void;
  onEdit: (room: Room) => void;
  onToggleStatus: (room: Room) => void;
  onDelete: (room: Room) => void;
}

export function RoomCard({
  room,
  isAdmin,
  onView,
  onEdit,
  onToggleStatus,
  onDelete,
}: RoomCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const coverUrl = room.imgs[0] ? resolveMediaUrl(room.imgs[0]) : '';
  const showImage = Boolean(coverUrl) && !imgFailed;
  const isRented = room.ok === false;

  const metaParts = [
    `Mã MT: ${room.code}`,
    room.type,
    room.area ? `${room.area} m²` : '',
    room.beds || '',
  ].filter(Boolean);

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        isRented ? 'opacity-70' : ''
      }`}
    >
      <button
        type="button"
        onClick={() => onView(room)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[var(--stone)] text-left cursor-pointer focus-visible:outline-2"
      >
        {showImage ? (
          <img
            src={coverUrl}
            alt={`${room.addr} — ${room.dist}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#efebe4] to-[#e2dcd1] p-4 text-center text-[var(--muted)]">
            <Building2 className="mb-2 h-8 w-8 opacity-40" aria-hidden="true" />
            <span className="text-xs">Chưa có ảnh</span>
          </div>
        )}

        {isRented && (
          <span className="absolute left-3 top-3 rounded-sm bg-black/80 px-2.5 py-1 text-xs font-medium text-white">
            Đã cho thuê
          </span>
        )}

        {room.imgs.length > 1 && (
          <span className="absolute right-3 bottom-3 rounded-sm bg-black/65 px-2 py-0.5 text-xs font-medium text-white tabular-nums">
            {room.imgs.length} ảnh
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col justify-between p-4">
        <button
          type="button"
          onClick={() => onView(room)}
          className="text-left cursor-pointer"
        >
          <p className="text-xs text-[var(--muted)] tabular-nums truncate">
            {metaParts.join(' · ')}
          </p>

          <div className="mt-1.5 font-display text-xl font-semibold text-[var(--ink)] tabular-nums">
            {formatPrice(room.price)}
            <span className="ml-1 font-sans text-xs font-normal text-[var(--muted)]">
              /tháng
            </span>
          </div>

          <h3 className="mt-1.5 text-sm font-semibold leading-snug text-[var(--ink)] line-clamp-2">
            {room.addr}
          </h3>

          {room.dist && (
            <p className="mt-1 text-xs text-[var(--muted)]">Quận/Huyện {room.dist}</p>
          )}
        </button>

        {isAdmin && (
          <div className="mt-4 flex items-center gap-2 border-t border-[var(--line)] pt-3">
            <button
              type="button"
              onClick={() => onEdit(room)}
              className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-md border border-[var(--line)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--stone)] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sửa</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleStatus(room)}
              className="inline-flex min-h-[36px] flex-1 items-center justify-center rounded-md border border-[var(--line)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--stone)] transition-colors whitespace-nowrap cursor-pointer"
            >
              {isRented ? 'Còn trống' : 'Đã thuê'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDelete) {
                  setConfirmDelete(false);
                  onDelete(room);
                } else {
                  setConfirmDelete(true);
                }
              }}
              onMouseLeave={() => setConfirmDelete(false)}
              className={`inline-flex min-h-[36px] items-center justify-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                confirmDelete
                  ? 'border-red-600 bg-red-600 text-white'
                  : 'border-[var(--line)] text-red-700 hover:bg-red-50'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{confirmDelete ? 'Xác nhận' : 'Xóa'}</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
