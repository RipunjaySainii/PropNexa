import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  char,
  check,
  customType,
  date,
  foreignKey,
  index,
  inet,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

const citext = customType<{ data: string }>({
  dataType() {
    return 'citext';
  },
});

// =============================================================================
// ENUMS (Mirror db/schema.sql 1:1)
// =============================================================================

export const userRoleEnum = pgEnum('user_role', [
  'INDIVIDUAL_FREELANCER',
  'PROPERTY_CONSULTANT',
  'DEALER_ADMIN',
  'AGENCY_MEMBER',
  'BUILDER_USER',
  'OPS_ADMIN',
  'SUPER_ADMIN',
]);

export const userStatusEnum = pgEnum('user_status', [
  'PENDING_VERIFICATION',
  'ACTIVE',
  'SUSPENDED',
  'DELETED',
]);

export const otpPurposeEnum = pgEnum('otp_purpose', [
  'SIGNUP',
  'LOGIN',
  'BUYER_CONSENT',
  'ADMIN_MFA_RESET',
]);

export const documentOwnerTypeEnum = pgEnum('document_owner_type', [
  'USER',
  'AGENCY',
  'BUILDER',
  'PROJECT',
  'BOOKING',
  'DISPUTE',
]);

export const verificationStatusEnum = pgEnum('verification_status', [
  'NOT_SUBMITTED',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
  'NEEDS_REUPLOAD',
  'EXPIRED',
  'SUSPENDED',
]);

export const partnerKindEnum = pgEnum('partner_kind', [
  'FREELANCER',
  'CONSULTANT',
  'DEALER_ADMIN',
  'AGENCY_MEMBER',
]);

export const agencyMemberRoleEnum = pgEnum('agency_member_role', [
  'OWNER',
  'MANAGER',
  'ASSOCIATE',
]);

export const builderMemberRoleEnum = pgEnum('builder_member_role', [
  'OWNER',
  'SALES_MANAGER',
  'FINANCE',
  'VIEWER',
]);

export const projectApprovalStatusEnum = pgEnum('project_approval_status', [
  'DRAFT',
  'PENDING_REVIEW',
  'LIVE',
  'PAUSED',
  'REJECTED',
  'ARCHIVED',
]);

export const possessionStatusEnum = pgEnum('possession_status', [
  'NEW_LAUNCH',
  'UNDER_CONSTRUCTION',
  'READY_TO_MOVE',
]);

export const availabilityStatusEnum = pgEnum('availability_status', [
  'AVAILABLE',
  'LIMITED',
  'SOLD_OUT',
]);

export const projectMediaTypeEnum = pgEnum('project_media_type', [
  'IMAGE',
  'BROCHURE',
  'FLOOR_PLAN',
  'VIDEO',
]);

export const commissionRouteEnum = pgEnum('commission_route', ['DIRECT', 'PLATFORM']);

export const partnerTierCodeEnum = pgEnum('partner_tier_code', [
  'STANDARD',
  'GOLD',
  'PLATINUM',
]);

export const leadStatusEnum = pgEnum('lead_status', [
  'SUBMITTED',
  'ACCEPTED',
  'REJECTED',
  'EXPIRED',
  'SITE_VISIT',
  'NEGOTIATION',
  'BOOKED',
  'CANCELLED',
  'DISPUTED',
]);

export const consentChannelEnum = pgEnum('consent_channel', [
  'OTP_SMS',
  'OTP_WHATSAPP',
  'WEB_CONSENT_LINK',
]);

export const disputeCategoryEnum = pgEnum('dispute_category', [
  'DUPLICATE_OWNERSHIP',
  'REJECTION_APPEAL',
  'PROTECTION_EXPIRY',
  'COMMISSION_DISPUTE',
  'OTHER',
]);

export const disputeStatusEnum = pgEnum('dispute_status', [
  'OPEN',
  'UNDER_REVIEW',
  'RESOLVED_UPHELD',
  'RESOLVED_OVERTURNED',
  'CLOSED',
]);

export const bookingStatusEnum = pgEnum('booking_status', [
  'SUBMITTED',
  'VERIFIED',
  'CANCELLED',
]);

