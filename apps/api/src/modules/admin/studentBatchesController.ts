import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@deutschwelt/shared';
import { AppError } from '../../middleware/errorHandler.js';
import { env } from '../../config/env.js';
import { prisma, isDatabaseConnected } from '../../services/prisma.js';
import { store } from '../../services/store.js';
import { recordAuditLog } from '../../services/auditService.js';

type BatchAction = 'ENROLL_STUDENT_IN_BATCH' | 'TRANSFER_STUDENT_BATCH' | 'REMOVE_STUDENT_FROM_BATCH';

function validateId(value: unknown, label: string) {
  if (typeof value !== 'string' || !value.trim()) throw new AppError(`${label} is required.`, 400);
  return value.trim();
}

function requireWritableStore() {
  if (env.isProd && !isDatabaseConnected) throw new AppError('Batch management is unavailable while the database is offline.', 503);
}

async function getStudent(studentId: string) {
  const student = isDatabaseConnected
    ? await prisma.user.findUnique({ where: { id: studentId }, select: { id: true, role: true } })
    : store.users.find(user => user.id === studentId);
  if (!student || student.role !== UserRole.STUDENT) throw new AppError('Student not found.', 404);
  return student;
}

function storeMembership(userId: string, batchId: string) {
  return store.batchMemberships.find(m => m.userId === userId && m.batchId === batchId);
}

function storeBatch(batchId: string) {
  const batch = store.batches.find(b => b.id === batchId);
  if (!batch || !batch.isActive) throw new AppError('Active batch not found.', 404);
  return batch;
}

function ensureStoreCapacity(batch: any) {
  const activeCount = store.batchMemberships.filter(m => m.batchId === batch.id && m.status !== 'DROPPED' && m.status !== 'COMPLETED').length;
  if (activeCount >= batch.maxStudents) throw new AppError('This batch has reached its maximum student capacity.', 409);
}

function storeActivate(studentId: string, batchId: string) {
  const existing = storeMembership(studentId, batchId);
  if (existing) {
    existing.status = 'ACTIVE';
    existing.joinedAt = new Date().toISOString();
  } else {
    store.batchMemberships.push({ id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, userId: studentId, batchId, status: 'ACTIVE', joinedAt: new Date().toISOString() });
  }
}

async function writeStoreAudit(req: Request, action: BatchAction, studentId: string, details: Record<string, string>) {
  await recordAuditLog({ userId: req.user?.id, action, entityType: 'BatchMembership', entityId: studentId, details });
}

function auditData(req: Request, action: BatchAction, studentId: string, details: Record<string, string>) {
  return { userId: req.user?.id, action, entityType: 'BatchMembership', entityId: studentId, details };
}

export async function getStudentBatchHistory(req: Request, res: Response, next: NextFunction) {
  try {
    requireWritableStore();
    const studentId = validateId(req.params.studentId, 'Student ID');
    await getStudent(studentId);
    const logs = isDatabaseConnected
      ? await prisma.auditLog.findMany({
          where: { entityType: 'BatchMembership', entityId: studentId },
          orderBy: { createdAt: 'desc' },
          take: 30,
          include: { user: { select: { firstName: true, lastName: true } } }
        })
      : store.auditLogs.filter(log => log.entityType === 'BatchMembership' && log.entityId === studentId).slice(0, 30).map(log => ({
          ...log,
          user: store.users.find(user => user.id === log.userId) || null
        }));
    res.json({ success: true, history: logs.map((log: any) => ({
      id: log.id,
      action: log.action,
      details: log.details,
      createdAt: log.createdAt,
      actor: log.user ? `${log.user.firstName} ${log.user.lastName}` : 'Admin'
    })) });
  } catch (error) { next(error); }
}

export async function enrollStudentInBatch(req: Request, res: Response, next: NextFunction) {
  try {
    requireWritableStore();
    const studentId = validateId(req.params.studentId, 'Student ID');
    const batchId = validateId(req.body?.batchId, 'Batch ID');
    await getStudent(studentId);

    if (isDatabaseConnected) {
      const result = await prisma.$transaction(async (tx: any) => {
        const batch = await tx.teacherBatch.findUnique({ where: { id: batchId }, include: { _count: { select: { memberships: { where: { status: 'ACTIVE' } } } } } });
        if (!batch || !batch.isActive) throw new AppError('Active batch not found.', 404);
        const existing = await tx.batchMembership.findUnique({ where: { batchId_userId: { batchId, userId: studentId } } });
        if (existing?.status === 'ACTIVE') throw new AppError('Student is already in this batch.', 409);
        if (batch._count.memberships >= batch.maxStudents) throw new AppError('This batch has reached its maximum student capacity.', 409);
        const membership = await tx.batchMembership.upsert({
          where: { batchId_userId: { batchId, userId: studentId } },
          update: { status: 'ACTIVE', joinedAt: new Date() },
          create: { batchId, userId: studentId, status: 'ACTIVE' }
        });
        await tx.auditLog.create({ data: auditData(req, 'ENROLL_STUDENT_IN_BATCH', studentId, { batchId, batchName: batch.name }) });
        return membership;
      }, { isolationLevel: 'Serializable' });
      return res.status(201).json({ success: true, membership: result });
    }

    const batch = storeBatch(batchId);
    if (storeMembership(studentId, batchId)?.status === 'ACTIVE') throw new AppError('Student is already in this batch.', 409);
    ensureStoreCapacity(batch);
    storeActivate(studentId, batchId);
    await writeStoreAudit(req, 'ENROLL_STUDENT_IN_BATCH', studentId, { batchId, batchName: batch.name });
    return res.status(201).json({ success: true });
  } catch (error) { next(error); }
}

