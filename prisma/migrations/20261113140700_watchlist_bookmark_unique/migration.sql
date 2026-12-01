CREATE UNIQUE INDEX "Bookmark_userId_type_targetId_key"
ON "Bookmark"("userId", "type", "targetId");
