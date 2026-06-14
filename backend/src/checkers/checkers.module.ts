import { Module } from '@nestjs/common';
import { HttpChecker } from './http.checker.js';
import { PostgresChecker } from './postgres.checker.js';

@Module({
  providers: [HttpChecker, PostgresChecker],
  exports: [HttpChecker, PostgresChecker],
})
export class CheckersModule {}
