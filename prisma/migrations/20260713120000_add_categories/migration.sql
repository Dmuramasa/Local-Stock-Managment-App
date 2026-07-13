-- CreateTable Category
CREATE TABLE "Category" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#3b82f6',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- Add categoryId column to Product table
ALTER TABLE "Product" ADD COLUMN "categoryId" INTEGER;

-- AddForeignKey (Optional in SQLite, but for consistency)
-- Note: SQLite doesn't enforce foreign keys by default, but Prisma will handle the relationship
