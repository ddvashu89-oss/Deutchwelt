import React, { useEffect, useState } from 'react';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.js';
import { LoadingState } from '../../components/ui/LoadingState.js';
import { GermanLevel } from '@deutschwelt/shared';

type Batch = { id: string; name: string; level: GermanLevel; enrolledCount: number; maxStudents: number; isActive: boolean; assignedTeachers: Array<{ name: string }> };
type Teacher = { id: string; firstName: string; lastName: string; teacherProfile?: { id: string } };

export function AdminBatchesPage() {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [name, setName] = useState('');
  const [level, setLevel] = useState<GermanLevel>(GermanLevel.A1);
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [maxStudents, setMaxStudents] = useState(15);
  const [teacherProfileId, setTeacherProfileId] = useState('');

  const load = async () => {
    try {
      setError('');
      const [batchResult, teacherResult]: any[] = await Promise.all([api.get('/admin/batches'), api.get('/admin/teachers')]);
      setBatches(batchResult.batches || []);
      setTeachers(teacherResult.teachers || []);
    } catch (cause: any) {
      setError(cause?.message || 'Could not load batches.');
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(); }, []);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (new Date(endDate) <= new Date(startDate)) { setError('End date must be after the start date.'); return; }
    setSaving(true);
    try {
      await api.post('/admin/batches', { name, level, description, startDate, endDate, maxStudents, teacherProfileId: teacherProfileId || undefined });
      setName(''); setDescription(''); setStartDate(''); setEndDate(''); setTeacherProfileId('');
      await load();
    } catch (cause: any) {
      setError(cause?.message || 'Could not create the batch.');
    } finally {
      setSaving(false);
    }
  };

  return <div className="mx-auto max-w-5xl space-y-6 pb-16">
    <div><h1 className="page-title text-3xl font-extrabold text-navy">Batches</h1><p className="text-sm text-dark-muted">Create cohorts and assign a teacher. Students can be enrolled from the Students page.</p></div>
    <form onSubmit={create} className="dw-card grid gap-4 p-6 sm:grid-cols-2">
      <h2 className="sm:col-span-2 text-lg font-bold text-navy">Create batch</h2>
      <label className="text-sm font-semibold">Batch name<input className="mt-1 w-full rounded-xl border p-3" value={name} onChange={e => setName(e.target.value)} required /></label>
      <label className="text-sm font-semibold">Level<select className="mt-1 w-full rounded-xl border p-3" value={level} onChange={e => setLevel(e.target.value as GermanLevel)}>{Object.values(GermanLevel).map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label className="text-sm font-semibold">Start date<input className="mt-1 w-full rounded-xl border p-3" type="date" value={startDate} onChange={e => setStartDate(e.target.value)} required /></label>
      <label className="text-sm font-semibold">End date<input className="mt-1 w-full rounded-xl border p-3" type="date" value={endDate} onChange={e => setEndDate(e.target.value)} required /></label>
      <label className="text-sm font-semibold">Maximum students<input className="mt-1 w-full rounded-xl border p-3" type="number" min="1" max="200" value={maxStudents} onChange={e => setMaxStudents(Number(e.target.value))} required /></label>
      <label className="text-sm font-semibold">Primary teacher<select className="mt-1 w-full rounded-xl border p-3" value={teacherProfileId} onChange={e => setTeacherProfileId(e.target.value)}><option value="">Assign later</option>{teachers.filter(teacher => teacher.teacherProfile?.id).map(teacher => <option key={teacher.id} value={teacher.teacherProfile!.id}>{teacher.firstName} {teacher.lastName}</option>)}</select></label>
      <label className="sm:col-span-2 text-sm font-semibold">Description<textarea className="mt-1 w-full rounded-xl border p-3" value={description} onChange={e => setDescription(e.target.value)} rows={2} /></label>
      <div className="sm:col-span-2"><Button type="submit" isLoading={saving}>Create batch</Button></div>
    </form>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <section className="dw-card p-6"><h2 className="mb-4 text-lg font-bold text-navy">Existing batches</h2>{loading ? <LoadingState title="Loading batches" compact /> : batches.length ? <ul className="divide-y">{batches.map(batch => <li key={batch.id} className="flex flex-wrap items-center justify-between gap-2 py-3"><div><p className="font-bold text-navy">{batch.name} · {batch.level}</p><p className="text-sm text-dark-muted">{batch.assignedTeachers?.map(teacher => teacher.name).join(', ') || 'Teacher not assigned'}</p></div><span className="text-sm text-dark-muted">{batch.enrolledCount}/{batch.maxStudents} students · {batch.isActive ? 'Active' : 'Inactive'}</span></li>)}</ul> : <p className="text-sm text-dark-muted">No batches yet.</p>}</section>
  </div>;
}