export const ledgerEntryTypeEnum = pgEnum('ledger_entry_type', [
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
]);

export const ledgerBucketEnum = pgEnum('ledger_bucket', [
  'PARTNER_RECEIVABLE',
  'PLATFORM_FEE',
  'TAX_DEDUCTION',
  'SETTLEMENT_OUTFLOW',
]);

export const inquiryTypeEnum = pgEnum('inquiry_type', [
  'BUILDER',
  'DEALER',
  'FREELANCER',
  'GENERAL',
]);

export const inquiryStatusEnum = pgEnum('inquiry_status', [
  'NEW',
  'CONTACTED',
  'CONVERTED',
  'CLOSED',
]);

export const ticketStatusEnum = pgEnum('ticket_status', [
  'OPEN',
  'IN_PROGRESS',
  'RESOLVED',
  'CLOSED',
]);

export const notificationChannelEnum = pgEnum('notification_channel', [
  'IN_APP',
  'EMAIL',
  'SMS',
  'WHATSAPP',
]);

export const notificationStatusEnum = pgEnum('notification_status', [
  'QUEUED',
  'SENT',
  'FAILED',
  'READ',
]);

// =============================================================================
// 1. EXTENSIBLE TAXONOMY & GEOGRAPHY
// =============================================================================

export const languages = pgTable('languages', {
  code: varchar('code', { length: 10 }).primaryKey(),
  name: varchar('name', { length: 60 }).notNull(),
  isActive: boolean('is_active').notNull().default(false),
  displayOrder: integer('display_order').notNull().default(0),
});

export const states = pgTable('states', {
  code: char('code', { length: 2 }).primaryKey(),
  name: varchar('name', { length: 80 }).notNull().unique(),
  reraAuthorityName: varchar('rera_authority_name', { length: 160 }).notNull(),
  reraPortalUrl: text('rera_portal_url').notNull(),
  requiresQrOnAds: boolean('requires_qr_on_ads').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
});

export const regions = pgTable('regions', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug', { length: 60 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  isActive: boolean('is_active').notNull().default(true),
  displayOrder: integer('display_order').notNull().default(0),
});

export const cities = pgTable(
  'cities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    regionId: uuid('region_id')
      .notNull()
      .references(() => regions.id),
    stateCode: char('state_code', { length: 2 })
      .notNull()
      .references(() => states.code),
    slug: varchar('slug', { length: 80 }).notNull().unique(),
    name: varchar('name', { length: 100 }).notNull(),
    isHub: boolean('is_hub').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    displayOrder: integer('display_order').notNull().default(0),
  },
  (t) => [
    index('idx_cities_region').on(t.regionId),
    index('idx_cities_state').on(t.stateCode),
  ],
);

export const propertyCategories = pgTable('property_categories', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug', { length: 60 }).notNull().unique(),
  name: varchar('name', { length: 100 }).notNull(),
  description: text('description'),
  isActive: boolean('is_active').notNull().default(true),
  displayOrder: integer('display_order').notNull().default(0),
});

// =============================================================================
// 2. IDENTITY, AUTH, MFA & COMPLIANCE DOCUMENTS
// =============================================================================

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: citext('email').unique(),
    phoneE164: varchar('phone_e164', { length: 16 }).notNull().unique(),
    fullName: varchar('full_name', { length: 160 }).notNull(),
    passwordHash: text('password_hash'),
    role: userRoleEnum('role').notNull(),
    status: userStatusEnum('status').notNull().default('PENDING_VERIFICATION'),
    totpSecretEncrypted: text('totp_secret_encrypted'),
    totpEnabled: boolean('totp_enabled').notNull().default(false),
    preferredLanguage: varchar('preferred_language', { length: 10 })
      .notNull()
      .default('en')
      .references(() => languages.code),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('chk_users_phone_e164', sql`${t.phoneE164} ~ '^\\+[1-9][0-9]{7,14}$'`)],
);

export const refreshSessions = pgTable(
  'refresh_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: char('token_hash', { length: 64 }).notNull().unique(),
    userAgent: text('user_agent'),
    ipAddress: inet('ip_address'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_refresh_sessions_user')
      .on(t.userId)
      .where(sql`${t.revokedAt} IS NULL`),
  ],
);

