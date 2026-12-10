import React from 'react';
import { BookOpen, GraduationCap, ShieldCheck, Sparkles } from 'lucide-react';
import { Logo } from '../brand/Logo.js';
import { useLanguage } from '../../context/LanguageContext.js';

type LoadingJourney = 'login' | 'registration' | 'student' | 'teacher' | 'admin';

const copy = {
  en: {
    login: { label: 'Signing you in', title: 'Opening your learning space', detail: 'Checking your account and getting everything ready.', foot: 'Your German journey is moments away.' },
    registration: { label: 'Student registration', title: 'Checking your registration', detail: 'We’re loading your details and latest approval status.', foot: 'Your next lesson starts here.' },
    student: { label: 'Student workspace', title: 'Preparing your lessons', detail: 'Gathering your courses and learning tools.', foot: 'A little progress every day adds up.' },
    teacher: { label: 'Teacher workspace', title: 'Preparing your classroom', detail: 'Loading your batches and teaching tools.', foot: 'Your students are ready to learn.' },
    admin: { label: 'Admin workspace', title: 'Preparing your dashboard', detail: 'Checking access and loading your workspace.', foot: 'Everything you need to guide the academy.' }
  },
  de: {
    login: { label: 'Anmeldung', title: 'Ihr Lernbereich wird geöffnet', detail: 'Wir prüfen Ihr Konto und bereiten alles vor.', foot: 'Ihre Deutschreise beginnt gleich.' },
    registration: { label: 'Registrierung', title: 'Ihre Anmeldung wird geprüft', detail: 'Wir laden Ihre Angaben und den aktuellen Freigabestatus.', foot: 'Ihre nächste Lektion beginnt hier.' },
    student: { label: 'Lernbereich', title: 'Ihre Lektionen werden vorbereitet', detail: 'Wir laden Ihre Kurse und Lernwerkzeuge.', foot: 'Jeden Tag ein Schritt weiter.' },
    teacher: { label: 'Lehrbereich', title: 'Ihr Klassenzimmer wird vorbereitet', detail: 'Wir laden Ihre Gruppen und Unterrichtswerkzeuge.', foot: 'Ihre Lernenden freuen sich auf den Unterricht.' },
    admin: { label: 'Administration', title: 'Ihr Dashboard wird vorbereitet', detail: 'Wir prüfen Ihren Zugriff und laden den Arbeitsbereich.', foot: 'Alles für die Organisation Ihrer Akademie.' }
  }
} as const;

const icons = { login: ShieldCheck, registration: Sparkles, student: BookOpen, teacher: GraduationCap, admin: ShieldCheck };

export function JourneyLoadingScreen({ journey }: { journey: LoadingJourney }) {
  const { language } = useLanguage();
  const message = copy[language][journey];
  const Icon = icons[journey];

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f4f2ec] px-5 py-12 text-[#0a2548]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-60" style={{ backgroundImage: 'radial-gradient(#244f7814 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
      <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-0 h-80 w-80 rounded-full bg-[#c9a66b]/15 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-32 bottom-0 h-80 w-80 rounded-full bg-forest-700/10 blur-3xl" />

      <div role="status" aria-live="polite" aria-busy="true" className="relative w-full max-w-lg rounded-[2rem] border border-[#e7ddca] bg-white/95 px-6 py-9 text-center shadow-[0_28px_75px_-35px_rgba(10,37,72,0.35)] sm:px-10 sm:py-11">
        <div className="flex justify-center"><Logo asLink={false} size="md" /></div>

        <div className="relative mx-auto mt-9 flex h-24 w-24 items-center justify-center">
          <div aria-hidden="true" className="absolute inset-0 rounded-full border-[3px] border-[#e9dfca]" />
          <div aria-hidden="true" className="absolute inset-0 rounded-full border-[3px] border-transparent border-t-[#b78b46] border-r-forest-700 motion-safe:animate-spin" />
          <div aria-hidden="true" className="absolute inset-2 rounded-full border border-[#dfd1b9]" />
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-50 text-forest-900 shadow-inner"><Icon className="h-7 w-7" aria-hidden="true" /></div>
        </div>

        <p className="mt-7 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#967039]">{message.label}</p>
        <h1 className="mt-2 font-heading text-2xl font-black tracking-tight sm:text-3xl">{message.title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600">{message.detail}</p>

        <div aria-hidden="true" className="mx-auto mt-8 flex max-w-xs items-center gap-1.5">
          <span className="h-1.5 flex-1 rounded-full bg-forest-800 motion-safe:animate-pulse" />
          <span className="h-1.5 flex-1 rounded-full bg-[#c9a66b] motion-safe:animate-pulse [animation-delay:180ms]" />
          <span className="h-1.5 flex-1 rounded-full bg-[#dfd1b9] motion-safe:animate-pulse [animation-delay:360ms]" />
        </div>
        <p className="mt-5 text-xs font-medium text-slate-500">{message.foot}</p>
      </div>
    </div>
  );
}
