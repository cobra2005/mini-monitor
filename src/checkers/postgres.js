const postgresConParse = require("pg-connection-string").parse;
const { Client } = require("pg");
const { UP } = require("../constants");

/**
 * @param {string} connectionString
 * @param {string} query
 * @returns {Promise<void>}
 */
async function postgresQuery(connectionString, query) {
    return new Promise((resolve, reject) => {
        const config = postgresConParse(connectionString);

        if (typeof config.ssl === "string") {
            config.ssl = config.ssl === "true";
        }

        if (config.password === "") {
            reject(new Error("Password is undefined."));
            return;
        }

        const client = new Client(config);

        client.on("error", (error) => {
            reject(error);
        });

        client.connect((err) => {
            if (err) {
                reject(err);
                client.end();
            } else {
                try {
                    client.query(query, (queryErr) => {
                        if (queryErr) {
                            reject(queryErr);
                        } else {
                            resolve();
                        }
                        client.end();
                    });
                } catch (e) {
                    reject(e);
                    client.end();
                }
            }
        });
    });
}

/**
 * @param {{ database_connection_string: string, database_query?: string, timeout?: number }} options
 * @returns {Promise<{ status: number, msg: string, ping: number }>}
 */
async function checkPostgres({ database_connection_string, database_query, timeout = 30 }) {
    const startTime = Date.now();

    let query = database_query;
    if (!query || (typeof query === "string" && query.trim() === "")) {
        query = "SELECT 1";
    }

    await Promise.race([
        postgresQuery(database_connection_string, query),
        new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`timeout after ${timeout}s`)), timeout * 1000)
        ),
    ]);

    return {
        status: UP,
        msg: "",
        ping: Date.now() - startTime,
    };
}

module.exports = {
    postgresQuery,
    checkPostgres,
};
