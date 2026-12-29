import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PasswordResetTokens } from './entities/password-reset-tokens.entity';
import { Users } from './entities/users.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [TypeOrmModule.forFeature([Users, PasswordResetTokens])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [TypeOrmModule, UsersService], 
})
export class UsersModule {}