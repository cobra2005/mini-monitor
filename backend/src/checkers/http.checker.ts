import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { STATUS } from '../common/constants.js';
import type { CheckResult } from './check-result.js';

function checkStatusCode(status: number, acceptedCodes: string[]): boolean {
  for (const codeRange of acceptedCodes) {
    const parts = codeRange.split('-').map((s) => parseInt(s, 10));

    if (parts.length === 1) {
      if (status === parts[0]) return true;
    } else if (parts.length === 2) {
      if (status >= parts[0] && status <= parts[1]) return true;
    }
  }

  return false;
}

@Injectable()
export class HttpChecker {
  async check(options: {
    url: string;
    method?: string;
    timeout?: number;
  }): Promise<CheckResult> {
    const { url, method = 'GET', timeout = 30 } = options;
    const startTime = Date.now();

    const response = await axios({
      url,
      method: method.toLowerCase(),
      timeout: timeout * 1000,
      validateStatus: (status) => checkStatusCode(status, ['200-299']),
    });

    return {
      status: STATUS.UP,
      msg: `${response.status} - ${response.statusText}`,
      ping: Date.now() - startTime,
    };
  }
}
