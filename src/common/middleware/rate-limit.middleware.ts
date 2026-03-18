import { Injectable, NestMiddleware, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

interface RequestRecord {
  timestamp: number;
  count: number;
}

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  private requestMap = new Map<string, RequestRecord>();
  private readonly logger = new Logger(RateLimitMiddleware.name);

  // Configuration (requests per minute)
  private readonly MAX_REQUESTS = 100;
  private readonly WINDOW_MS = 60 * 1000; // 1 minute

  use(req: Request, res: Response, next: NextFunction) {
    const identifier = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    let record = this.requestMap.get(identifier);

    if (!record || now - record.timestamp > this.WINDOW_MS) {
      // Reset or create new record
      record = { timestamp: now, count: 1 };
      this.requestMap.set(identifier, record);
    } else {
      record.count++;

      if (record.count > this.MAX_REQUESTS) {
        this.logger.warn(
          `Rate limit exceeded for IP: ${identifier}. Requests: ${record.count}`,
        );
        throw new HttpException(
          `Too many requests. Maximum ${this.MAX_REQUESTS} requests per minute allowed.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    // Cleanup old records periodically
    if (Math.random() < 0.01) {
      this.cleanupOldRecords(now);
    }

    next();
  }

  private cleanupOldRecords(now: number) {
    for (const [key, record] of this.requestMap.entries()) {
      if (now - record.timestamp > this.WINDOW_MS * 2) {
        this.requestMap.delete(key);
      }
    }
  }
}
