import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { paginate } from '../common/dto/pagination.dto';
import { Role } from '../common/enums/role.enum';
import { MailService } from '../mail/mail.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { PasswordResetTokens } from './entities/password-reset-tokens.entity';
import { Users } from './entities/users.entity';

const LINK_VALID_HOURS = 48;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(Users) private readonly usersRepo: Repository<Users>,
    @InjectRepository(PasswordResetTokens)
    private readonly tokensRepo: Repository<PasswordResetTokens>,
    private readonly mailService: MailService,
  ) {}

  async findAll(query: UserQueryDto) {
    const qb = this.usersRepo.createQueryBuilder('user');
    if (query.search) {
      qb.andWhere(
        '(user.name LIKE :search OR user.email LIKE :search OR user.phone LIKE :search)',
        { search: `%${query.search}%` },
      );
    }
    if (query.role) {
      qb.andWhere('user.role = :role', { role: query.role });
    }
    if (query.isActive !== undefined) {
      qb.andWhere('user.isActive = :isActive', {
        isActive: query.isActive === 'true',
      });
    }
    qb.orderBy('user.createdAt', 'DESC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit);
    const [users, total] = await qb.getManyAndCount();
    return paginate(users, total, query);
  }

  async findOne(id: string): Promise<Users> {
    const user = await this.usersRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException(`User ${id} not found`);
    }
    return user;
  }

  async create(dto: CreateUserDto): Promise<Users> {
    await this.ensureEmailFree(dto.email);
    const user = this.usersRepo.create({
      ...dto,
      password: await bcrypt.hash(dto.password, 10),
    });
    const saved = await this.usersRepo.save(user);
    return this.findOne(saved.id);
  }

  async update(id: string, dto: UpdateUserDto): Promise<Users> {
    const user = await this.findOne(id);

    if (dto.email !== undefined && dto.email !== user.email) {
      await this.ensureEmailFree(dto.email);
      user.email = dto.email;
    }
    if (dto.name !== undefined) user.name = dto.name;
    if (dto.phone !== undefined) user.phone = dto.phone;
    if (dto.role !== undefined) user.role = dto.role;
    if (dto.isActive !== undefined) user.isActive = dto.isActive;
    if (dto.password !== undefined) {
      user.password = await bcrypt.hash(dto.password, 10);
    }

    await this.usersRepo.save(user);
    return this.findOne(id);
  }

  async updateProfile(id: string, dto: UpdateProfileDto): Promise<Users> {
    const user = await this.findOne(id);
    if (dto.name !== undefined) user.name = dto.name;
    if (dto.phone !== undefined) user.phone = dto.phone;
    await this.usersRepo.save(user);
    return this.findOne(id);
  }

  async remove(id: string): Promise<Users> {
    const user = await this.findOne(id);
    user.isActive = false;
    await this.usersRepo.save(user);
    return this.findOne(id);
  }

  async findOrCreateCustomer(
    name: string,
    email: string,
    phone?: string,
  ): Promise<Users> {
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) {
      if (existing.role !== Role.CUSTOMER) {
        throw new ConflictException('This email belongs to a staff account');
      }
      if (!existing.isActive) {
        throw new BadRequestException('This customer account is disabled');
      }
      if (phone && !existing.phone) {
        existing.phone = phone;
        await this.usersRepo.save(existing);
      }
      return existing;
    }

    const randomPassword = randomBytes(16).toString('hex');
    const saved = await this.usersRepo.save(
      this.usersRepo.create({
        name,
        email,
        phone: phone ?? null,
        role: Role.CUSTOMER,
        password: await bcrypt.hash(randomPassword, 10),
      }),
    );
    await this.sendSetPasswordLink(saved);
    return this.findOne(saved.id);
  }
  async sendSetPasswordLink(user: Users): Promise<void> {
    const token = randomBytes(32).toString('hex');
    await this.tokensRepo.save(
      this.tokensRepo.create({
        tokenHash: this.hashToken(token),
        expiresAt: new Date(Date.now() + LINK_VALID_HOURS * 60 * 60 * 1000),
        user,
      }),
    );
    const link = this.mailService.link(`/set-password?token=${token}`);
    await this.mailService.send(
      user.email,
      'Set your password',
      `Hello ${user.name},\n\nAn account was created for you in the Warranty Management System.\n` +
        `Set your password here (valid for ${LINK_VALID_HOURS} hours):\n${link}`,
    );
  }

  async setPasswordWithToken(token: string, newPassword: string) {
    const record = await this.tokensRepo.findOne({
      where: { tokenHash: this.hashToken(token), usedAt: IsNull() },
      relations: { user: true },
    });
    if (!record || record.expiresAt < new Date()) {
      throw new BadRequestException('This link is invalid or has expired');
    }
    await this.usersRepo.update(record.user.id, {
      password: await bcrypt.hash(newPassword, 10),
    });
    record.usedAt = new Date();
    await this.tokensRepo.save(record);
    return { message: 'Password set. You can log in now.' };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private async ensureEmailFree(email: string) {
    const exists = await this.usersRepo.findOne({ where: { email } });
    if (exists) {
      throw new ConflictException('Email already registered');
    }
  }
}