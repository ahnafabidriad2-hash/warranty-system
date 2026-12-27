import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, QueryFailedError, Repository } from 'typeorm';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { Role } from '../common/enums/role.enum';
import { WarrantyRegisteredBy } from '../common/enums/warranty-registered-by.enum';
import { WarrantyStatus } from '../common/enums/warranty-status.enum';
import { Products } from '../products/entities/products.entity';
import { Users } from '../users/entities/users.entity';
import { CreateWarrantyDto } from './dto/create-warranty.dto';
import { UpdateWarrantyDto } from './dto/update-warranty.dto';
import { Warranties } from './entities/warranties.entity';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { WarrantyQueryDto } from './dto/warranty-query.dto';
import { VerifyWarrantyDto } from './dto/verify-warranty.dto';
import { ExpiringWarrantiesQueryDto } from './dto/expiring-warranties-query.dto';
import { daysFromToday, today } from '../common/date.util';

@Injectable()
export class WarrantiesService {
  constructor(
    @InjectRepository(Warranties)
    private readonly warrantiesRepo: Repository<Warranties>,
    @InjectRepository(Products)
    private readonly productsRepo: Repository<Products>,
    @InjectRepository(Users)
    private readonly usersRepo: Repository<Users>,
  ) {}

  async create(dto: CreateWarrantyDto): Promise<Warranties> {
    const [product, customer, seller] = await Promise.all([
      this.findProduct(dto.productId),
      this.findCustomer(dto.customerId),
      this.findSeller(dto.sellerId),
    ]);

    return this.save(
      this.warrantiesRepo.create({
        serialNumber: dto.serialNumber,
        purchaseDate: dto.purchaseDate,
        expiryDate: this.calculateExpiryDate(
          dto.purchaseDate,
          product.warrantyMonths,
        ),
        status: WarrantyStatus.ACTIVE,
        registeredBy: WarrantyRegisteredBy.SELLER,
        receiptUrl: null,
        rejectionReason: null,
        product,
        customer,
        seller,
      }),
    );
  }

  async findAll(query: WarrantyQueryDto, user: AuthenticatedUser) {
    const qb = this.warrantiesRepo
      .createQueryBuilder('warranty')
      .leftJoinAndSelect('warranty.product', 'product')
      .leftJoinAndSelect('warranty.customer', 'customer')
      .leftJoinAndSelect('warranty.seller', 'seller')
      .where('warranty.isActive = :isActive', { isActive: true });

    if (user.role === Role.SELLER) {
      qb.andWhere('seller.id = :sellerId', { sellerId: user.id });
    }
    if (query.status) {
      qb.andWhere('warranty.status = :status', { status: query.status });
    }
    if (query.search) {
      qb.andWhere(
        new Brackets((where) => {
          where
            .where('LOWER(warranty.serialNumber) LIKE LOWER(:search)', {
              search: `%${query.search}%`,
            })
            .orWhere('LOWER(product.name) LIKE LOWER(:search)', {
              search: `%${query.search}%`,
            })
            .orWhere('LOWER(product.brand) LIKE LOWER(:search)', {
              search: `%${query.search}%`,
            });
        }),
      );
    }

    const sort = query.sort ?? '-createdAt';
    const descending = sort.startsWith('-');
    const field = descending ? sort.slice(1) : sort;
    const allowedFields: Record<string, string> = {
      serialNumber: 'warranty.serialNumber',
      purchaseDate: 'warranty.purchaseDate',
      expiryDate: 'warranty.expiryDate',
      createdAt: 'warranty.createdAt',
    };
    qb.orderBy(allowedFields[field], descending ? 'DESC' : 'ASC');

    qb.skip((query.page - 1) * query.limit).take(query.limit);
    const [warranties, total] = await qb.getManyAndCount();
    return paginate(warranties, total, query);
  }

  async findForCustomer(customerId: string, pagination: PaginationDto) {
    await this.findCustomer(customerId);
    const [warranties, total] = await this.warrantiesRepo.findAndCount({
      where: { customer: { id: customerId }, isActive: true },
      relations: { product: true, customer: true, seller: true },
      order: { createdAt: 'DESC' },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
    });

    return paginate(warranties, total, pagination);
  }

  async checkPublic(serial: string) {
    const warranty = await this.warrantiesRepo.findOne({
      where: { serialNumber: serial, isActive: true },
      relations: { product: true },
    });
    if (!warranty) {
      throw new NotFoundException(`Warranty with serial ${serial} not found`);
    }

    return {
      productName: warranty.product.name,
      brand: warranty.product.brand,
      status: warranty.status,
      expiryDate: warranty.expiryDate,
      expired: warranty.expiryDate < today(),
    };
  }

  async verify(
    id: string,
    dto: VerifyWarrantyDto,
    user: AuthenticatedUser,
  ): Promise<Warranties> {
    const warranty = await this.findOne(id);

    if (user.role === Role.SELLER && warranty.seller.id !== user.id) {
      throw new ForbiddenException(
        'Sellers can only verify warranties registered by them',
      );
    }
    if (warranty.status !== WarrantyStatus.PENDING_VERIFICATION) {
      throw new BadRequestException(
        'Only pending warranty registrations can be verified',
      );
    }

    warranty.status = dto.approve
      ? WarrantyStatus.ACTIVE
      : WarrantyStatus.REJECTED;
    warranty.rejectionReason = dto.approve ? null : (dto.reason ?? null);
    return this.save(warranty);
  }

