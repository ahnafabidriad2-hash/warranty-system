import { GUARDS_METADATA } from '@nestjs/common/constants';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { ROLES_KEY } from '../common/decorators/roles.decorator';
import { Role } from '../common/enums/role.enum';
import { SellerDashboardController } from './seller-dashboard.controller';
import type { SellerDashboardService } from './seller-dashboard.service';

jest.mock('../users/entities/users.entity', () => ({
  Users: class Users {},
}));

describe('SellerDashboardController', () => {
  it('is for sellers only and uses the id from the token', () => {
    const service = { seller: jest.fn() };
    const controller = new SellerDashboardController(
      service as unknown as SellerDashboardService,
    );

    void controller.seller({ id: 'seller-1', email: 's', role: Role.SELLER });

    expect(service.seller).toHaveBeenCalledWith('seller-1');
    const handler = Object.getOwnPropertyDescriptor(
      SellerDashboardController.prototype,
      'seller',
    )?.value as object;
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([Role.SELLER]);
    expect(
      Reflect.getMetadata(GUARDS_METADATA, SellerDashboardController),
    ).toEqual([JwtAuthGuard, RolesGuard]);
  });
});
