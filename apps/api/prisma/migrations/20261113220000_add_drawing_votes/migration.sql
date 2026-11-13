-- CreateTable
CREATE TABLE "DrawingVote" (
    "drawingId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DrawingVote_pkey" PRIMARY KEY ("drawingId","userId")
);

-- CreateIndex
CREATE INDEX "DrawingVote_userId_idx" ON "DrawingVote"("userId");

-- AddForeignKey
ALTER TABLE "DrawingVote" ADD CONSTRAINT "DrawingVote_drawingId_fkey" FOREIGN KEY ("drawingId") REFERENCES "Drawing"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DrawingVote" ADD CONSTRAINT "DrawingVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
