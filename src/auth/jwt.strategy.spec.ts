import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { Role } from '../common/enums/role.enum';
import { Users } from '../users/entities/users.entity';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const findOne = jest.fn();
  const strategy = new JwtStrategy(
    { getOrThrow: () => 'test-secret' } as unknown as ConfigService,
    { findOne } as unknown as Repository<Users>,
  );
  const user = {
    id: 'user-1',
    email: 'a@test.com',
    role: Role.SELLER,
    isActive: true,
  };

  it('returns the current user from the database', async () => {
    findOne.mockResolvedValue(user);
    await expect(strategy.validate({ sub: 'user-1' })).resolves.toEqual({
      id: 'user-1',
      email: 'a@test.com',
      role: Role.SELLER,
    });
  });

  it('gives 401 when the user is disabled', async () => {
    findOne.mockResolvedValue({ ...user, isActive: false });
    await expect(strategy.validate({ sub: 'user-1' })).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('gives 401 when the user no longer exists', async () => {
    findOne.mockResolvedValue(null);
    await expect(strategy.validate({ sub: 'user-1' })).rejects.toThrow(
      UnauthorizedException,
    );
  });
});