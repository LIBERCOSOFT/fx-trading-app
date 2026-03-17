import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {

    return 'Welcome to the FX Trading App API! Please refer to the Swagger documentation for available endpoints and usage details.';
  }
}
