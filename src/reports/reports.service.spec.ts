import { Repository } from 'typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { RepairParts } from '../repairs/entities/repair-parts.entity';
import { Repairs } from '../repairs/entities/repairs.entity';
import { ReportsService } from './reports.service';

describe('ReportsService.claimsByMonth', () => {
  afterEach(() => jest.useRealTimers());

  it('lists the last 12 months across a year change, with 0 for empty months', async () => {
    jest.useFakeTimers({ now: new Date(2027, 0, 31, 12) });
    const query = {
      select: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      groupBy: jest.fn().mockReturnThis(),
      getRawMany: jest.fn().mockResolvedValue([
        { month: '2026-11', count: '3' },
        { month: '2027-01', count: '12' },
      ]),
    };
    const claimsRepo = { createQueryBuilder: () => query };
    const service = new ReportsService(
      claimsRepo as unknown as Repository<Claims>,
      {} as Repository<Repairs>,
      {} as Repository<RepairParts>,
    );

    const result = await service.claimsByMonth();

    expect(query.where).toHaveBeenCalledWith('claim.createdAt >= :start', {
      start: '2026-02-01',
    });
    expect(result).toHaveLength(12);
    expect(result[0]).toEqual({ month: '2026-02', count: 0 });
    expect(result.slice(-3)).toEqual([
      { month: '2026-11', count: 3 },
      { month: '2026-12', count: 0 },
      { month: '2027-01', count: 12 },
    ]);
  });
});