export const otpChallenges = pgTable(
  'otp_challenges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    purpose: otpPurposeEnum('purpose').notNull(),
    phoneE164: varchar('phone_e164', { length: 16 }).notNull(),
    codeHash: char('code_hash', { length: 64 }).notNull(),
    contextRefType: varchar('context_ref_type', { length: 40 }),
    contextRefId: uuid('context_ref_id'),
    attemptsCount: integer('attempts_count').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(5),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_otp_lookup')
      .on(t.phoneE164, t.purpose, t.expiresAt)
      .where(sql`${t.verifiedAt} IS NULL`),
    check('chk_otp_phone_e164', sql`${t.phoneE164} ~ '^\\+[1-9][0-9]{7,14}$'`),
    check(
      'chk_otp_attempts',
      sql`${t.attemptsCount} >= 0 AND ${t.attemptsCount} <= ${t.maxAttempts}`,
    ),
  ],
);

export const complianceDocuments = pgTable(
  'compliance_documents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerType: documentOwnerTypeEnum('owner_type').notNull(),
    ownerId: uuid('owner_id').notNull(),
    docType: varchar('doc_type', { length: 60 }).notNull(),
    stateCode: char('state_code', { length: 2 }).references(() => states.code),
    docNumber: varchar('doc_number', { length: 140 }),
    storageKey: text('storage_key').notNull(),
    originalFilename: varchar('original_filename', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'bigint' }).notNull(),
    expiresOn: date('expires_on'),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('PENDING_REVIEW'),
    uploadedByUserId: uuid('uploaded_by_user_id')
      .notNull()
      .references(() => users.id),
    verifiedByUserId: uuid('verified_by_user_id').references(() => users.id),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_docs_owner').on(t.ownerType, t.ownerId),
    index('idx_docs_expiry')
      .on(t.expiresOn)
      .where(sql`${t.expiresOn} IS NOT NULL AND ${t.verificationStatus} = 'APPROVED'`),
  ],
);

// =============================================================================
// 3. PARTNER PROFILES, AGENCIES & BUILDERS
// =============================================================================

export const partnerProfiles = pgTable(
  'partner_profiles',
  {
    userId: uuid('user_id')
      .primaryKey()
      .references(() => users.id, { onDelete: 'cascade' }),
    partnerKind: partnerKindEnum('partner_kind').notNull(),
    yearsExperience: smallint('years_experience'),
    primaryCityId: uuid('primary_city_id').references(() => cities.id),
    reraAgentNumber: varchar('rera_agent_number', { length: 140 }),
    reraStateCode: char('rera_state_code', { length: 2 }).references(() => states.code),
    reraValidUntil: date('rera_valid_until'),
    panLast4: char('pan_last4', { length: 4 }),
    panHash: char('pan_hash', { length: 64 }),
    kycStatus: verificationStatusEnum('kyc_status').notNull().default('NOT_SUBMITTED'),
    kycReviewedByUserId: uuid('kyc_reviewed_by_user_id').references(() => users.id),
    kycReviewedAt: timestamp('kyc_reviewed_at', { withTimezone: true }),
    kycRejectionReason: text('kyc_rejection_reason'),
    payoutAccountHolder: varchar('payout_account_holder', { length: 160 }),
    payoutAccountLast4: char('payout_account_last4', { length: 4 }),
    payoutIfsc: varchar('payout_ifsc', { length: 11 }),
    payoutBankDetailsEncrypted: text('payout_bank_details_encrypted'),
    currentTierCache: partnerTierCodeEnum('current_tier_cache').notNull().default('STANDARD'),
    tierCacheUpdatedAt: timestamp('tier_cache_updated_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_partner_kyc_status').on(t.kycStatus)],
);

