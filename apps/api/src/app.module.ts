import { Module } from '@nestjs/common';
import { AdaptersModule } from './adapters/adapters.module';
import { AuditModule } from './common/audit.service';
import { DbModule } from './db/db.module';
import { AdminModule } from './modules/admin/admin.module';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [DbModule, AuditModule, AdaptersModule, HealthModule, AuthModule, AdminModule],
})
export class AppModule {}
