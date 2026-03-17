import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { User } from './entities/user.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';
import { ConflictException } from '@nestjs/common';
import { MailService } from 'src/mail/mail.service';
import { JwtService } from '@nestjs/jwt';
import { VerifyOtpDto } from './dto/verifyOTP.dto';
import { LoginDto } from './dto/login.dto';
import { WalletService } from 'src/wallet/wallet.service';

@Injectable()
export class AuthService {

  private readonly logger = new Logger(AuthService.name);
  private readonly BCRYPT_ROUNDS = 12;
  private readonly OTP_EXPIRY_MINUTES = 10;

  constructor(
    @InjectRepository(User) private usersRepo: Repository<User>,
    private mailService: MailService,
    private jwtService: JwtService,
    private readonly walletService: WalletService,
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

  async verifyOtp(dto: VerifyOtpDto) {
    const user = await this.usersRepo.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) {
      throw new BadRequestException('Invalid email or OTP');
    }

    if (user.isVerified) {
      throw new BadRequestException('Account is already verified');
    }

    if (!user.otpCode || user.otpCode !== dto.otp) {
      throw new BadRequestException('Invalid OTP');
    }

    if (!user.otpExpiresAt || new Date() > user.otpExpiresAt) {
      throw new BadRequestException(
        'OTP has expired. Please request a new one.',
      );
    }

    const token = this.signToken(user);

    await this.usersRepo.update(user.id, {
      isVerified: true,
      otpCode: null,
      otpExpiresAt: null,
    });

    // Provision the NGN wallet row for this user
    await this.walletService.initializeWallet(user.id);

    return {
      message: 'Email verified successfully. Welcome!',
      accessToken: token,
    };
  }

  async resendOtp(email: string) {
    const user = await this.usersRepo.findOne({
      where: { email: email.toLowerCase() },
    });

    if (!user) throw new BadRequestException('No account found with this email');
    if (user.isVerified) throw new BadRequestException('Account is already verified');

    const otp = this.generateOtp();
    const otpExpiresAt = this.otpExpiry();

    await this.usersRepo.update(user.id, { otpCode: otp, otpExpiresAt });

    this.mailService.sendOtp(user.email, otp, user.firstName ?? undefined).catch((err) => {
      this.logger.error('Failed to resend OTP email', err);
    });

    return { message: 'A new OTP has been sent to your email.' };
  }

  async login(dto: LoginDto) {
    const user = await this.usersRepo.findOne({
      where: { email: dto.email.toLowerCase() },
    });

    if (!user) throw new UnauthorizedException('Invalid credentials');

    const passwordMatch = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatch) throw new UnauthorizedException('Invalid credentials');

    if (!user.isVerified) {
      throw new UnauthorizedException(
        'Please verify your email before logging in.',
      );
    }

    return {
      accessToken: this.signToken(user),
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    };
  }

  // Helper methods

  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  private otpExpiry(): Date {
    const expiry = new Date();
    expiry.setMinutes(expiry.getMinutes() + this.OTP_EXPIRY_MINUTES);
    return expiry;
  }

  private signToken(user: User): string {
    return this.jwtService.sign({
      sub: user.id,
      email: user.email,
      role: user.role,
    });
  }

}