  async findExpiring(
    query: ExpiringWarrantiesQueryDto,
    user: AuthenticatedUser,
  ) {
    const qb = this.warrantiesRepo
      .createQueryBuilder('warranty')
      .leftJoinAndSelect('warranty.product', 'product')
      .leftJoinAndSelect('warranty.customer', 'customer')
      .leftJoinAndSelect('warranty.seller', 'seller')
      .where('warranty.isActive = :isActive', { isActive: true })
      .andWhere('warranty.status = :status', {
        status: WarrantyStatus.ACTIVE,
      })
      .andWhere('warranty.expiryDate >= :today', { today: today() })
      .andWhere('warranty.expiryDate <= :through', {
        through: daysFromToday(query.days),
      });

    if (user.role === Role.SELLER) {
      qb.andWhere('seller.id = :sellerId', { sellerId: user.id });
    }

    qb.orderBy('warranty.expiryDate', 'ASC')
      .addOrderBy('warranty.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);
    const [warranties, total] = await qb.getManyAndCount();
    return paginate(warranties, total, query);
  }

  async findExpiringOn(date: string): Promise<Warranties[]> {
    return this.warrantiesRepo.find({
      where: {
        isActive: true,
        status: WarrantyStatus.ACTIVE,
        expiryDate: date,
      },
      relations: { product: true, customer: true, seller: true },
      order: { expiryDate: 'ASC', createdAt: 'DESC' },
    });
  }

  async checkValidity(id: string) {
    const warranty = await this.findOne(id);

    return {
      isValid:
        warranty.isActive &&
        warranty.expiryDate >= new Date().toISOString().slice(0, 10),
      expiryDate: warranty.expiryDate,
    };
  }

  async findOne(id: string): Promise<Warranties> {
    const warranty = await this.warrantiesRepo.findOne({
      where: { id },
      relations: { product: true, customer: true, seller: true },
    });

    if (!warranty) {
      throw new NotFoundException(`Warranty ${id} not found`);
    }

    return warranty;
  }

  async replace(id: string, dto: CreateWarrantyDto): Promise<Warranties> {
    const [warranty, product, customer, seller] = await Promise.all([
      this.findOne(id),
      this.findProduct(dto.productId),
      this.findCustomer(dto.customerId),
      this.findSeller(dto.sellerId),
    ]);

    warranty.serialNumber = dto.serialNumber;
    warranty.purchaseDate = dto.purchaseDate;
    warranty.expiryDate = this.calculateExpiryDate(
      dto.purchaseDate,
      product.warrantyMonths,
    );
    warranty.product = product;
    warranty.customer = customer;
    warranty.seller = seller;

    return this.save(warranty);
  }

  async update(id: string, dto: UpdateWarrantyDto): Promise<Warranties> {
    const warranty = await this.findOne(id);
    let recalculateExpiry = false;

    if (dto.productId !== undefined) {
      warranty.product = await this.findProduct(dto.productId);
      recalculateExpiry = true;
    }
    if (dto.customerId !== undefined) {
      warranty.customer = await this.findCustomer(dto.customerId);
    }
    if (dto.sellerId !== undefined) {
      warranty.seller = await this.findSeller(dto.sellerId);
    }
    if (dto.serialNumber !== undefined)
      warranty.serialNumber = dto.serialNumber;
    if (dto.purchaseDate !== undefined) {
      warranty.purchaseDate = dto.purchaseDate;
      recalculateExpiry = true;
    }
    if (recalculateExpiry) {
      warranty.expiryDate = this.calculateExpiryDate(
        warranty.purchaseDate,
        warranty.product.warrantyMonths,
      );
    }

    return this.save(warranty);
  }

  async remove(id: string): Promise<Warranties> {
    const warranty = await this.findOne(id);
    if (!warranty.isActive) return warranty;

    warranty.isActive = false;
    return this.save(warranty);
  }

  private async findProduct(id: string): Promise<Products> {
    const product = await this.productsRepo.findOneBy({ id });
    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }
    if (!product.isActive) {
      throw new BadRequestException(`Product ${id} is inactive`);
    }
    return product;
  }

  private async findUser(id: string): Promise<Users> {
    const user = await this.usersRepo.findOneBy({ id });
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }
    return user;
  }

  private async findCustomer(id: string): Promise<Users> {
    const customer = await this.findUser(id);
    if (customer.role !== Role.CUSTOMER) {
      throw new BadRequestException(`User ${id} is not a customer`);
    }
    return customer;
  }

  private async findSeller(id: string): Promise<Users> {
    const seller = await this.findUser(id);
    if (seller.role !== Role.SELLER) {
      throw new BadRequestException(`User ${id} is not a seller`);
    }
    return seller;
  }

  private calculateExpiryDate(purchaseDate: string, warrantyMonths: number) {
    const [year, month, day] = purchaseDate.slice(0, 10).split('-').map(Number);
    const expiry = new Date(Date.UTC(year, month - 1 + warrantyMonths, 1));
    const lastDayOfMonth = new Date(
      Date.UTC(expiry.getUTCFullYear(), expiry.getUTCMonth() + 1, 0),
    ).getUTCDate();
    expiry.setUTCDate(Math.min(day, lastDayOfMonth));
    return expiry.toISOString().slice(0, 10);
  }

  private async save(warranty: Warranties): Promise<Warranties> {
    try {
      return await this.warrantiesRepo.save(warranty);
    } catch (error: unknown) {
      if (this.isDuplicateEntry(error)) {
        throw new ConflictException(
          `Serial number ${warranty.serialNumber} already exists for product ${warranty.product.id}`,
        );
      }
      throw error;
    }
  }

  private isDuplicateEntry(error: unknown): boolean {
    if (!(error instanceof QueryFailedError)) return false;

    const driverError: unknown = error.driverError;
    return (
      typeof driverError === 'object' &&
      driverError !== null &&
      'code' in driverError &&
      driverError.code === 'ER_DUP_ENTRY'
    );
  }
}
