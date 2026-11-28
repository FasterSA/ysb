-- CMS: publishing workflow, page/article SEO, revisions, reusable blocks, FAQs, testimonials, partners, media metadata.

-- Workflow states (new values are not used inside this migration, so this is safe in one transaction).
ALTER TYPE "ContentStatus" ADD VALUE IF NOT EXISTS 'REVIEW' BEFORE 'PUBLISHED';
ALTER TYPE "ContentStatus" ADD VALUE IF NOT EXISTS 'APPROVED' BEFORE 'PUBLISHED';
ALTER TYPE "ContentStatus" ADD VALUE IF NOT EXISTS 'SCHEDULED' BEFORE 'PUBLISHED';

-- Pages
ALTER TABLE "Page" ADD COLUMN "ogTitle" TEXT,
  ADD COLUMN "ogDescription" TEXT,
  ADD COLUMN "canonicalUrl" TEXT,
  ADD COLUMN "noIndex" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "scheduledAt" TIMESTAMP(3),
  ADD COLUMN "reviewNote" TEXT,
  ADD COLUMN "template" TEXT;
-- Live pages are identified by publishedAt from now on.
UPDATE "Page" SET "publishedAt" = COALESCE("publishedAt", "updatedAt") WHERE "status" = 'PUBLISHED';

-- News & stories
ALTER TABLE "NewsArticle" ADD COLUMN "draft" JSONB,
  ADD COLUMN "seoTitle" TEXT,
  ADD COLUMN "seoDescription" TEXT,
  ADD COLUMN "ogImageKey" TEXT,
  ADD COLUMN "canonicalUrl" TEXT,
  ADD COLUMN "noIndex" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "scheduledAt" TIMESTAMP(3),
  ADD COLUMN "reviewNote" TEXT;
UPDATE "NewsArticle" SET "publishedAt" = COALESCE("publishedAt", "updatedAt") WHERE "status" = 'PUBLISHED';
-- Unpublished items that once had a publish date are not live.
UPDATE "NewsArticle" SET "publishedAt" = NULL WHERE "status" = 'DRAFT';

ALTER TABLE "Story" ADD COLUMN "draft" JSONB,
  ADD COLUMN "seoTitle" TEXT,
  ADD COLUMN "seoDescription" TEXT,
  ADD COLUMN "ogImageKey" TEXT,
  ADD COLUMN "canonicalUrl" TEXT,
  ADD COLUMN "noIndex" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "scheduledAt" TIMESTAMP(3),
  ADD COLUMN "reviewNote" TEXT;
UPDATE "Story" SET "publishedAt" = COALESCE("publishedAt", "updatedAt") WHERE "status" = 'PUBLISHED';
UPDATE "Story" SET "publishedAt" = NULL WHERE "status" = 'DRAFT';
UPDATE "Page" SET "publishedAt" = NULL WHERE "status" = 'DRAFT';

-- Media metadata
ALTER TABLE "MediaAsset" ADD COLUMN "caption" TEXT,
  ADD COLUMN "category" TEXT NOT NULL DEFAULT 'General',
  ADD COLUMN "width" INTEGER,
  ADD COLUMN "height" INTEGER,
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE INDEX "MediaAsset_category_idx" ON "MediaAsset"("category");

-- Revisions
CREATE TABLE "ContentRevision" (
  "id" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "snapshot" JSONB NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ContentRevision_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ContentRevision_entityType_entityId_createdAt_idx" ON "ContentRevision"("entityType", "entityId", "createdAt");
ALTER TABLE "ContentRevision" ADD CONSTRAINT "ContentRevision_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Reusable blocks
CREATE TABLE "ContentBlock" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "data" JSONB NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ContentBlock_pkey" PRIMARY KEY ("id")
);

-- FAQs
CREATE TABLE "Faq" (
  "id" TEXT NOT NULL,
  "question" TEXT NOT NULL,
  "answer" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'General',
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Faq_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Faq_status_category_sortOrder_idx" ON "Faq"("status", "category", "sortOrder");

-- Testimonials
CREATE TABLE "Testimonial" (
  "id" TEXT NOT NULL,
  "quote" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "role" TEXT,
  "organisation" TEXT,
  "photoKey" TEXT,
  "consent" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Testimonial_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Testimonial_status_sortOrder_idx" ON "Testimonial"("status", "sortOrder");

-- Partners
CREATE TABLE "Partner" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'Partner',
  "description" TEXT,
  "logoKey" TEXT,
  "website" TEXT,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Partner_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Partner_status_sortOrder_idx" ON "Partner"("status", "sortOrder");
