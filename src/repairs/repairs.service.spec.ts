import { ForbiddenException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { daysFromToday } from '../common/date.util';
import { ClaimStatus } from '../common/enums/claim-status.enum';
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

describe('Repair due date', () => {
  const repairsRepo = {
    findOne: jest.fn(),
    create: jest.fn((repair: object) => repair),
    save: jest.fn((repair: object) => ({ id: 'repair-id', ...repair })),
  };
  const claimsRepo = { findOne: jest.fn(), save: jest.fn() };
  const usersRepo = { findOne: jest.fn() };
  const service = new RepairsService(
    repairsRepo as never,
    claimsRepo as never,
    usersRepo as never,
    {} as never,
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
