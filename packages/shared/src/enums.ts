export const USER_ROLES = [
  'INDIVIDUAL_FREELANCER',
  'PROPERTY_CONSULTANT',
  'DEALER_ADMIN',
  'AGENCY_MEMBER',
  'BUILDER_USER',
  'OPS_ADMIN',
  'SUPER_ADMIN',
] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const PARTNER_ROLES = [
  'INDIVIDUAL_FREELANCER',
  'PROPERTY_CONSULTANT',
  'DEALER_ADMIN',
  'AGENCY_MEMBER',
] as const;
export type PartnerRole = (typeof PARTNER_ROLES)[number];

export const ADMIN_ROLES = ['OPS_ADMIN', 'SUPER_ADMIN'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export const USER_STATUSES = [
  'PENDING_VERIFICATION',
  'ACTIVE',
  'SUSPENDED',
  'DELETED',
] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export const OTP_PURPOSES = [
  'SIGNUP',
  'LOGIN',
  'BUYER_CONSENT',
  'ADMIN_MFA_RESET',
] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

export const DOCUMENT_OWNER_TYPES = [
  'USER',
  'AGENCY',
  'BUILDER',
  'PROJECT',
  'BOOKING',
  'DISPUTE',
] as const;
export type DocumentOwnerType = (typeof DOCUMENT_OWNER_TYPES)[number];

export const VERIFICATION_STATUSES = [
  'NOT_SUBMITTED',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
  'NEEDS_REUPLOAD',
  'EXPIRED',
  'SUSPENDED',
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const PARTNER_KINDS = [
  'FREELANCER',
  'CONSULTANT',
  'DEALER_ADMIN',
  'AGENCY_MEMBER',
] as const;
export type PartnerKind = (typeof PARTNER_KINDS)[number];

export const SELF_REGISTER_PARTNER_KINDS = [
  'FREELANCER',
  'CONSULTANT',
  'DEALER_ADMIN',
] as const;
export type SelfRegisterPartnerKind = (typeof SELF_REGISTER_PARTNER_KINDS)[number];

export const AGENCY_MEMBER_ROLES = ['OWNER', 'MANAGER', 'ASSOCIATE'] as const;
export type AgencyMemberRole = (typeof AGENCY_MEMBER_ROLES)[number];

export const BUILDER_MEMBER_ROLES = [
  'OWNER',
  'SALES_MANAGER',
  'FINANCE',
  'VIEWER',
] as const;
export type BuilderMemberRole = (typeof BUILDER_MEMBER_ROLES)[number];

export const PROJECT_APPROVAL_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'LIVE',
  'PAUSED',
  'REJECTED',
  'ARCHIVED',
] as const;
export type ProjectApprovalStatus = (typeof PROJECT_APPROVAL_STATUSES)[number];

export const POSSESSION_STATUSES = [
  'NEW_LAUNCH',
  'UNDER_CONSTRUCTION',
  'READY_TO_MOVE',
] as const;
export type PossessionStatus = (typeof POSSESSION_STATUSES)[number];

export const AVAILABILITY_STATUSES = [
  'AVAILABLE',
  'LIMITED',
  'SOLD_OUT',
] as const;
export type AvailabilityStatus = (typeof AVAILABILITY_STATUSES)[number];

export const PROJECT_MEDIA_TYPES = [
  'IMAGE',
  'BROCHURE',
  'FLOOR_PLAN',
  'VIDEO',
] as const;
export type ProjectMediaType = (typeof PROJECT_MEDIA_TYPES)[number];

export const COMMISSION_ROUTES = ['DIRECT', 'PLATFORM'] as const;
export type CommissionRoute = (typeof COMMISSION_ROUTES)[number];

export const PARTNER_TIER_CODES = ['STANDARD', 'GOLD', 'PLATINUM'] as const;
export type PartnerTierCode = (typeof PARTNER_TIER_CODES)[number];

export const LEAD_STATUSES = [
  'SUBMITTED',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'SITE_VISIT',
  'NEGOTIATION',
  'BOOKED',
  'CANCELLED',
  'DISPUTED',
] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const CONSENT_CHANNELS = [
  'OTP_SMS',
  'OTP_WHATSAPP',
  'WEB_CONSENT_LINK',
] as const;
export type ConsentChannel = (typeof CONSENT_CHANNELS)[number];

export const DISPUTE_CATEGORIES = [
  'DUPLICATE_OWNERSHIP',
  'REJECTION_APPEAL',
  'PROTECTION_EXPIRY',
  'COMMISSION_DISPUTE',
  'OTHER',
] as const;
export type DisputeCategory = (typeof DISPUTE_CATEGORIES)[number];

export const DISPUTE_STATUSES = [
  'OPEN',
  'UNDER_REVIEW',
  'RESOLVED_UPHELD',
  'RESOLVED_OVERTURNED',
  'CLOSED',
] as const;
export type DisputeStatus = (typeof DISPUTE_STATUSES)[number];

export const BOOKING_STATUSES = ['SUBMITTED', 'VERIFIED', 'CANCELLED'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const LEDGER_ENTRY_TYPES = [
  'ESTIMATED',
  'UNDER_VERIFICATION',
  'APPROVED',
  'RECEIVED_FROM_BUILDER',
  'PAID_TO_PARTNER',
  'TDS_DEDUCTION',
  'GST_COMPONENT',
  'ADJUSTMENT',
  'CANCELLATION',
  'REVERSAL',
] as const;
export type LedgerEntryType = (typeof LEDGER_ENTRY_TYPES)[number];

export const LEDGER_BUCKETS = [
  'PARTNER_RECEIVABLE',
  'PLATFORM_FEE',
  'TAX_DEDUCTION',
  'SETTLEMENT_OUTFLOW',
] as const;
export type LedgerBucket = (typeof LEDGER_BUCKETS)[number];

export const INQUIRY_TYPES = [
  'BUILDER',
  'DEALER',
  'FREELANCER',
  'GENERAL',
] as const;
export type InquiryType = (typeof INQUIRY_TYPES)[number];

export const INQUIRY_STATUSES = [
  'NEW',
  'CONTACTED',
  'CONVERTED',
  'CLOSED',
] as const;
export type InquiryStatus = (typeof INQUIRY_STATUSES)[number];

export const TICKET_STATUSES = [
  'OPEN',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const NOTIFICATION_CHANNELS = [
  'IN_APP',
  'EMAIL',
  'SMS',
  'WHATSAPP',
] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];

export const NOTIFICATION_STATUSES = [
  'QUEUED',
  'SENT',
  'FAILED',
  'READ',
] as const;
export type NotificationStatus = (typeof NOTIFICATION_STATUSES)[number];

export function isAdminRole(role: string): role is AdminRole {
  return (ADMIN_ROLES as readonly string[]).includes(role);
}

export function isPartnerRole(role: string): role is PartnerRole {
  return (PARTNER_ROLES as readonly string[]).includes(role);
}
