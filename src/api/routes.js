const express = require("express");
const { MONITOR_TYPES } = require("../constants");
const {
    getAllMonitors,
    getMonitorById,
    createMonitor,
    updateMonitor,
    deleteMonitor,
    setMonitorActive,
    getHeartbeats,
    getLatestHeartbeat,
    getUptimeStats,
} = require("../db");
const { calculateUptime } = require("../engine/uptime");

function validateMonitorBody(body, isUpdate = false) {
    const errors = [];

    if (!isUpdate && !body.name) errors.push("name is required");
    if (!isUpdate && !body.type) errors.push("type is required");
    if (body.type && !MONITOR_TYPES.includes(body.type)) {
        errors.push(`type must be one of: ${MONITOR_TYPES.join(", ")}`);
    }

    const type = body.type;
    if (type === "web" || type === "app") {
        if (!isUpdate && !body.url) errors.push("url is required for web/app monitors");
    }
    if (type === "postgres") {
        if (!isUpdate && !body.database_connection_string) {
            errors.push("database_connection_string is required for postgres monitors");
        }
    }

    return errors;
}

function enrichMonitor(monitor) {
    const latest = getLatestHeartbeat(monitor.id);
    const stats = calculateUptime(monitor.id);
    return {
        ...monitor,
        latest_heartbeat: latest,
        uptime_percent: stats.uptime_percent,
    };
}

function createRoutes(runner) {
    const router = express.Router();

    router.get("/monitors", (_req, res) => {
        const monitors = getAllMonitors().map(enrichMonitor);
        res.json(monitors);
    });

    router.get("/monitors/:id", (req, res) => {
        const monitor = getMonitorById(Number(req.params.id));
        if (!monitor) return res.status(404).json({ error: "Monitor not found" });
        res.json(enrichMonitor(monitor));
    });

    router.post("/monitors", (req, res) => {
        const errors = validateMonitorBody(req.body);
        if (errors.length) return res.status(400).json({ error: errors.join("; ") });

        const monitor = createMonitor(req.body);
        if (monitor.active) {
            runner.start(monitor.id);
        }
        runner.emitMonitorList();
        res.status(201).json(enrichMonitor(monitor));
    });

    router.put("/monitors/:id", (req, res) => {
        const id = Number(req.params.id);
        const existing = getMonitorById(id);
        if (!existing) return res.status(404).json({ error: "Monitor not found" });

        const errors = validateMonitorBody({ ...existing, ...req.body }, true);
        if (errors.length) return res.status(400).json({ error: errors.join("; ") });

        const monitor = updateMonitor(id, req.body);
        runner.stop(id);
        if (monitor.active) {
            runner.start(id);
        }
        runner.emitMonitorList();
        res.json(enrichMonitor(monitor));
    });

    router.delete("/monitors/:id", (req, res) => {
        const id = Number(req.params.id);
        const existing = getMonitorById(id);
        if (!existing) return res.status(404).json({ error: "Monitor not found" });

        runner.stop(id);
        deleteMonitor(id);
        runner.emitMonitorList();
        res.json({ ok: true });
    });

    router.post("/monitors/:id/pause", (req, res) => {
        const id = Number(req.params.id);
        const existing = getMonitorById(id);
        if (!existing) return res.status(404).json({ error: "Monitor not found" });

        runner.stop(id);
        const monitor = setMonitorActive(id, false);
        runner.emitMonitorList();
        res.json(enrichMonitor(monitor));
    });

    router.post("/monitors/:id/resume", (req, res) => {
        const id = Number(req.params.id);
        const existing = getMonitorById(id);
        if (!existing) return res.status(404).json({ error: "Monitor not found" });

        const monitor = setMonitorActive(id, true);
        runner.start(id);
        runner.emitMonitorList();
        res.json(enrichMonitor(monitor));
    });

    router.get("/monitors/:id/heartbeats", (req, res) => {
        const id = Number(req.params.id);
        const existing = getMonitorById(id);
        if (!existing) return res.status(404).json({ error: "Monitor not found" });

        const limit = Math.min(Number(req.query.limit) || 20, 100);
        const offset = Number(req.query.offset) || 0;
        const heartbeats = getHeartbeats(id, limit, offset);
        res.json(heartbeats);
    });

    router.get("/monitors/:id/stats", (req, res) => {
        const id = Number(req.params.id);
        const existing = getMonitorById(id);
        if (!existing) return res.status(404).json({ error: "Monitor not found" });

        const hours = Number(req.query.hours) || 24;
        res.json(getUptimeStats(id, hours));
    });

    return router;
}

module.exports = {
    createRoutes,
};
