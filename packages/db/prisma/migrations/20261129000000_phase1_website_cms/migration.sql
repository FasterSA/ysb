-- Phase 1: Website CMS, Visual Page Builder, Templates, Themes & Newsletter

-- Extend Page with visibility
ALTER TABLE "Page" ADD COLUMN IF NOT EXISTS "visibility" "Visibility" NOT NULL DEFAULT 'PUBLIC';

-- Extend PageSection with visual styles
ALTER TABLE "PageSection" ADD COLUMN IF NOT EXISTS "styles" JSONB;
ALTER TABLE "PageSection" ADD COLUMN IF NOT EXISTS "draftStyles" JSONB;

-- Extend NavigationItem with openInNewTab
ALTER TABLE "NavigationItem" ADD COLUMN IF NOT EXISTS "openInNewTab" BOOLEAN NOT NULL DEFAULT false;

-- Extend ContentBlock with category and description
ALTER TABLE "ContentBlock" ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'General';
ALTER TABLE "ContentBlock" ADD COLUMN IF NOT EXISTS "description" TEXT;
CREATE INDEX IF NOT EXISTS "ContentBlock_category_idx" ON "ContentBlock"("category");

-- PageTemplate
CREATE TABLE IF NOT EXISTS "PageTemplate" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'General',
    "description" TEXT,
    "sections" JSONB NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PageTemplate_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PageTemplate_slug_key" ON "PageTemplate"("slug");
CREATE INDEX IF NOT EXISTS "PageTemplate_category_idx" ON "PageTemplate"("category");

-- Theme & ThemeRevision
CREATE TABLE IF NOT EXISTS "Theme" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "scope" TEXT NOT NULL DEFAULT 'public',
    "mode" TEXT NOT NULL DEFAULT 'light',
    "tokens" JSONB NOT NULL,
    "customCss" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "scheduledAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Theme_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Theme_slug_key" ON "Theme"("slug");
CREATE INDEX IF NOT EXISTS "Theme_scope_isActive_idx" ON "Theme"("scope", "isActive");
CREATE INDEX IF NOT EXISTS "Theme_scheduledAt_idx" ON "Theme"("scheduledAt");

CREATE TABLE IF NOT EXISTS "ThemeRevision" (
    "id" TEXT NOT NULL,
    "themeId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "snapshot" JSONB NOT NULL,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ThemeRevision_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ThemeRevision_themeId_createdAt_idx" ON "ThemeRevision"("themeId", "createdAt");
ALTER TABLE "ThemeRevision" ADD CONSTRAINT "ThemeRevision_themeId_fkey" FOREIGN KEY ("themeId") REFERENCES "Theme"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- NewsletterSubscriber
CREATE TABLE IF NOT EXISTS "NewsletterSubscriber" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUBSCRIBED',
    "source" TEXT NOT NULL DEFAULT 'footer',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsubscribedAt" TIMESTAMP(3),

    CONSTRAINT "NewsletterSubscriber_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "NewsletterSubscriber_email_key" ON "NewsletterSubscriber"("email");
CREATE INDEX IF NOT EXISTS "NewsletterSubscriber_status_createdAt_idx" ON "NewsletterSubscriber"("status", "createdAt");
