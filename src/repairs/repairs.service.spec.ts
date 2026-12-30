import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { daysFromToday } from '../common/date.util';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { NotificationType } from '../common/enums/notification-type.enum';
import { RepairStatus } from '../common/enums/repair-status.enum';
import { Role } from '../common/enums/role.enum';
import { RepairQueryDto } from './dto/repair-query.dto';
import { UpdateRepairDto } from './dto/update-repair.dto';
import { Repairs } from './entities/repairs.entity';
import { RepairsService } from './repairs.service';

jest.mock('../users/entities/users.entity', () => ({
  Users: class Users {},
}));

const technician = {
  id: '22222222-2222-4222-8222-222222222222',
  email: 'technician@test.com',
  role: Role.TECHNICIAN,
};
const admin = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'admin@test.com',
  role: Role.ADMIN,
};

describe('RepairsService', () => {
  const repairsRepo = {
    findOne: jest.fn(),
    create: jest.fn((repair: object) => repair),
    save: jest.fn((repair: object) => ({ id: 'repair-id', ...repair })),
    findOneOrFail: jest.fn(),
  };
  const claimsRepo = { findOne: jest.fn(), save: jest.fn() };
  const usersRepo = { findOne: jest.fn() };
  const dataSource = { transaction: jest.fn().mockResolvedValue(undefined) };
  const notifications = { notify: jest.fn(), notifyRole: jest.fn() };
  const claimHistory = { record: jest.fn() };
  const service = new RepairsService(
    repairsRepo as never,
    claimsRepo as never,
    usersRepo as never,
    dataSource as never,
    notifications as never,
    claimHistory as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('gives a new repair a due date 7 days after today', async () => {
    claimsRepo.findOne.mockResolvedValue({ status: ClaimStatus.APPROVED });
    usersRepo.findOne.mockResolvedValue({ ...technician, isActive: true });
    repairsRepo.findOne
      .mockResolvedValueOnce(null) // no repair for this claim yet
      .mockResolvedValue({ id: 'repair-id' });

    await service.create({ claimId: 'c', technicianId: technician.id });

    expect(repairsRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: daysFromToday(7) }),
    );
  });

  it('lets an admin change the due date but not a technician', async () => {
    const repair = { technician, status: RepairStatus.ASSIGNED, dueDate: null };
    repairsRepo.findOne.mockResolvedValue(repair);
    const dto = { dueDate: '2027-01-15' };

    await expect(service.update('id', dto, technician)).rejects.toThrow(
      ForbiddenException,
    );
    expect(repairsRepo.save).not.toHaveBeenCalled();

    await service.update('id', dto, admin);
    expect(repairsRepo.save).toHaveBeenCalledWith(expect.objectContaining(dto));
  });

  it.each([
    [RepairStatus.ASSIGNED, daysFromToday(-1), true],
    [RepairStatus.IN_PROGRESS, daysFromToday(0), false],
    [RepairStatus.COMPLETED, daysFromToday(-1), false],
    [RepairStatus.ASSIGNED, null, false],
  ])('%s with due date %s: overdue is %s', (status, dueDate, expected) => {
    const repair = Object.assign(new Repairs(), { status, dueDate });
    repair.setIsOverdue();
    expect(repair.isOverdue).toBe(expected);
  });

  describe('after a repair is completed', () => {
    const completed = {
      claim: {
        id: 'claim-id',
        warranty: {
          serialNumber: 'SN-001',
          customer: { id: 'customer-id' },
          product: { name: 'Galaxy A55' },
        },
      },
      repairParts: [
        { part: { name: 'Screen', sku: 'SCR-001', stock: 5, minStock: 5 } },
        { part: { name: 'Battery', sku: 'BAT-001', stock: 0, minStock: 5 } },
      ],
    };
    const complete = async () => {
      const result = await service.complete('id', { parts: [] }, technician);
      await new Promise(setImmediate); // the notifications run in the background
      return result;
    };

    beforeEach(() => {
      repairsRepo.findOne.mockResolvedValue({ id: 'id' });
      repairsRepo.findOneOrFail.mockResolvedValue(completed);
    });

    it('tells the customer, and admins only about parts below minStock', async () => {
      await complete();

      expect(notifications.notify).toHaveBeenCalledWith(
        'customer-id',
        NotificationType.CLAIM_STATUS,
        expect.any(String),
        expect.stringContaining('SN-001'),
        '/claims/claim-id',
      );
      expect(notifications.notifyRole).toHaveBeenCalledTimes(1);
      expect(notifications.notifyRole).toHaveBeenCalledWith(
        Role.ADMIN,
        NotificationType.LOW_STOCK,
        expect.any(String),
        expect.stringContaining('BAT-001'),
        '/parts/low-stock',
      );
    });

    it('still succeeds when a notification fails', async () => {
      notifications.notify.mockRejectedValueOnce(new Error('mail down'));
      await expect(complete()).resolves.toEqual({ id: 'id' });
    });

    it('sends nothing when the transaction is rolled back', async () => {
      dataSource.transaction.mockRejectedValueOnce(new Error('rolled back'));
      await expect(complete()).rejects.toThrow('rolled back');
      expect(notifications.notify).not.toHaveBeenCalled();
    });
  });

  describe('claim timeline', () => {
    const manager = {
      findOne: jest.fn(),
      save: jest.fn(),
      remove: jest.fn(),
    };
    const repairInProgress = () => ({
      technician,
      status: RepairStatus.IN_PROGRESS,
      claim: { id: 'claim-id', status: ClaimStatus.IN_REPAIR },
    });

    beforeEach(() =>
      dataSource.transaction.mockImplementationOnce(
        (work: (m: typeof manager) => unknown) => work(manager),
      ),
    );

    it('records IN_REPAIR to RESOLVED with the transaction manager', async () => {
      const repair = repairInProgress();
      manager.findOne.mockResolvedValue(repair);
      repairsRepo.findOne.mockResolvedValue(repair);

      await service.complete('id', { parts: [] }, technician);

      expect(claimHistory.record).toHaveBeenCalledTimes(1);
      expect(claimHistory.record).toHaveBeenCalledWith(
        manager,
        repair.claim,
        ClaimStatus.IN_REPAIR,
        ClaimStatus.RESOLVED,
        technician,
        expect.any(String),
      );
    });

    it('records IN_REPAIR to APPROVED when an admin deletes a repair', async () => {
      const repair = repairInProgress();
      repairsRepo.findOne.mockResolvedValue(repair);

      await service.remove('id', admin);

      expect(claimHistory.record).toHaveBeenCalledWith(
        manager,
        repair.claim,
        ClaimStatus.IN_REPAIR,
        ClaimStatus.APPROVED,
        admin,
        expect.any(String),
      );
      expect(manager.remove).toHaveBeenCalledWith(repair);
    });
  });

  it('checks the query and update values', () => {
    const query = (value: object) => plainToInstance(RepairQueryDto, value);
    const update = (value: object) => plainToInstance(UpdateRepairDto, value);

    expect(query({ overdue: 'true' }).overdue).toBe(true);
    expect(query({ overdue: 'false' }).overdue).toBe(false);
    expect(validateSync(query({ overdue: 'yes' }))).toHaveLength(1);
    expect(validateSync(query({ status: 'DONE' }))).toHaveLength(1);
    expect(validateSync(update({ dueDate: '2027-01-15' }))).toHaveLength(0);
    expect(validateSync(update({ dueDate: '2027-02-30' }))).toHaveLength(1);
    expect(validateSync(update({ dueDate: '15-01-2027' }))).toHaveLength(1);
  });
});
