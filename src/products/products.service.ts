import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, Repository } from 'typeorm';
import { Categories } from '../categories/entities/categories.entity';
import { paginate } from '../common/dto/pagination.dto';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Role } from '../common/enums/role.enum';
import { Users } from '../users/entities/users.entity';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Products } from './entities/products.entity';
import { ProductQueryDto } from './dto/product-query.dto';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Products)
    private readonly productsRepo: Repository<Products>,
    @InjectRepository(Categories)
    private readonly categoriesRepo: Repository<Categories>,
    @InjectRepository(Users)
    private readonly usersRepo: Repository<Users>,
  ) {}

  async create(dto: CreateProductDto, user: AuthenticatedUser) {
    const category = await this.findCategory(dto.categoryId);
    const seller = await this.resolveSeller(dto.sellerId, user);

    const product = this.productsRepo.create({
      name: dto.name,
      brand: dto.brand ?? null,
      warrantyMonths: dto.warrantyMonths,
      category,
      seller,
    });

    return this.withPublicSeller(await this.productsRepo.save(product));
  }

  async findAll(query: ProductQueryDto) {
    const qb = this.productsRepo
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .leftJoinAndSelect('product.seller', 'seller')
      .where('product.isActive = :isActive', { isActive: true });

    if (query.search) {
      qb.andWhere(
        new Brackets((where) => {
          where
            .where('LOWER(product.name) LIKE LOWER(:search)', {
              search: `%${query.search}%`,
            })
            .orWhere('LOWER(product.brand) LIKE LOWER(:search)', {
              search: `%${query.search}%`,
            });
        }),
      );
    }
    if (query.categoryId) {
      qb.andWhere('category.id = :categoryId', {
        categoryId: query.categoryId,
      });
    }

    const sort = query.sort ?? '-createdAt';
    const descending = sort.startsWith('-');
    const field = descending ? sort.slice(1) : sort;
    const allowedFields: Record<string, string> = {
      name: 'product.name',
      createdAt: 'product.createdAt',
      warrantyMonths: 'product.warrantyMonths',
    };
    qb.orderBy(allowedFields[field], descending ? 'DESC' : 'ASC');

    qb.skip((query.page - 1) * query.limit).take(query.limit);
    const [products, total] = await qb.getManyAndCount();
    return paginate(
      products.map((product) => this.withPublicSeller(product)),
      total,
      query,
    );
  }

  async findOne(id: string) {
    return this.withPublicSeller(await this.findEntity(id));
  }

  private async findEntity(id: string): Promise<Products> {
    const product = await this.productsRepo.findOne({
      where: { id },
      relations: { category: true, seller: true },
    });

    if (!product) {
      throw new NotFoundException(`Product ${id} not found`);
    }

    return product;
  }

  async update(id: string, dto: UpdateProductDto, user: AuthenticatedUser) {
    const product = await this.findEntity(id);
    this.assertOwnerOrAdmin(product, user);

    if (dto.categoryId !== undefined) {
      product.category = await this.findCategory(dto.categoryId);
    }
    if (dto.sellerId !== undefined) {
      if (user.role !== Role.ADMIN && dto.sellerId !== user.id) {
        throw new ForbiddenException(
          'Sellers cannot transfer product ownership',
        );
      }
      product.seller = await this.findSeller(dto.sellerId);
    }
    if (dto.name !== undefined) product.name = dto.name;
    if (dto.brand !== undefined) product.brand = dto.brand;
    if (dto.warrantyMonths !== undefined) {
      product.warrantyMonths = dto.warrantyMonths;
    }

    return this.withPublicSeller(await this.productsRepo.save(product));
  }

  async replace(id: string, dto: CreateProductDto, user: AuthenticatedUser) {
    const product = await this.findEntity(id);
    this.assertOwnerOrAdmin(product, user);
    const category = await this.findCategory(dto.categoryId);
    const seller = await this.resolveSeller(dto.sellerId, user);

    product.name = dto.name;
    product.brand = dto.brand ?? null;
    product.warrantyMonths = dto.warrantyMonths;
    product.category = category;
    product.seller = seller;

    return this.withPublicSeller(await this.productsRepo.save(product));
  }

  async remove(id: string, user: AuthenticatedUser) {
    const product = await this.findEntity(id);
    this.assertOwnerOrAdmin(product, user);
    if (!product.isActive) return this.withPublicSeller(product);

    product.isActive = false;
    return this.withPublicSeller(await this.productsRepo.save(product));
  }

  // Products can be read without logging in, so never send the seller's email or phone
  private withPublicSeller(product: Products) {
    const { id, name } = product.seller;
    return { ...product, seller: { id, name } };
  }

  private async findCategory(id: string): Promise<Categories> {
    const category = await this.categoriesRepo.findOneBy({ id });
    if (!category) {
      throw new NotFoundException(`Category ${id} not found`);
    }
    return category;
  }

  private async findSeller(id: string): Promise<Users> {
    const seller = await this.usersRepo.findOneBy({ id });
    if (!seller) {
      throw new NotFoundException(`User ${id} not found`);
    }
    if (seller.role !== Role.SELLER) {
      throw new BadRequestException(`User ${id} is not a seller`);
    }
    return seller;
  }

  private async resolveSeller(
    sellerId: string | undefined,
    user: AuthenticatedUser,
  ): Promise<Users> {
    if (user.role === Role.SELLER) {
      if (sellerId !== undefined && sellerId !== user.id) {
        throw new ForbiddenException(
          'Sellers can only assign products to themselves',
        );
      }
      return this.findSeller(user.id);
    }

    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException(
        'Only sellers or admins can manage products',
      );
    }

    if (!sellerId) {
      throw new BadRequestException('sellerId is required for admins');
    }
    return this.findSeller(sellerId);
  }

  private assertOwnerOrAdmin(product: Products, user: AuthenticatedUser): void {
    if (
      user.role !== Role.ADMIN &&
      (user.role !== Role.SELLER || product.seller.id !== user.id)
    ) {
      throw new ForbiddenException('You can only manage your own products');
    }
  }
}
