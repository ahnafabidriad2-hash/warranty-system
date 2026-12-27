import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardModule } from './dashboard/dashboard.module';
import { UsersModule } from './users/users.module';
import { CategoriesModule } from './categories/categories.module';
import { ProductsModule } from './products/products.module';
import { WarrantiesModule } from './warranties/warranties.module';
import { ClaimsModule } from './claims/claims.module';
import { PartsModule } from './parts/parts.module';
import { RepairsModule } from './repairs/repairs.module';
import { FeedbackModule } from './feedback/feedback.module';
import { AuthModule } from './auth/auth.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'mysql',
        host: config.get<string>('DB_HOST'),
        port: Number(config.get<string>('DB_PORT') ?? 3306),
        username: config.get<string>('DB_USERNAME'),
        password: config.get<string>('DB_PASSWORD'),
        database: config.get<string>('DB_NAME'),
        charset: 'utf8mb4',
        autoLoadEntities: true,
        synchronize: true,
      }),
    }),
    DashboardModule,
    UsersModule,
    CategoriesModule,
    ProductsModule,
    WarrantiesModule,
    ClaimsModule,
    PartsModule,
    RepairsModule,
    FeedbackModule,
    AuthModule,
    ReportsModule,
  ],
})
export class AppModule {}
