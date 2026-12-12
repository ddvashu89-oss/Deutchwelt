import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Button } from '../../components/ui/Button.js';
import { Badge } from '../../components/ui/Badge.js';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card.js';
import { Modal } from '../../components/ui/Modal.js';
import { Input } from '../../components/ui/Input.js';
import { Skeleton } from '../../components/ui/Skeleton.js';
import { AudioPlayer } from '../../components/ui/AudioPlayer.js';
import {
  PenTool,
  Mic,
  Award,
  CheckCircle2,
  Clock,
  User,
  MessageSquare,
  Volume2,
  AlertCircle
} from 'lucide-react';

export function TeacherSubmissionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<'writing' | 'speaking'>(requestedTab === 'speaking' ? 'speaking' : 'writing');
  const [writingSubmissions, setWritingSubmissions] = useState<any[]>([]);
  const [speakingAttempts, setSpeakingAttempts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Grading Modal State
  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [score, setScore] = useState<number>(85);
  const [feedback, setFeedback] = useState<string>('');
  const [submittingGrade, setSubmittingGrade] = useState(false);
  const [gradeError, setGradeError] = useState<string | null>(null);

  useEffect(() => {
    if (requestedTab === 'speaking' || requestedTab === 'writing') {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);

  const fetchSubmissions = async () => {
    try {
      setLoading(true);
      setErrorMessage(null);
      const res: any = await api.get('/teacher/submissions');
      if (res.success) {
        const writing = res.writing || [];
        const speaking = res.speaking || [];
        setWritingSubmissions(writing);
        setSpeakingAttempts(speaking);
        if (!requestedTab && writing.length === 0 && speaking.length > 0) {
          setActiveTab('speaking');
        }
      }
    } catch (e: any) {
      console.error('Error fetching submissions:', e);
      setErrorMessage(e?.message || 'Could not load student submissions.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, []);

  const openGradingModal = (item: any) => {
    setSelectedItem(item);
    setGradeError(null);
    setScore(item.score ?? 85);
    setFeedback(item.teacherFeedback || 'Sehr gut gearbeitet! Achten Sie auf die Großschreibung der Nomen und die Verbstellung im Nebensatz.');
  };

  const submitGrade = async () => {
    if (!selectedItem) return;
    setSubmittingGrade(true);
    setGradeError(null);

    try {
      if (activeTab === 'writing') {
        await api.post(`/teacher/submissions/${selectedItem.id}/grade`, {
          score: Number(score),
          teacherFeedback: feedback
        });
      } else {
        await api.post(`/teacher/speaking/${selectedItem.id}/grade`, {
          score: Number(score),
          teacherFeedback: feedback
        });
      }

      setSelectedItem(null);
      fetchSubmissions();
    } catch (e: any) {
      console.error('Error submitting grade:', e);
      setGradeError(e?.message || 'Failed to save grade. Please try again.');
    } finally {
      setSubmittingGrade(false);
    }
  };

  const selectTab = (tab: 'writing' | 'speaking') => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  return (
    <div className="space-y-8 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge variant="default" className="uppercase font-bold tracking-wider text-[11px]">
            Faculty Grading Suite
          </Badge>
          <h1 className="page-title text-3xl font-extrabold text-navy tracking-tight mt-1">
            Student Submissions Review Queue
          </h1>
          <p className="text-xs text-dark-muted">
            Assess written texts and listen to audio recordings submitted by students.
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-gray-200/80 p-1 rounded-xl self-start sm:self-auto">
          <button
            onClick={() => selectTab('writing')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'writing' ? 'bg-white text-navy shadow-xs' : 'text-gray-600 hover:text-dark'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" /> Writing ({writingSubmissions.length})
          </button>
          <button
            onClick={() => selectTab('speaking')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'speaking' ? 'bg-white text-navy shadow-xs' : 'text-gray-600 hover:text-dark'
            }`}
          >
            <Mic className="w-3.5 h-3.5" /> Speaking ({speakingAttempts.length})
          </button>
        </div>
      </div>

      {errorMessage && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {loading ? (
        <Skeleton className="h-96 w-full rounded-3xl" />
      ) : activeTab === 'writing' ? (
        /* WRITING SUBMISSIONS */
        <div className="space-y-4">
          {writingSubmissions.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-gray-200">
              <p className="text-xs text-dark-muted">No writing submissions in queue.</p>
            </div>
          ) : (
            writingSubmissions.map(sub => (
              <Card key={sub.id} className="p-6 border-gray-200 bg-white space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-navy">{sub.assignment?.title || 'Writing Assignment'}</h3>
                    <p className="text-xs text-dark-muted">
                      Student: <span className="font-semibold text-dark">{sub.user?.firstName} {sub.user?.lastName}</span> ({sub.user?.email}) • Submitted: {new Date(sub.submittedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={sub.status === 'GRADED' ? 'success' : 'warning'}>
                    {sub.status}
                  </Badge>
                </div>

                <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 text-xs text-dark whitespace-pre-line leading-relaxed font-sans">
                  {sub.content}
                </div>

                {sub.status === 'GRADED' && (
                  <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-xs">
                    <span className="font-bold text-emerald-900">Graded: {sub.score} points</span>
                    <p className="text-dark mt-0.5">{sub.teacherFeedback}</p>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button variant="secondary" size="sm" onClick={() => openGradingModal(sub)}>
                    {sub.status === 'GRADED' ? 'Edit Evaluation' : 'Evaluate & Grade'}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      ) : (
        /* SPEAKING ATTEMPTS */
        <div className="space-y-4">
          {speakingAttempts.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-gray-200">
              <p className="text-xs text-dark-muted">No speaking attempts in queue.</p>
            </div>
          ) : (
            speakingAttempts.map(att => (
              <Card key={att.id} className="p-6 border-gray-200 bg-white space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-navy">{att.prompt?.title || 'Speaking Prompt'}</h3>
                    <p className="text-xs text-dark-muted">
                      Student: <span className="font-semibold text-dark">{att.user?.firstName} {att.user?.lastName}</span> ({att.user?.email}) • Submitted: {new Date(att.submittedAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Badge variant={att.status === 'GRADED' ? 'success' : 'warning'}>
                    {att.status}
                  </Badge>
                </div>

                {/* Audio player */}
                {att.audioUrl && (
                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center gap-3">
                    <Volume2 className="w-5 h-5 text-germanRed shrink-0" />
                    <div className="flex-1 min-w-0">
                      <AudioPlayer src={att.audioUrl} className="w-full h-9" />
                    </div>
                  </div>
                )}

                {att.transcriptText && (
                  <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs text-dark">
                    <span className="font-bold text-navy block mb-0.5">Student Note / Transcript:</span>
                    <p>{att.transcriptText}</p>
                  </div>
                )}

                {att.status === 'GRADED' && (
                  <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-xs">
                    <span className="font-bold text-emerald-900">Graded: {att.score} / 100</span>
                    <p className="text-dark mt-0.5">{att.teacherFeedback}</p>
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <Button variant="secondary" size="sm" onClick={() => openGradingModal(att)}>
                    {att.status === 'GRADED' ? 'Edit Evaluation' : 'Evaluate & Grade'}
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* GRADING MODAL DIALOG */}
      <Modal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        title="Grade Student Submission"
        description="Provide a numeric score and qualitative teacher feedback."
        maxWidth="lg"
      >
        <div className="space-y-4 pt-2">
          {gradeError && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{gradeError}</span>
            </div>
          )}

          {selectedItem?.audioUrl && (
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200">
              <p className="text-xs font-bold text-navy mb-1.5">Audio Recording Preview:</p>
              <AudioPlayer src={selectedItem.audioUrl} className="w-full h-9" />
            </div>
          )}

          {selectedItem?.content && (
            <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs whitespace-pre-line max-h-48 overflow-y-auto">
              <p className="font-bold text-navy mb-1">Student Essay:</p>
              <p>{selectedItem.content}</p>
            </div>
          )}

          <Input
            label="Total Score (0 – 100)"
            type="number"
            min={0}
            max={100}
            value={score}
            onChange={(e) => setScore(Number(e.target.value))}
            required
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-dark uppercase tracking-wider">
              Instructor Written Feedback & Correction Notes
            </label>
            <textarea
              rows={5}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Highlight strengths, point out specific grammar/vocabulary improvements, and encourage the student..."
              className="w-full rounded-xl border border-gray-300 bg-white p-3 text-xs text-dark focus:outline-none focus:ring-2 focus:ring-navy"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
            <Button variant="outline" size="sm" onClick={() => setSelectedItem(null)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={submitGrade} isLoading={submittingGrade}>
              Submit Official Grade
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
