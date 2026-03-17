import { Injectable, Logger } from '@nestjs/common';
import { User } from './entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';
import { ConflictException } from '@nestjs/common';
import { MailService } from 'src/mail/mail.service';

@Injectable()
export class AuthService {

  private readonly logger = new Logger(AuthService.name);
  private readonly BCRYPT_ROUNDS = 12;
  private readonly OTP_EXPIRY_MINUTES = 10;

  constructor(
    @InjectRepository(User) private usersRepo: Repository<User>,
    private mailService: MailService,
  ) { }


  async register(dto: RegisterDto) {
    const existing = await this.usersRepo.findOne({
      where: { email: dto.email.toLowerCase() },
    });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const hashedPassword = await bcrypt.hash(dto.password, this.BCRYPT_ROUNDS);
    const otp = this.generateOtp();
    const otpExpiresAt = this.otpExpiry();

    const user = this.usersRepo.create({
      email: dto.email.toLowerCase(),
      password: hashedPassword,
      firstName: dto.firstName,
      lastName: dto.lastName,
      otpCode: otp,
      otpExpiresAt,
    });

    await this.usersRepo.save(user);

    // Send OTP — non-blocking; log error but don't fail registration
    this.mailService.sendOtp(user.email, otp, user.firstName ?? 'User').catch((err: any) => {
      this.logger.error('Failed to send OTP email after registration', err);
    });

    return {
      message:
        'Registration successful. Please check your email for the OTP to verify your account.',
      email: user.email,
    };
  }

  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  private otpExpiry(): Date {
    const expiry = new Date();
    expiry.setMinutes(expiry.getMinutes() + this.OTP_EXPIRY_MINUTES);
    return expiry;
  }

}
