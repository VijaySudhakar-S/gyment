'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { GymAdminContextType } from '@/types/gymAdminContext';
import type { GymAvailablePlan, GymentPlanTier, GymFeatureName } from '@/types/gymAdmin';
import { analyticsAtLeast, type AnalyticsLevel } from '@/constants/planFeatures';
import { hasPlanFeature } from '@/utils/gymAdminHelpers';
import { subscriptionApi } from '@/lib/api/gymadmin/settings.api';

const GymAdminContext = createContext<GymAdminContextType | undefined>(undefined);

export const GymAdminProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState<boolean>(false);
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  // Same value on server and first client render (avoids a hydration mismatch); filled in after mount.
  const [gymName, setGymNameState] = useState<string>('');
  useEffect(() => {
    try {
      const u = JSON.parse(localStorage.getItem('gyment_user') || '{}');
      const n = u.gymName || u.gym?.name;
      if (n) {
        const h = setTimeout(() => setGymNameState(n), 0);
        return () => clearTimeout(h);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const setGymName = (name: string) => {
    setGymNameState(name);
    if (typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('gyment_user');
        const userObj = raw ? JSON.parse(raw) : {};
        userObj.gymName = name;
        if (userObj.gym) userObj.gym.name = name;
        localStorage.setItem('gyment_user', JSON.stringify(userObj));
      } catch (err) {
        console.error('Failed to sync gym name to storage:', err);
      }
    }
  };

  const [planTier, setPlanTier] = useState<GymentPlanTier>('pro');
  const [planName, setPlanName] = useState<string>('');
  const [price, setPrice] = useState<number>(0);
  const [yearlyPrice, setYearlyPrice] = useState<number>(0);
  const [billingCycle, setBillingCycle] = useState<string>('');
  const [renewalDate, setRenewalDate] = useState<string>('');
  const [membersText, setMembersText] = useState<string>('');
  const [staffLimitText, setStaffLimitText] = useState<string>('');
  const [dynamicFeatures, setDynamicFeatures] = useState<Record<string, boolean>>({});
  const [analyticsLevel, setAnalyticsLevel] = useState<AnalyticsLevel>('basic');
  const [planLoaded, setPlanLoaded] = useState(false);
  const [featureLimits, setFeatureLimits] = useState<Record<string, string>>({});
  const [availablePlans, setAvailablePlans] = useState<GymAvailablePlan[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState<boolean>(false);

  const refreshSubscription = useCallback(async () => {
    try {
      const res = await subscriptionApi.getSubscriptionInfo();
      if (res?.status && res?.data) {
        const gn = (res.data as { gymName?: string | null }).gymName;
        if (gn) setGymName(gn);
        const sub = res.data.subscription;
        if (sub) {
          setPlanTier(sub.planTier);
          setPlanName(sub.planName || '');
          setPrice(Number(sub.price || 0));
          setYearlyPrice(Number(sub.yearlyPrice || 0));
          setBillingCycle(sub.billingCycle || '');
          setRenewalDate(sub.renewalDate || '');
          setMembersText(sub.membersText || '');
          setStaffLimitText(sub.staffLimitText || '');
          if (sub.enabledFeatures && typeof sub.enabledFeatures === 'object') {
            setDynamicFeatures(sub.enabledFeatures);
          }
          if (sub.analyticsLevel) setAnalyticsLevel(sub.analyticsLevel);
          if (sub.limits && typeof sub.limits === 'object') {
            setFeatureLimits(sub.limits);
          }
        }
        if (Array.isArray(res.data.availablePlans)) {
          setAvailablePlans(res.data.availablePlans);
        }
      }
    } catch (err) {
      console.error('Failed to load subscription info in GymAdminContext:', err);
    } finally {
      setPlanLoaded(true);
    }
  }, []);

  useEffect(() => {
    const h = setTimeout(refreshSubscription, 0);
    return () => clearTimeout(h);
  }, [refreshSubscription]);

  // Tablets (768–1279px): start with the slim icon sidebar so content gets the room
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px) and (max-width: 1279px)');
    const apply = () => setSidebarCollapsed(mq.matches);
    const t = setTimeout(apply, 0);
    mq.addEventListener('change', apply);
    return () => {
      clearTimeout(t);
      mq.removeEventListener('change', apply);
    };
  }, []);

  const toggleSidebar = () => setSidebarCollapsed((prev) => !prev);
  const openCompareModal = () => setIsCompareModalOpen(true);
  const closeCompareModal = () => setIsCompareModalOpen(false);

  const hasFeature = (feature: GymFeatureName) => {
    return hasPlanFeature(planTier, feature, dynamicFeatures);
  };
  const hasAnalytics = (level: AnalyticsLevel) => analyticsAtLeast(analyticsLevel, level);

  return (
    <GymAdminContext.Provider
      value={{
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
        mobileSidebarOpen,
        setMobileSidebarOpen,
        isSidebarCollapsed: sidebarCollapsed,
        isMobileSidebarOpen: mobileSidebarOpen,
        selectedBranch,
        setSelectedBranch,
        gymName,
        setGymName,
        planTier,
        setPlanTier,
        planName,
        price,
        yearlyPrice,
        billingCycle,
        renewalDate,
        membersText,
        staffLimitText,
        dynamicFeatures,
        featureLimits,
        availablePlans,
        hasFeature,
        analyticsLevel,
        hasAnalytics,
        planLoaded,
        refreshSubscription,
        isCompareModalOpen,
        openCompareModal,
        closeCompareModal,
      }}
    >
      {children}
    </GymAdminContext.Provider>
  );
};

export const useGymAdmin = () => {
  const context = useContext(GymAdminContext);
  if (!context) {
    throw new Error('useGymAdmin must be used within a GymAdminProvider');
  }
  return context;
};
