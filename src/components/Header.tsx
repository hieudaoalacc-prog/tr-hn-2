import {Plus, User} from 'lucide-react';
import {TEL} from '../types/room';

interface HeaderProps {
  isAdmin: boolean;
  onOpenAuth: () => void;
  onAddRoom: () => void;
}

export function Header({isAdmin, onOpenAuth, onAddRoom}: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-[var(--line)] bg-[var(--surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-8 px-4 py-3.5 sm:px-8">
        <a
          href="#hero"
          className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] whitespace-nowrap shrink-0"
        >
          Moithue
        </a>

        <nav
          aria-label="Điều hướng chính"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--muted)]"
        >
          <a
            href="#hero"
            className="hover:text-[var(--ink)] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
          >
            Trang chủ
          </a>
          <a
            href="#rooms"
            className="hover:text-[var(--ink)] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
          >
            Phòng trống
          </a>
          <a
            href="#contact"
            className="hover:text-[var(--ink)] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0"
          >
            Liên hệ
          </a>
          <a
            href={`tel:${TEL}`}
            className="hover:text-[var(--ink)] hover:underline underline-offset-8 transition-colors whitespace-nowrap shrink-0 tabular-nums"
          >
            Hotline
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          {isAdmin ? (
            <button
              type="button"
              onClick={onAddRoom}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-ink)] hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Thêm phòng</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-[var(--ink)] px-4 py-2 text-sm font-medium text-[var(--ink)] hover:bg-[var(--ink)] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="h-4 w-4" aria-hidden="true" />
              <span>Đăng nhập</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
