import React, { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  Search,
  X,
} from 'lucide-react';
import type { SortDirection, ToastMessage } from '../../types/admin.ts';

/* =========================================================
 * BUTTONS
 * ========================================================= */
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
}

export function AdminButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonProps) {
  const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
    primary: 'bg-[#20674F] text-white hover:bg-[#174D3B] border border-transparent shadow-xs',
    secondary: 'bg-[#E1EFE6] text-[#174D3B] hover:bg-[#D2E6D9] border border-[#C6DFCF]',
    outline: 'bg-white text-[#14221C] hover:bg-[#FAF7F2] border border-[#DDD6CA]',
    danger: 'bg-[#C25B36] text-white hover:bg-[#A04626] border border-transparent shadow-xs',
    ghost: 'bg-transparent text-[#4C5E56] hover:bg-[#EFE9DF]/70 hover:text-[#14221C] border border-transparent',
  };

  const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
    sm: 'min-h-[36px] px-3 py-1.5 text-xs rounded-lg gap-1.5',
    md: 'min-h-[40px] px-4 py-2 text-xs sm:text-sm rounded-xl gap-2',
  };

  return (
    <button
      {...rest}
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 whitespace-nowrap shrink-0 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-[#20674F] focus-visible:outline-offset-2 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
    >
      {children}
    </button>
  );
}

/* =========================================================
 * PAGE HEADER
 * ========================================================= */
export function AdminPageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
      <div className="min-w-0 space-y-1">
        <h1 className="font-display text-xl sm:text-2xl font-bold text-[#14221C] tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="text-xs sm:text-sm text-[#4C5E56] leading-relaxed max-w-2xl">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
      )}
    </div>
  );
}

/* =========================================================
 * METRIC CARD (NodeX Apps-inspired clean SaaS KPI card)
 * ========================================================= */
export function MetricCard({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'neutral',
  compact = false,
  onClick,
}: {
  label: string;
  value: number | string;
  subtext?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'neutral' | 'emerald' | 'mint' | 'terracotta' | 'gold';
  compact?: boolean;
  onClick?: () => void;
}) {
  const toneConfig: Record<
    NonNullable<Parameters<typeof MetricCard>[0]['tone']>,
    { card: string; iconWrap: string; valueText: string; hoverBorder: string }
  > = {
    neutral: {
      card: 'bg-white border-[#E4DDD2]',
      iconWrap: 'bg-[#F4EFE7] text-[#35463E]',
      valueText: 'text-[#14221C]',
      hoverBorder: 'hover:border-[#20674F]/45',
    },
    emerald: {
      card: 'bg-white border-[#E4DDD2]',
      iconWrap: 'bg-[#E1EFE6] text-[#20674F]',
      valueText: 'text-[#174D3B]',
      hoverBorder: 'hover:border-[#20674F]/55',
    },
    mint: {
      card: 'bg-[#F2F8F4] border-[#CDE2D4]',
      iconWrap: 'bg-white text-[#20674F] shadow-2xs',
      valueText: 'text-[#174D3B]',
      hoverBorder: 'hover:border-[#20674F]/55',
    },
    terracotta: {
      card: 'bg-white border-[#E4DDD2]',
      iconWrap: 'bg-[#C25B36]/12 text-[#C25B36]',
      valueText: 'text-[#9B4222]',
      hoverBorder: 'hover:border-[#C25B36]/45',
    },
    gold: {
      card: 'bg-white border-[#E4DDD2]',
      iconWrap: 'bg-[#D6A342]/18 text-[#8A6213]',
      valueText: 'text-[#14221C]',
      hoverBorder: 'hover:border-[#D6A342]/70',
    },
  };

  const cfg = toneConfig[tone];
  const Comp = onClick ? 'button' : 'div';

  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`group w-full text-left border rounded-2xl ${compact ? 'p-4' : 'p-5'} transition-all duration-150 shadow-2xs ${cfg.card} ${
        onClick
          ? `${cfg.hoverBorder} hover:shadow-xs focus-visible:outline-2 focus-visible:outline-[#20674F] focus-visible:outline-offset-2 cursor-pointer`
          : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-xs font-medium text-[#4C5E56] truncate">{label}</p>
            {onClick && (
              <ArrowUpRight
                className="w-3.5 h-3.5 text-[#8A9891] opacity-0 group-hover:opacity-100 group-hover:text-[#20674F] transition-opacity shrink-0"
                aria-hidden="true"
              />
            )}
          </div>
          <p
            className={`font-mono-tabular ${compact ? 'text-2xl' : 'text-2xl sm:text-[28px]'} leading-none font-bold tracking-tight ${cfg.valueText}`}
          >
            {value}
          </p>
        </div>
        <div
          className={`${compact ? 'w-9 h-9' : 'w-10 h-10'} rounded-xl flex items-center justify-center shrink-0 ${cfg.iconWrap}`}
        >
          <Icon className={compact ? 'w-4 h-4' : 'w-5 h-5'} aria-hidden="true" />
        </div>
      </div>
      {subtext && (
        <p className="text-[11px] text-[#4C5E56] mt-3 pt-2.5 border-t border-[#F0EAE0] truncate tabular-nums">
          {subtext}
        </p>
      )}
    </Comp>
  );
}

/* =========================================================
 * SORTABLE TABLE HEADER
 * ========================================================= */
export function SortableTh({
  label,
  active,
  direction,
  onClick,
  align = 'left',
  className = '',
}: {
  label: string;
  active: boolean;
  direction: SortDirection;
  onClick: () => void;
  align?: 'left' | 'right';
  className?: string;
}) {
  const Icon = !active ? ArrowUpDown : direction === 'asc' ? ArrowUp : ArrowDown;
  return (
    <th
      aria-sort={active ? (direction === 'asc' ? 'ascending' : 'descending') : 'none'}
      className={`py-3 px-3 ${align === 'right' ? 'text-right' : 'text-left'} ${className}`}
    >
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex items-center gap-1 text-[11px] font-semibold transition-colors whitespace-nowrap rounded focus-visible:outline-2 focus-visible:outline-[#20674F] ${
          active ? 'text-[#20674F]' : 'text-[#4C5E56] hover:text-[#14221C]'
        } ${align === 'right' ? 'flex-row-reverse' : ''}`}
      >
        <span>{label}</span>
        <Icon className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
      </button>
    </th>
  );
}

/* =========================================================
 * STATUS BADGE (Explicit Text + Optional Icon, Restraint)
 * ========================================================= */
export type StatusTone = 'emerald' | 'mint' | 'terracotta' | 'gold' | 'neutral' | 'danger';

export function StatusBadge({
  label,
  tone = 'neutral',
  icon: Icon,
}: {
  label: string;
  tone?: StatusTone;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  const styles: Record<StatusTone, string> = {
    emerald: 'bg-[#E1EFE6] text-[#174D3B] border-[#C6DFCF]',
    mint: 'bg-[#E1EFE6]/60 text-[#20674F] border-[#D3E5D9]',
    terracotta: 'bg-[#C25B36]/12 text-[#A04626] border-[#C25B36]/25',
    gold: 'bg-[#D6A342]/18 text-[#7C5710] border-[#D6A342]/35',
    danger: 'bg-red-50 text-red-800 border-red-200',
    neutral: 'bg-[#F4EFE7] text-[#4C5E56] border-[#DFD8CC]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap shrink-0 ${styles[tone]}`}
    >
      {Icon && <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />}
      {label}
    </span>
  );
}

