import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GermanLevel } from '@deutschwelt/shared';
import { api } from '../../lib/api.js';
import { useAuth } from '../../context/AuthContext.js';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { Logo } from '../../components/brand/Logo.js';
import { JourneyLoadingScreen } from '../../components/ui/JourneyLoadingScreen.js';
import { CheckCircle2, Clock3, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { countryCallingCodes, splitPhoneCountryCode } from '../../lib/phoneCountryCodes.js';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const [state, setState] = useState<'working' | 'success' | 'error'>('working');
  const [message, setMessage] = useState('Verifying your email address…');
  const { refreshUser } = useAuth();

  useEffect(() => {
    const token = searchParams.get('token');
    if (!token) {
      setState('error');
      setMessage('This verification link is missing its token.');
      return;
    }
    api.post('/auth/verify-email', { token })
      .then(async () => { await refreshUser(); setState('success'); setMessage('Email verified. You can continue to your student dashboard.'); })
      .catch((error: any) => { setState('error'); setMessage(error.message || 'This verification link is invalid or expired.'); });
  }, []);

  return <AuthShell title="Email verification">
    <div className="text-center">
      {state === 'success' ? <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" /> : state === 'working' ? <RefreshCw className="mx-auto h-12 w-12 animate-spin text-navy" /> : <Mail className="mx-auto h-12 w-12 text-rose-600" />}
      <p className="mt-4 text-sm text-slate-600">{message}</p>
      <Link to="/student/dashboard" className="mt-6 inline-flex rounded-md bg-navy px-5 py-3 text-sm font-bold text-white">Open student dashboard</Link>
    </div>
  </AuthShell>;
}

export function StudentRegistrationPage() {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<any>(user?.studentProfile || {});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draftState, setDraftState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const lastSavedDraft = useRef('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [phone, setPhone] = useState(() => splitPhoneCountryCode(user?.phone).phone);
  const [countryCode, setCountryCode] = useState(() => splitPhoneCountryCode(user?.phone).countryCode);
  const [currentLevel, setCurrentLevel] = useState(profile.currentLevel || GermanLevel.A1);
  const [learningGoal, setLearningGoal] = useState(profile.learningGoal || '');
  const [preferredLanguage, setPreferredLanguage] = useState(profile.preferredLanguage || 'en');

  const openApprovedDashboard = async () => {
    await refreshUser();
    navigate('/student/dashboard', { replace: true });
  };

  const loadState = async () => {
    const result: any = await api.get('/student/registration');
    const nextProfile = result.profile || {};
    const phoneDetails = splitPhoneCountryCode(result.phone || user?.phone);
    lastSavedDraft.current = JSON.stringify({
      phone: result.phone || null,
      currentLevel: nextProfile.currentLevel || GermanLevel.A1,
      learningGoal: nextProfile.learningGoal || '',
      preferredLanguage: nextProfile.preferredLanguage || 'en'
    });
    setProfile(nextProfile);
    setPhone(phoneDetails.phone);
    setCountryCode(phoneDetails.countryCode);
    setCurrentLevel(nextProfile.currentLevel || GermanLevel.A1);
    setLearningGoal(nextProfile.learningGoal || '');
    setPreferredLanguage(nextProfile.preferredLanguage || 'en');
    setLoading(false);
    if (nextProfile.registrationStatus === 'APPROVED') await openApprovedDashboard();
  };

  useEffect(() => { loadState().catch((e: any) => { setError(e.message || 'Could not load your registration.'); setLoading(false); }); }, []);

  useEffect(() => {
    if (loading || saving || !['ONBOARDING', 'REJECTED'].includes(profile.registrationStatus)) return;
    const mobileNumber = phone.trim();
    const draft = {
      phone: mobileNumber ? `${countryCode} ${mobileNumber}` : null,
      currentLevel,
      learningGoal: learningGoal.trim(),
      preferredLanguage
    };
    const snapshot = JSON.stringify(draft);
    if (snapshot === lastSavedDraft.current) return;
    let active = true;
    const timer = window.setTimeout(async () => {
      setDraftState('saving');
      try {
        await api.patch('/student/registration', draft);
        lastSavedDraft.current = snapshot;
        if (active) setDraftState('saved');
      } catch {
        if (active) setDraftState('error');
      }
    }, 900);
    return () => { active = false; window.clearTimeout(timer); };
  }, [loading, saving, profile.registrationStatus, phone, countryCode, currentLevel, learningGoal, preferredLanguage]);

  useEffect(() => {
    if (profile.registrationStatus !== 'PENDING_APPROVAL') return;

    let active = true;
    let checking = false;
    const checkApproval = async () => {
      if (!active || checking || document.visibilityState === 'hidden') return;
      checking = true;
      try {
        const result: any = await api.get('/student/registration');
        if (!active || !result.profile || result.profile.registrationStatus === 'PENDING_APPROVAL') return;
        setProfile(result.profile);
        if (result.profile.registrationStatus === 'APPROVED') await openApprovedDashboard();
      } catch {
        // Keep the waiting page usable if a background check temporarily fails.
      } finally {
        checking = false;
      }
    };

    const checkWhenVisible = () => { if (document.visibilityState === 'visible') void checkApproval(); };
    const interval = window.setInterval(() => { void checkApproval(); }, 5_000);
    window.addEventListener('focus', checkWhenVisible);
    document.addEventListener('visibilitychange', checkWhenVisible);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', checkWhenVisible);
      document.removeEventListener('visibilitychange', checkWhenVisible);
    };
  }, [profile.registrationStatus]);

  async function submitForApproval(event: React.FormEvent) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('');
    try {
      const mobileNumber = phone.trim();
      const result: any = await api.post('/student/registration/request-approval', {
        phone: mobileNumber ? `${countryCode} ${mobileNumber}` : null,
        currentLevel,
        learningGoal,
        preferredLanguage
      });
      setProfile(result.profile);
      await refreshUser();
      setNotice('Your registration has been sent to the academy admin for review.');
    } catch (e: any) { setError(e.message || 'Could not submit your registration for approval.'); }
    finally { setSaving(false); }
  }

  async function refreshApproval() {
    setLoading(true); setError('');
    try { await refreshUser(); await loadState(); }
    catch (e: any) { setError(e.message || 'Could not refresh the registration status.'); setLoading(false); }
  }

  if (loading) return <JourneyLoadingScreen journey="registration" />;
  if (profile.registrationStatus === 'APPROVED') {
    return <AuthShell title="Registration approved"><div className="text-center"><CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" /><p className="mt-3 text-sm text-slate-600">Your student account is approved. Continue to your dashboard.</p><Button className="mt-5" onClick={() => navigate('/student/dashboard', { replace: true })}>Open student dashboard</Button></div></AuthShell>;
  }

  return <AuthShell title="Complete your student registration">
    <div className="mb-6 flex items-center gap-3 rounded-2xl bg-slate-50 p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-navy"><ShieldCheck className="h-5 w-5" /></div>
      <div><p className="text-sm font-bold text-navy">Welcome, {user?.firstName}</p><p className="text-xs text-slate-500">Tell us about your learning goals. An admin can review your details.</p></div>
    </div>

    {error && <p role="alert" className="mb-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mb-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}

    {profile.registrationStatus === 'PENDING_APPROVAL' ? <section className="rounded-2xl border border-blue-200 bg-blue-50 p-6">
      <div className="flex items-center gap-3"><Clock3 className="h-6 w-6 text-blue-700" /><h2 className="text-lg font-bold text-blue-950">Waiting for admin approval</h2></div>
      <p className="mt-3 text-sm text-blue-900">Your details were submitted{profile.registrationRequestedAt ? ` on ${new Date(profile.registrationRequestedAt).toLocaleString()}` : ''}. You’ll receive an email when the academy reviews your registration.</p>
      <p role="status" className="mt-3 flex items-center gap-2 text-xs font-medium text-blue-800"><RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />Checking automatically every few seconds. This page will open your dashboard after approval.</p>
      <Button type="button" variant="outline" className="mt-5" onClick={refreshApproval}>Refresh status</Button>
    </section> : <form onSubmit={submitForApproval} className="space-y-4">
      {profile.registrationStatus === 'REJECTED' && <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4"><h2 className="font-bold text-rose-900">Please update your registration</h2><p className="mt-1 text-sm text-rose-800">Admin note: {profile.registrationReviewNote || 'Please review and update your details.'}</p></div>}
      <div>
        <label htmlFor="studentCountryCallingCode" className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-700">Mobile number (optional)</label>
        <div className="grid grid-cols-[minmax(125px,0.8fr)_minmax(0,2fr)] gap-2">
          <select
            id="studentCountryCallingCode"
            value={countryCode}
            onChange={e => setCountryCode(e.target.value)}
            aria-label="Country calling code"
            className="h-11 w-full rounded-xl border border-gray-300 bg-white px-3 text-sm focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15"
          >
            {!countryCallingCodes.some(({ code }) => code === countryCode) && <option value={countryCode}>Other ({countryCode})</option>}
            {countryCallingCodes.map(({ country, code }) => <option key={country} value={code}>{country} ({code})</option>)}
          </select>
          <Input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="98765 43210" autoComplete="tel-national" aria-label="Mobile number" />
        </div>
        <p className="mt-1.5 text-xs text-slate-500">India (+91) is selected by default.</p>
      </div>
      <label className="block space-y-1.5"><span className="text-xs font-semibold uppercase tracking-wider text-slate-700">Current German level</span><select value={currentLevel} onChange={e => setCurrentLevel(e.target.value)} className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"><option value={GermanLevel.BEGINNER}>Beginner (no German yet)</option><option value={GermanLevel.A1}>A1 — Starter</option><option value={GermanLevel.A2}>A2 — Elementary</option><option value={GermanLevel.B1}>B1 — Intermediate</option><option value={GermanLevel.B2}>B2 — Upper intermediate</option><option value={GermanLevel.UNSURE}>Unsure — I need a level check</option></select></label>
      <label className="block space-y-1.5"><span className="text-xs font-semibold uppercase tracking-wider text-slate-700">What is your main learning goal?</span><textarea required minLength={3} maxLength={250} value={learningGoal} onChange={e => setLearningGoal(e.target.value)} placeholder="For example: prepare for a Goethe exam, work, study, or everyday conversation" className="min-h-24 w-full rounded-xl border border-gray-300 bg-white p-3 text-sm" /></label>
      <label className="block space-y-1.5"><span className="text-xs font-semibold uppercase tracking-wider text-slate-700">Language for explanations</span><select value={preferredLanguage} onChange={e => setPreferredLanguage(e.target.value)} className="h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm"><option value="en">English</option><option value="hi">Hindi and English</option><option value="de">German</option></select></label>
      <p role="status" className={`text-xs ${draftState === 'error' ? 'text-rose-700' : 'text-slate-500'}`}>
        {draftState === 'saving' ? 'Saving your progress…' : draftState === 'saved' ? 'Progress saved automatically.' : draftState === 'error' ? 'Could not save your progress. We’ll retry when you make another change.' : 'Your details save automatically as you type.'}
      </p>
      <Button className="w-full" disabled={saving}>{saving ? 'Submitting…' : 'Submit registration for admin approval'}</Button>
    </form>}
    <p className="mt-6 text-center text-xs text-slate-500">Need help? <Link className="font-bold text-navy underline" to="/contact">Contact the academy</Link> · <Link className="font-bold text-navy underline" to="/faq">FAQ</Link></p>
  </AuthShell>;
}

function AuthShell({ title, children }: { title: string; children: React.ReactNode }) {
  return <main className="flex min-h-screen flex-col items-center justify-center bg-[#f5f5ee] px-4 py-10"><Logo size="lg" className="mb-6" /><section className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-6 shadow-card sm:p-9"><h1 className="page-title mb-6 text-center text-2xl font-black text-navy">{title}</h1>{children}</section></main>;
}
