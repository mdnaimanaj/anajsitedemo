import type { BusinessType } from './index.ts';

export type AdminSectionId =
  | 'dashboard'
  | 'grocery-products'
  | 'grocery-categories'
  | 'grocery-orders'
  | 'wholesale-products'
  | 'wholesale-categories'
  | 'wholesale-orders'
  | 'social-accounts'
  | 'social-videos'
  | 'social-logs'
  | 'applications-career'
  | 'applications-investor'
  | 'applications-partner'
  | 'settings-whatsapp'
  | 'settings-company'
  | 'settings-website';

export interface DashboardStats {
  groceryProducts: number;
  wholesaleProducts: number;
  newGroceryOrders: number;
  newWholesaleOrders: number;
  jobApplications: number;
  investorApplications: number;
  partnerApplications: number;
}

export interface BackupEntry {
  filename: string;
  sizeBytes: number;
  createdAt: string;
}

export interface AdminOrderItem {
  id: number;
  productNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
}

export interface AdminOrderEvent {
  id: number;
  orderId: number;
  eventType: string;
  actor: string;
  note: string;
  createdAt: string;
}

export interface AdminOrder {
  id: number;
  orderNumber: string;
  businessType: BusinessType;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes: string;
  orderStatus: string;
  createdAt: string;
  updatedAt?: string;
  items: AdminOrderItem[];
  events?: AdminOrderEvent[];
}

export interface AdminApplication {
  id: number;
  applicationNumber: string;
  applicationType: 'career' | 'investor' | 'wholesale_partner';
  applicantName: string;
  phone: string;
  email: string;
  address: string;
  cvFilePath: string;
  applicationStatus: string;
  internalNotes: string;
  createdAt: string;
  updatedAt?: string;
  formDataParsed: Record<string, unknown>;
}

export interface ToastMessage {
  id: number;
  variant: 'success' | 'error' | 'warning' | 'info';
  message: string;
}

export type SortDirection = 'asc' | 'desc';

export interface AdminNotificationItem {
  id: string;
  title: string;
  subtitle: string;
  targetSection: AdminSectionId;
  targetFilter?: string;
  tone: 'emerald' | 'terracotta' | 'gold';
  createdAt?: string;
}

