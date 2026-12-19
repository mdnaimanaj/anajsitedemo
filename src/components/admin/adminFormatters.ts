import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileClock,
  PackageCheck,
  PhoneCall,
  XCircle,
} from 'lucide-react';
import type { ComponentType } from 'react';
import type { StatusTone } from './AdminUI.tsx';

export function getOrderStatusMeta(status: string): {
  label: string;
  tone: StatusTone;
  icon: ComponentType<{ className?: string }>;
} {
  switch (status) {
    case 'new':
      return { label: 'নতুন (New)', tone: 'gold', icon: Clock };
    case 'contacted':
      return { label: 'যোগাযোগ করা হয়েছে', tone: 'mint', icon: PhoneCall };
    case 'confirmed':
      return { label: 'নিশ্চিতকৃত', tone: 'emerald', icon: PackageCheck };
    case 'completed':
      return { label: 'সম্পন্ন', tone: 'emerald', icon: CheckCircle2 };
    case 'cancelled':
      return { label: 'বাতিল', tone: 'danger', icon: XCircle };
    default:
      return { label: status, tone: 'neutral', icon: Clock };
  }
}

export function getApplicationStatusMeta(status: string): {
  label: string;
  tone: StatusTone;
  icon: ComponentType<{ className?: string }>;
} {
  switch (status) {
    case 'new':
      return { label: 'নতুন', tone: 'gold', icon: Clock };
    case 'under_review':
      return { label: 'পর্যালোচনাধীন', tone: 'mint', icon: FileClock };
    case 'shortlisted':
      return { label: 'সংক্ষিপ্ত তালিকাভুক্ত', tone: 'emerald', icon: CheckCircle2 };
    case 'approved':
      return { label: 'অনুমোদিত', tone: 'emerald', icon: CheckCircle2 };
    case 'rejected':
      return { label: 'প্রত্যাখ্যাত', tone: 'danger', icon: XCircle };
    default:
      return { label: status, tone: 'neutral', icon: Clock };
  }
}

export function getApplicationTypeLabel(type: string): string {
  if (type === 'career') return 'চাকরি (Career)';
  if (type === 'investor') return 'বিনিয়োগ (Investor)';
  return 'হোলসেল পার্টনার';
}

export function getAvailabilityMeta(avail: string): {
  label: string;
  tone: StatusTone;
  icon: ComponentType<{ className?: string }>;
} {
  switch (avail) {
    case 'in_stock':
      return { label: 'স্টকে আছে', tone: 'emerald', icon: CheckCircle2 };
    case 'limited':
      return { label: 'সীমিত স্টক', tone: 'gold', icon: AlertTriangle };
    case 'out_of_stock':
      return { label: 'স্টক নেই', tone: 'danger', icon: XCircle };
    default:
      return { label: avail, tone: 'neutral', icon: Clock };
  }
}

export function formatAdminDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatAdminDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function normalizeWhatsappPhone(raw: string): string {
  const digits = raw.replace(/[^\d]/g, '');
  if (digits.startsWith('01') && digits.length === 11) {
    return `88${digits}`;
  }
  return digits;
}