export const agencies = pgTable('agencies', {
  id: uuid('id').primaryKey().defaultRandom(),
  legalName: varchar('legal_name', { length: 200 }).notNull(),
  displayName: varchar('display_name', { length: 160 }).notNull(),
  ownerUserId: uuid('owner_user_id')
    .notNull()
    .references(() => users.id),
  gstin: varchar('gstin', { length: 15 }),
  panLast4: char('pan_last4', { length: 4 }),
  panHash: char('pan_hash', { length: 64 }),
  reraAgentNumber: varchar('rera_agent_number', { length: 140 }),
  reraStateCode: char('rera_state_code', { length: 2 }).references(() => states.code),
  reraValidUntil: date('rera_valid_until'),
  verificationStatus: verificationStatusEnum('verification_status')
    .notNull()
    .default('PENDING_REVIEW'),
  verifiedByUserId: uuid('verified_by_user_id').references(() => users.id),
  verifiedAt: timestamp('verified_at', { withTimezone: true }),
  rejectionReason: text('rejection_reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const agencyMemberships = pgTable(
  'agency_memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    agencyId: uuid('agency_id')
      .notNull()
      .references(() => agencies.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    memberRole: agencyMemberRoleEnum('member_role').notNull().default('ASSOCIATE'),
    internalSplitBps: integer('internal_split_bps').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.agencyId, t.userId),
    index('idx_agency_members_user')
      .on(t.userId)
      .where(sql`${t.isActive} = true`),
  ],
);

export const builders = pgTable(
  'builders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    legalName: varchar('legal_name', { length: 220 }).notNull(),
    brandName: varchar('brand_name', { length: 160 }).notNull(),
    cinOrLlpin: varchar('cin_or_llpin', { length: 32 }),
    gstin: varchar('gstin', { length: 15 }),
    panLast4: char('pan_last4', { length: 4 }),
    panHash: char('pan_hash', { length: 64 }),
    authorizedSignatoryName: varchar('authorized_signatory_name', { length: 160 }).notNull(),
    authorizedSignatoryEmail: citext('authorized_signatory_email').notNull(),
    registeredAddress: text('registered_address').notNull(),
    hqCityId: uuid('hq_city_id').references(() => cities.id),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('PENDING_REVIEW'),
    agreementDocId: uuid('agreement_doc_id').references(() => complianceDocuments.id),
    agreementSignedAt: timestamp('agreement_signed_at', { withTimezone: true }),
    verifiedByUserId: uuid('verified_by_user_id').references(() => users.id),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_builders_status').on(t.verificationStatus)],
);

export const builderMembers = pgTable(
  'builder_members',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    builderId: uuid('builder_id')
      .notNull()
      .references(() => builders.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    memberRole: builderMemberRoleEnum('member_role').notNull().default('SALES_MANAGER'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.builderId, t.userId),
    index('idx_builder_members_user')
      .on(t.userId)
      .where(sql`${t.isActive} = true`),
  ],
);

// =============================================================================
// 4. PROJECTS, INVENTORY & VERSIONED COMMISSION MANDATES
// =============================================================================

export const projects = pgTable(
  'projects',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: varchar('slug', { length: 180 }).notNull().unique(),
    builderId: uuid('builder_id')
      .notNull()
      .references(() => builders.id),
    cityId: uuid('city_id')
      .notNull()
      .references(() => cities.id),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => propertyCategories.id),
    title: varchar('title', { length: 220 }).notNull(),
    locality: varchar('locality', { length: 180 }).notNull(),
    description: text('description').notNull(),
    approvalStatus: projectApprovalStatusEnum('approval_status').notNull().default('DRAFT'),
    isFeatured: boolean('is_featured').notNull().default(false),
    featuredUntil: timestamp('featured_until', { withTimezone: true }),
    possessionStatus: possessionStatusEnum('possession_status').notNull(),
    expectedPossessionDate: date('expected_possession_date'),
    priceMinPaise: bigint('price_min_paise', { mode: 'bigint' }).notNull(),
    priceMaxPaise: bigint('price_max_paise', { mode: 'bigint' }).notNull(),
    priceCurrency: char('price_currency', { length: 3 }).notNull().default('INR'),
    isReraExempt: boolean('is_rera_exempt').notNull().default(false),
    reraExemptionReason: text('rera_exemption_reason'),
    reraRegistrationNumber: varchar('rera_registration_number', { length: 160 }),
    reraShortCode: varchar('rera_short_code', { length: 80 }),
    reraAuthorityName: varchar('rera_authority_name', { length: 160 }),
    reraPortalUrl: text('rera_portal_url'),
    reraQrStorageKey: text('rera_qr_storage_key'),
    reraValidUntil: date('rera_valid_until'),
    primaryImageStorageKey: text('primary_image_storage_key'),
    inventoryUpdatedAt: timestamp('inventory_updated_at', { withTimezone: true }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    approvedByUserId: uuid('approved_by_user_id').references(() => users.id),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.id, t.builderId),
    index('idx_projects_public_filter')
      .on(t.approvalStatus, t.cityId, t.categoryId, t.priceMinPaise, t.priceMaxPaise)
      .where(sql`${t.approvalStatus} = 'LIVE'`),
    index('idx_projects_builder').on(t.builderId),
    index('idx_projects_featured')
      .on(t.isFeatured, t.featuredUntil)
      .where(sql`${t.approvalStatus} = 'LIVE' AND ${t.isFeatured} = true`),
  ],
);

