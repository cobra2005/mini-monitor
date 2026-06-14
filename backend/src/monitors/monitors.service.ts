import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class MonitorsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    return this.prisma.monitor.findMany({
      orderBy: { id: 'asc' },
    });
  }
}
