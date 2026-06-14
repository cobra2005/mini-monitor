import { Injectable } from '@nestjs/common';
import { Client, type ClientConfig } from 'pg';
import { parse as parseConnectionString } from 'pg-connection-string';
import { STATUS } from '../common/constants.js';
import type { CheckResult } from './check-result.js';

function postgresQuery(
  connectionString: string,
  query: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const config = parseConnectionString(connectionString) as ClientConfig;

    if (typeof config.ssl === 'string') {
      config.ssl = config.ssl === 'true';
    }

    if (config.password === '') {
      reject(new Error('Password is undefined.'));
      return;
    }

    const client = new Client(config);

    client.on('error', (error: Error) => {
      reject(error);
    });

    client.connect((err: Error | undefined) => {
      if (err) {
        reject(err);
        client.end();
        return;
      }

      try {
        client.query(query, (queryErr) => {
          if (queryErr) {
            reject(queryErr);
          } else {
            resolve();
          }
          client.end();
        });
      } catch (error) {
        reject(error);
        client.end();
      }
    });
  });
}

@Injectable()
export class PostgresChecker {
  async check(options: {
    database_connection_string: string;
    database_query?: string | null;
    timeout?: number;
  }): Promise<CheckResult> {
    const { database_connection_string, database_query, timeout = 30 } =
      options;
    const startTime = Date.now();

    let query = database_query;
    if (!query || query.trim() === '') {
      query = 'SELECT 1';
    }

    await Promise.race([
      postgresQuery(database_connection_string, query),
      new Promise<never>((_, reject) =>
        setTimeout(
          () => reject(new Error(`timeout after ${timeout}s`)),
          timeout * 1000,
        ),
      ),
    ]);

    return {
      status: STATUS.UP,
      msg: '',
      ping: Date.now() - startTime,
    };
  }
}