export const projectUnits = pgTable(
  'project_units',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    unitLabel: varchar('unit_label', { length: 100 }).notNull(),
    carpetAreaSqft: numeric('carpet_area_sqft', { precision: 10, scale: 2 }),
    superAreaSqft: numeric('super_area_sqft', { precision: 10, scale: 2 }),
    basePricePaise: bigint('base_price_paise', { mode: 'bigint' }).notNull(),
    totalUnits: integer('total_units').notNull().default(0),
    availableUnits: integer('available_units').notNull().default(0),
    availabilityStatus: availabilityStatusEnum('availability_status')
      .notNull()
      .default('AVAILABLE'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_project_units_project').on(t.projectId)],
);

export const projectMedia = pgTable(
  'project_media',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    mediaType: projectMediaTypeEnum('media_type').notNull(),
    title: varchar('title', { length: 160 }),
    storageKey: text('storage_key').notNull(),
    isPublic: boolean('is_public').notNull().default(false),
    isApproved: boolean('is_approved').notNull().default(false),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_project_media_project').on(t.projectId, t.sortOrder)],
);

export const partnerTiersConfig = pgTable(
  'partner_tiers_config',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tierCode: partnerTierCodeEnum('tier_code').notNull(),
    minVerifiedBookings90d: integer('min_verified_bookings_90d').notNull(),
    platformRetentionBps: integer('platform_retention_bps').notNull(),
    rollingWindowDays: integer('rolling_window_days').notNull().default(90),
    isActive: boolean('is_active').notNull().default(true),
    effectiveFrom: timestamp('effective_from', { withTimezone: true }).notNull().defaultNow(),
    effectiveTo: timestamp('effective_to', { withTimezone: true }),
    updatedByUserId: uuid('updated_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('uq_active_tier_config')
      .on(t.tierCode)
      .where(sql`${t.isActive} = true AND ${t.effectiveTo} IS NULL`),
  ],
);

export const commissionMandates = pgTable(
  'commission_mandates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id),
    route: commissionRouteEnum('route').notNull(),
    versionNumber: integer('version_number').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    builderCommissionBps: integer('builder_commission_bps').notNull(),
    basePlatformRetentionBps: integer('base_platform_retention_bps').notNull(),
    tierDiscountsAllowed: boolean('tier_discounts_allowed').notNull().default(true),
    qualifyingEvent: text('qualifying_event').notNull(),
    paymentTimelineDays: integer('payment_timeline_days').notNull(),
    deductionsNote: text('deductions_note'),
    leadProtectionDays: integer('lead_protection_days').notNull().default(60),
    builderSlaHours: integer('builder_sla_hours').notNull().default(48),
    mandateDocId: uuid('mandate_doc_id').references(() => complianceDocuments.id),
    effectiveFrom: timestamp('effective_from', { withTimezone: true }).notNull().defaultNow(),
    effectiveTo: timestamp('effective_to', { withTimezone: true }),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id),
    approvedByUserId: uuid('approved_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    unique().on(t.projectId, t.route, t.versionNumber),
    uniqueIndex('uq_active_mandate_per_project_route')
      .on(t.projectId, t.route)
      .where(sql`${t.isActive} = true AND ${t.effectiveTo} IS NULL`),
  ],
);

