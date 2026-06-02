import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface AuditRecordInput {
  actorUserId: string;
  action: string;
  targetType: string;
  targetId: string;
  payload?: Prisma.InputJsonValue;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  record(
    input: AuditRecordInput,
    client: Prisma.TransactionClient = this.prisma,
  ) {
    return client.auditLog.create({
      data: {
        actorUserId: input.actorUserId,
        action: input.action,
        targetType: input.targetType,
        targetId: input.targetId,
        payload: input.payload ?? {},
      },
    });
  }
}
