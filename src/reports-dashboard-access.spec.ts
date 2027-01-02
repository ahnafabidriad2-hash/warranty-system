import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { App } from 'supertest/types';
import { RolesGuard } from './auth/guards/roles.guard';
import { JwtStrategy } from './auth/jwt.strategy';
import { Role } from './common/enums/role.enum';
import { DashboardController } from './dashboard/dashboard.controller';
import { DashboardService } from './dashboard/dashboard.service';
import { ReportsController } from './reports/reports.controller';
import { ReportsService } from './reports/reports.service';
import { Users } from './users/entities/users.entity';

jest.mock('./users/entities/users.entity', () => ({
  Users: class Users {},
}));

describe('Reports and dashboard access', () => {
  const secret = 'reports-test-secret';
  const userId = '22222222-2222-4222-8222-222222222222';
  const dashboard = {
    admin: jest.fn().mockResolvedValue({}),
    technician: jest.fn().mockResolvedValue({}),
  };
  const reports = {
    claimsByStatus: jest.fn().mockResolvedValue([]),
    claimsByMonth: jest.fn().mockResolvedValue([]),
    repairTime: jest.fn().mockResolvedValue([]),
    topProducts: jest.fn().mockResolvedValue([]),
    partsCost: jest.fn().mockResolvedValue({}),
  };
  let app: INestApplication<App>;
  let jwtService: JwtService;

  let dbUser: { id: string; email: string; role: Role; isActive: boolean };

  const get = (path: string, role: Role) => {
    dbUser = { id: userId, email: 'a@test.com', role, isActive: true };
    return request(app.getHttpServer())
      .get(path)
      .set(
        'Authorization',
        `Bearer ${jwtService.sign({ sub: userId, email: 'a@test.com', role })}`,
      );
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PassportModule, JwtModule.register({ secret })],
      controllers: [ReportsController, DashboardController],
      providers: [
        JwtStrategy,
        RolesGuard,
        { provide: ConfigService, useValue: { getOrThrow: () => secret } },
        {
          provide: getRepositoryToken(Users),
          useValue: { findOne: () => Promise.resolve(dbUser) },
        },
        { provide: ReportsService, useValue: reports },
        { provide: DashboardService, useValue: dashboard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    jwtService = moduleRef.get(JwtService);
    await app.init();
  });

  afterAll(() => app.close());

  it.each([
    '/reports/claims-by-status',
    '/reports/claims-by-month',
    '/reports/repair-time',
    '/reports/top-products',
    '/reports/parts-cost',
    '/dashboard/admin',
  ])('%s is for admins only', async (path) => {
    await request(app.getHttpServer()).get(path).expect(401);
    await get(path, Role.TECHNICIAN).expect(403);
    await get(path, Role.ADMIN).expect(200);
  });

  it('gives a technician the totals for their own id', async () => {
    await get('/dashboard/technician', Role.ADMIN).expect(403);
    await get('/dashboard/technician', Role.TECHNICIAN).expect(200);
    expect(dashboard.technician).toHaveBeenCalledWith(userId);
  });

  it('uses 5 products by default and refuses bad report filters', async () => {
    await get('/reports/top-products', Role.ADMIN).expect(200);
    expect(reports.topProducts).toHaveBeenLastCalledWith(5);
    await get('/reports/top-products?limit=0', Role.ADMIN).expect(400);
    await get('/reports/parts-cost?from=01-12-2026', Role.ADMIN).expect(400);
  });
});