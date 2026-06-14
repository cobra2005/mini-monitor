-- CreateTable
CREATE TABLE "monitors" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "url" TEXT,
    "method" TEXT NOT NULL DEFAULT 'GET',
    "interval" INTEGER NOT NULL DEFAULT 60,
    "timeout" INTEGER NOT NULL DEFAULT 30,
    "max_retries" INTEGER NOT NULL DEFAULT 1,
    "retry_interval" INTEGER NOT NULL DEFAULT 60,
    "database_connection_string" TEXT,
    "database_query" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "heartbeats" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "monitor_id" INTEGER NOT NULL,
    "status" INTEGER NOT NULL,
    "time" DATETIME NOT NULL,
    "msg" TEXT,
    "ping" REAL,
    "retries" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "heartbeats_monitor_id_fkey" FOREIGN KEY ("monitor_id") REFERENCES "monitors" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "heartbeats_monitor_id_time_idx" ON "heartbeats"("monitor_id", "time" DESC);
