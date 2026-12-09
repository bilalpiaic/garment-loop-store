import type { AdminUser, Customer } from "@/lib/identity";

/** Customer fields safe to return to the browser / GDPR export extras. */
export type PublicCustomer = {
  id: string;
  email: string;
  phone?: string;
  fullName?: string;
  notes?: string;
  tags?: string[];
  createdAt: string;
  lastLoginAt?: string;
  loyaltyPoints?: number;
  anonymizedAt?: string;
  totpEnabled: boolean;
  totpEnabledAt?: string;
  googleLinked: boolean;
};

/**
 * Strip authenticator secrets and backup hashes before any client response.
 * Never include totpSecret / totpBackupHashes in JSON APIs or RSC payloads.
 */
export function publicCustomer(customer: Customer): PublicCustomer {
  return {
    id: customer.id,
    email: customer.email,
    phone: customer.phone,
    fullName: customer.fullName,
    notes: customer.notes,
    tags: customer.tags,
    createdAt: customer.createdAt,
    lastLoginAt: customer.lastLoginAt,
    loyaltyPoints: customer.loyaltyPoints,
    anonymizedAt: customer.anonymizedAt,
    totpEnabled: Boolean(customer.totpEnabled && customer.totpSecret),
    totpEnabledAt: customer.totpEnabledAt,
    googleLinked: Boolean(customer.googleSub),
  };
}

export function publicAdminUser(user: AdminUser) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    active: user.active,
    createdAt: user.createdAt,
    lastLoginAt: user.lastLoginAt,
    mfaEnabled: Boolean(user.mfaEnabled && user.mfaSecret),
    googleLinked: Boolean(user.googleSub),
  };
}