// =============================================================================
// 5. LEADS, BUYER CONSENT, IMMUTABLE SNAPSHOTS & DISPUTES
// =============================================================================

export const leads = pgTable(
  'leads',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    leadCode: varchar('lead_code', { length: 32 }).notNull().unique(),
    projectId: uuid('project_id').notNull(),
    builderId: uuid('builder_id').notNull(),
    partnerUserId: uuid('partner_user_id')
      .notNull()
      .references(() => users.id),
    agencyId: uuid('agency_id').references(() => agencies.id),
    commissionRoute: commissionRouteEnum('commission_route').notNull(),
    buyerFullName: varchar('buyer_full_name', { length: 160 }).notNull(),
    buyerPhoneE164: varchar('buyer_phone_e164', { length: 16 }).notNull(),
    buyerPhoneHash: char('buyer_phone_hash', { length: 64 }).notNull(),
    buyerEmail: citext('buyer_email'),
    buyerNotes: text('buyer_notes'),
    isSameBuilderExistingLead: boolean('is_same_builder_existing_lead')
      .notNull()
      .default(false),
    status: leadStatusEnum('status').notNull().default('SUBMITTED'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
    slaDueAt: timestamp('sla_due_at', { withTimezone: true }).notNull(),
    builderRespondedAt: timestamp('builder_responded_at', { withTimezone: true }),
    builderRejectionReason: text('builder_rejection_reason'),
    protectionExpiresAt: timestamp('protection_expires_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'fk_lead_project_builder',
      columns: [t.projectId, t.builderId],
      foreignColumns: [projects.id, projects.builderId],
    }),
    unique().on(t.id, t.projectId, t.builderId, t.partnerUserId),
    uniqueIndex('uq_active_lead_per_project_buyer')
      .on(t.projectId, t.buyerPhoneHash)
      .where(
        sql`${t.status} IN ('SUBMITTED', 'ACCEPTED', 'SITE_VISIT', 'NEGOTIATION', 'BOOKED', 'DISPUTED')`,
      ),
    index('idx_leads_builder_inbox').on(t.builderId, t.status, t.slaDueAt),
    index('idx_leads_partner').on(t.partnerUserId, t.status, t.submittedAt),
    index('idx_leads_same_builder_check').on(t.builderId, t.buyerPhoneHash),
    index('idx_leads_protection_expiry')
      .on(t.protectionExpiresAt)
      .where(sql`${t.status} IN ('ACCEPTED', 'SITE_VISIT', 'NEGOTIATION')`),
  ],
);

export const buyerConsents = pgTable('buyer_consents', {
  id: uuid('id').primaryKey().defaultRandom(),
  leadId: uuid('lead_id')
    .notNull()
    .unique()
    .references(() => leads.id),
  otpChallengeId: uuid('otp_challenge_id')
    .notNull()
    .unique()
    .references(() => otpChallenges.id),
  buyerPhoneHash: char('buyer_phone_hash', { length: 64 }).notNull(),
  consentVersion: varchar('consent_version', { length: 24 }).notNull(),
  purposeTextSnapshot: text('purpose_text_snapshot').notNull(),
  noticeLanguage: varchar('notice_language', { length: 10 })
    .notNull()
    .default('en')
    .references(() => languages.code),
  verifiedVia: consentChannelEnum('verified_via').notNull(),
  consentedAt: timestamp('consented_at', { withTimezone: true }).notNull(),
  ipAddress: inet('ip_address'),
  withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
});

