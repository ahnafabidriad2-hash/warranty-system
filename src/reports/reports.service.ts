import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { RepairStatus } from '../common/enums/repair-status.enum';
import { RepairParts } from '../repairs/entities/repair-parts.entity';
import { Repairs } from '../repairs/entities/repairs.entity';
import { PartsCostQueryDto } from './dto/parts-cost-query.dto';

// MySQL returns COUNT, SUM and AVG as text in raw results, so each one goes through Number().
@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(Claims)
    private readonly claimsRepo: Repository<Claims>,
    @InjectRepository(Repairs)
    private readonly repairsRepo: Repository<Repairs>,
    @InjectRepository(RepairParts)
    private readonly repairPartsRepo: Repository<RepairParts>,
  ) {}

  // GET /reports/claims-by-status
  async claimsByStatus() {
    const rows = await this.claimsRepo
      .createQueryBuilder('claim')
      .select('claim.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('claim.status')
      .getRawMany<{ status: ClaimStatus; count: string }>();

    // a status with no claims is still listed, with 0
    return Object.values(ClaimStatus).map((status) => ({
      status,
      count: Number(rows.find((row) => row.status === status)?.count ?? 0),
    }));
  }

  // GET /reports/claims-by-month: claims submitted in each of the last 12 months, oldest first
  async claimsByMonth() {
    const now = new Date();
    const months = Array.from({ length: 12 }, (_, i) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    });

    const rows = await this.claimsRepo
      .createQueryBuilder('claim')
      .select("DATE_FORMAT(claim.createdAt, '%Y-%m')", 'month')
      .addSelect('COUNT(*)', 'count')
      .where('claim.createdAt >= :start', { start: `${months[0]}-01` })
      .groupBy('month')
      .getRawMany<{ month: string; count: string }>();

    // a month with no claims is still listed, with 0, so the chart has no gaps
    return months.map((month) => ({
      month,
      count: Number(rows.find((row) => row.month === month)?.count ?? 0),
    }));
  }

  // GET /reports/repair-time: average days from assignment to completion, by completion month
  async repairTime() {
    const rows = await this.repairsRepo
      .createQueryBuilder('repair')
      .select("DATE_FORMAT(repair.completedAt, '%Y-%m')", 'month')
      .addSelect(
        'AVG(TIMESTAMPDIFF(SECOND, repair.createdAt, repair.completedAt)) / 86400',
        'averageDays',
      )
      .addSelect('COUNT(*)', 'completedRepairs')
      .where('repair.status = :status', { status: RepairStatus.COMPLETED })
      .groupBy('month')
      .orderBy('month', 'ASC')
      .getRawMany<{
        month: string;
        averageDays: string;
        completedRepairs: string;
      }>();

    return rows.map((row) => ({
      month: row.month,
      averageDays: Number(Number(row.averageDays).toFixed(2)),
      completedRepairs: Number(row.completedRepairs),
    }));
  }

  // GET /reports/top-products: the products with the most claims
  async topProducts(limit: number) {
    const rows = await this.claimsRepo
      .createQueryBuilder('claim')
      .innerJoin('claim.warranty', 'warranty')
      .innerJoin('warranty.product', 'product')
      .select('product.id', 'productId')
      .addSelect('product.name', 'name')
      .addSelect('product.brand', 'brand')
      .addSelect('COUNT(*)', 'claims')
      .groupBy('product.id')
      .orderBy('claims', 'DESC')
      .addOrderBy('product.name', 'ASC')
      .limit(limit)
      .getRawMany<{
        productId: string;
        name: string;
        brand: string | null;
        claims: string;
      }>();

    return rows.map((row) => ({ ...row, claims: Number(row.claims) }));
  }

  // GET /reports/parts-cost?from=&to=
  // Uses the current unitPrice, because repair_parts does not store the price at repair time.
  async partsCost({ from, to }: PartsCostQueryDto) {
    if (from && to && from > to) {
      throw new BadRequestException('from must not be after to');
    }

    const qb = this.repairPartsRepo
      .createQueryBuilder('used')
      .innerJoin('used.repair', 'repair')
      .innerJoin('used.part', 'part')
      .select('part.id', 'partId')
      .addSelect('part.name', 'name')
      .addSelect('part.sku', 'sku')
      .addSelect('SUM(used.quantity)', 'quantity')
      .addSelect('SUM(used.quantity * part.unitPrice)', 'cost')
      .where('repair.status = :status', { status: RepairStatus.COMPLETED })
      .groupBy('part.id')
      .orderBy('cost', 'DESC');

    if (from) {
      qb.andWhere('repair.completedAt >= :from', { from });
    }
    if (to) {
      // the whole "to" day counts
      qb.andWhere('repair.completedAt < DATE_ADD(:to, INTERVAL 1 DAY)', { to });
    }

    const rows = await qb.getRawMany<{
      partId: string;
      name: string;
      sku: string;
      quantity: string;
      cost: string;
    }>();
    const parts = rows.map((row) => ({
      ...row,
      quantity: Number(row.quantity),
      cost: Number(row.cost),
    }));
    const total = parts.reduce((sum, part) => sum + part.cost, 0);

    return {
      from: from ?? null,
      to: to ?? null,
      totalCost: Number(total.toFixed(2)),
      parts,
    };
  }
}
