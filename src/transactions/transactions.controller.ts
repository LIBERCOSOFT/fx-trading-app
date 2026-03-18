import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards, Version } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from 'src/common/decorators/currentUser.decorator';
import { User } from 'src/auth/entities/user.entity';
import { TransactionQueryDto } from './dto/transactionQuery.dto';
import { JwtAuthGuard } from 'src/common/guards/jwt.guard';

@ApiTags('Transactions')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('transactions')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) { }

  @Get('summary')
  @Version('1')
  @ApiOperation({ summary: 'Get transaction count summary grouped by type and status' })
  @ApiResponse({ status: 200, description: 'Summary stats returned' })
  getSummary(@CurrentUser() user: User) {
    return this.transactionsService.getSummary(user.id);
  }

  @Get(':id')
  @Version('1')
  @ApiOperation({ summary: 'Get a single transaction by ID' })
  @ApiParam({ name: 'id', type: 'string', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Transaction detail returned' })
  @ApiResponse({ status: 404, description: 'Transaction not found' })
  getTransaction(
    @CurrentUser() user: User,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.transactionsService.getTransaction(user.id, id);
  }

  @Get()
  @Version('1')
  @ApiOperation({
    summary: 'Get paginated transaction history',
    description: 'Supports filtering by type, status, currency, and date range.',
  })
  @ApiResponse({ status: 200, description: 'Paginated transaction list returned' })
  getHistory(@CurrentUser() user: User, @Query() query: TransactionQueryDto) {
    return this.transactionsService.getHistory(user.id, query);
  }
}
