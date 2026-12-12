import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.js';
import { LoadingState } from '../../components/ui/LoadingState.js';
import { Modal } from '../../components/ui/Modal.js';

type Teacher = { id: string; name: string; email: string };
export type StudentBatch = { id: string; name: string; level: string; teachers: Teacher[] };
export type BatchStudent = { id: string; firstName: string; lastName: string; batches?: StudentBatch[] };
type AvailableBatch = { id: string; name: string; level: string; isActive: boolean; enrolledCount: number; maxStudents: number; assignedTeachers: Teacher[] };
type BatchHistory = { id: string; action: string; details: Record<string, string>; actor: string; createdAt: string };

export function StudentBatchManager({ student, onClose, onChanged }: { student: BatchStudent | null; onClose: () => void; onChanged: () => Promise<void> }) {
  const [available, setAvailable] = useState<AvailableBatch[]>([]);
  const [history, setHistory] = useState<BatchHistory[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [addBatchId, setAddBatchId] = useState('');
  const [transferFromId, setTransferFromId] = useState('');
  const [transferToId, setTransferToId] = useState('');

  const loadDetails = async (studentId: string) => {
    setLoading(true);
    setError('');
    try {
      const [batchResult, historyResult]: any[] = await Promise.all([
        api.get('/admin/batches'),
        api.get(`/admin/students/${studentId}/batch-history`)
      ]);
      setAvailable(batchResult.batches || []);
      setHistory(historyResult.history || []);
    } catch (cause: any) {
      setError(cause?.message || 'Could not load batch details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!student) return;
    setAddBatchId('');
    setTransferFromId('');
    setTransferToId('');
    setNotice('');
    void loadDetails(student.id);
  }, [student?.id]);

  const change = async (request: () => Promise<any>, message: string) => {
    if (!student) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await request();
      await onChanged();
      await loadDetails(student.id);
      setAddBatchId('');
      setTransferFromId('');
      setTransferToId('');
      setNotice(message);
    } catch (cause: any) {
      setError(cause?.message || 'Could not update the student batch.');
    } finally {
      setSaving(false);
    }
  };

  const current = student?.batches || [];
  const addOptions = available.filter(batch => batch.isActive && !current.some(item => item.id === batch.id));
  const transferOptions = available.filter(batch => batch.isActive && batch.id !== transferFromId && !current.some(item => item.id === batch.id));

  return (
    <Modal isOpen={Boolean(student)} onClose={onClose} title={student ? `${student.firstName} ${student.lastName} · Batches` : 'Student batches'} description="View assigned teachers and manage this student's cohorts." maxWidth="2xl">
      <div className="space-y-5 text-sm">
        {loading && <LoadingState title="Loading batch details" compact />}
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-700">{error}</p>}
        {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">{notice}</p>}

        <section className="space-y-3">
          <h4 className="font-bold text-navy">Current batches and teachers</h4>
          {current.length ? current.map(batch => (
            <div key={batch.id} className="flex flex-col gap-3 rounded-xl border border-[#e5d8bf] bg-[#fffcf6] p-4 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <p className="font-bold text-navy">{batch.name} <span className="text-xs text-dark-muted">· {batch.level}</span></p>
                <p className="mt-1 text-xs text-dark-muted">{batch.teachers.length ? batch.teachers.map(teacher => teacher.name).join(', ') : 'No teacher assigned to this batch yet'}</p>
              </div>
              <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => {
                if (window.confirm(`Remove ${student?.firstName} from ${batch.name}? Their access to this batch will end.`)) {
                  void change(() => api.delete(`/admin/students/${student?.id}/batches/${batch.id}`), `Removed from ${batch.name}.`);
                }
              }}>Remove</Button>
            </div>
          )) : <p className="rounded-xl border border-dashed border-[#e5d8bf] p-4 text-dark-muted">No active batch enrollment.</p>}
        </section>

        <form onSubmit={event => {
          event.preventDefault();
          if (addBatchId) void change(() => api.post(`/admin/students/${student?.id}/batches`, { batchId: addBatchId }), 'Student added to the batch.');
        }} className="space-y-3 border-t border-gray-100 pt-4">
          <h4 className="font-bold text-navy">Add to a batch</h4>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select aria-label="Batch to add" value={addBatchId} onChange={event => setAddBatchId(event.target.value)} required className="min-h-10 min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3 text-sm">
              <option value="">Choose an active batch</option>
              {addOptions.map(batch => <option key={batch.id} value={batch.id} disabled={batch.enrolledCount >= batch.maxStudents}>{batch.name} · {batch.level} ({batch.enrolledCount}/{batch.maxStudents})</option>)}
            </select>
            <Button size="sm" variant="secondary" type="submit" disabled={saving || !addBatchId}>Add student</Button>
          </div>
        </form>

        {current.length > 0 && <form onSubmit={event => {
          event.preventDefault();
          if (transferFromId && transferToId) void change(() => api.post(`/admin/students/${student?.id}/batches/transfer`, { fromBatchId: transferFromId, toBatchId: transferToId }), 'Student transferred to the new batch.');
        }} className="space-y-3 border-t border-gray-100 pt-4">
          <h4 className="font-bold text-navy">Transfer between batches</h4>
          <div className="grid gap-2 sm:grid-cols-2">
            <select aria-label="Source batch" value={transferFromId} onChange={event => { setTransferFromId(event.target.value); setTransferToId(''); }} required className="min-h-10 min-w-0 rounded-xl border border-gray-300 bg-white px-3 text-sm">
              <option value="">From batch</option>
              {current.map(batch => <option key={batch.id} value={batch.id}>{batch.name}</option>)}
            </select>
            <select aria-label="Destination batch" value={transferToId} onChange={event => setTransferToId(event.target.value)} required className="min-h-10 min-w-0 rounded-xl border border-gray-300 bg-white px-3 text-sm">
              <option value="">To batch</option>
              {transferOptions.map(batch => <option key={batch.id} value={batch.id} disabled={batch.enrolledCount >= batch.maxStudents}>{batch.name} ({batch.enrolledCount}/{batch.maxStudents})</option>)}
            </select>
          </div>
          <Button size="sm" type="submit" disabled={saving || !transferFromId || !transferToId}>Transfer student</Button>
        </form>}

        <section className="border-t border-gray-100 pt-4">
          <h4 className="font-bold text-navy">Change history</h4>
          {history.length ? <ul className="mt-3 space-y-2">{history.map(item => <li key={item.id} className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-dark-muted"><span className="font-semibold text-navy">{item.action === 'ENROLL_STUDENT_IN_BATCH' ? 'Added to' : item.action === 'TRANSFER_STUDENT_BATCH' ? 'Transferred' : 'Removed from'}</span>{' '}{item.action === 'TRANSFER_STUDENT_BATCH' ? `${item.details.fromBatchName} → ${item.details.toBatchName}` : item.details.batchName} · {item.actor} · {new Date(item.createdAt).toLocaleString()}</li>)}</ul> : <p className="mt-2 text-xs text-dark-muted">No batch changes recorded yet.</p>}
        </section>
      </div>
    </Modal>
  );
}
