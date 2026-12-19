export type BusinessType = 'grocery' | 'wholesale';

export type AvailabilityStatus = 'in_stock' | 'limited' | 'out_of_stock';

export interface Category {
  id: number;
  name: string;
  slug: string;
  businessType: BusinessType;
  description: string;
  sortOrder: number;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  image: string;
  categoryId: number;
  businessType: BusinessType;
  brand: string;
  unit: string;
  availability: AvailabilityStatus;
  isFeatured?: number;
}

export interface CartItem {
  productId: number;
  name: string;
  brand: string;
  unit: string;
  image: string;
  businessType: BusinessType;
  quantity: number;
}

export interface SiteInfo {
  companyName: string;
  logoUrl: string;
  address: string;
  phone: string;
  email: string;
  jobContact: string;
  investmentContact: string;
  partnershipContact: string;
  socialLinks: {
    facebook: string;
    instagram: string;
    linkedin: string;
    tiktok: string;
  };
  about: {
    intro: string;
    history: string;
    mission: string;
    vision: string;
    grocery: string;
    wholesale: string;
    whyUs: string;
  };
  groceryWhatsappConfigured: boolean;
  wholesaleWhatsappConfigured: boolean;
}

export interface OrderConfirmation {
  orderNumber: string;
  businessType: BusinessType;
  createdAt: string;
  whatsappUrl: string;
  destinationConfigured: boolean;
  items: Array<{
    productName: string;
    unit: string;
    quantity: number;
  }>;
}

export type SocialPlatform = 'facebook' | 'tiktok';

export interface SocialVideo {
  id: number;
  socialAccountId: number;
  platform: SocialPlatform;
  platformVideoId: string;
  accountName: string;
  accountHandle?: string;
  title: string;
  description: string;
  embedUrl: string;
  permalinkUrl: string;
  thumbnailUrl: string;
  publishedAt: string;
  fetchedAt: string;
  isVisible: number;
  isFeatured: number;
  displayOrder: number;
}

export interface SocialAccountInfo {
  id: number;
  platform: SocialPlatform;
  accountId: string;
  accountName: string;
  accountHandle: string;
  avatarUrl: string;
  tokenExpiresAt: string;
  scope: string;
  autoSyncEnabled: number;
  syncIntervalMinutes: number;
  lastSyncedAt: string;
  lastSyncError: string;
  authStatus: 'connected' | 'expired' | 'disconnected' | 'error' | string;
  videoCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface SocialSyncLogItem {
  id: number;
  socialAccountId: number;
  platform: SocialPlatform;
  accountName: string;
  syncType: 'manual' | 'scheduled' | 'webhook' | 'oauth' | string;
  status: 'success' | 'error' | 'partial' | string;
  videosSynced: number;
  errorMessage: string;
  startedAt: string;
  finishedAt: string;
}
