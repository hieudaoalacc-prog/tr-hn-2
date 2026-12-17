import {ImagePlus, Loader2, Star, Upload, Video, X} from 'lucide-react';
import {useEffect, useRef, useState, type DragEvent, type FormEvent} from 'react';
import {
  BEDS,
  DISTS,
  FUR,
  resolveMediaUrl,
  TYPES,
  UT,
  WASH,
  type Room,
  type RoomInput,
} from '../types/room';
import {ApiError, createRoom, updateRoom, uploadMediaFile} from '../utils/api';
import {formatBytes} from '../utils/format';
import {prepareImageForUpload} from '../utils/media';

interface PhotoDraft {
  key: string;
  kind: 'existing' | 'new';
  ref?: string;
  file?: File;
  previewUrl: string;
}

interface RoomFormModalProps {
  token: string;
  initialRoom: Room | null;
  onClose: () => void;
  onSaved: (rooms: Room[], savedRoom: Room) => void;
  onSessionExpired: () => void;
}

export function RoomFormModal({
  token,
  initialRoom,
  onClose,
  onSaved,
  onSessionExpired,
}: RoomFormModalProps) {
  const [code, setCode] = useState(initialRoom?.code || '');
  const [addr, setAddr] = useState(initialRoom?.addr || '');
  const [dist, setDist] = useState(initialRoom?.dist || DISTS[0]);
  const [type, setType] = useState(initialRoom?.type || TYPES[0]);
  const [priceText, setPriceText] = useState(
    initialRoom?.price ? initialRoom.price.toLocaleString('vi-VN') : '',
  );
  const [area, setArea] = useState(initialRoom?.area || '');
  const [beds, setBeds] = useState(initialRoom?.beds || '');
  const [wash, setWash] = useState(initialRoom?.wash || '');
  const [ev, setEv] = useState<'' | 'y' | 'n'>(initialRoom?.ev || '');
  const [pet, setPet] = useState<'' | 'y' | 'n'>(initialRoom?.pet || '');
  const [fur, setFur] = useState<string[]>(initialRoom?.fur || []);
  const [ut, setUt] = useState<string[]>(initialRoom?.ut || []);
  const [fee, setFee] = useState(initialRoom?.fee || '');
  const [desc, setDesc] = useState(initialRoom?.desc || '');

  const [photos, setPhotos] = useState<PhotoDraft[]>(() =>
    (initialRoom?.imgs || []).map((ref, idx) => ({
      key: `existing-${idx}-${ref}`,
      kind: 'existing',
      ref,
      previewUrl: resolveMediaUrl(ref),
    })),
  );
  const [existingVideo, setExistingVideo] = useState<string | undefined>(initialRoom?.vid);
  const [newVideoFile, setNewVideoFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const createdUrlsRef = useRef<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, submitting]);

  const addImageFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMessage('');
    const incoming = Array.from(fileList);
    const validFiles = incoming.filter((f) => f.type.startsWith('image/'));
    if (validFiles.length < incoming.length) {
      setErrorMessage('Một số tệp không phải định dạng ảnh nên đã được bỏ qua.');
    }
    if (photos.length + validFiles.length > 20) {
      setErrorMessage('Mỗi phòng tối đa 20 ảnh.');
    }
    const allowedSlots = Math.max(0, 20 - photos.length);
    const picked = validFiles.slice(0, allowedSlots).map((file, idx) => {
      const url = URL.createObjectURL(file);
      createdUrlsRef.current.push(url);
      return {
        key: `new-${Date.now()}-${idx}-${file.name}`,
        kind: 'new' as const,
        file,
        previewUrl: url,
      };
    });
    setPhotos((prev) => [...prev, ...picked]);
  };

  const removePhoto = (key: string) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.key === key);
      if (target?.kind === 'new') {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((p) => p.key !== key);
    });
  };

  const makeCoverPhoto = (key: string) => {
    setPhotos((prev) => {
      const idx = prev.findIndex((p) => p.key === key);
      if (idx <= 0) return prev;
      const item = prev[idx];
      return [item, ...prev.slice(0, idx), ...prev.slice(idx + 1)];
    });
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    addImageFiles(e.dataTransfer.files);
  };

  const toggleChoice = (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
    setter((prev) =>
      prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value],
    );
  };

  const handleVideoPick = (file: File | null) => {
    setErrorMessage('');
    if (!file) {
      setNewVideoFile(null);
      return;
    }
    if (!/^video\/(mp4|webm)$/.test(file.type)) {
      setErrorMessage('Video chỉ hỗ trợ định dạng MP4 hoặc WebM.');
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setErrorMessage('Video vượt quá dung lượng tối đa 100MB.');
      return;
    }
    setNewVideoFile(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMessage('');

    const cleanCode = code.trim();
    const cleanAddr = addr.trim();
    const parsedPrice = parseInt(priceText.replace(/\D/g, ''), 10) || 0;

    if (!cleanCode || !cleanAddr) {
      setErrorMessage('Vui lòng nhập đầy đủ Mã MT và địa chỉ phòng.');
      return;
    }
    if (parsedPrice < 100_000 || parsedPrice > 1_000_000_000) {
      setErrorMessage('Vui lòng nhập giá thuê hợp lệ, ví dụ 4.500.000.');
      return;
    }

    setSubmitting(true);
    try {
      const finalImgRefs: string[] = [];
      const totalNewPhotos = photos.filter((p) => p.kind === 'new').length;
      let uploadedCount = 0;

      for (const item of photos) {
        if (item.kind === 'existing' && item.ref) {
          finalImgRefs.push(item.ref);
        } else if (item.kind === 'new' && item.file) {
          uploadedCount += 1;
          setStatusMessage(`Đang tối ưu và tải ảnh ${uploadedCount}/${totalNewPhotos}...`);
          const preparedBlob = await prepareImageForUpload(item.file);
          const uploaded = await uploadMediaFile(token, preparedBlob);
          finalImgRefs.push(uploaded.id);
        }
      }

      let finalVideoRef = existingVideo;
      if (newVideoFile) {
        setStatusMessage('Đang tải video lên máy chủ...');
        const uploadedVid = await uploadMediaFile(token, newVideoFile);
        finalVideoRef = uploadedVid.id;
      }

      setStatusMessage('Đang lưu thông tin phòng...');
      const payload: RoomInput = {
        code: cleanCode,
        addr: cleanAddr,
        dist,
        type,
        price: parsedPrice,
        area: area.trim(),
        beds,
        wash,
        ev,
        pet,
        fur,
        ut,
        fee: fee.trim(),
        desc: desc.trim(),
        imgs: finalImgRefs,
        vid: finalVideoRef,
        ok: initialRoom ? initialRoom.ok : true,
      };

      const res = initialRoom
        ? await updateRoom(token, initialRoom.id, payload)
        : await createRoom(token, payload);

      onSaved(res.rooms, res.room);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setErrorMessage('Phiên đăng nhập quản trị đã hết hạn. Vui lòng đăng nhập lại.');
        onSessionExpired();
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : 'Không thể lưu phòng. Vui lòng thử lại.',
        );
      }
    } finally {
      setSubmitting(false);
      setStatusMessage('');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={initialRoom ? 'Sửa thông tin phòng' : 'Thêm phòng mới'}
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-[740px] flex-col overflow-hidden rounded-t-2xl bg-[var(--surface)] sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--line)] px-5 py-4 sm:px-6">
          <h2 className="font-display text-2xl font-medium text-[var(--ink)]">
            {initialRoom ? `Sửa phòng ${initialRoom.code}` : 'Đăng phòng cho thuê'}
          </h2>
          <button
            type="button"
            disabled={submitting}
            aria-label="Đóng biểu mẫu"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--stone)] hover:text-[var(--ink)] disabled:opacity-40 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 sm:p-6 space-y-5">
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {errorMessage}
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-sm font-medium text-[var(--ink)]">
                Ảnh phòng ({photos.length}/20)
              </label>
              {photos.length > 0 && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    photos.forEach((p) => {
                      if (p.kind === 'new') URL.revokeObjectURL(p.previewUrl);
                    });
                    setPhotos([]);
                  }}
                  className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                >
                  Xóa tất cả ảnh
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-[var(--accent)] bg-[var(--stone)]'
                  : 'border-[var(--line)] bg-[var(--canvas)] hover:border-[var(--muted)]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => {
                  addImageFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <ImagePlus className="mb-2 h-7 w-7 text-[var(--muted)]" aria-hidden="true" />
              <p className="text-sm font-medium text-[var(--ink)]">
                Chọn nhiều ảnh phòng hoặc kéo thả vào đây
              </p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Hỗ trợ JPG, PNG, WebP — tự động nén kích thước trước khi tải lên
              </p>
            </div>

            {photos.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {photos.map((item, idx) => (
                  <div
                    key={item.key}
                    className="group relative aspect-[4/3] overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--stone)]"
                  >
                    <img
                      src={item.previewUrl}
                      alt={`Ảnh xem trước ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                    {idx === 0 ? (
                      <span className="absolute left-1.5 top-1.5 rounded-sm bg-[var(--accent)] px-2 py-0.5 text-[11px] font-medium text-white">
                        Ảnh bìa
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => makeCoverPhoto(item.key)}
                        title="Đặt làm ảnh bìa"
                        className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-sm bg-black/70 px-2 py-0.5 text-[11px] font-medium text-white hover:bg-black cursor-pointer"
                      >
                        <Star className="h-3 w-3" aria-hidden="true" />
                        <span>Bìa</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={submitting}
                      aria-label={`Xóa ảnh ${idx + 1}`}
                      onClick={() => removePhoto(item.key)}
                      className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white hover:bg-red-600 transition-colors cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-[var(--muted)]">
              Mã MT *
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VD: MT-108"
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-[var(--muted)]">
              Quận, huyện
              <select
                value={dist}
                onChange={(e) => setDist(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              >
                {DISTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-[var(--muted)]">
            Địa chỉ chi tiết *
            <input
              type="text"
              required
              value={addr}
              onChange={(e) => setAddr(e.target.value)}
              placeholder="VD: Ngõ 68 Quan Hoa, phố Nguyễn Khánh Toàn"
              className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="block text-xs font-medium text-[var(--muted)]">
              Loại phòng
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[var(--muted)]">
              Giá thuê (đồng/tháng) *
              <input
                type="text"
                inputMode="numeric"
                required
                value={priceText}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setPriceText(digits ? Number(digits).toLocaleString('vi-VN') : '');
                }}
                placeholder="4.500.000"
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] tabular-nums focus:border-[var(--ink)] focus:outline-none"
              />
            </label>

            <label className="block text-xs font-medium text-[var(--muted)]">
              Diện tích (m²)
              <input
                type="text"
                inputMode="decimal"
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder="30"
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] tabular-nums focus:border-[var(--ink)] focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <label className="block text-xs font-medium text-[var(--muted)]">
              Số phòng ngủ
              <select
                value={beds}
                onChange={(e) => setBeds(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              >
                <option value="">Chưa chọn</option>
                {BEDS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[var(--muted)]">
              Máy giặt
              <select
                value={wash}
                onChange={(e) => setWash(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              >
                <option value="">Chưa chọn</option>
                {WASH.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-[var(--muted)]">
              Xe điện
              <select
                value={ev}
                onChange={(e) => setEv(e.target.value as '' | 'y' | 'n')}
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              >
                <option value="">Chưa rõ</option>
                <option value="y">Nhận xe điện</option>
                <option value="n">Không nhận xe điện</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-[var(--muted)]">
              Thú cưng
              <select
                value={pet}
                onChange={(e) => setPet(e.target.value as '' | 'y' | 'n')}
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              >
                <option value="">Chưa rõ</option>
                <option value="y">Cho nuôi pet</option>
                <option value="n">Không cho nuôi pet</option>
              </select>
            </label>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--muted)]">Trong phòng có</p>
            <div className="flex flex-wrap gap-2">
              {FUR.map((item) => {
                const active = fur.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleChoice(setFur, item)}
                    className={`min-h-[34px] rounded-md border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--line)] bg-[var(--canvas)] text-[var(--ink)] hover:border-[var(--muted)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--muted)]">Tiện ích tòa nhà</p>
            <div className="flex flex-wrap gap-2">
              {UT.map((item) => {
                const active = ut.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleChoice(setUt, item)}
                    className={`min-h-[34px] rounded-md border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-white'
                        : 'border-[var(--line)] bg-[var(--canvas)] text-[var(--ink)] hover:border-[var(--muted)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block text-xs font-medium text-[var(--muted)]">
            Điện, nước, dịch vụ, tiền cọc
            <input
              type="text"
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              placeholder="Điện 3.800đ/số, nước 100k/người, cọc 1 tháng"
              className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--muted)]">
            Mô tả thêm
            <textarea
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Thông tin vị trí, ngõ, giờ giấc, ưu điểm nổi bật..."
              className="mt-1.5 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] p-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </label>

          <div className="space-y-2 rounded-lg border border-[var(--line)] bg-[var(--canvas)] p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-medium text-[var(--ink)]">
                <Video className="h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
                <span>Video quay phòng (MP4 hoặc WebM, tối đa 100MB)</span>
              </div>
              {(newVideoFile || existingVideo) && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setNewVideoFile(null);
                    setExistingVideo(undefined);
                  }}
                  className="text-xs font-medium text-red-700 hover:underline cursor-pointer"
                >
                  Gỡ video
                </button>
              )}
            </div>

            <input
              type="file"
              accept="video/mp4,video/webm"
              disabled={submitting}
              onChange={(e) => handleVideoPick(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[var(--muted)] file:mr-3 file:rounded-md file:border file:border-[var(--line)] file:bg-[var(--surface)] file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-[var(--ink)]"
            />

            {newVideoFile && (
              <p className="text-xs text-[var(--muted)]">
                Đã chọn: {newVideoFile.name} ({formatBytes(newVideoFile.size)})
              </p>
            )}
            {!newVideoFile && existingVideo && (
              <p className="text-xs text-[var(--muted)]">Đang giữ video đã tải lên trước đó.</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-[var(--line)] pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="min-h-[44px] rounded-md border border-[var(--line)] px-5 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--stone)] disabled:opacity-50 cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-6 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{statusMessage || 'Đang lưu...'}</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  <span>{initialRoom ? 'Lưu thay đổi' : 'Lưu và đăng phòng'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
