-- DropForeignKey
ALTER TABLE "CustodyRecord" DROP CONSTRAINT "CustodyRecord_toUserId_fkey";

-- AlterTable
ALTER TABLE "Asset" ADD COLUMN     "externalCustodianId" TEXT;

-- AlterTable
ALTER TABLE "CustodyRecord" ADD COLUMN     "externalUserId" TEXT,
ADD COLUMN     "holderName" TEXT,
ALTER COLUMN "toUserId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "ExternalUser" (
    "id" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "gender" TEXT NOT NULL,
    "jobTitle" TEXT,
    "phone" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalUser_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ExternalUser_email_key" ON "ExternalUser"("email");

-- AddForeignKey
ALTER TABLE "Asset" ADD CONSTRAINT "Asset_externalCustodianId_fkey" FOREIGN KEY ("externalCustodianId") REFERENCES "ExternalUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustodyRecord" ADD CONSTRAINT "CustodyRecord_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustodyRecord" ADD CONSTRAINT "CustodyRecord_externalUserId_fkey" FOREIGN KEY ("externalUserId") REFERENCES "ExternalUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;
