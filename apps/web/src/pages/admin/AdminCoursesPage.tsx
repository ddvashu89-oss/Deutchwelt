import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.js';
import { Badge } from '../../components/ui/Badge.js';
import { Input } from '../../components/ui/Input.js';
import { Modal } from '../../components/ui/Modal.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { GermanLevel, PublicationStatus } from '@deutschwelt/shared';
import { BookOpen, Plus, Clock, Eye, Layers, Edit2, Trash2 } from 'lucide-react';

export function AdminCoursesPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // New Course State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState(GermanLevel.A1);
  const [estimatedHours, setEstimatedHours] = useState(60);
  const [priceRupees, setPriceRupees] = useState(0);
  const [saving, setSaving] = useState(false);

  // Edit Course State
  const [editingCourse, setEditingCourse] = useState<any | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editLevel, setEditLevel] = useState(GermanLevel.A1);
  const [editHours, setEditHours] = useState(60);
  const [editPriceRupees, setEditPriceRupees] = useState(0);
  const [editStatus, setEditStatus] = useState<PublicationStatus>(PublicationStatus.PUBLISHED);
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const res: any = await api.get('/admin/courses');
      if (res.success) {
        setCourses(res.courses);
      }
    } catch (e) {
      console.error('Error fetching admin courses:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, []);

  // 1. CREATE COURSE
  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const res: any = await api.post('/admin/courses', {
        slug,
        title,
        description,
        level,
        estimatedHours: Number(estimatedHours),
        pricePaise: Math.round(Number(priceRupees) * 100),
        learningObjectives: ['Master fundamental conversation', 'Understand core case grammar'],
        status: PublicationStatus.PUBLISHED
      });

      if (res.success) {
        setIsModalOpen(false);
        setSlug('');
        setTitle('');
        setDescription('');
        fetchCourses();
      }
    } catch (e: any) {
      alert(e.message || 'Error creating course.');
    } finally {
      setSaving(false);
    }
  };

  // 2. OPEN EDIT COURSE
  const openEditCourse = (course: any) => {
    setEditingCourse(course);
    setEditTitle(course.title || '');
    setEditSlug(course.slug || '');
    setEditDescription(course.description || '');
    setEditLevel(course.level || GermanLevel.A1);
    setEditHours(course.estimatedHours || 60);
    setEditPriceRupees((course.pricePaise || 0) / 100);
    setEditStatus(course.status || PublicationStatus.PUBLISHED);
  };

  // 3. SAVE EDIT COURSE
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCourse) return;
    setSavingEdit(true);

    try {
      const res: any = await api.put(`/admin/courses/${editingCourse.id}`, {
        title: editTitle,
        slug: editSlug,
        description: editDescription,
        level: editLevel,
        estimatedHours: Number(editHours),
        pricePaise: Math.round(Number(editPriceRupees) * 100),
        status: editStatus
      });

      if (res.success) {
        setEditingCourse(null);
        fetchCourses();
      }
    } catch (e: any) {
      alert(e.message || 'Error updating course.');
    } finally {
      setSavingEdit(false);
    }
  };

  // 4. DELETE COURSE
  const handleDeleteCourse = async (courseId: string, courseTitle: string) => {
    if (!window.confirm(`Are you sure you want to permanently delete course "${courseTitle}"? This will delete all units and lessons.`)) {
      return;
    }
    setDeletingId(courseId);
    try {
      const res: any = await api.delete(`/admin/courses/${courseId}`);
      if (res.success) {
        fetchCourses();
      }
    } catch (e: any) {
      alert(e.message || 'Error deleting course.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="page-title text-3xl font-extrabold text-navy tracking-tight">Curriculum & Course Management</h1>
            <Badge variant="outline" className="text-[11px] font-bold text-navy border-navy-300">
              Admin Exclusive
            </Badge>
          </div>
          <p className="text-xs text-dark-muted">
            Oversee A1 through B2 learning tracks, create new courses, edit syllabus content, or delete tracks.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 self-start sm:self-auto">
          <Link to="/teacher/materials" className="inline-flex min-h-10 items-center rounded-xl border border-gray-200 bg-white px-4 text-sm font-bold text-navy hover:bg-gray-50">
            <Layers className="mr-2 h-4 w-4" /> Manage lessons & materials
          </Link>
          <Button variant="secondary" size="md" onClick={() => setIsModalOpen(true)} className="font-bold shadow-md">
            <Plus className="w-4 h-4 mr-1" /> Add New Course
          </Button>
        </div>
      </div>

      {loading ? (
        <Skeleton className="h-64 w-full rounded-2xl" />
      ) : (
        <div className="space-y-4">
          {courses.map(course => (
            <div key={course.id} className="p-6 rounded-3xl bg-white border border-gray-200 shadow-subtle flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
              <div className="space-y-1.5 flex-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-navy text-white text-xs font-black uppercase">
                    Level {course.level}
                  </span>
                  <Badge variant={course.status === 'PUBLISHED' ? 'success' : 'outline'} className="text-[11px]">
                    {course.status}
                  </Badge>
                </div>
                <h3 className="text-xl font-bold text-navy">{course.title}</h3>
                <p className="text-xs text-dark-muted max-w-2xl">{course.description}</p>
                <div className="flex items-center gap-4 text-xs text-gray-500 pt-1">
                  <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> ~{course.estimatedHours} Hours</span>
                  <span className="flex items-center gap-1"><Layers className="w-3.5 h-3.5" /> {course.units?.length || 0} Units</span>
                  <span className="font-bold text-emerald-800">{(course.pricePaise || 0) > 0 ? `₹${(course.pricePaise / 100).toLocaleString('en-IN')}` : 'Free'}</span>
                  <span className="text-gray-400 font-mono text-[11px]">/{course.slug}</span>
                </div>
              </div>

              {/* Action Buttons: Preview, Edit, Delete */}
              <div className="flex items-center gap-2 shrink-0">
                <Link to={`/courses/${course.slug}`}>
                  <Button variant="outline" size="sm" className="font-bold">
                    <Eye className="w-3.5 h-3.5 mr-1" /> Preview
                  </Button>
                </Link>
                <button
                  onClick={() => openEditCourse(course)}
                  className="p-2 rounded-xl border border-gray-200 text-navy hover:bg-navy hover:text-white transition-colors"
                  title="Edit Course"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDeleteCourse(course.id, course.title)}
                  disabled={deletingId === course.id}
                  className="p-2 rounded-xl border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                  title="Delete Course"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 1. CREATE COURSE MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Add New German Course"
        description="Create a new CEFR curriculum path."
        maxWidth="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4 pt-2">
          <Input
            label="Course Title"
            placeholder="e.g. Deutsch B1: Intensive Business & Career German"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="URL Slug"
              placeholder="deutsch-b1-career-german"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              required
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-dark uppercase tracking-wider">
                CEFR Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as any)}
                className="flex h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-navy"
              >
                <option value={GermanLevel.A1}>A1 — Starter</option>
                <option value={GermanLevel.A2}>A2 — Elementary</option>
                <option value={GermanLevel.B1}>B1 — Intermediate</option>
                <option value={GermanLevel.B2}>B2 — Upper Intermediate</option>
              </select>
            </div>
          </div>

          <Input
            label="Estimated Study Hours"
            type="number"
            value={estimatedHours}
            onChange={(e) => setEstimatedHours(Number(e.target.value))}
            required
          />

          <Input label="Course price (INR; 0 for free)" type="number" min="0" step="1" value={priceRupees} onChange={e => setPriceRupees(Number(e.target.value))} required />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-dark uppercase tracking-wider">
              Course Description & Syllabus Summary
            </label>
            <textarea
              rows={3}
              placeholder="Detailed description of grammar structures, dialogues, and learning milestones..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" className="font-bold shadow-md" isLoading={saving}>
              Create Course
            </Button>
          </div>
        </form>
      </Modal>

      {/* 2. EDIT COURSE MODAL */}
      <Modal
        isOpen={Boolean(editingCourse)}
        onClose={() => setEditingCourse(null)}
        title="Edit German Course"
        description="Update curriculum details, CEFR level, or publication status."
        maxWidth="lg"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4 pt-2">
          <Input
            label="Course Title"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="URL Slug"
              value={editSlug}
              onChange={(e) => setEditSlug(e.target.value)}
              required
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-dark uppercase tracking-wider">
                CEFR Level
              </label>
              <select
                value={editLevel}
                onChange={(e) => setEditLevel(e.target.value as any)}
                className="flex h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-navy"
              >
                <option value={GermanLevel.A1}>A1 — Starter</option>
                <option value={GermanLevel.A2}>A2 — Elementary</option>
                <option value={GermanLevel.B1}>B1 — Intermediate</option>
                <option value={GermanLevel.B2}>B2 — Upper Intermediate</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Estimated Study Hours"
              type="number"
              value={editHours}
              onChange={(e) => setEditHours(Number(e.target.value))}
              required
            />

            <Input label="Course price (INR; 0 for free)" type="number" min="0" step="1" value={editPriceRupees} onChange={e => setEditPriceRupees(Number(e.target.value))} required />

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-dark uppercase tracking-wider">
                Publication Status
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as any)}
                className="flex h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-dark focus:outline-none focus:ring-2 focus:ring-navy"
              >
                <option value={PublicationStatus.PUBLISHED}>Published (Visible to Students)</option>
                <option value={PublicationStatus.DRAFT}>Draft (Hidden)</option>
                <option value={PublicationStatus.ARCHIVED}>Archived</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-dark uppercase tracking-wider">
              Course Description
            </label>
            <textarea
              rows={3}
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="w-full rounded-xl border border-gray-300 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-navy"
              required
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setEditingCourse(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" className="font-bold shadow-md" isLoading={savingEdit}>
              Save Course Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AdminCoursesPage;
