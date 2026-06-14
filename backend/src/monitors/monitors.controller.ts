import { Controller, Get } from '@nestjs/common';
import { MonitorsService } from './monitors.service.js';

@Controller()
export class MonitorsController {
  constructor(private readonly monitorsService: MonitorsService) {}

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('monitors')
  async findAll() {
    return this.monitorsService.findAll();
  }
}
