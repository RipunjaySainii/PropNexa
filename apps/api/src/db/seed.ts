import * as argon2 from 'argon2';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { encryptField, hmacSha256 } from '../common/crypto.util';
import { getEnv } from '../config/env';
import * as schema from './schema';

const DEV_PASSWORD = 'PropNexa@Dev2026';
const DEV_SUPER_ADMIN_TOTP_SECRET = 'PROPNEXADEVMFA23PROPNEXADEVMFA23';

// Deterministic UUIDs so repeated seed runs are 100% idempotent
const IDS = {
  users: {
    superAdmin: '10000000-0000-4000-8000-000000000001',
    opsAdmin: '10000000-0000-4000-8000-000000000002',
    builderNcrUser: '10000000-0000-4000-8000-000000000003',
    builderGjUser: '10000000-0000-4000-8000-000000000004',
    partnerA: '10000000-0000-4000-8000-000000000005', // STANDARD (0 verified bookings)
    partnerB: '10000000-0000-4000-8000-000000000006', // GOLD (3 verified bookings in trailing 90d)
    partnerC: '10000000-0000-4000-8000-000000000007', // KYC PENDING_REVIEW
  },
  builders: {
    ncr: '20000000-0000-4000-8000-000000000001',
    gj: '20000000-0000-4000-8000-000000000002',
  },
  projects: {
    ncrRes: '30000000-0000-4000-8000-000000000001',
    ncrCom: '30000000-0000-4000-8000-000000000002',
    gjPlots: '30000000-0000-4000-8000-000000000003',
    gjVillas: '30000000-0000-4000-8000-000000000004',
    pendingDraft: '30000000-0000-4000-8000-000000000005',
  },
  mandates: {
    ncrResDirect: '40000000-0000-4000-8000-000000000001',
    ncrResPlatform: '40000000-0000-4000-8000-000000000002',
    ncrComDirect: '40000000-0000-4000-8000-000000000003',
    ncrComPlatform: '40000000-0000-4000-8000-000000000004',
    gjPlotsDirect: '40000000-0000-4000-8000-000000000005',
    gjPlotsPlatform: '40000000-0000-4000-8000-000000000006',
    gjVillasDirect: '40000000-0000-4000-8000-000000000007',
    gjVillasPlatform: '40000000-0000-4000-8000-000000000008',
  },
  leads: {
    submitted: '50000000-0000-4000-8000-000000000001',
    accepted: '50000000-0000-4000-8000-000000000002',
    rejected: '50000000-0000-4000-8000-000000000003',
    booked1: '50000000-0000-4000-8000-000000000004',
    booked2: '50000000-0000-4000-8000-000000000005',
    booked3: '50000000-0000-4000-8000-000000000006',
    disputed: '50000000-0000-4000-8000-000000000007',
  },
  bookings: {
    b1: '60000000-0000-4000-8000-000000000001',
    b2: '60000000-0000-4000-8000-000000000002',
    b3: '60000000-0000-4000-8000-000000000003',
  },
  disputes: {
    d1: '70000000-0000-4000-8000-000000000001',
  },
} as const;

