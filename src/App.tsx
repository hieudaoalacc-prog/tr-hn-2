import {MessageCircle, Phone} from 'lucide-react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {AuthModal} from './components/AuthModal';
import {EMPTY_FILTERS, FilterBar, type FilterState} from './components/FilterBar';
import {Header} from './components/Header';
import {HeroShowcase} from './components/HeroShowcase';
import {Lightbox} from './components/Lightbox';
import {RoomCard} from './components/RoomCard';
import {RoomDetailModal} from './components/RoomDetailModal';
import {RoomFormModal} from './components/RoomFormModal';
import {INITIAL_ROOMS, TEL, type Room} from './types/room';
import {
  ApiError,
  deleteRoom,
  fetchMe,
  fetchRooms,
  logoutAdmin,
  toggleRoomStatus,
} from './utils/api';
import {formatPhone, normalizeSearch} from './utils/format';

export default function App() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [token, setToken] = useState<string | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);

  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [showFormModal, setShowFormModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [lightboxState, setLightboxState] = useState<{
    images: string[];
    index: number;
  } | null>(null);
  const [toast, setToast] = useState('');

  const isAdmin = Boolean(token);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  const loadInitialData = useCallback(async (activeToken: string | null) => {
    setLoading(true);
    setLoadError('');
    try {
      const [me, roomsData] = await Promise.all([
        fetchMe(activeToken),
        fetchRooms(activeToken),
      ]);
      setSetupRequired(me.setupRequired);
      setRooms(roomsData.rooms);
    } catch (err) {
      setRooms(INITIAL_ROOMS);
      setLoadError(
        err instanceof Error
          ? `${err.message} Website đang hiển thị phòng mẫu trong khi hoàn tất kết nối dữ liệu.`
          : 'Không thể tải danh sách phòng. Website đang hiển thị phòng mẫu.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInitialData(null);
  }, [loadInitialData]);

  const filteredRooms = useMemo(() => {
    const [minM, maxM] = filters.priceRange
      ? filters.priceRange.split('-').map(Number)
      : [0, 1e9];
    const query = normalizeSearch(filters.q.trim());

    return rooms.filter((r) => {
      if (!isAdmin && r.ok === false) return false;
      if (filters.type && r.type !== filters.type) return false;
      if (filters.dist && r.dist !== filters.dist) return false;
      if (filters.beds && r.beds !== filters.beds) return false;
      if (filters.wash && r.wash !== filters.wash) return false;
      if (filters.ev && r.ev !== filters.ev) return false;
      if (filters.pet && r.pet !== filters.pet) return false;
      if (filters.fur.some((item) => !(r.fur || []).includes(item))) return false;
      if (filters.ut.some((item) => !(r.ut || []).includes(item))) return false;
      if (
        filters.priceRange &&
        (r.price < minM * 1_000_000 || r.price >= maxM * 1_000_000)
      ) {
        return false;
      }
      if (query) {
        const haystack = normalizeSearch(`${r.addr} ${r.dist} ${r.code}`);
        if (!haystack.includes(query)) return false;
      }
      return true;
    });
  }, [filters, isAdmin, rooms]);

  const handleOpenAuth = async () => {
    try {
      const me = await fetchMe(token);
      setSetupRequired(me.setupRequired);
    } catch {
      // keep current value
    }
    setShowAuthModal(true);
  };

  const handleAuthenticated = async (newToken: string) => {
    setToken(newToken);
    setSetupRequired(false);
    setShowAuthModal(false);
    showToast('Đã đăng nhập chế độ quản trị.');
    try {
      const data = await fetchRooms(newToken);
      setRooms(data.rooms);
    } catch {
      // keep loaded rooms
    }
  };

  const handleLogout = async () => {
    const currentToken = token;
    setToken(null);
    setShowFormModal(false);
    setEditingRoom(null);
    try {
      await logoutAdmin(currentToken);
      const data = await fetchRooms(null);
      setRooms(data.rooms);
    } catch {
      // ignore
    }
    showToast('Đã đăng xuất.');
  };

  const handleSessionExpired = () => {
    setToken(null);
    setShowFormModal(false);
    setShowAuthModal(true);
  };

  const handleToggleStatus = async (room: Room) => {
    if (!token) return;
    try {
      const res = await toggleRoomStatus(token, room.id, room.ok === false);
      setRooms(res.rooms);
      showToast(
        res.room.ok ? `Đã mở lại phòng ${room.code}.` : `Đã đánh dấu ${room.code} đã cho thuê.`,
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleSessionExpired();
      } else {
        showToast(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.');
      }
    }
  };

  const handleDeleteRoom = async (room: Room) => {
    if (!token) return;
    try {
      const res = await deleteRoom(token, room.id);
      setRooms(res.rooms);
      showToast(`Đã xóa phòng ${room.code}.`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        handleSessionExpired();
      } else {
        showToast(err instanceof Error ? err.message : 'Không thể xóa phòng.');
      }
    }
  };

  const anyModalOpen =
    Boolean(selectedRoom) || showFormModal || showAuthModal || Boolean(lightboxState);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <Header
        isAdmin={isAdmin}
        onOpenAuth={handleOpenAuth}
        onAddRoom={() => {
          setEditingRoom(null);
          setShowFormModal(true);
        }}
      />

      <HeroShowcase
        rooms={rooms}
        paused={anyModalOpen}
        onSelectRoom={(room) => setSelectedRoom(room)}
      />

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-8 sm:py-12">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <h2
            id="rooms"
            className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-[var(--ink)]"
          >
            Phòng đang cho thuê
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Hình ảnh thực tế · Cập nhật trực tiếp tại Hà Nội
          </p>
        </div>

        <FilterBar
          filters={filters}
          totalMatching={filteredRooms.length}
          isAdmin={isAdmin}
          onChange={setFilters}
          onAddRoom={() => {
            setEditingRoom(null);
            setShowFormModal(true);
          }}
          onLogout={handleLogout}
        />

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface)]"
              >
                <div className="aspect-[4/3] animate-pulse bg-[var(--stone)]" />
                <div className="space-y-2.5 p-4">
                  <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--stone)]" />
                  <div className="h-6 w-2/3 animate-pulse rounded bg-[var(--stone)]" />
                  <div className="h-4 w-5/6 animate-pulse rounded bg-[var(--stone)]" />
                </div>
              </div>
            ))}
          </div>
        ) : loadError ? (
          <div className="mt-8 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
            <p className="text-sm text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={() => loadInitialData(token)}
              className="mt-4 min-h-[40px] rounded-md border border-[var(--ink)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--ink)] hover:text-white transition-colors cursor-pointer"
            >
              Thử tải lại
            </button>
          </div>
        ) : filteredRooms.length === 0 ? (
          <div className="mt-8 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-12 text-center">
            <p className="text-base text-[var(--muted)]">
              {rooms.length > 0
                ? 'Không có phòng nào khớp bộ lọc hiện tại.'
                : `Chưa có phòng trống nào. Gọi ${formatPhone(TEL)} để được tư vấn trực tiếp.`}
            </p>
            {rooms.length > 0 && (
              <button
                type="button"
                onClick={() => setFilters(EMPTY_FILTERS)}
                className="mt-4 min-h-[40px] rounded-md border border-[var(--line)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--stone)] transition-colors cursor-pointer"
              >
                Đặt lại bộ lọc
              </button>
            )}
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRooms.map((room) => (
              <RoomCard
                key={room.id}
                room={room}
                isAdmin={isAdmin}
                onView={(r) => setSelectedRoom(r)}
                onEdit={(r) => {
                  setEditingRoom(r);
                  setShowFormModal(true);
                }}
                onToggleStatus={handleToggleStatus}
                onDelete={handleDeleteRoom}
              />
            ))}
          </div>
        )}
      </main>

      <footer
        id="contact"
        className="border-t border-[var(--line)] bg-[var(--surface)] px-4 py-10 sm:px-8"
      >
        <div className="mx-auto flex max-w-[1200px] flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-xl font-bold text-[var(--ink)]">Moithue</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Tư vấn và cho thuê phòng trọ, căn hộ dịch vụ tại Hà Nội.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={`tel:${TEL}`}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2 text-sm font-medium text-white hover:opacity-90 transition-opacity whitespace-nowrap tabular-nums"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>Gọi {formatPhone(TEL)}</span>
            </a>
            <a
              href={`https://zalo.me/${TEL}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-2 rounded-md border border-[#0068ff] px-5 py-2 text-sm font-medium text-[#0068ff] hover:bg-[#0068ff] hover:text-white transition-colors whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Nhắn Zalo</span>
            </a>
          </div>
        </div>
      </footer>

      {selectedRoom && (
        <RoomDetailModal
          room={selectedRoom}
          onClose={() => setSelectedRoom(null)}
          onOpenLightbox={(images, index) => setLightboxState({images, index})}
        />
      )}

      {lightboxState && (
        <Lightbox
          images={lightboxState.images}
          initialIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
        />
      )}

      {showFormModal && token && (
        <RoomFormModal
          token={token}
          initialRoom={editingRoom}
          onClose={() => {
            setShowFormModal(false);
            setEditingRoom(null);
          }}
          onSaved={(updatedRooms, savedRoom) => {
            setRooms(updatedRooms);
            setShowFormModal(false);
            setEditingRoom(null);
            showToast(
              editingRoom
                ? `Đã cập nhật phòng ${savedRoom.code}.`
                : `Đã đăng phòng ${savedRoom.code} thành công.`,
            );
          }}
          onSessionExpired={handleSessionExpired}
        />
      )}

      {showAuthModal && (
        <AuthModal
          setupRequired={setupRequired}
          onClose={() => setShowAuthModal(false)}
          onAuthenticated={handleAuthenticated}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-lg bg-[var(--ink)] px-4 py-2.5 text-sm font-medium text-white shadow-lg"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