export const leadCommercialTerms = pgTable('lead_commercial_terms', {
  id: uuid('id').primaryKey().defaultRandom(),
  leadId: uuid('lead_id')
    .notNull()
    .unique()
    .references(() => leads.id),
  mandateId: uuid('mandate_id')
    .notNull()
    .references(() => commissionMandates.id),
  mandateVersionNumber: integer('mandate_version_number').notNull(),
  commissionRoute: commissionRouteEnum('commission_route').notNull(),
  builderCommissionBps: integer('builder_commission_bps').notNull(),
  basePlatformRetentionBps: integer('base_platform_retention_bps').notNull(),
  tierDiscountsAllowed: boolean('tier_discounts_allowed').notNull(),
  qualifyingEventSnapshot: text('qualifying_event_snapshot').notNull(),
  paymentTimelineDays: integer('payment_timeline_days').notNull(),
  deductionsNoteSnapshot: text('deductions_note_snapshot'),
  leadProtectionDays: integer('lead_protection_days').notNull(),
  builderSlaHours: integer('builder_sla_hours').notNull(),
  snapshottedAt: timestamp('snapshotted_at', { withTimezone: true }).notNull().defaultNow(),
});

export const leadStatusHistory = pgTable(
  'lead_status_history',
  {
    id: bigint('id', { mode: 'bigint' }).generatedAlwaysAsIdentity().primaryKey(),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id),
    fromStatus: leadStatusEnum('from_status'),
    toStatus: leadStatusEnum('to_status').notNull(),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    actorRole: userRoleEnum('actor_role'),
    reason: text('reason'),
    metadata: jsonb('metadata').notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_lead_status_history_lead').on(t.leadId, t.createdAt)],
);

export const leadDisputes = pgTable(
  'lead_disputes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    disputeCode: varchar('dispute_code', { length: 32 }).notNull().unique(),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id),
    raisedByUserId: uuid('raised_by_user_id')
      .notNull()
      .references(() => users.id),
    competingLeadId: uuid('competing_lead_id').references(() => leads.id),
    category: disputeCategoryEnum('category').notNull(),
    description: text('description').notNull(),
    evidenceStorageKeys: jsonb('evidence_storage_keys').notNull().default([]),
    status: disputeStatusEnum('status').notNull().default('OPEN'),
    assignedAdminId: uuid('assigned_admin_id').references(() => users.id),
    resolutionNote: text('resolution_note'),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('idx_disputes_status').on(t.status, t.createdAt)],
);

// =============================================================================
// 6. BOOKINGS & APPEND-ONLY COMMISSION LEDGER
// =============================================================================

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    bookingCode: varchar('booking_code', { length: 32 }).notNull().unique(),
    leadId: uuid('lead_id').notNull().unique(),
    projectId: uuid('project_id').notNull(),
    builderId: uuid('builder_id').notNull(),
    partnerUserId: uuid('partner_user_id').notNull(),
    agencyId: uuid('agency_id').references(() => agencies.id),
    unitIdentifier: varchar('unit_identifier', { length: 120 }).notNull(),
    saleValuePaise: bigint('sale_value_paise', { mode: 'bigint' }).notNull(),
    bookingAmountPaise: bigint('booking_amount_paise', { mode: 'bigint' }),
    bookingDate: date('booking_date').notNull(),
    evidenceStorageKey: text('evidence_storage_key'),
    status: bookingStatusEnum('status').notNull().default('SUBMITTED'),
    verifiedByUserId: uuid('verified_by_user_id').references(() => users.id),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    cancellationReason: text('cancellation_reason'),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    lockedCommissionRoute: commissionRouteEnum('locked_commission_route'),
    lockedBuilderCommissionBps: integer('locked_builder_commission_bps'),
    lockedPartnerTier: partnerTierCodeEnum('locked_partner_tier'),
    lockedRollingBookingsCount: integer('locked_rolling_bookings_count'),
    lockedPlatformRetentionBps: integer('locked_platform_retention_bps'),
    lockedGrossCommissionPaise: bigint('locked_gross_commission_paise', { mode: 'bigint' }),
    lockedPlatformSharePaise: bigint('locked_platform_share_paise', { mode: 'bigint' }),
    lockedPartnerGrossSharePaise: bigint('locked_partner_gross_share_paise', {
      mode: 'bigint',
    }),
    tierLockedAt: timestamp('tier_locked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'fk_booking_lead_consistency',
      columns: [t.leadId, t.projectId, t.builderId, t.partnerUserId],
      foreignColumns: [leads.id, leads.projectId, leads.builderId, leads.partnerUserId],
    }),
    index('idx_bookings_tier_window')
      .on(t.partnerUserId, t.verifiedAt)
      .where(sql`${t.status} = 'VERIFIED' AND ${t.verifiedAt} IS NOT NULL`),
    index('idx_bookings_builder').on(t.builderId, t.status),
  ],
);