async function main() {
  const env = getEnv();
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const db = drizzle(pool, { schema });

  try {
    const passwordHash = await argon2.hash(DEV_PASSWORD, { type: argon2.argon2id });
    const superAdminTotpEnc = encryptField(DEV_SUPER_ADMIN_TOTP_SECRET);

    // Fetch reference IDs created by db/schema.sql
    const cityRows = await db.select().from(schema.cities);
    const catRows = await db.select().from(schema.propertyCategories);
    const cityBySlug = new Map(cityRows.map((c) => [c.slug, c.id]));
    const catBySlug = new Map(catRows.map((c) => [c.slug, c.id]));

    const must = (map: Map<string, string>, key: string, label: string) => {
      const val = map.get(key);
      if (!val) throw new Error(`Missing seeded reference ${label}: ${key}. Run db:apply first.`);
      return val;
    };

    const gurugramId = must(cityBySlug, 'gurugram', 'city');
    const noidaId = must(cityBySlug, 'noida', 'city');
    const dholeraId = must(cityBySlug, 'dholera', 'city');
    const ahmedabadId = must(cityBySlug, 'ahmedabad', 'city');

    const resCatId = must(catBySlug, 'residential', 'category');
    const comCatId = must(catBySlug, 'commercial', 'category');
    const plotsCatId = must(catBySlug, 'plots-land', 'category');
    const villasCatId = must(catBySlug, 'villas-farmhouses', 'category');

    // 1. Users (Admins, Builders, Partners)
    await db
      .insert(schema.users)
      .values([
        {
          id: IDS.users.superAdmin,
          email: 'superadmin@propnexa.local',
          phoneE164: '+919000000001',
          fullName: '[SEEDED] Super Admin',
          passwordHash,
          role: 'SUPER_ADMIN',
          status: 'ACTIVE',
          totpSecretEncrypted: superAdminTotpEnc,
          totpEnabled: true,
        },
        {
          id: IDS.users.opsAdmin,
          email: 'opsadmin@propnexa.local',
          phoneE164: '+919000000002',
          fullName: '[SEEDED] Ops Admin',
          passwordHash,
          role: 'OPS_ADMIN',
          status: 'ACTIVE',
          totpEnabled: false,
        },
        {
          id: IDS.users.builderNcrUser,
          email: 'ncr.builder@propnexa.local',
          phoneE164: '+919000000003',
          fullName: '[SEEDED] NCR Builder Manager',
          passwordHash,
          role: 'BUILDER_USER',
          status: 'ACTIVE',
        },
        {
          id: IDS.users.builderGjUser,
          email: 'gj.builder@propnexa.local',
          phoneE164: '+919000000004',
          fullName: '[SEEDED] Gujarat Builder Manager',
          passwordHash,
          role: 'BUILDER_USER',
          status: 'ACTIVE',
        },
        {
          id: IDS.users.partnerA,
          email: 'partner.standard@propnexa.local',
          phoneE164: '+919000000011',
          fullName: '[SEEDED] Aarav Mehta (Standard)',
          passwordHash,
          role: 'INDIVIDUAL_FREELANCER',
          status: 'ACTIVE',
        },
        {
          id: IDS.users.partnerB,
          email: 'partner.gold@propnexa.local',
          phoneE164: '+919000000012',
          fullName: '[SEEDED] Priya Sharma (Gold)',
          passwordHash,
          role: 'PROPERTY_CONSULTANT',
          status: 'ACTIVE',
        },
        {
          id: IDS.users.partnerC,
          email: 'partner.pending@propnexa.local',
          phoneE164: '+919000000013',
          fullName: '[SEEDED] Rohan Patel (Pending KYC)',
          passwordHash,
          role: 'INDIVIDUAL_FREELANCER',
          status: 'ACTIVE',
        },
      ])
      .onConflictDoNothing();

    // 2. Partner Profiles
    await db
      .insert(schema.partnerProfiles)
      .values([
        {
          userId: IDS.users.partnerA,
          partnerKind: 'FREELANCER',
          yearsExperience: 2,
          primaryCityId: gurugramId,
          reraAgentNumber: 'SEEDED-HRERA-GGM-A001',
          reraStateCode: 'HR',
          kycStatus: 'APPROVED',
          kycReviewedByUserId: IDS.users.opsAdmin,
          kycReviewedAt: new Date('2026-10-01T10:00:00Z'),
          currentTierCache: 'STANDARD',
        },
        {
          userId: IDS.users.partnerB,
          partnerKind: 'CONSULTANT',
          yearsExperience: 5,
          primaryCityId: ahmedabadId,
          reraAgentNumber: 'SEEDED-GUJRERA-AG-B002',
          reraStateCode: 'GJ',
          kycStatus: 'APPROVED',
          kycReviewedByUserId: IDS.users.opsAdmin,
          kycReviewedAt: new Date('2026-09-15T10:00:00Z'),
          currentTierCache: 'GOLD',
        },
        {
          userId: IDS.users.partnerC,
          partnerKind: 'FREELANCER',
          yearsExperience: 1,
          primaryCityId: noidaId,
          kycStatus: 'PENDING_REVIEW',
          currentTierCache: 'STANDARD',
        },
      ])
      .onConflictDoNothing();

    // 3. Approved Builders (NCR + Gujarat)
    await db
      .insert(schema.builders)
      .values([
        {
          id: IDS.builders.ncr,
          legalName: '[SEEDED] Aurelia Realty NCR Pvt Ltd',
          brandName: 'Aurelia Realty',
          cinOrLlpin: 'U70109HR2020PTC000001',
          gstin: '06AABCA0000A1Z5',
          authorizedSignatoryName: 'Vikram Kapoor',
          authorizedSignatoryEmail: 'ncr.builder@propnexa.local',
          registeredAddress: 'Cyber City Tower B, DLF Phase 2, Gurugram, Haryana',
          hqCityId: gurugramId,
          verificationStatus: 'APPROVED',
          verifiedByUserId: IDS.users.opsAdmin,
          verifiedAt: new Date('2026-09-01T10:00:00Z'),
        },
        {
          id: IDS.builders.gj,
          legalName: '[SEEDED] Sabar Estates Gujarat LLP',
          brandName: 'Sabar Estates',
          cinOrLlpin: 'AAZ-0002',
          gstin: '24AABCS0000B1Z2',
          authorizedSignatoryName: 'Neha Desai',
          authorizedSignatoryEmail: 'gj.builder@propnexa.local',
          registeredAddress: 'SG Highway Corporate Park, Bodakdev, Ahmedabad, Gujarat',
          hqCityId: ahmedabadId,
          verificationStatus: 'APPROVED',
          verifiedByUserId: IDS.users.opsAdmin,
          verifiedAt: new Date('2026-09-02T10:00:00Z'),
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(schema.builderMembers)
      .values([
        {
          builderId: IDS.builders.ncr,
          userId: IDS.users.builderNcrUser,
          memberRole: 'OWNER',
        },
        {
          builderId: IDS.builders.gj,
          userId: IDS.users.builderGjUser,
          memberRole: 'OWNER',
        },
      ])
      .onConflictDoNothing();

    // 4. Projects (4 LIVE across all 4 launch categories + 1 PENDING_REVIEW draft)
    await db
      .insert(schema.projects)
      .values([
        {
          id: IDS.projects.ncrRes,
          slug: 'aurelia-crest-gurugram',
          builderId: IDS.builders.ncr,
          cityId: gurugramId,
          categoryId: resCatId,
          title: '[SEEDED] Aurelia Crest Residences',
          locality: 'Sector 65, Golf Course Extension Road',
          description: 'Demo residential high-rise project in Gurugram for Milestone 1 seed data.',
          approvalStatus: 'LIVE',
          isFeatured: true,
          possessionStatus: 'UNDER_CONSTRUCTION',
          priceMinPaise: 1_000_000_000n, // ₹1.00 Cr
          priceMaxPaise: 2_500_000_000n, // ₹2.50 Cr
          reraRegistrationNumber: 'RC/REP/HARERA/GGM/SEED-001/2026',
          reraAuthorityName: 'HRERA Gurugram / Panchkula',
          reraPortalUrl: 'https://haryanarera.gov.in',
          approvedByUserId: IDS.users.opsAdmin,
          approvedAt: new Date('2026-09-10T10:00:00Z'),
        },
        {
          id: IDS.projects.ncrCom,
          slug: 'aurelia-sco-noida',
          builderId: IDS.builders.ncr,
          cityId: noidaId,
          categoryId: comCatId,
          title: '[SEEDED] Aurelia Business SCO',
          locality: 'Sector 142, Noida Expressway',
          description: 'Demo commercial SCO & retail plots in Noida for Milestone 1 seed data.',
          approvalStatus: 'LIVE',
          isFeatured: false,
          possessionStatus: 'NEW_LAUNCH',
          priceMinPaise: 850_000_000n, // ₹85 Lakh
          priceMaxPaise: 1_800_000_000n, // ₹1.80 Cr
          reraRegistrationNumber: 'UPRERAPRJSEED002',
          reraAuthorityName: 'UP RERA',
          reraPortalUrl: 'https://www.up-rera.in',
          approvedByUserId: IDS.users.opsAdmin,
          approvedAt: new Date('2026-09-12T10:00:00Z'),
        },
        {
          id: IDS.projects.gjPlots,
          slug: 'sabar-horizon-dholera',
          builderId: IDS.builders.gj,
          cityId: dholeraId,
          categoryId: plotsCatId,
          title: '[SEEDED] Sabar Horizon Plots',
          locality: 'Dholera SIR Activation Zone',
          description: 'Demo plotted development in Dholera for Milestone 1 seed data.',
          approvalStatus: 'LIVE',
          isFeatured: true,
          possessionStatus: 'READY_TO_MOVE',
          priceMinPaise: 250_000_000n, // ₹25 Lakh
          priceMaxPaise: 600_000_000n, // ₹60 Lakh
          reraRegistrationNumber: 'PR/GJ/AHMEDABAD/DHOLERA/SEED003',
          reraShortCode: 'RAA16989',
          reraAuthorityName: 'GujRERA',
          reraPortalUrl: 'https://gujrera.gujarat.gov.in',
          approvedByUserId: IDS.users.opsAdmin,
          approvedAt: new Date('2026-09-15T10:00:00Z'),
        },
        {
          id: IDS.projects.gjVillas,
          slug: 'sabar-meadow-villas-ahmedabad',
          builderId: IDS.builders.gj,
          cityId: ahmedabadId,
          categoryId: villasCatId,
          title: '[SEEDED] Sabar Meadow Villas',
          locality: 'Shilaj - Rancharda Road',
          description: 'Demo villa & farmhouse gated community in Ahmedabad for Milestone 1 seed data.',
          approvalStatus: 'LIVE',
          isFeatured: true,
          possessionStatus: 'UNDER_CONSTRUCTION',
          priceMinPaise: 1_500_000_000n, // ₹1.50 Cr
          priceMaxPaise: 3_200_000_000n, // ₹3.20 Cr
          reraRegistrationNumber: 'PR/GJ/AHMEDABAD/SEED004',
          reraShortCode: 'RAA16990',
          reraAuthorityName: 'GujRERA',
          reraPortalUrl: 'https://gujrera.gujarat.gov.in',
          approvedByUserId: IDS.users.opsAdmin,
          approvedAt: new Date('2026-09-18T10:00:00Z'),
        },
        {
          id: IDS.projects.pendingDraft,
          slug: 'aurelia-pending-review-sohna',
          builderId: IDS.builders.ncr,
          cityId: gurugramId,
          categoryId: resCatId,
          title: '[SEEDED] Aurelia Sohna Ridge (Pending Review)',
          locality: 'Sohna Road South',
          description: 'Draft project awaiting admin approval queue testing.',
          approvalStatus: 'PENDING_REVIEW',
          isFeatured: false,
          possessionStatus: 'NEW_LAUNCH',
          priceMinPaise: 650_000_000n,
          priceMaxPaise: 1_200_000_000n,
          reraRegistrationNumber: 'RC/REP/HARERA/GGM/SEED-005/2026',
          reraAuthorityName: 'HRERA Gurugram / Panchkula',
          reraPortalUrl: 'https://haryanarera.gov.in',
          submittedAt: new Date('2026-12-01T10:00:00Z'),
        },
      ])
      .onConflictDoNothing();

    // 5. Active DIRECT (250 bps) + PLATFORM (350 bps) mandates on LIVE projects
    const mandatePairs: Array<{
      projectId: string;
      directId: string;
      platformId: string;
    }> = [
      {
        projectId: IDS.projects.ncrRes,
        directId: IDS.mandates.ncrResDirect,
        platformId: IDS.mandates.ncrResPlatform,
      },
      {
        projectId: IDS.projects.ncrCom,
        directId: IDS.mandates.ncrComDirect,
        platformId: IDS.mandates.ncrComPlatform,
      },
      {
        projectId: IDS.projects.gjPlots,
        directId: IDS.mandates.gjPlotsDirect,
        platformId: IDS.mandates.gjPlotsPlatform,
      },
      {
        projectId: IDS.projects.gjVillas,
        directId: IDS.mandates.gjVillasDirect,
        platformId: IDS.mandates.gjVillasPlatform,
      },
    ];

    for (const pair of mandatePairs) {
      await db
        .insert(schema.commissionMandates)
        .values([
          {
            id: pair.directId,
            projectId: pair.projectId,
            route: 'DIRECT',
            versionNumber: 1,
            isActive: true,
            builderCommissionBps: 250,
            basePlatformRetentionBps: 0,
            tierDiscountsAllowed: false,
            qualifyingEvent: 'Allotment letter execution & 10% payment cleared',
            paymentTimelineDays: 45,
            leadProtectionDays: 60,
            builderSlaHours: 48,
            createdByUserId: IDS.users.superAdmin,
            approvedByUserId: IDS.users.superAdmin,
          },
          {
            id: pair.platformId,
            projectId: pair.projectId,
            route: 'PLATFORM',
            versionNumber: 1,
            isActive: true,
            builderCommissionBps: 350,
            basePlatformRetentionBps: 1000,
            tierDiscountsAllowed: true,
            qualifyingEvent: 'Agreement to sell registered & builder payout cleared to PropNexa',
            paymentTimelineDays: 30,
            leadProtectionDays: 60,
            builderSlaHours: 48,
            createdByUserId: IDS.users.superAdmin,
            approvedByUserId: IDS.users.superAdmin,
          },
        ])
        .onConflictDoNothing();
    }

    // 6. Sample Leads (SUBMITTED, ACCEPTED, REJECTED, 3 BOOKED/VERIFIED for Partner B -> GOLD, 1 DISPUTED)
    const now = new Date();
    const daysAgo = (d: number) => new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
    const daysAhead = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

    const leadSeed = [
      {
        id: IDS.leads.submitted,
        leadCode: 'PNX-L-SEED-000001',
        projectId: IDS.projects.ncrRes,
        builderId: IDS.builders.ncr,
        partnerUserId: IDS.users.partnerA,
        commissionRoute: 'PLATFORM' as const,
        buyerFullName: '[SEEDED] Buyer One',
        buyerPhoneE164: '+919810000001',
        buyerPhoneHash: hmacSha256('+919810000001'),
        status: 'SUBMITTED' as const,
        submittedAt: daysAgo(1),
        slaDueAt: daysAhead(1),
        builderRespondedAt: null,
        builderRejectionReason: null,
        protectionExpiresAt: null,
      },
      {
        id: IDS.leads.accepted,
        leadCode: 'PNX-L-SEED-000002',
        projectId: IDS.projects.ncrCom,
        builderId: IDS.builders.ncr,
        partnerUserId: IDS.users.partnerA,
        commissionRoute: 'DIRECT' as const,
        buyerFullName: '[SEEDED] Buyer Two',
        buyerPhoneE164: '+919810000002',
        buyerPhoneHash: hmacSha256('+919810000002'),
        status: 'ACCEPTED' as const,
        submittedAt: daysAgo(5),
        slaDueAt: daysAgo(3),
        builderRespondedAt: daysAgo(4),
        builderRejectionReason: null,
        protectionExpiresAt: daysAhead(56),
      },
      {
        id: IDS.leads.rejected,
        leadCode: 'PNX-L-SEED-000003',
        projectId: IDS.projects.ncrRes,
        builderId: IDS.builders.ncr,
        partnerUserId: IDS.users.partnerA,
        commissionRoute: 'PLATFORM' as const,
        buyerFullName: '[SEEDED] Buyer Three',
        buyerPhoneE164: '+919810000003',
        buyerPhoneHash: hmacSha256('+919810000003'),
        status: 'REJECTED' as const,
        submittedAt: daysAgo(10),
        slaDueAt: daysAgo(8),
        builderRespondedAt: daysAgo(9),
        builderRejectionReason: 'Buyer already walked in directly prior to submission.',
        protectionExpiresAt: null,
      },
      {
        id: IDS.leads.booked1,
        leadCode: 'PNX-L-SEED-000004',
        projectId: IDS.projects.gjPlots,
        builderId: IDS.builders.gj,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        buyerFullName: '[SEEDED] Buyer Four',
        buyerPhoneE164: '+919810000004',
        buyerPhoneHash: hmacSha256('+919810000004'),
        status: 'BOOKED' as const,
        submittedAt: daysAgo(40),
        slaDueAt: daysAgo(38),
        builderRespondedAt: daysAgo(39),
        builderRejectionReason: null,
        protectionExpiresAt: daysAhead(21),
      },
      {
        id: IDS.leads.booked2,
        leadCode: 'PNX-L-SEED-000005',
        projectId: IDS.projects.gjVillas,
        builderId: IDS.builders.gj,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        buyerFullName: '[SEEDED] Buyer Five',
        buyerPhoneE164: '+919810000005',
        buyerPhoneHash: hmacSha256('+919810000005'),
        status: 'BOOKED' as const,
        submittedAt: daysAgo(30),
        slaDueAt: daysAgo(28),
        builderRespondedAt: daysAgo(29),
        builderRejectionReason: null,
        protectionExpiresAt: daysAhead(31),
      },
      {
        id: IDS.leads.booked3,
        leadCode: 'PNX-L-SEED-000006',
        projectId: IDS.projects.ncrRes,
        builderId: IDS.builders.ncr,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        buyerFullName: '[SEEDED] Buyer Six',
        buyerPhoneE164: '+919810000006',
        buyerPhoneHash: hmacSha256('+919810000006'),
        status: 'BOOKED' as const,
        submittedAt: daysAgo(15),
        slaDueAt: daysAgo(13),
        builderRespondedAt: daysAgo(14),
        builderRejectionReason: null,
        protectionExpiresAt: daysAhead(46),
      },
      {
        id: IDS.leads.disputed,
        leadCode: 'PNX-L-SEED-000007',
        projectId: IDS.projects.gjPlots,
        builderId: IDS.builders.gj,
        partnerUserId: IDS.users.partnerA,
        commissionRoute: 'PLATFORM' as const,
        buyerFullName: '[SEEDED] Buyer Seven',
        buyerPhoneE164: '+919810000007',
        buyerPhoneHash: hmacSha256('+919810000007'),
        status: 'DISPUTED' as const,
        submittedAt: daysAgo(3),
        slaDueAt: daysAgo(1),
        builderRespondedAt: daysAgo(2),
        builderRejectionReason: null,
        protectionExpiresAt: null,
      },
    ];

    await db.insert(schema.leads).values(leadSeed).onConflictDoNothing();

    // Immutable commercial term snapshots for seeded leads
    const leadMandateMap = new Map<string, string>([
      [IDS.leads.submitted, IDS.mandates.ncrResPlatform],
      [IDS.leads.accepted, IDS.mandates.ncrComDirect],
      [IDS.leads.rejected, IDS.mandates.ncrResPlatform],
      [IDS.leads.booked1, IDS.mandates.gjPlotsPlatform],
      [IDS.leads.booked2, IDS.mandates.gjVillasPlatform],
      [IDS.leads.booked3, IDS.mandates.ncrResPlatform],
      [IDS.leads.disputed, IDS.mandates.gjPlotsPlatform],
    ]);

    for (const l of leadSeed) {
      const existing = await db
        .select({ id: schema.leadCommercialTerms.id })
        .from(schema.leadCommercialTerms)
        .where(eq(schema.leadCommercialTerms.leadId, l.id))
        .limit(1);
      if (existing.length === 0) {
        const isDirect = l.commissionRoute === 'DIRECT';
        await db
          .insert(schema.leadCommercialTerms)
          .values({
            leadId: l.id,
            mandateId: leadMandateMap.get(l.id)!,
            mandateVersionNumber: 1,
            commissionRoute: l.commissionRoute,
            builderCommissionBps: isDirect ? 250 : 350,
            basePlatformRetentionBps: isDirect ? 0 : 1000,
            tierDiscountsAllowed: !isDirect,
            qualifyingEventSnapshot: 'Seeded mandate qualifying event',
            paymentTimelineDays: isDirect ? 45 : 30,
            leadProtectionDays: 60,
            builderSlaHours: 48,
          })
          .onConflictDoNothing();
      }
    }

    // 7. 3 Verified Bookings for Partner B (so Partner B qualifies as GOLD = 750 bps!)
    const bookingSeed = [
      {
        id: IDS.bookings.b1,
        bookingCode: 'PNX-B-SEED-000001',
        leadId: IDS.leads.booked1,
        projectId: IDS.projects.gjPlots,
        builderId: IDS.builders.gj,
        partnerUserId: IDS.users.partnerB,
        unitIdentifier: 'PLOT-A12',
        saleValuePaise: 1_000_000_000n, // ₹1.00 Cr
        bookingDate: '2026-11-12',
        status: 'VERIFIED' as const,
        verifiedByUserId: IDS.users.opsAdmin,
        verifiedAt: daysAgo(35),
        lockedCommissionRoute: 'PLATFORM' as const,
        lockedBuilderCommissionBps: 350,
        lockedPartnerTier: 'STANDARD' as const,
        lockedRollingBookingsCount: 0,
        lockedPlatformRetentionBps: 1000,
        lockedGrossCommissionPaise: 35_000_000n,
        lockedPlatformSharePaise: 3_500_000n,
        lockedPartnerGrossSharePaise: 31_500_000n,
        tierLockedAt: daysAgo(35),
      },
      {
        id: IDS.bookings.b2,
        bookingCode: 'PNX-B-SEED-000002',
        leadId: IDS.leads.booked2,
        projectId: IDS.projects.gjVillas,
        builderId: IDS.builders.gj,
        partnerUserId: IDS.users.partnerB,
        unitIdentifier: 'VILLA-08',
        saleValuePaise: 1_000_000_000n,
        bookingDate: '2026-11-22',
        status: 'VERIFIED' as const,
        verifiedByUserId: IDS.users.opsAdmin,
        verifiedAt: daysAgo(25),
        lockedCommissionRoute: 'PLATFORM' as const,
        lockedBuilderCommissionBps: 350,
        lockedPartnerTier: 'STANDARD' as const,
        lockedRollingBookingsCount: 1,
        lockedPlatformRetentionBps: 1000,
        lockedGrossCommissionPaise: 35_000_000n,
        lockedPlatformSharePaise: 3_500_000n,
        lockedPartnerGrossSharePaise: 31_500_000n,
        tierLockedAt: daysAgo(25),
      },
      {
        id: IDS.bookings.b3,
        bookingCode: 'PNX-B-SEED-000003',
        leadId: IDS.leads.booked3,
        projectId: IDS.projects.ncrRes,
        builderId: IDS.builders.ncr,
        partnerUserId: IDS.users.partnerB,
        unitIdentifier: 'T2-1404',
        saleValuePaise: 1_000_000_000n,
        bookingDate: '2026-12-07',
        status: 'VERIFIED' as const,
        verifiedByUserId: IDS.users.opsAdmin,
        verifiedAt: daysAgo(10),
        lockedCommissionRoute: 'PLATFORM' as const,
        lockedBuilderCommissionBps: 350,
        lockedPartnerTier: 'STANDARD' as const,
        lockedRollingBookingsCount: 2,
        lockedPlatformRetentionBps: 1000,
        lockedGrossCommissionPaise: 35_000_000n,
        lockedPlatformSharePaise: 3_500_000n,
        lockedPartnerGrossSharePaise: 31_500_000n,
        tierLockedAt: daysAgo(10),
      },
    ];

    await db.insert(schema.bookings).values(bookingSeed).onConflictDoNothing();

    // Append-only ledger entries for Booking 1 (ESTIMATED -> REVERSAL -> APPROVED -> TDS -> PAID_TO_PARTNER)
    const ledgerSeed = [
      {
        id: '80000000-0000-4000-8000-000000000001',
        bookingId: IDS.bookings.b1,
        leadId: IDS.leads.booked1,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        entryType: 'ESTIMATED' as const,
        bucket: 'PARTNER_RECEIVABLE' as const,
        amountPaise: 31_500_000n,
        reason: 'Provisional commission estimate on booking submission',
        idempotencyKey: 'seed:b1:estimated',
        createdByUserId: IDS.users.builderGjUser,
      },
      {
        id: '80000000-0000-4000-8000-000000000002',
        bookingId: IDS.bookings.b1,
        leadId: IDS.leads.booked1,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        entryType: 'REVERSAL' as const,
        bucket: 'PARTNER_RECEIVABLE' as const,
        amountPaise: -31_500_000n,
        reversesEntryId: '80000000-0000-4000-8000-000000000001',
        reason: 'Reversal of provisional estimate upon booking verification',
        idempotencyKey: 'seed:b1:reverse-estimated',
        createdByUserId: IDS.users.opsAdmin,
      },
      {
        id: '80000000-0000-4000-8000-000000000003',
        bookingId: IDS.bookings.b1,
        leadId: IDS.leads.booked1,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        entryType: 'APPROVED' as const,
        bucket: 'PARTNER_RECEIVABLE' as const,
        amountPaise: 31_500_000n,
        reason: 'Verified booking approved at locked STANDARD tier (10% retention)',
        idempotencyKey: 'seed:b1:approved-partner',
        createdByUserId: IDS.users.opsAdmin,
      },
      {
        id: '80000000-0000-4000-8000-000000000004',
        bookingId: IDS.bookings.b1,
        leadId: IDS.leads.booked1,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        entryType: 'APPROVED' as const,
        bucket: 'PLATFORM_FEE' as const,
        amountPaise: 3_500_000n,
        reason: 'Platform fee share locked at STANDARD tier (10% retention)',
        idempotencyKey: 'seed:b1:approved-platform',
        createdByUserId: IDS.users.opsAdmin,
      },
      {
        id: '80000000-0000-4000-8000-000000000005',
        bookingId: IDS.bookings.b1,
        leadId: IDS.leads.booked1,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        entryType: 'TDS_DEDUCTION' as const,
        bucket: 'TAX_DEDUCTION' as const,
        amountPaise: -1_575_000n, // 5% TDS
        reason: 'TDS deduction recorded on payout settlement',
        invoiceReference: 'INV-SEED-2026-001',
        idempotencyKey: 'seed:b1:tds',
        createdByUserId: IDS.users.opsAdmin,
      },
      {
        id: '80000000-0000-4000-8000-000000000006',
        bookingId: IDS.bookings.b1,
        leadId: IDS.leads.booked1,
        partnerUserId: IDS.users.partnerB,
        commissionRoute: 'PLATFORM' as const,
        entryType: 'PAID_TO_PARTNER' as const,
        bucket: 'SETTLEMENT_OUTFLOW' as const,
        amountPaise: -29_925_000n,
        reason: 'Manual bank transfer settled for seeded verified booking #1',
        invoiceReference: 'INV-SEED-2026-001',
        paymentUtrReference: 'UTRSEED202600001',
        idempotencyKey: 'seed:b1:paid',
        createdByUserId: IDS.users.opsAdmin,
      },
    ];

    for (const entry of ledgerSeed) {
      await db
        .insert(schema.commissionLedgerEntries)
        .values(entry)
        .onConflictDoNothing({ target: schema.commissionLedgerEntries.idempotencyKey });
    }

    // 8. 1 OPEN Duplicate Dispute
    await db
      .insert(schema.leadDisputes)
      .values({
        id: IDS.disputes.d1,
        disputeCode: 'PNX-D-SEED-000001',
        leadId: IDS.leads.disputed,
        raisedByUserId: IDS.users.partnerA,
        category: 'DUPLICATE_OWNERSHIP',
        description: '[SEEDED] Claiming prior buyer outreach timestamp before duplicate submission.',
        status: 'OPEN',
      })
      .onConflictDoNothing();

    // Verify summary counts
    const counts = await db.execute(
      sql`SELECT
        (SELECT count(*) FROM users)::int AS users,
        (SELECT count(*) FROM builders)::int AS builders,
        (SELECT count(*) FROM projects)::int AS projects,
        (SELECT count(*) FROM commission_mandates)::int AS mandates,
        (SELECT count(*) FROM leads)::int AS leads,
        (SELECT count(*) FROM bookings)::int AS bookings,
        (SELECT count(*) FROM commission_ledger_entries)::int AS ledger_entries,
        (SELECT count(*) FROM lead_disputes)::int AS disputes`,
    );

    console.log('\n=== PropNexa Seed Complete (Idempotent) ===');
    console.log('Row counts:', counts.rows[0]);
    console.log('\n[SEEDED DEMO CREDENTIALS — LOCAL DEV ONLY]');
    console.log(`  Shared dev password        : ${DEV_PASSWORD}`);
    console.log(`  SUPER_ADMIN                : superadmin@propnexa.local`);
    console.log(`  SUPER_ADMIN TOTP secret    : ${DEV_SUPER_ADMIN_TOTP_SECRET}`);
    console.log(`  OPS_ADMIN (MFA not set)    : opsadmin@propnexa.local`);
    console.log(`  NCR BUILDER                : ncr.builder@propnexa.local`);
    console.log(`  GUJARAT BUILDER            : gj.builder@propnexa.local`);
    console.log(`  Partner A (STANDARD)       : partner.standard@propnexa.local`);
    console.log(`  Partner B (GOLD, 3 bkg)    : partner.gold@propnexa.local`);
    console.log(`  Partner C (KYC PENDING)    : partner.pending@propnexa.local`);
    console.log('===========================================\n');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
