import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { promises as fs } from 'fs';
import { basename, join } from 'path';
import { Brackets, Not, QueryFailedError, Repository } from 'typeorm';
import { PaginationDto, paginate } from '../common/dto/pagination.dto';
import { Role } from '../common/enums/role.enum';
import { WarrantyRegisteredBy } from '../common/enums/warranty-registered-by.enum';
import { WarrantyStatus } from '../common/enums/warranty-status.enum';
import { getUploadDir } from '../common/upload/upload.config';
import { Products } from '../products/entities/products.entity';
import { Users } from '../users/entities/users.entity';
import { UsersService } from '../users/users.service';
import { CreateWarrantyDto } from './dto/create-warranty.dto';
import { RegisterWarrantyDto } from './dto/register-warranty.dto';
import { ReplaceWarrantyDto } from './dto/replace-warranty.dto';
import { UpdateWarrantyDto } from './dto/update-warranty.dto';
import { Warranties } from './entities/warranties.entity';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { WarrantyQueryDto } from './dto/warranty-query.dto';
import { VerifyWarrantyDto } from './dto/verify-warranty.dto';
import { ExpiringWarrantiesQueryDto } from './dto/expiring-warranties-query.dto';
import { daysFromToday, today } from '../common/date.util';
import { WarrantyNotificationsService } from './warranty-notifications.service';

@Injectable()
export class WarrantiesService {
  private readonly logger = new Logger(WarrantiesService.name);

  constructor(
    @InjectRepository(Warranties)
    private readonly warrantiesRepo: Repository<Warranties>,
    @InjectRepository(Products)
    private readonly productsRepo: Repository<Products>,
    @InjectRepository(Users)
    private readonly usersRepo: Repository<Users>,
    private readonly usersService: UsersService,
    private readonly warrantyNotifications: WarrantyNotificationsService,
  ) {}

  // Seller or admin: the warranty is ACTIVE straight away
  async create(
    dto: CreateWarrantyDto,
    user: AuthenticatedUser,
  ): Promise<Warranties> {
    if (Boolean(dto.customerId) === Boolean(dto.customer)) {
      throw new BadRequestException(
        'Send either customerId or customer (for a walk-in), not both',
      );
    }
    this.assertNotFuture(dto.purchaseDate);

    const [product, seller] = await Promise.all([
      this.findProduct(dto.productId),
      this.resolveSeller(dto.sellerId, user),
    ]);
    // Last, because it can create an account: nothing above may fail after it
    const customer = await this.resolveCustomer(dto);

    return this.saveRegistration({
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
    });
  }

