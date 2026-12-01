CREATE TABLE "MarketCandle" (
    "id" TEXT NOT NULL,
    "assetId" TEXT NOT NULL,
    "timeframe" TEXT NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "open" DECIMAL(18,4) NOT NULL,
    "high" DECIMAL(18,4) NOT NULL,
    "low" DECIMAL(18,4) NOT NULL,
    "close" DECIMAL(18,4) NOT NULL,
    "volume" DECIMAL(20,2) NOT NULL DEFAULT 0,

    CONSTRAINT "MarketCandle_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MarketCandle_assetId_timeframe_startTime_key"
ON "MarketCandle"("assetId", "timeframe", "startTime");

ALTER TABLE "MarketCandle"
ADD CONSTRAINT "MarketCandle_assetId_fkey"
FOREIGN KEY ("assetId") REFERENCES "Asset"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
