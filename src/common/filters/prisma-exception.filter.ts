import { ExceptionFilter, Catch, ArgumentsHost, Logger } from '@nestjs/common';
import { Response } from 'express';
import { Prisma } from '@prisma/client';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    let status = 500;
    let message = 'Database operation failed';

    switch (exception.code) {
      case 'P2002':
        status = 409;
        message = 'A record with this value already exists';
        break;
      case 'P2025':
        status = 404;
        message = 'Record not found';
        break;
      default:
        message = `Database error: ${exception.code}`;
        this.logger.error(
          `Prisma error: ${exception.message}`,
          exception.stack,
        );
    }

    response.status(status).json({
      statusCode: status,
      timestamp: new Date().toISOString(),
      message,
    });
  }
}
