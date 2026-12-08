-- AlterTable
ALTER TABLE "DisposalRequest" ADD COLUMN     "signatureData" TEXT,
ADD COLUMN     "signedAt" TIMESTAMP(3),
ADD COLUMN     "signedById" TEXT;

-- AddForeignKey
ALTER TABLE "DisposalRequest" ADD CONSTRAINT "DisposalRequest_signedById_fkey" FOREIGN KEY ("signedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
