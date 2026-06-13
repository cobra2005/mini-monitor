const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const DATA_DIR = path.join(__dirname, "../../data");
const DB_PATH = path.join(DATA_DIR, "mini-monitor.db");

let db;

function getDb() {
    if (!db) {
        if (!fs.existsSync(DATA_DIR)) {
            fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        db = new DatabaseSync(DB_PATH);
        db.exec("PRAGMA journal_mode = WAL");
        db.exec("PRAGMA foreign_keys = ON");
        const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
        db.exec(schema);
    }
    return db;
}

function rowToMonitor(row) {
    if (!row) return null;
    return {
        id: row.id,
        name: row.name,
        type: row.type,
        url: row.url,
        method: row.method,
        interval: row.interval,
        timeout: row.timeout,
        max_retries: row.max_retries,
        retry_interval: row.retry_interval,
        database_connection_string: row.database_connection_string,
        database_query: row.database_query,
        active: Boolean(row.active),
        created_at: row.created_at,
    };
}

function getAllMonitors() {
    const rows = getDb().prepare("SELECT * FROM monitors ORDER BY id ASC").all();
    return rows.map(rowToMonitor);
}

function getMonitorById(id) {
    const row = getDb().prepare("SELECT * FROM monitors WHERE id = ?").get(id);
    return rowToMonitor(row);
}

function createMonitor(data) {
    const stmt = getDb().prepare(`
        INSERT INTO monitors (
            name, type, url, method, interval, timeout,
            max_retries, retry_interval,
            database_connection_string, database_query, active
        ) VALUES (
            ?, ?, ?, ?, ?, ?,
            ?, ?,
            ?, ?, ?
        )
    `);
    const result = stmt.run(
        data.name,
        data.type,
        data.url ?? null,
        data.method ?? "GET",
        data.interval ?? 60,
        data.timeout ?? 30,
        data.max_retries ?? 1,
        data.retry_interval ?? 60,
        data.database_connection_string ?? null,
        data.database_query ?? null,
        data.active === false ? 0 : 1
    );
    return getMonitorById(result.lastInsertRowid);
}

function updateMonitor(id, data) {
    const existing = getMonitorById(id);
    if (!existing) return null;

    const merged = { ...existing, ...data, id };
    getDb()
        .prepare(
            `
        UPDATE monitors SET
            name = ?,
            type = ?,
            url = ?,
            method = ?,
            interval = ?,
            timeout = ?,
            max_retries = ?,
            retry_interval = ?,
            database_connection_string = ?,
            database_query = ?,
            active = ?
        WHERE id = ?
    `
        )
        .run(
            merged.name,
            merged.type,
            merged.url ?? null,
            merged.method ?? "GET",
            merged.interval ?? 60,
            merged.timeout ?? 30,
            merged.max_retries ?? 1,
            merged.retry_interval ?? 60,
            merged.database_connection_string ?? null,
            merged.database_query ?? null,
            merged.active ? 1 : 0,
            id
        );
    return getMonitorById(id);
}

function deleteMonitor(id) {
    const result = getDb().prepare("DELETE FROM monitors WHERE id = ?").run(id);
    return result.changes > 0;
}

function setMonitorActive(id, active) {
    getDb().prepare("UPDATE monitors SET active = ? WHERE id = ?").run(active ? 1 : 0, id);
    return getMonitorById(id);
}

function getActiveMonitors() {
    const rows = getDb().prepare("SELECT * FROM monitors WHERE active = 1 ORDER BY id ASC").all();
    return rows.map(rowToMonitor);
}

function insertHeartbeat(heartbeat) {
    const result = getDb()
        .prepare(
            `
        INSERT INTO heartbeats (monitor_id, status, time, msg, ping, retries)
        VALUES (?, ?, ?, ?, ?, ?)
    `
        )
        .run(
            heartbeat.monitor_id,
            heartbeat.status,
            heartbeat.time,
            heartbeat.msg,
            heartbeat.ping,
            heartbeat.retries
        );
    return {
        id: result.lastInsertRowid,
        ...heartbeat,
    };
}

function getLatestHeartbeat(monitorId) {
    const row = getDb()
        .prepare("SELECT * FROM heartbeats WHERE monitor_id = ? ORDER BY time DESC LIMIT 1")
        .get(monitorId);
    if (!row) return null;
    return {
        id: row.id,
        monitor_id: row.monitor_id,
        status: row.status,
        time: row.time,
        msg: row.msg,
        ping: row.ping,
        retries: row.retries,
    };
}

function getHeartbeats(monitorId, limit = 20, offset = 0) {
    const rows = getDb()
        .prepare(
            `
        SELECT * FROM heartbeats
        WHERE monitor_id = ?
        ORDER BY time DESC
        LIMIT ? OFFSET ?
    `
        )
        .all(monitorId, limit, offset);
    return rows.map((row) => ({
        id: row.id,
        monitor_id: row.monitor_id,
        status: row.status,
        time: row.time,
        msg: row.msg,
        ping: row.ping,
        retries: row.retries,
    }));
}

function getUptimeStats(monitorId, hours = 24) {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
    const row = getDb()
        .prepare(
            `
        SELECT
            COUNT(*) as total,
            SUM(CASE WHEN status = 1 THEN 1 ELSE 0 END) as up_count
        FROM heartbeats
        WHERE monitor_id = ? AND time >= ?
    `
        )
        .get(monitorId, since);

    const total = row.total || 0;
    const upCount = row.up_count || 0;
    const uptimePercent = total === 0 ? null : Math.round((upCount / total) * 10000) / 100;
    return { total, up_count: upCount, uptime_percent: uptimePercent, hours };
}

module.exports = {
    getDb,
    getAllMonitors,
    getMonitorById,
    createMonitor,
    updateMonitor,
    deleteMonitor,
    setMonitorActive,
    getActiveMonitors,
    insertHeartbeat,
    getLatestHeartbeat,
    getHeartbeats,
    getUptimeStats,
};
