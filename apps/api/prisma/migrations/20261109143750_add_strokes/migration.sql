-- CreateEnum
CREATE TYPE "StrokeTool" AS ENUM ('pen', 'eraser');

-- CreateTable
CREATE TABLE "Stroke" (
    "id" TEXT NOT NULL,
    "seq" SERIAL NOT NULL,
    "boardId" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "tool" "StrokeTool" NOT NULL,
    "color" TEXT,
    "opacity" DOUBLE PRECISION,
    "size" DOUBLE PRECISION NOT NULL,
    "points" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Stroke_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Stroke_boardId_seq_idx" ON "Stroke"("boardId", "seq");

-- CreateIndex
CREATE INDEX "Stroke_authorId_idx" ON "Stroke"("authorId");

-- AddForeignKey
ALTER TABLE "Stroke" ADD CONSTRAINT "Stroke_boardId_fkey" FOREIGN KEY ("boardId") REFERENCES "Board"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Stroke" ADD CONSTRAINT "Stroke_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