export const commissionLedgerEntries = pgTable(
  'commission_ledger_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    entrySeq: bigint('entry_seq', { mode: 'bigint' }).generatedAlwaysAsIdentity().unique(),
    bookingId: uuid('booking_id')
      .notNull()
      .references(() => bookings.id),
    leadId: uuid('lead_id')
      .notNull()
      .references(() => leads.id),
    partnerUserId: uuid('partner_user_id')
      .notNull()
      .references(() => users.id),
    agencyId: uuid('agency_id').references(() => agencies.id),
    commissionRoute: commissionRouteEnum('commission_route').notNull(),
    entryType: ledgerEntryTypeEnum('entry_type').notNull(),
    bucket: ledgerBucketEnum('bucket').notNull(),
    amountPaise: bigint('amount_paise', { mode: 'bigint' }).notNull(),
    reversesEntryId: uuid('reverses_entry_id'),
    reason: text('reason').notNull(),
    invoiceReference: varchar('invoice_reference', { length: 120 }),
    paymentUtrReference: varchar('payment_utr_reference', { length: 120 }),
    paymentEvidenceStorageKey: text('payment_evidence_storage_key'),
    idempotencyKey: varchar('idempotency_key', { length: 128 }).notNull().unique(),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_ledger_partner').on(t.partnerUserId, t.entrySeq),
    index('idx_ledger_booking').on(t.bookingId, t.entrySeq),
    index('idx_ledger_entry_type').on(t.entryType, t.createdAt),
  ],
);

// =============================================================================
// 7. PUBLIC INQUIRIES, SUPPORT, NOTIFICATIONS & AUDIT LOGS
// =============================================================================

export const partnershipInquiries = pgTable('partnership_inquiries', {
  id: uuid('id').primaryKey().defaultRandom(),
  inquiryType: inquiryTypeEnum('inquiry_type').notNull(),
  fullName: varchar('full_name', { length: 160 }).notNull(),
  companyName: varchar('company_name', { length: 200 }),
  phoneE164: varchar('phone_e164', { length: 16 }).notNull(),
  email: citext('email'),
  cityName: varchar('city_name', { length: 100 }),
  message: text('message'),
  status: inquiryStatusEnum('status').notNull().default('NEW'),
  assignedToUserId: uuid('assigned_to_user_id').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const supportTickets = pgTable('support_tickets', {
  id: uuid('id').primaryKey().defaultRandom(),
  ticketCode: varchar('ticket_code', { length: 32 }).notNull().unique(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id),
  subject: varchar('subject', { length: 200 }).notNull(),
  category: varchar('category', { length: 60 }).notNull(),
  description: text('description').notNull(),
  status: ticketStatusEnum('status').notNull().default('OPEN'),
  assignedAdminId: uuid('assigned_admin_id').references(() => users.id),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    channel: notificationChannelEnum('channel').notNull(),
    templateKey: varchar('template_key', { length: 80 }).notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    body: text('body').notNull(),
    payload: jsonb('payload').notNull().default({}),
    status: notificationStatusEnum('status').notNull().default('QUEUED'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_notifications_user_unread')
      .on(t.userId, t.createdAt)
      .where(sql`${t.readAt} IS NULL`),
  ],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: bigint('id', { mode: 'bigint' }).generatedAlwaysAsIdentity().primaryKey(),
    actorUserId: uuid('actor_user_id').references(() => users.id),
    actorRole: varchar('actor_role', { length: 40 }),
    action: varchar('action', { length: 100 }).notNull(),
    entityType: varchar('entity_type', { length: 60 }).notNull(),
    entityId: text('entity_id').notNull(),
    beforeJson: jsonb('before_json'),
    afterJson: jsonb('after_json'),
    requestId: varchar('request_id', { length: 64 }),
    ipAddress: inet('ip_address'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('idx_audit_entity').on(t.entityType, t.entityId, t.createdAt),
    index('idx_audit_actor').on(t.actorUserId, t.createdAt),
  ],
);
