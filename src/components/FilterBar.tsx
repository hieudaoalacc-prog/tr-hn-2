import {LogOut, Plus, Search, SlidersHorizontal, X} from 'lucide-react';
import {useState} from 'react';
import {BEDS, DISTS, FUR, TYPES, UT, WASH} from '../types/room';

export interface FilterState {
  q: string;
  type: string;
  dist: string;
  priceRange: string;
  beds: string;
  wash: string;
  ev: string;
  pet: string;
  fur: string[];
  ut: string[];
}

export const EMPTY_FILTERS: FilterState = {
  q: '',
  type: '',
  dist: '',
  priceRange: '',
  beds: '',
  wash: '',
  ev: '',
  pet: '',
  fur: [],
  ut: [],
};

interface FilterBarProps {
  filters: FilterState;
  totalMatching: number;
  isAdmin: boolean;
  onChange: (next: FilterState) => void;
  onAddRoom: () => void;
  onLogout: () => void;
}

export function FilterBar({
  filters,
  totalMatching,
  isAdmin,
  onChange,
  onAddRoom,
  onLogout,
}: FilterBarProps) {
  const [expanded, setExpanded] = useState(false);

  const extraCount =
    [filters.beds, filters.wash, filters.ev, filters.pet].filter(Boolean).length +
    filters.fur.length +
    filters.ut.length;

  const toggleArrayValue = (key: 'fur' | 'ut', val: string) => {
    const current = filters[key];
    const next = current.includes(val)
      ? current.filter((item) => item !== val)
      : [...current, val];
    onChange({...filters, [key]: next});
  };

  const resetExtra = () => {
    onChange({
      ...filters,
      beds: '',
      wash: '',
      ev: '',
      pet: '',
      fur: [],
      ut: [],
    });
  };

  return (
    <section aria-label="Bộ lọc tìm phòng" className="space-y-4">
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filters.q}
            onChange={(e) => onChange({...filters, q: e.target.value})}
            placeholder="Tìm theo địa chỉ, quận hoặc Mã MT"
            aria-label="Tìm theo địa chỉ, quận hoặc Mã MT"
            className="h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] pl-10 pr-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--ink)] focus:outline-none"
          />
        </div>

        <select
          aria-label="Loại phòng"
          value={filters.type}
          onChange={(e) => onChange({...filters, type: e.target.value})}
          className="h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
        >
          <option value="">Mọi loại phòng</option>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          aria-label="Quận huyện"
          value={filters.dist}
          onChange={(e) => onChange({...filters, dist: e.target.value})}
          className="h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
        >
          <option value="">Mọi quận huyện</option>
          {DISTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          aria-label="Mức giá"
          value={filters.priceRange}
          onChange={(e) => onChange({...filters, priceRange: e.target.value})}
          className="h-11 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
        >
          <option value="">Mọi mức giá</option>
          <option value="0-3">Dưới 3 triệu</option>
          <option value="3-5">3 đến 5 triệu</option>
          <option value="5-8">5 đến 8 triệu</option>
          <option value="8-999">Trên 8 triệu</option>
        </select>
      </div>

      {expanded && (
        <div className="rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-5 space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              aria-label="Số phòng ngủ"
              value={filters.beds}
              onChange={(e) => onChange({...filters, beds: e.target.value})}
              className="h-10 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            >
              <option value="">Số phòng ngủ</option>
              {BEDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>

            <select
              aria-label="Máy giặt"
              value={filters.wash}
              onChange={(e) => onChange({...filters, wash: e.target.value})}
              className="h-10 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            >
              <option value="">Máy giặt</option>
              {WASH.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>

            <select
              aria-label="Xe điện"
              value={filters.ev}
              onChange={(e) => onChange({...filters, ev: e.target.value})}
              className="h-10 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            >
              <option value="">Xe điện</option>
              <option value="y">Nhận xe điện</option>
              <option value="n">Không nhận xe điện</option>
            </select>

            <select
              aria-label="Thú cưng"
              value={filters.pet}
              onChange={(e) => onChange({...filters, pet: e.target.value})}
              className="h-10 rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            >
              <option value="">Thú cưng</option>
              <option value="y">Cho nuôi thú cưng</option>
              <option value="n">Không nuôi thú cưng</option>
            </select>
          </div>

          <div className="space-y-2">
            <p className="text-xs font-medium text-[var(--muted)]">Trong phòng có</p>
            <div className="flex flex-wrap gap-2">
              {FUR.map((item) => {
                const active = filters.fur.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleArrayValue('fur', item)}
                    className={`min-h-[34px] rounded-md border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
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
                const active = filters.ut.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleArrayValue('ut', item)}
                    className={`min-h-[34px] rounded-md border px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--line)] bg-[var(--canvas)] text-[var(--ink)] hover:border-[var(--muted)]'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {extraCount > 0 && (
            <div className="pt-1">
              <button
                type="button"
                onClick={resetExtra}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[var(--line)] px-3 py-1.5 text-xs font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Xóa bộ lọc thêm</span>
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-sm text-[var(--muted)] tabular-nums">
          {totalMatching > 0 ? `${totalMatching} phòng phù hợp` : 'Không có phòng phù hợp'}
        </p>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-sm font-medium text-[var(--ink)] hover:border-[var(--muted)] transition-colors whitespace-nowrap cursor-pointer"
          >
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            <span>{extraCount > 0 ? `Lọc thêm (${extraCount})` : 'Lọc thêm'}</span>
          </button>

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={onAddRoom}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-[var(--accent)] px-3.5 py-1.5 text-sm font-medium text-[var(--accent-ink)] hover:opacity-90 transition-opacity whitespace-nowrap cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Thêm phòng</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-[var(--line)] bg-[var(--surface)] px-3.5 py-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--ink)] transition-colors whitespace-nowrap cursor-pointer"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
