import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, MoreThanOrEqual, Repository } from 'typeorm';
import { Claims } from '../claims/entities/claims.entity';
import { daysFromToday, today } from '../common/date.util';
import { ClaimStatus } from '../common/enums/claim-status.enum';
import { WarrantyStatus } from '../common/enums/warranty-status.enum';
import { Products } from '../products/entities/products.entity';
import { Warranties } from './entities/warranties.entity';

const OPEN_CLAIM_STATUSES = [
  ClaimStatus.PENDING,
  ClaimStatus.APPROVED,
  ClaimStatus.IN_REPAIR,
];

@Injectable()
export class SellerDashboardService {
  constructor(
    @InjectRepository(Products)
    private readonly productsRepo: Repository<Products>,
    @InjectRepository(Warranties)
    private readonly warrantiesRepo: Repository<Warranties>,
    @InjectRepository(Claims)
    private readonly claimsRepo: Repository<Claims>,
  ) {}

  // GET /dashboard/seller: only the logged in seller's data
  async seller(sellerId: string) {
    const seller = { id: sellerId };

    const [
      products,
      activeWarranties,
      pendingVerification,
      expiringSoon,
      openClaims,
      latestWarranties,
    ] = await Promise.all([
      this.productsRepo.count({ where: { seller, isActive: true } }),
      this.warrantiesRepo.count({
        where: {
          seller,
          isActive: true,
          status: WarrantyStatus.ACTIVE,
          expiryDate: MoreThanOrEqual(today()),
        },
      }),
      this.warrantiesRepo.count({
        where: {
          seller,
          isActive: true,
          status: WarrantyStatus.PENDING_VERIFICATION,
        },
      }),
      this.warrantiesRepo.count({
        where: {
          seller,
          isActive: true,
          status: WarrantyStatus.ACTIVE,
          expiryDate: Between(today(), daysFromToday(30)),
        },
      }),
      this.claimsRepo.count({
        where: { warranty: { seller }, status: In(OPEN_CLAIM_STATUSES) },
      }),
      this.warrantiesRepo.find({
        where: { seller, isActive: true },
        relations: { product: true, customer: true },
        select: {
          id: true,
          serialNumber: true,
          status: true,
          registeredBy: true,
          expiryDate: true,
          createdAt: true,
          product: { id: true, name: true },
          customer: { id: true, name: true },
        },
        order: { createdAt: 'DESC' },
        take: 5,
      }),
    ]);

    return {
      products,
      activeWarranties,
      pendingVerification,
      expiringSoon,
      openClaims,
      latestWarranties,
    };
  }
}