/* =========================================================
 * SEARCH BAR & FILTER BAR
 * ========================================================= */
export function SearchInput({
  value,
  onChange,
  placeholder = 'খুঁজুন...',
  ariaLabel,
  className = '',
}: {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className="w-4 h-4 text-[#4C5E56] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="text"
        role="searchbox"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full h-10 pl-9 pr-8 bg-[#FAF7F2] border border-[#DED7CB] rounded-xl text-sm text-[#14221C] placeholder:text-[#78877F] focus:bg-white focus:border-[#20674F] focus:ring-2 focus:ring-[#20674F]/15 focus:outline-none transition-all"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="অনুসন্ধান মুছুন"
          className="w-6 h-6 rounded-md flex items-center justify-center text-[#4C5E56] hover:bg-[#EFE9DF] hover:text-[#14221C] absolute right-2 top-1/2 -translate-y-1/2"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

/* =========================================================
 * EMPTY STATE & LOADING SKELETON
 * ========================================================= */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="py-12 px-4 text-center space-y-3">
      <div className="w-12 h-12 rounded-2xl bg-[#F4EFE7] border border-[#E2DBD0] text-[#20674F] flex items-center justify-center mx-auto">
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div className="space-y-1 max-w-md mx-auto">
        <p className="text-sm font-bold text-[#14221C]">{title}</p>
        {description && <p className="text-xs text-[#4C5E56] leading-relaxed">{description}</p>}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-[#EFE9DF] animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-10 h-10 rounded-xl bg-[#EFE9DF] shrink-0" />
            <div className="space-y-2 flex-1 max-w-xs">
              <div className="h-3.5 bg-[#EFE9DF] rounded w-3/4" />
              <div className="h-3 bg-[#F4EFE7] rounded w-1/2" />
            </div>
          </div>
          <div className="h-6 w-20 bg-[#EFE9DF] rounded-md" />
        </div>
      ))}
    </div>
  );
}

/* =========================================================
 * PAGINATION BAR
 * ========================================================= */
