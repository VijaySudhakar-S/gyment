import type { BillingSettings } from './subscription';

export interface AdminProfile {
  id: string;
  name: string;
  email: string;
  mobile: string;
  lastLogin: string | null;
  updatedAt?: string;
}

export interface BusinessDetails {
  platformName: string;
  supportEmail: string;
  supportPhone: string;
}

export interface SettingsData {
  me: AdminProfile | null;
  business: BusinessDetails;
  billing: BillingSettings;
}

export interface UpdateProfilePayload {
  name: string;
  email: string;
  mobile: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

// Back-compat aliases (older imports)
export type PlatformSettingsData = SettingsData;
export type PlatformSettingsDTO = SettingsData;
export type UpdateAdminProfileDTO = UpdateProfilePayload;
export type UpdateAdminProfilePayload = UpdateProfilePayload;
export type UpdatePlatformSettingsDTO = BusinessDetails;
export type UpdatePlatformSettingsPayload = BusinessDetails;