  // Customer: waits for the product's seller (or an admin) to verify it
  async register(
    dto: RegisterWarrantyDto,
    receipt: Express.Multer.File | undefined,
    user: AuthenticatedUser,
  ): Promise<Warranties> {
    if (!receipt) {
      throw new BadRequestException('A receipt (jpg, png or pdf) is required');
    }
    this.assertNotFuture(dto.purchaseDate);
    const [product, customer] = await Promise.all([
      this.findProduct(dto.productId),
      this.findCustomer(user.id),
    ]);

    const warranty = await this.saveRegistration({
      serialNumber: dto.serialNumber,
      purchaseDate: dto.purchaseDate,
      expiryDate: this.calculateExpiryDate(
        dto.purchaseDate,
        product.warrantyMonths,
      ),
      status: WarrantyStatus.PENDING_VERIFICATION,
      registeredBy: WarrantyRegisteredBy.CUSTOMER,
      receiptUrl: `/uploads/${receipt.filename}`,
      rejectionReason: null,
      product,
      customer,
      seller: product.seller,
    });
    await this.warrantyNotifications.registered(warranty);
    return warranty;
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
    const saved = await this.save(warranty);
    await this.warrantyNotifications.verified(saved);
    return saved;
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
        warranty.status === WarrantyStatus.ACTIVE &&
        warranty.expiryDate >= new Date().toISOString().slice(0, 10),
      expiryDate: warranty.expiryDate,
    };
  }

  // Admin: any warranty. Seller and customer: only their own.
  async findOneFor(id: string, user: AuthenticatedUser): Promise<Warranties> {
    const warranty = await this.findOne(id);
    const isOwn =
      (user.role === Role.SELLER && warranty.seller.id === user.id) ||
      (user.role === Role.CUSTOMER && warranty.customer.id === user.id);
    if (user.role !== Role.ADMIN && !isOwn) {
      throw new ForbiddenException('This warranty is not yours');
    }
    return warranty;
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

  async replace(
    id: string,
    dto: ReplaceWarrantyDto,
    user: AuthenticatedUser,
  ): Promise<Warranties> {
    const warranty = await this.findOne(id);
    this.assertOwnerOrAdmin(warranty, user);
    this.assertNotFuture(dto.purchaseDate);
    const [product, customer, seller] = await Promise.all([
      this.findProduct(dto.productId),
      this.findCustomer(dto.customerId),
      this.resolveSeller(dto.sellerId, user),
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

  async update(
    id: string,
    dto: UpdateWarrantyDto,
    user: AuthenticatedUser,
  ): Promise<Warranties> {
    const warranty = await this.findOne(id);
    this.assertOwnerOrAdmin(warranty, user);
    if (dto.purchaseDate !== undefined) this.assertNotFuture(dto.purchaseDate);
    let recalculateExpiry = false;

    if (dto.productId !== undefined) {
      warranty.product = await this.findProduct(dto.productId);
      recalculateExpiry = true;
    }
    if (dto.customerId !== undefined) {
      warranty.customer = await this.findCustomer(dto.customerId);
    }
    if (dto.sellerId !== undefined) {
      warranty.seller = await this.resolveSeller(dto.sellerId, user);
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

  async remove(id: string, user: AuthenticatedUser): Promise<Warranties> {
    const warranty = await this.findOne(id);
    this.assertOwnerOrAdmin(warranty, user);
    if (!warranty.isActive) return warranty;

    warranty.isActive = false;
    return this.save(warranty);
  }

  private async findProduct(id: string): Promise<Products> {
    const product = await this.productsRepo.findOne({
      where: { id },
      relations: { seller: true },
    });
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

  // Sellers always act for themselves; admins must say which seller
  private async resolveSeller(
    sellerId: string | undefined,
    user: AuthenticatedUser,
  ): Promise<Users> {
    if (user.role === Role.SELLER) {
      if (sellerId && sellerId !== user.id) {
        throw new ForbiddenException(
          'Sellers can only register warranties under their own account',
        );
      }
      return this.findSeller(user.id);
    }
    if (!sellerId) {
      throw new BadRequestException('sellerId is required for admins');
    }
    return this.findSeller(sellerId);
  }

  private async resolveCustomer(dto: CreateWarrantyDto): Promise<Users> {
    if (!dto.customer) return this.findCustomer(dto.customerId!);

    // Check the serial first, so a duplicate does not create an account and send an email
    const taken = await this.warrantiesRepo.exists({
      where: {
        serialNumber: dto.serialNumber,
        product: { id: dto.productId },
        status: Not(WarrantyStatus.REJECTED), // a rejected one can be replaced
      },
    });
    if (taken) this.throwDuplicateSerial(dto.serialNumber, dto.productId);

    const { name, email, phone } = dto.customer;
    return this.usersService.findOrCreateCustomer(name, email, phone);
  }

  // A rejected warranty still holds its serial number, so a new registration
  // takes over that row. It was never active, so it has no claims.
  private async saveRegistration(
    values: Partial<Warranties>,
  ): Promise<Warranties> {
    const rejected = await this.warrantiesRepo.findOne({
      where: {
        serialNumber: values.serialNumber,
        product: { id: values.product!.id },
        status: WarrantyStatus.REJECTED,
      },
    });
    if (!rejected) return this.save(this.warrantiesRepo.create(values));

    const oldReceiptUrl = rejected.receiptUrl;
    const saved = await this.save(
      Object.assign(rejected, values, {
        isActive: true,
        createdAt: new Date(),
      }),
    );
    if (oldReceiptUrl) await this.removeReceipt(oldReceiptUrl);
    return saved;
  }

  // The warranty is already saved, so a leftover file must not fail the request
  private async removeReceipt(receiptUrl: string): Promise<void> {
    try {
      await fs.rm(join(getUploadDir(), basename(receiptUrl)), { force: true });
    } catch (error) {
      this.logger.error(`Could not delete ${receiptUrl}: ${String(error)}`);
    }
  }

  private assertNotFuture(purchaseDate: string): void {
    // Use the date in Bangladesh: the server clock may be in UTC (Docker)
    const todayInDhaka = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
    }).format(new Date());
    if (purchaseDate.slice(0, 10) > todayInDhaka) {
      throw new BadRequestException('purchaseDate cannot be in the future');
    }
  }

  private assertOwnerOrAdmin(
    warranty: Warranties,
    user: AuthenticatedUser,
  ): void {
    if (user.role !== Role.ADMIN && warranty.seller.id !== user.id) {
      throw new ForbiddenException('You can only manage your own warranties');
    }
  }

  private throwDuplicateSerial(serialNumber: string, productId: string): never {
    throw new ConflictException(
      `Serial number ${serialNumber} already exists for product ${productId}`,
    );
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
        this.throwDuplicateSerial(warranty.serialNumber, warranty.product.id);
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
