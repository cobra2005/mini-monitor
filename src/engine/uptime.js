const { getUptimeStats } = require("../db");

/**
 * @param {number} monitorId
 * @param {number} hours
 * @returns {{ total: number, up_count: number, uptime_percent: number|null, hours: number }}
 */
function calculateUptime(monitorId, hours = 24) {
    return getUptimeStats(monitorId, hours);
}

module.exports = {
    calculateUptime,
};
