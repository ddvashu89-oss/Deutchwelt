import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { Badge } from '../../components/ui/Badge.js';
import { GermanLevel } from '@deutschwelt/shared';
import { PenTool, CheckCircle2, Plus, Trash2 } from 'lucide-react';

export function TeacherAssignmentCreator() {
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [batches, setBatches] = useState<Array<{ id: string; name: string; level: GermanLevel; isActive: boolean }>>([]);
  const [batchId, setBatchId] = useState('');
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const selectedBatch = batches.find(batch => batch.id === batchId);
  useEffect(() => {
    api.get('/teacher/batches').then((response: any) => {
      const active = (response.batches || []).filter((batch: any) => batch.isActive);
      setBatches(active);
      setBatchId(active[0]?.id || '');
    }).catch(() => setLoadError('Could not load your batches. Try refreshing the page.'));
  }, []);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]);
  const [maxPoints, setMaxPoints] = useState(100);
  const [instructions, setInstructions] = useState('');
  const [rubricCriteria, setRubricCriteria] = useState([
    { name: 'Task Completion', description: 'All required points addressed', maxPoints: 40 },
    { name: 'Grammar & Syntax', description: 'Accurate verb position and case endings', maxPoints: 40 },
    { name: 'Vocabulary & Style', description: 'Appropriate level-specific words', maxPoints: 20 }
  ]);
  const [saving, setSaving] = useState(false);

  const addRubricRow = () => {
    setRubricCriteria(prev => [...prev, { name: '', description: '', maxPoints: 20 }]);
  };

  const removeRubricRow = (idx: number) => {
    setRubricCriteria(prev => prev.filter((_, i) => i !== idx));
  };

  const updateRubric = (idx: number, field: string, value: any) => {
    const updated = [...rubricCriteria];
    (updated[idx] as any)[field] = value;
    setRubricCriteria(updated);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBatch) return;
    setSaveError('');
    setSaving(true);

    try {
      const res: any = await api.post('/teacher/assignments', {
        title,
        description,
        level: selectedBatch.level,
        batchId,
        dueDate: new Date(`${dueDate}T23:59:59`).toISOString(),
        maxPoints: Number(maxPoints),
        instructions,
        rubricCriteria
      });

      if (res.success) {
        navigate('/teacher/submissions');
      }
    } catch (e: any) {
      setSaveError(e?.message || 'Could not publish the assignment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-8 pb-16">
      <div className="space-y-1">
        <h1 className="page-title text-3xl font-extrabold text-navy tracking-tight">Create Writing Assignment</h1>
        <p className="text-xs text-dark-muted">Publish a new German writing task with custom rubric assessment criteria.</p>
      </div>

      <div className="bg-white rounded-3xl p-8 border border-gray-200/90 shadow-card">
        <form onSubmit={handleSubmit} className="space-y-6">
          <Input
            label="Assignment Title"
            placeholder="e.g. Schreibaufgabe: Eine kurze E-Mail an das Hotel"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="assignment-batch" className="block text-xs font-semibold text-dark uppercase tracking-wider">
                Target Batch
              </label>
              <select
                id="assignment-batch"
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className="flex h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-navy"
                required
              >
                {!batchId && <option value="">Select a batch</option>}
                {batches.map(batch => <option key={batch.id} value={batch.id}>{batch.name} ({batch.level})</option>)}
              </select>
            </div>

            <Input
              label="Submission Deadline"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
            />

            <Input
              label="Max Points"
              type="number"
              value={maxPoints}
              onChange={(e) => setMaxPoints(Number(e.target.value))}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-dark uppercase tracking-wider">
              Brief Overview
            </label>
            <input
              type="text"
              placeholder="e.g. Write a formal inquiry email to book a room at a hotel in Munich..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-gray-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-dark uppercase tracking-wider">
              Detailed Instructions & Prompts
            </label>
            <textarea
              rows={4}
              placeholder="List the required points for the student to write about..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white p-3 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-navy"
              required
            />
          </div>

          {/* Rubric Criteria Builder */}
          <div className="space-y-3 pt-2 border-t border-gray-100">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-navy">Grading Rubric Criteria</h3>
              <button
                type="button"
                onClick={addRubricRow}
                className="text-xs font-bold text-germanRed hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" /> Add Criterion
              </button>
            </div>

            <div className="space-y-3">
              {rubricCriteria.map((r, i) => (
                <div key={i} className="p-3 rounded-xl bg-gray-50 border border-gray-200 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-4">
                    <input
                      type="text"
                      placeholder="Criterion Name"
                      value={r.name}
                      onChange={(e) => updateRubric(i, 'name', e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-bold text-dark"
                      required
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      placeholder="Description"
                      value={r.description}
                      onChange={(e) => updateRubric(i, 'description', e.target.value)}
                      className="w-full h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs text-dark"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <input
                      type="number"
                      placeholder="Max Pts"
                      value={r.maxPoints}
                      onChange={(e) => updateRubric(i, 'maxPoints', Number(e.target.value))}
                      className="w-full h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs text-dark text-center"
                      required
                    />
                  </div>
                  <div className="sm:col-span-1 text-right">
                    <button
                      type="button"
                      onClick={() => removeRubricRow(i)}
                      className="p-1.5 text-gray-400 hover:text-red-600 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {!batches.length && <p role="status" className="text-sm text-amber-800">{loadError || 'No active batch is assigned to you yet.'}</p>}
          {saveError && <p role="alert" className="text-sm text-red-700">{saveError}</p>}
          <Button type="submit" variant="secondary" size="lg" className="w-full font-bold shadow-md" isLoading={saving} disabled={!selectedBatch}>
            Publish Assignment to Students
          </Button>
        </form>
      </div>
    </div>
  );
}
