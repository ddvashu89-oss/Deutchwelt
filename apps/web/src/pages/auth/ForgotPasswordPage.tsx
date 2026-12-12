import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { Logo } from '../../components/brand/Logo.js';
import { Button } from '../../components/ui/Button.js';
import { Input } from '../../components/ui/Input.js';
import { LoadingMark } from '../../components/ui/LoadingState.js';
import { Mail, CheckCircle2, ArrowLeft } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext.js';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [devToken, setDevToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res: any = await api.post('/auth/forgot-password', { email });
      setSubmitted(true);
      if (res.devResetToken) {
        setDevToken(res.devResetToken);
      }
    } catch (err) {
      setSubmitted(true); // Always generic response
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-heading font-bold text-gray-950 tracking-tight pt-2">
          Passwort zurücksetzen
        </h2>
        <p className="text-xs text-gray-500 font-medium">
          Geben Sie Ihre E-Mail-Adresse ein, um einen Wiederherstellungslink zu erhalten.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-card sm:rounded-4xl sm:px-10 border border-gray-200/80 space-y-6">
          {submitted ? (
            <div className="text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-bold text-navy">Check Your Inbox</h3>
              <p className="text-xs text-dark-muted leading-relaxed">
                If an account exists with <strong className="text-navy">{email}</strong>, a password reset link has been dispatched.
              </p>

              {devToken && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-left text-xs text-blue-900 space-y-1">
                  <p className="font-bold">Development Fast-Track:</p>
                  <Link to={`/reset-password?token=${devToken}`} className="underline font-mono text-[11px] block break-all">
                    Click here to open Password Reset with token
                  </Link>
                </div>
              )}

              <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-bold text-germanRed hover:underline pt-2">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 rounded-full bg-forest-900 hover:bg-forest-800 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all"
              >
                {loading && <LoadingMark small className="mr-2 align-middle" />}{loading ? 'Wird gesendet...' : 'Link zum Zurücksetzen senden'}
              </button>

              <div className="text-center pt-2">
                <Link to="/login" className="text-xs font-bold text-forest-800 hover:text-forest-900 hover:underline inline-flex items-center gap-1">
                  <ArrowLeft className="w-3.5 h-3.5" /> Zurück zur Anmeldung
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { language } = useLanguage();
  const de = language === 'de';
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [password, setPassword] = useState('');
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Could not update your password. Request a new link.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>
        <h2 className="text-2xl sm:text-3xl font-heading font-bold text-gray-950 tracking-tight pt-2">
          {de ? 'Neues Passwort vergeben' : 'Set a new password'}
        </h2>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-card sm:rounded-4xl sm:px-10 border border-gray-200/80 space-y-6">
          {success ? (
            <div className="text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
              <h3 className="text-lg font-bold text-gray-950">{de ? 'Passwort erfolgreich geändert' : 'Password updated successfully'}</h3>
              <p className="text-xs text-gray-500">{de ? 'Sie können sich jetzt mit Ihrem neuen Passwort anmelden.' : 'You can now sign in with your new password.'}</p>
              <Link to="/login">
                <button className="px-6 py-2.5 rounded-full bg-forest-900 text-white text-xs font-bold shadow-md">
                  {de ? 'Weiter zur Anmeldung' : 'Continue to sign in'}
                </button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!token && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{de ? 'Dieser Link fehlt oder ist ungültig. Fordern Sie einen neuen Link an.' : 'This reset link is missing or invalid. Request a new link.'}</p>}
              {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
              <Input
                label={de ? 'Neues Passwort' : 'New password'}
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder={de ? 'Mindestens 8 Zeichen' : 'At least 8 characters'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="submit"
                disabled={loading || !token}
                className="w-full py-3.5 rounded-full bg-forest-900 hover:bg-forest-800 text-white font-bold text-sm shadow-md transition-all"
              >
                {loading && <LoadingMark small className="mr-2 align-middle" />}{loading ? (de ? 'Wird aktualisiert…' : 'Updating…') : (de ? 'Passwort aktualisieren' : 'Update password')}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