export function PaginationBar({
  page,
  totalPages,
  totalItems,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="px-5 py-3.5 border-t border-[#EFE9DF] flex items-center justify-between gap-3 text-xs text-[#4C5E56]">
      <span className="tabular-nums">
        মোট {totalItems} টি আইটেম · পৃষ্ঠা {page} / {totalPages}
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, page - 1))}
          disabled={page <= 1}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] disabled:opacity-40"
          aria-label="আগের পৃষ্ঠা"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          আগে
        </button>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DED7CB] bg-white hover:bg-[#F4EFE7] disabled:opacity-40"
          aria-label="পরের পৃষ্ঠা"
        >
          পরে
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

/* =========================================================
 * MODAL & SLIDE-OVER DRAWER
 * ========================================================= */
export function AdminModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#14221C]/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative w-full ${maxWidth} max-h-[90vh] flex flex-col bg-white border border-[#E2DBD0] rounded-2xl shadow-xl overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-[#EFE9DF] flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#14221C]">{title}</h2>
            {subtitle && <p className="text-xs text-[#4C5E56] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#4C5E56] hover:bg-[#F4EFE7] hover:text-[#14221C] transition-colors shrink-0"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function SlideDrawer({
  open,
  onClose,
  title,
  subtitle,
  children,
  widthClass = 'max-w-lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  widthClass?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#14221C]/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative w-full ${widthClass} h-full bg-white border-l border-[#E2DBD0] shadow-2xl flex flex-col overflow-hidden`}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-[#EFE9DF] flex items-start justify-between gap-4 shrink-0 bg-white">
          <div className="min-w-0">
            <h2 className="font-mono-tabular text-base sm:text-lg font-bold text-[#14221C] truncate">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-[#4C5E56] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-[#4C5E56] hover:bg-[#F4EFE7] hover:text-[#14221C] transition-colors shrink-0"
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">{children}</div>
      </div>
    </div>
  );
}

/* =========================================================
 * CONFIRM DESTRUCTIVE ACTION MODAL
 * ========================================================= */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'নিশ্চিত মুছুন',
  cancelLabel = 'বাতিল',
  loading = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <AdminModal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <div className="space-y-5">
        <div className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FDF2EE] border border-[#C25B36]/25 text-xs sm:text-sm text-[#7B3017] leading-relaxed">
          <AlertTriangle className="w-5 h-5 text-[#C25B36] shrink-0 mt-0.5" aria-hidden="true" />
          <p>{message}</p>
        </div>
        <div className="flex items-center justify-end gap-2.5">
          <AdminButton variant="outline" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </AdminButton>
          <AdminButton variant="danger" onClick={onConfirm} disabled={loading}>
            {loading ? 'প্রক্রিয়া চলছে...' : confirmLabel}
          </AdminButton>
        </div>
      </div>
    </AdminModal>
  );
}

/* =========================================================
 * TOAST NOTIFICATIONS
 * ========================================================= */
export function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  const iconMap = {
    success: CheckCircle2,
    error: AlertCircle,
    warning: AlertTriangle,
    info: Info,
  };

  const styleMap = {
    success: 'bg-white border-[#20674F]/35 text-[#174D3B]',
    error: 'bg-white border-[#C25B36]/45 text-[#9A3412]',
    warning: 'bg-white border-[#D6A342]/60 text-[#7C5710]',
    info: 'bg-white border-[#DED7CB] text-[#14221C]',
  };

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)]"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const Icon = iconMap[t.variant];
        return (
          <div
            key={t.id}
            className={`flex items-start gap-2.5 p-3.5 rounded-xl border shadow-lg text-xs sm:text-sm font-medium ${styleMap[t.variant]}`}
          >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <p className="flex-1 leading-snug">{t.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-[#4C5E56] hover:text-[#14221C] shrink-0"
              aria-label="বিজ্ঞপ্তি বন্ধ করুন"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

/* =========================================================
 * FORM FIELD HELPERS
 * ========================================================= */
export const adminInputClass =
  'w-full h-10 px-3.5 bg-[#FAF7F2] border border-[#DED7CB] rounded-xl text-sm text-[#14221C] placeholder:text-[#78877F] focus:bg-white focus:border-[#20674F] focus:outline-none transition-colors';

export const adminTextareaClass =
  'w-full p-3.5 bg-[#FAF7F2] border border-[#DED7CB] rounded-xl text-sm text-[#14221C] placeholder:text-[#78877F] focus:bg-white focus:border-[#20674F] focus:outline-none transition-colors';

export const adminSelectClass =
  'w-full h-10 px-3 bg-[#FAF7F2] border border-[#DED7CB] rounded-xl text-sm text-[#14221C] focus:bg-white focus:border-[#20674F] focus:outline-none transition-colors';
