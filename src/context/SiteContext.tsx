import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type { SiteInfo } from '../types/index.ts';

const defaultSiteInfo: SiteInfo = {
  companyName: 'সুন্দরবন গ্রোসারি ও পাইকারি বাজার',
  logoUrl: '',
  address: 'হাউজ ৪২, রোড ১২, মতিঝিল বাণিজ্যিক এলাকা, ঢাকা-১০০০, বাংলাদেশ',
  phone: '+880 1700-000000',
  email: 'info@sundarban-trade.example',
  jobContact: 'careers@sundarban-trade.example',
  investmentContact: 'invest@sundarban-trade.example',
  partnershipContact: 'wholesale@sundarban-trade.example',
  socialLinks: {
    facebook: '',
    instagram: '',
    linkedin: '',
    tiktok: '',
  },
  about: {
    intro: '',
    history: '',
    mission: '',
    vision: '',
    grocery: '',
    wholesale: '',
    whyUs: '',
  },
  groceryWhatsappConfigured: false,
  wholesaleWhatsappConfigured: false,
};

interface SiteContextValue {
  siteInfo: SiteInfo;
  refreshSiteInfo: () => Promise<void>;
}

const SiteContext = createContext<SiteContextValue>({
  siteInfo: defaultSiteInfo,
  refreshSiteInfo: async () => {},
});

export function SiteProvider({ children }: { children: React.ReactNode }) {
  const [siteInfo, setSiteInfo] = useState<SiteInfo>(defaultSiteInfo);

  const refreshSiteInfo = useCallback(async () => {
    try {
      const res = await fetch('/api/public/site-info');
      if (res.ok) {
        const data = (await res.json()) as SiteInfo;
        setSiteInfo(data);
      }
    } catch {
      // Keep defaults on transient network error
    }
  }, []);

  useEffect(() => {
    refreshSiteInfo();
  }, [refreshSiteInfo]);

  return (
    <SiteContext.Provider value={{ siteInfo, refreshSiteInfo }}>
      {children}
    </SiteContext.Provider>
  );
}

export function useSite() {
  return useContext(SiteContext);
}