export async function transferStudentBatch(req: Request, res: Response, next: NextFunction) {
  try {
    requireWritableStore();
    const studentId = validateId(req.params.studentId, 'Student ID');
    const fromBatchId = validateId(req.body?.fromBatchId, 'Source batch ID');
    const toBatchId = validateId(req.body?.toBatchId, 'Destination batch ID');
    if (fromBatchId === toBatchId) throw new AppError('Choose a different destination batch.', 400);
    await getStudent(studentId);

    if (isDatabaseConnected) {
      await prisma.$transaction(async (tx: any) => {
        const [source, destination, existingDestination] = await Promise.all([
          tx.batchMembership.findUnique({ where: { batchId_userId: { batchId: fromBatchId, userId: studentId } }, include: { batch: { select: { name: true } } } }),
          tx.teacherBatch.findUnique({ where: { id: toBatchId }, include: { _count: { select: { memberships: { where: { status: 'ACTIVE' } } } } } }),
          tx.batchMembership.findUnique({ where: { batchId_userId: { batchId: toBatchId, userId: studentId } } })
        ]);
        if (!source || source.status !== 'ACTIVE') throw new AppError('Student is not active in the source batch.', 409);
        if (!destination || !destination.isActive) throw new AppError('Active destination batch not found.', 404);
        if (existingDestination?.status === 'ACTIVE') throw new AppError('Student is already in the destination batch.', 409);
        if (destination._count.memberships >= destination.maxStudents) throw new AppError('Destination batch is full.', 409);
        await tx.batchMembership.update({ where: { id: source.id }, data: { status: 'DROPPED' } });
        await tx.batchMembership.upsert({
          where: { batchId_userId: { batchId: toBatchId, userId: studentId } },
          update: { status: 'ACTIVE', joinedAt: new Date() },
          create: { batchId: toBatchId, userId: studentId, status: 'ACTIVE' }
        });
        await tx.auditLog.create({ data: auditData(req, 'TRANSFER_STUDENT_BATCH', studentId, { fromBatchId, fromBatchName: source.batch.name, toBatchId, toBatchName: destination.name }) });
      }, { isolationLevel: 'Serializable' });
      return res.json({ success: true });
    }

    const source = storeMembership(studentId, fromBatchId);
    if (!source || (source.status && source.status !== 'ACTIVE')) throw new AppError('Student is not active in the source batch.', 409);
    const destination = storeBatch(toBatchId);
    if (storeMembership(studentId, toBatchId)?.status === 'ACTIVE') throw new AppError('Student is already in the destination batch.', 409);
    ensureStoreCapacity(destination);
    const sourceName = store.batches.find(b => b.id === fromBatchId)?.name || fromBatchId;
    source.status = 'DROPPED';
    storeActivate(studentId, toBatchId);
    await writeStoreAudit(req, 'TRANSFER_STUDENT_BATCH', studentId, { fromBatchId, fromBatchName: sourceName, toBatchId, toBatchName: destination.name });
    return res.json({ success: true });
  } catch (error) { next(error); }
}

export async function removeStudentFromBatch(req: Request, res: Response, next: NextFunction) {
  try {
    requireWritableStore();
    const studentId = validateId(req.params.studentId, 'Student ID');
    const batchId = validateId(req.params.batchId, 'Batch ID');
    await getStudent(studentId);

    if (isDatabaseConnected) {
      await prisma.$transaction(async (tx: any) => {
        const membership = await tx.batchMembership.findUnique({ where: { batchId_userId: { batchId, userId: studentId } }, include: { batch: { select: { name: true } } } });
        if (!membership || membership.status !== 'ACTIVE') throw new AppError('Student is not active in this batch.', 409);
        await tx.batchMembership.update({ where: { id: membership.id }, data: { status: 'DROPPED' } });
        await tx.auditLog.create({ data: auditData(req, 'REMOVE_STUDENT_FROM_BATCH', studentId, { batchId, batchName: membership.batch.name }) });
      });
      return res.json({ success: true });
    }

    const membership = storeMembership(studentId, batchId);
    if (!membership || (membership.status && membership.status !== 'ACTIVE')) throw new AppError('Student is not active in this batch.', 409);
    membership.status = 'DROPPED';
    await writeStoreAudit(req, 'REMOVE_STUDENT_FROM_BATCH', studentId, { batchId, batchName: store.batches.find(b => b.id === batchId)?.name || batchId });
    return res.json({ success: true });
  } catch (error) { next(error); }
}
