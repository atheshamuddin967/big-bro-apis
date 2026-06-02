import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpException,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { Logger } from '@nestjs/common';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const { method, url, user } = request;
    const now = Date.now();

    const userId = user?.userId || 'anonymous';

    this.logger.log(`[${method}] ${url} - User: ${userId} - Request started`);

    return next.handle().pipe(
      tap({
        next: () => {
          const responseTime = Date.now() - now;
          this.logger.log(
            `[${method}] ${url} - User: ${userId} - ${responseTime}ms`,
          );
        },
        error: (error) => {
          const responseTime = Date.now() - now;
          const details =
            error instanceof HttpException
              ? error.getResponse()
              : error instanceof Error
                ? { name: error.name, message: error.message }
                : error;
          console.log('[LoggingInterceptor] request failed', {
            method,
            url,
            userId,
            responseTime,
            details,
          });
          this.logger.error(
            `[${method}] ${url} - User: ${userId} - ${responseTime}ms - Error: ${
              error instanceof Error ? error.message : 'Unknown error'
            } - Details: ${JSON.stringify(details)}`,
          );
        },
      }),
    );
  }
}
