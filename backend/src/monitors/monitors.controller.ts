import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  createMonitorSchema,
  heartbeatsQuerySchema,
  statsQuerySchema,
  updateMonitorSchema,
  type CreateMonitorInput,
  type HeartbeatsQuery,
  type StatsQuery,
  type UpdateMonitorInput,
} from '../common/schemas/monitor.schema.js';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe.js';
import { MonitorsService } from './monitors.service.js';

@Controller()
export class MonitorsController {
  constructor(private readonly monitorsService: MonitorsService) {}

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Get('monitors')
  findAll() {
    return this.monitorsService.findAllEnriched();
  }

  @Get('monitors/:id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.monitorsService.findOneEnriched(id);
  }

  @Post('monitors')
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body(new ZodValidationPipe(createMonitorSchema))
    body: CreateMonitorInput,
  ) {
    return this.monitorsService.create(body);
  }

  @Put('monitors/:id')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body(new ZodValidationPipe(updateMonitorSchema))
    body: UpdateMonitorInput,
  ) {
    return this.monitorsService.update(id, body);
  }

  @Delete('monitors/:id')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.monitorsService.remove(id);
  }

  @Post('monitors/:id/pause')
  pause(@Param('id', ParseIntPipe) id: number) {
    return this.monitorsService.pause(id);
  }

  @Post('monitors/:id/resume')
  resume(@Param('id', ParseIntPipe) id: number) {
    return this.monitorsService.resume(id);
  }

  @Get('monitors/:id/heartbeats')
  getHeartbeats(
    @Param('id', ParseIntPipe) id: number,
    @Query(new ZodValidationPipe(heartbeatsQuerySchema))
    query: HeartbeatsQuery,
  ) {
    return this.monitorsService.getHeartbeats(id, query);
  }

  @Get('monitors/:id/stats')
  getStats(
    @Param('id', ParseIntPipe) id: number,
    @Query(new ZodValidationPipe(statsQuerySchema)) query: StatsQuery,
  ) {
    return this.monitorsService.getStats(id, query);
  }
}
