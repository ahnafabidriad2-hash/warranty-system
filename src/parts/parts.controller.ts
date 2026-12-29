import {
  Body,Controller,Delete,Get,Param,ParseUUIDPipe,Patch,Post,Query, UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ApiPaginated } from '../common/decorators/api-paginated.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { Role } from '../common/enums/role.enum';
import { CreatePartDto } from './dto/create-part.dto';
import { QueryPartsDto } from './dto/query-parts.dto';
import { UpdatePartDto } from './dto/update-part.dto';
import { PartsService } from './parts.service';

@ApiTags('parts')
@ApiBearerAuth() 
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('parts') 
export class PartsController {
  constructor(private readonly partsService: PartsService) {}

  @Post() 
  @Roles(Role.ADMIN)
  create(@Body() dto: CreatePartDto) {
    return this.partsService.create(dto);
  }

   @Get() 
  @Roles(Role.ADMIN, Role.TECHNICIAN)
  @ApiOperation({ summary: 'List parts, search by name or sku' })
  @ApiPaginated('Parts, newest first')
  findAll(@Query() query: QueryPartsDto) {
    return this.partsService.findAll(query);
  }

  // must stay above ':id', or 'low-stock' would be read as an id
  @Get('low-stock')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'List parts below their minimum stock (Admin)' })
  @ApiPaginated('Low stock parts, lowest stock first')
  findLowStock(@Query() query: PaginationDto) {
    return this.partsService.findLowStock(query);
  }

  @Get(':id') 
  @Roles(Role.ADMIN, Role.TECHNICIAN)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.partsService.findOne(id);
  }

  @Patch(':id') 
  @Roles(Role.ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePartDto,
  ) {
    return this.partsService.update(id, dto);
  }

  @Delete(':id')
  @Roles(Role.ADMIN) 
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.partsService.remove(id);
  }
}
