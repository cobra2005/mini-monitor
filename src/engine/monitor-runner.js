const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const { DOWN, UP, PENDING } = require("../constants");
const { checkHttp } = require("../checkers/http");
const { checkPostgres } = require("../checkers/postgres");
const {
    getActiveMonitors,
    getMonitorById,
    insertHeartbeat,
    getLatestHeartbeat,
} = require("../db");
const { calculateUptime } = require("./uptime");

dayjs.extend(utc);

class MonitorRunner {
    constructor(io) {
        this.io = io;
        /** @type {Map<number, { timer: NodeJS.Timeout|null, retries: number, stopped: boolean }>} */
        this.runners = new Map();
    }

    async startAll() {
        const monitors = getActiveMonitors();
        for (const monitor of monitors) {
            this.start(monitor.id);
        }
    }

    start(monitorId) {
        this.stop(monitorId);
        const monitor = getMonitorById(monitorId);
        if (!monitor || !monitor.active) return;

        const latest = getLatestHeartbeat(monitorId);
        this.runners.set(monitorId, {
            timer: null,
            retries: latest?.retries ?? 0,
            stopped: false,
        });

        this.scheduleBeat(monitorId, 0);
    }

    stop(monitorId) {
        const state = this.runners.get(monitorId);
        if (state?.timer) {
            clearTimeout(state.timer);
        }
        if (state) {
            state.stopped = true;
        }
        this.runners.delete(monitorId);
    }

    restart(monitorId) {
        this.stop(monitorId);
        this.start(monitorId);
    }

    scheduleBeat(monitorId, delayMs) {
        const state = this.runners.get(monitorId);
        if (!state || state.stopped) return;

        if (state.timer) {
            clearTimeout(state.timer);
        }

        state.timer = setTimeout(() => {
            this.beat(monitorId).catch((err) => {
                console.error(`[monitor ${monitorId}] beat error:`, err.message);
            });
        }, Math.max(0, delayMs));
    }

    async beat(monitorId) {
        const state = this.runners.get(monitorId);
        if (!state || state.stopped) return;

        const monitor = getMonitorById(monitorId);
        if (!monitor || !monitor.active) {
            this.stop(monitorId);
            return;
        }

        let beatInterval = monitor.interval || 60;
        const previousBeat = getLatestHeartbeat(monitorId);
        let retries = state.retries;

        const heartbeat = {
            monitor_id: monitorId,
            status: DOWN,
            time: dayjs.utc().toISOString(),
            msg: "",
            ping: null,
            retries: 0,
        };

        try {
            let result;
            if (monitor.type === "web" || monitor.type === "app") {
                result = await checkHttp({
                    url: monitor.url,
                    method: monitor.method,
                    timeout: monitor.timeout,
                });
            } else if (monitor.type === "postgres") {
                result = await checkPostgres({
                    database_connection_string: monitor.database_connection_string,
                    database_query: monitor.database_query,
                    timeout: monitor.timeout,
                });
            } else {
                throw new Error(`Unknown monitor type: ${monitor.type}`);
            }

            heartbeat.status = result.status;
            heartbeat.msg = result.msg;
            heartbeat.ping = result.ping;
            retries = 0;
        } catch (error) {
            heartbeat.msg =
                error?.name === "CanceledError" || error?.code === "ECONNABORTED"
                    ? `timeout (${monitor.timeout}s)`
                    : error.message;

            if (monitor.max_retries > 0 && retries < monitor.max_retries) {
                retries++;
                heartbeat.status = PENDING;
            } else {
                retries++;
                heartbeat.status = DOWN;
            }
        }

        heartbeat.retries = retries;
        state.retries = retries;

        const saved = insertHeartbeat(heartbeat);
        const stats = calculateUptime(monitorId);

        this.io.emit("heartbeat", {
            monitorID: monitorId,
            status: saved.status,
            time: saved.time,
            msg: saved.msg,
            ping: saved.ping,
            retries: saved.retries,
            uptime_percent: stats.uptime_percent,
        });

        if (heartbeat.status === PENDING && monitor.retry_interval > 0) {
            beatInterval = monitor.retry_interval;
        }

        const elapsed = dayjs().diff(dayjs(saved.time));
        const remaining = Math.max(1, beatInterval * 1000 - elapsed);
        this.scheduleBeat(monitorId, remaining);
    }

    emitMonitorList() {
        const { getAllMonitors, getLatestHeartbeat } = require("../db");
        const monitors = getAllMonitors().map((m) => {
            const latest = getLatestHeartbeat(m.id);
            const stats = calculateUptime(m.id);
            return {
                ...m,
                latest_heartbeat: latest,
                uptime_percent: stats.uptime_percent,
            };
        });
        this.io.emit("monitorList", monitors);
    }
}

module.exports = {
    MonitorRunner,
};
