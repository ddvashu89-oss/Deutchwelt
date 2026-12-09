import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findFirst: vi.fn(),
  deleteAsset: vi.fn(),
  removeStoredFile: vi.fn()
}));

vi.mock('../services/prisma.js', () => ({
  isDatabaseConnected: true,
  prisma: { driveAsset: { findFirst: mocks.findFirst, delete: mocks.deleteAsset } }
}));
vi.mock('../services/googleDrive.js', () => ({
  driveFileUrl: (id: string) => `/api/v1/files/${id}`,
  isGoogleDriveConfigured: () => false,
  trashDriveFile: vi.fn()
}));
vi.mock('../services/uploadStorage.js', () => ({
  discardTemporaryUpload: vi.fn(),
  persistUploadedFile: vi.fn(),
  removeStoredFile: mocks.removeStoredFile
}));

import { deleteTeacherLecture } from '../modules/teacher/teacherController.js';

function response() {
  const json = vi.fn();
  return { json, res: { json } as any };
}

const request = {
  params: { lectureId: 'lecture-1' },
  user: { id: 'teacher-1', role: 'TEACHER', teacherProfile: { id: 'profile-1' } }
} as any;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findFirst.mockResolvedValue({ id: 'lecture-1', driveFileId: 'drive-file-1' });
  mocks.deleteAsset.mockResolvedValue({ id: 'lecture-1' });
  mocks.removeStoredFile.mockResolvedValue(undefined);
});

describe('teacher lecture deletion', () => {
  it('deletes the Drive file and lecture record when Drive is available', async () => {
    const { json, res } = response();
    const next = vi.fn();
    await deleteTeacherLecture(request, res, next);

    expect(mocks.findFirst).toHaveBeenCalledWith({ where: { id: 'lecture-1', type: 'TEACHER_LECTURE', teacherProfileId: 'profile-1' } });
    expect(mocks.removeStoredFile).toHaveBeenCalledWith('/api/v1/files/drive-file-1');
    expect(mocks.deleteAsset).toHaveBeenCalledWith({ where: { id: 'lecture-1' } });
    expect(json).toHaveBeenCalledWith({ success: true, message: 'Lecture deleted successfully.' });
    expect(next).not.toHaveBeenCalled();
  });

  it('removes the lecture from the site when Drive is disconnected and reports remaining cleanup', async () => {
    mocks.removeStoredFile.mockRejectedValue(Object.assign(new Error('Drive is not connected'), { statusCode: 503 }));
    const { json, res } = response();
    const next = vi.fn();
    await deleteTeacherLecture(request, res, next);

    expect(mocks.deleteAsset).toHaveBeenCalledWith({ where: { id: 'lecture-1' } });
    expect(json.mock.calls[0][0].warning).toContain('Google Drive file could not be moved to trash');
    expect(next).not.toHaveBeenCalled();
  });

  it('keeps the lecture record when Drive returns another failure', async () => {
    const error = Object.assign(new Error('Drive permission denied'), { statusCode: 403 });
    mocks.removeStoredFile.mockRejectedValue(error);
    const { res } = response();
    const next = vi.fn();
    await deleteTeacherLecture(request, res, next);

    expect(mocks.deleteAsset).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalledWith(error);
  });
});
