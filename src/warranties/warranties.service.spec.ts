import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError, Repository } from 'typeorm';
import { Role } from '../common/enums/role.enum';
import { WarrantyRegisteredBy } from '../common/enums/warranty-registered-by.enum';
import { WarrantyStatus } from '../common/enums/warranty-status.enum';
import { Products } from '../products/entities/products.entity';
import { Users } from '../users/entities/users.entity';
import type { UsersService } from '../users/users.service';
import { CreateWarrantyDto } from './dto/create-warranty.dto';
import { Warranties } from './entities/warranties.entity';
import { WarrantiesService } from './warranties.service';

jest.mock('../users/entities/users.entity', () => ({
  Users: class Users {},
}));

jest.mock('../users/users.service', () => ({
  UsersService: class UsersService {},
}));

describe('WarrantiesService', () => {
  const productId = '88888888-8888-4888-8888-888888888888';
  const customerId = '66666666-6666-4666-8666-666666666666';
  const sellerId = '77777777-7777-4777-8777-777777777777';
  const dto: CreateWarrantyDto = {
    serialNumber: 'SN-2026-001',
    purchaseDate: '2026-11-15',
    productId,
    customerId,
    sellerId,
  };
  const warrantyId = '99999999-9999-4999-8999-999999999999';
  const otherSellerId = '11111111-1111-4111-8111-111111111111';
  const as = (role: Role, id: string) => ({ id, email: 'u@example.com', role });
  const seller = as(Role.SELLER, sellerId);
  const admin = as(Role.ADMIN, '55555555-5555-4555-8555-555555555555');

  let service: WarrantiesService;
  let warrantiesRepo: {
    create: jest.Mock;
    findOne: jest.Mock;
    findAndCount: jest.Mock;
    save: jest.Mock;
    createQueryBuilder: jest.Mock;
    find: jest.Mock;
    exists: jest.Mock;
  };
  let usersService: { findOrCreateCustomer: jest.Mock };
  let productsRepo: {
    findOne: jest.Mock;
  };
  let usersRepo: {
    findOneBy: jest.Mock;
  };

  beforeEach(() => {
    warrantiesRepo = {
      create: jest.fn((values: Partial<Warranties>) => values as Warranties),
      findOne: jest.fn(),
      findAndCount: jest.fn(),
      save: jest.fn(),
      createQueryBuilder: jest.fn(),
      find: jest.fn(),
      exists: jest.fn().mockResolvedValue(false),
    };
    usersService = { findOrCreateCustomer: jest.fn() };
    productsRepo = {
      findOne: jest.fn().mockResolvedValue({
        id: productId,
        isActive: true,
        warrantyMonths: 12,
        seller: { id: sellerId, role: Role.SELLER },
      }),
    };
    usersRepo = {
      findOneBy: jest.fn().mockImplementation((criteria: { id: string }) =>
        Promise.resolve({
          id: criteria.id,
          role: criteria.id === sellerId ? Role.SELLER : Role.CUSTOMER,
        }),
      ),
    };

    service = new WarrantiesService(
      warrantiesRepo as unknown as Repository<Warranties>,
      productsRepo as unknown as Repository<Products>,
      usersRepo as unknown as Repository<Users>,
      usersService as unknown as UsersService,
    );
  });

  it('calculates the expiry date from the product coverage period', async () => {
    productsRepo.findOne.mockResolvedValue({
      id: productId,
      isActive: true,
      warrantyMonths: 1,
    });
    warrantiesRepo.save.mockImplementation((warranty: Warranties) =>
      Promise.resolve(warranty),
    );

    const created = await service.create(
      {
        ...dto,
        purchaseDate: '2024-01-31',
      },
      seller,
    );

    expect(created.expiryDate).toBe('2024-02-29');
  });

  it('creates seller warranties as active and seller-registered', async () => {
    warrantiesRepo.save.mockImplementation((warranty: Warranties) =>
      Promise.resolve(warranty),
    );

    const created = await service.create(dto, seller);

    expect(created.status).toBe(WarrantyStatus.ACTIVE);
    expect(created.registeredBy).toBe(WarrantyRegisteredBy.SELLER);
    expect(created.receiptUrl).toBeNull();
    expect(created.rejectionReason).toBeNull();
  });

  it('rejects registration for an inactive product', async () => {
    productsRepo.findOne.mockResolvedValue({
      id: productId,
      isActive: false,
    });

    await expect(service.create(dto, seller)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(warrantiesRepo.save).not.toHaveBeenCalled();
  });

  it('rejects a user who is not a seller as the registering seller', async () => {
    await expect(
      service.create({ ...dto, sellerId: customerId }, admin),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(warrantiesRepo.save).not.toHaveBeenCalled();
  });

  it('lists only active warranties belonging to the selected customer', async () => {
    warrantiesRepo.findAndCount.mockResolvedValue([[], 0]);

    await service.findForCustomer(customerId, { page: 2, limit: 5 });

    expect(warrantiesRepo.findAndCount).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { customer: { id: customerId }, isActive: true },
        skip: 5,
        take: 5,
      }),
    );
  });

  it('filters a seller warranty list to the seller and requested status', async () => {
    const qb = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[], 0]),
    };
    warrantiesRepo.createQueryBuilder.mockReturnValue(qb);

    await service.findAll(
      {
        page: 1,
        limit: 10,
        status: WarrantyStatus.PENDING_VERIFICATION,
        search: 'SN',
        sort: '-expiryDate',
      },
      { id: sellerId, email: 'seller@example.com', role: Role.SELLER },
    );

    expect(qb.andWhere).toHaveBeenCalledWith(
      'seller.id = :sellerId',
      expect.objectContaining({ sellerId }),
    );
    expect(qb.andWhere).toHaveBeenCalledWith(
      'warranty.status = :status',
      expect.objectContaining({
        status: WarrantyStatus.PENDING_VERIFICATION,
      }),
    );
    expect(qb.orderBy).toHaveBeenCalledWith('warranty.expiryDate', 'DESC');
  });

  it('reports inactive warranties as invalid', async () => {
    warrantiesRepo.findOne.mockResolvedValue({
      id: '99999999-9999-4999-8999-999999999999',
      expiryDate: '2999-12-31',
      isActive: false,
    });

    await expect(
      service.checkValidity('99999999-9999-4999-8999-999999999999'),
    ).resolves.toEqual({ isValid: false, expiryDate: '2999-12-31' });
  });

  it('treats the expiry date as inclusive when checking validity', async () => {
    const today = new Date().toISOString().slice(0, 10);
    warrantiesRepo.findOne.mockResolvedValue({
      id: '99999999-9999-4999-8999-999999999999',
      expiryDate: today,
      isActive: true,
      status: WarrantyStatus.ACTIVE,
    });

    await expect(
      service.checkValidity('99999999-9999-4999-8999-999999999999'),
    ).resolves.toEqual({ isValid: true, expiryDate: today });
  });

  it('returns only public-safe fields for a known serial', async () => {
    warrantiesRepo.findOne.mockResolvedValue({
      serialNumber: 'SN-2026-001',
      status: WarrantyStatus.ACTIVE,
      expiryDate: '2999-12-31',
      product: { name: 'Phone', brand: 'Example' },
      customer: { id: customerId, email: 'private@example.com' },
    });

    await expect(service.checkPublic('SN-2026-001')).resolves.toEqual({
      productName: 'Phone',
      brand: 'Example',
      status: WarrantyStatus.ACTIVE,
      expiryDate: '2999-12-31',
      expired: false,
    });
  });

  it('returns not found for an unknown public serial', async () => {
    warrantiesRepo.findOne.mockResolvedValue(null);

    await expect(service.checkPublic('UNKNOWN')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('allows the owning seller to approve a pending warranty', async () => {
    const warranty = {
      id: '99999999-9999-4999-8999-999999999999',
      status: WarrantyStatus.PENDING_VERIFICATION,
      rejectionReason: 'Old reason',
      seller: { id: sellerId },
    } as Warranties;
    warrantiesRepo.findOne.mockResolvedValue(warranty);
    warrantiesRepo.save.mockImplementation((value: Warranties) =>
      Promise.resolve(value),
    );

    const verified = await service.verify(
      warranty.id,
      { approve: true },
      { id: sellerId, email: 'seller@example.com', role: Role.SELLER },
    );

    expect(verified.status).toBe(WarrantyStatus.ACTIVE);
    expect(verified.rejectionReason).toBeNull();
  });

  it('rejects verification by a seller who does not own the warranty', async () => {
    warrantiesRepo.findOne.mockResolvedValue({
      id: '99999999-9999-4999-8999-999999999999',
      status: WarrantyStatus.PENDING_VERIFICATION,
      seller: { id: '11111111-1111-4111-8111-111111111111' },
    });

    await expect(
      service.verify(
        '99999999-9999-4999-8999-999999999999',
        { approve: false, reason: 'Invalid receipt' },
        { id: sellerId, email: 'seller@example.com', role: Role.SELLER },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects verification of a non-pending warranty', async () => {
    warrantiesRepo.findOne.mockResolvedValue({
      id: '99999999-9999-4999-8999-999999999999',
      status: WarrantyStatus.ACTIVE,
      seller: { id: sellerId },
    });

    await expect(
      service.verify(
        '99999999-9999-4999-8999-999999999999',
        { approve: true },
        { id: sellerId, email: 'seller@example.com', role: Role.SELLER },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('finds warranties by the exact reminder date', async () => {
    warrantiesRepo.find.mockResolvedValue([]);

    await service.findExpiringOn('2026-12-30');

    expect(warrantiesRepo.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          isActive: true,
          status: WarrantyStatus.ACTIVE,
          expiryDate: '2026-12-30',
        },
      }),
    );
  });

  it('translates duplicate product and serial numbers into a conflict', async () => {
    const duplicateError = Object.assign(new Error('duplicate'), {
      code: 'ER_DUP_ENTRY',
    });
    warrantiesRepo.save.mockRejectedValue(
      new QueryFailedError('INSERT', [], duplicateError),
    );

    await expect(service.create(dto, seller)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('soft-deletes a warranty and keeps repeated deletes idempotent', async () => {
    const warranty = {
      id: '99999999-9999-4999-8999-999999999999',
      isActive: true,
      seller: { id: sellerId },
    } as Warranties;
    warrantiesRepo.findOne.mockResolvedValue(warranty);
    warrantiesRepo.save.mockImplementation((value: Warranties) =>
      Promise.resolve(value),
    );

    const removed = await service.remove(warranty.id, seller);
    expect(removed.isActive).toBe(false);
    expect(warrantiesRepo.save).toHaveBeenCalledTimes(1);

    warrantiesRepo.findOne.mockResolvedValue(removed);
    const repeatedRemoval = await service.remove(warranty.id, seller);
    expect(repeatedRemoval).toBe(removed);
    expect(warrantiesRepo.save).toHaveBeenCalledTimes(1);
  });

  it('reports a pending warranty as not valid yet', async () => {
    warrantiesRepo.findOne.mockResolvedValue({
      expiryDate: '2999-12-31',
      isActive: true,
      status: WarrantyStatus.PENDING_VERIFICATION,
    });

    await expect(service.checkValidity(warrantyId)).resolves.toEqual({
      isValid: false,
      expiryDate: '2999-12-31',
    });
  });

  describe('ownership', () => {
    const changes = {
      replace: (user: typeof seller) =>
        service.replace(warrantyId, { ...dto, customerId }, user),
      update: (user: typeof seller) =>
        service.update(warrantyId, { serialNumber: 'SN-NEW' }, user),
      remove: (user: typeof seller) => service.remove(warrantyId, user),
    };
    const names = Object.keys(changes) as (keyof typeof changes)[];

    beforeEach(() => {
      warrantiesRepo.findOne.mockResolvedValue({
        id: warrantyId,
        isActive: true,
        seller: { id: sellerId },
      });
      warrantiesRepo.save.mockImplementation((value: Warranties) =>
        Promise.resolve(value),
      );
    });

    it.each(names)('%s: blocks a seller who does not own it', async (name) => {
      await expect(
        changes[name](as(Role.SELLER, otherSellerId)),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(warrantiesRepo.save).not.toHaveBeenCalled();
    });

    it.each(names)('%s: allows the owner and an admin', async (name) => {
      await changes[name](seller);
      await changes[name](admin);
      expect(warrantiesRepo.save).toHaveBeenCalled();
    });

    it('does not let a seller hand a warranty to another seller', async () => {
      await expect(
        service.update(warrantyId, { sellerId: otherSellerId }, seller),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        service.create({ ...dto, sellerId: otherSellerId }, seller),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(warrantiesRepo.save).not.toHaveBeenCalled();
    });
  });

  it('registers a customer warranty as pending, for the product seller', async () => {
    warrantiesRepo.save.mockImplementation((value: Warranties) =>
      Promise.resolve(value),
    );

    const created = await service.register(
      { serialNumber: 'SN-1', purchaseDate: '2026-11-15', productId },
      as(Role.CUSTOMER, customerId),
    );

    expect(created.status).toBe(WarrantyStatus.PENDING_VERIFICATION);
    expect(created.registeredBy).toBe(WarrantyRegisteredBy.CUSTOMER);
    expect(created.customer.id).toBe(customerId);
    expect(created.seller.id).toBe(sellerId);
    expect(created.expiryDate).toBe('2027-11-15');
  });

  describe('walk-in customer', () => {
    const walkIn = { name: 'Karim', email: 'karim@test.com', phone: '017' };
    const walkInDto = { ...dto, customerId: undefined, customer: walkIn };

    it('creates the customer account and an active warranty', async () => {
      usersService.findOrCreateCustomer.mockResolvedValue({ id: 'new' });
      warrantiesRepo.save.mockImplementation((value: Warranties) =>
        Promise.resolve(value),
      );

      const created = await service.create(walkInDto, seller);

      expect(usersService.findOrCreateCustomer).toHaveBeenCalledWith(
        'Karim',
        'karim@test.com',
        '017',
      );
      expect(created.customer.id).toBe('new');
      expect(created.status).toBe(WarrantyStatus.ACTIVE);
    });

    it('does not create an account when the serial is already used', async () => {
      warrantiesRepo.exists.mockResolvedValue(true);

      await expect(service.create(walkInDto, seller)).rejects.toBeInstanceOf(
        ConflictException,
      );
      expect(usersService.findOrCreateCustomer).not.toHaveBeenCalled();
    });

    it('needs exactly one of customerId and customer', async () => {
      await expect(
        service.create({ ...dto, customer: walkIn }, seller),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.create({ ...dto, customerId: undefined }, seller),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});
