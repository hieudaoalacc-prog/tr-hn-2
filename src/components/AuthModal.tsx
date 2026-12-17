import {Loader2, Lock, X} from 'lucide-react';
import {useEffect, useState, type FormEvent} from 'react';
import {ADMIN_USERNAME} from '../types/room';
import {loginAdmin, setupAdminPassword} from '../utils/api';

interface AuthModalProps {
  setupRequired: boolean;
  onClose: () => void;
  onAuthenticated: (token: string, username: string) => void;
}

export function AuthModal({
  setupRequired,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [username, setUsername] = useState(ADMIN_USERNAME);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loading, onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    if (setupRequired) {
      if (password.length < 8) {
        setError('Mật khẩu cần tối thiểu 8 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Hai mật khẩu không khớp nhau.');
        return;
      }
    }

    setLoading(true);
    try {
      const res = setupRequired
        ? await setupAdminPassword(username.trim().toLowerCase(), password)
        : await loginAdmin(username.trim().toLowerCase(), password);
      onAuthenticated(res.token, res.username);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Không thể đăng nhập. Vui lòng thử lại.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Đăng nhập quản trị"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        className="relative w-full max-w-[400px] rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          disabled={loading}
          aria-label="Đóng cửa sổ đăng nhập"
          onClick={onClose}
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] hover:bg-[var(--stone)] hover:text-[var(--ink)] cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[var(--muted)]">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Quản trị Moithue</span>
        </div>

        <h2 className="font-display mt-2 text-2xl font-semibold text-[var(--ink)]">
          {setupRequired ? 'Tạo mật khẩu quản trị' : 'Đăng nhập quản trị'}
        </h2>

        <p className="mt-1.5 text-sm text-[var(--muted)]">
          {setupRequired
            ? 'Lần đầu thiết lập: chọn mật khẩu quản trị (tối thiểu 8 ký tự) để đăng và chỉnh sửa phòng.'
            : 'Đăng nhập để thêm phòng mới, tải ảnh và cập nhật trạng thái cho thuê.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-xs font-medium text-[var(--muted)]">
            Tài khoản
            <input
              type="text"
              autoComplete="username"
              readOnly={setupRequired}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--canvas)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </label>

          <label className="block text-xs font-medium text-[var(--muted)]">
            {setupRequired ? 'Mật khẩu mới (tối thiểu 8 ký tự)' : 'Mật khẩu'}
            <input
              type="password"
              autoFocus
              required
              autoComplete={setupRequired ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
            />
          </label>

          {setupRequired && (
            <label className="block text-xs font-medium text-[var(--muted)]">
              Nhập lại mật khẩu
              <input
                type="password"
                required
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] focus:border-[var(--ink)] focus:outline-none"
              />
            </label>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            <span>
              {setupRequired ? 'Lưu mật khẩu và đăng nhập' : 'Đăng nhập'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
