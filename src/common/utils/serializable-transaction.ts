import { ConflictException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const WRITE_CONFLICT = 'P2034';

// Runs `work` in a SERIALIZABLE transaction. If two requests touch the same rows at the same time,
// Postgres aborts one of them (P2034); that one is simply run again from the start.
// Any other error (404, 409, validation...) is thrown immediately without retrying.
export async function serializableTransaction<T>(
  prisma: PrismaService,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
  maxAttempts = 3,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      const isConflict =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === WRITE_CONFLICT;

      if (!isConflict) throw error;
      if (attempt >= maxAttempts) {
        throw new ConflictException('الطلب مزدحم حالياً، يرجى المحاولة مرة أخرى');
      }
    }
  }
}
