const axios = require("axios");
const { UP } = require("../constants");

/**
 * @param {number} status HTTP status code
 * @param {string[]} acceptedCodes e.g. ["200", "200-299"]
 * @returns {boolean}
 */
function checkStatusCode(status, acceptedCodes) {
    if (!acceptedCodes || acceptedCodes.length === 0) {
        return false;
    }

    for (const codeRange of acceptedCodes) {
        if (typeof codeRange !== "string") {
            continue;
        }

        const parts = codeRange.split("-").map((s) => parseInt(s, 10));
        if (parts.length === 1) {
            if (status === parts[0]) return true;
        } else if (parts.length === 2) {
            if (status >= parts[0] && status <= parts[1]) return true;
        }
    }

    return false;
}

/**
 * @param {{ url: string, method?: string, timeout?: number }} options
 * @returns {Promise<{ status: number, msg: string, ping: number }>}
 */
async function checkHttp({ url, method = "GET", timeout = 30 }) {
    const startTime = Date.now();

    const res = await axios({
        url,
        method: method.toLowerCase(),
        timeout: timeout * 1000,
        validateStatus: (status) => checkStatusCode(status, ["200-299"]),
    });

    return {
        status: UP,
        msg: `${res.status} - ${res.statusText}`,
        ping: Date.now() - startTime,
    };
}

module.exports = {
    checkStatusCode,
    checkHttp,
};
