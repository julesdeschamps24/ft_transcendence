-- CreateTable
CREATE TABLE "RoundVote" (
    "boardId" TEXT NOT NULL,
    "voterId" TEXT NOT NULL,
    "drawingId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoundVote_pkey" PRIMARY KEY ("boardId","voterId")
);

-- CreateIndex
CREATE INDEX "RoundVote_drawingId_idx" ON "RoundVote"("drawingId");

-- CreateIndex
CREATE INDEX "RoundVote_voterId_idx" ON "RoundVote"("voterId");

-- AddForeignKey
ALTER TABLE "RoundVote" ADD CONSTRAINT "RoundVote_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "Board"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoundVote" ADD CONSTRAINT "RoundVote_voterId_fkey" FOREIGN KEY ("voterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoundVote" ADD CONSTRAINT "RoundVote_drawingId_fkey" FOREIGN KEY ("drawingId") REFERENCES "Drawing"("id") ON DELETE CASCADE ON UPDATE CASCADE;
