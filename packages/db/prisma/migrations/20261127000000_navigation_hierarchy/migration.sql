-- Dropdown navigation: a top-level item may have child links (one level deep).
ALTER TABLE "NavigationItem" ADD COLUMN "parentId" TEXT;
ALTER TABLE "NavigationItem" ADD CONSTRAINT "NavigationItem_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "NavigationItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "NavigationItem_parentId_idx" ON "NavigationItem"("parentId");
