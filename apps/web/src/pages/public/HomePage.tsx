import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  BookOpen,
  Mic,
  Award,
  Layers,
  Sparkles,
  HelpCircle,
  Volume2,
  ShieldCheck,
  GraduationCap,
  ChevronDown,
  Users,
  Video,
  Play,
  Compass,
  Check
} from 'lucide-react';

import { useLanguage } from '../../context/LanguageContext.js';

const CEFR_JOURNEY = [
  {
    code: 'A1',
    stage: 'Phase 01',
    title: 'Akustisches Fundament & Phonetik',
    subtitle: 'Goethe-Zertifikat A1 (Start Deutsch 1)',
    hours: '60 Intensiv-Stunden',
    description:
      'Lernen Sie das deutsche Lautsystem, die Umlaute (ä, ö, ü), das Alphabet und erste Satzstrukturen. Vom fehlerfreien Grüßen bis zum Bestellen im Restaurant.',
    badge: 'Von Null starten',
    skills: ['Umlaute & Phonetik', 'Nominativ & Akkusativ', 'Zahlen & Uhrzeiten', 'Alltägliche Höflichkeit'],
    quote: '„Der wichtigste Schritt ist der erste Laut.“',
    sampleAudio: 'Guten Tag, wie geht es Ihnen? Ich komme aus Indien und wohne in Saket, Neu-Delhi.',
    color: 'from-emerald-500/20 to-mint/20'
  },
  {
    code: 'A2',
    stage: 'Phase 02',
    title: 'Dialogische Dynamik & Alltagsautonomie',
    subtitle: 'Goethe-Zertifikat A2 (Fit in Deutsch)',
    hours: '75 Intensiv-Stunden',
    description:
      'Vertiefen Sie den Dativ, Wechselpräpositionen und die Vergangenheitsform (Perfekt). Führen Sie flüssige Gespräche beim Arzt, bei Behörden und im Freundeskreis.',
    badge: 'Konversations-Sprint',
    skills: ['Dativ & Wechselpräpositionen', 'Perfekt & Präteritum', 'Wegbeschreibungen', 'Einfache Meinungsäußerung'],
    quote: '„Aus einzelnen Wörtern werden echte Geschichten.“',
    sampleAudio: 'Gestern bin ich mit dem Zug nach München gefahren und habe meine Freunde besucht.',
    color: 'from-teal-500/20 to-emerald-500/20'
  },
  {
    code: 'B1',
    stage: 'Phase 03',
    title: 'Autonomie & Der Einbürgerungs-Standard',
    subtitle: 'Goethe-Zertifikat B1 / DTZ',
    hours: '90 Intensiv-Stunden',
    description:
      'Die entscheidende Stufe für Niederlassungserlaubnis & deutsche Staatsbürgerschaft. Meistern Sie Konjunktiv II, Passiv, Nebensätze mit ‚obwohl‘ und ‚weil‘ sowie formelle Beschwerden.',
    badge: 'Niederlassung & Beruf',
    skills: ['Konjunktiv II (Wünsche & Höflichkeit)', 'Passiv-Formen', 'Formelle E-Mails & Briefe', 'Prüfungssimulation DTZ'],
    quote: '„Die offizielle Eintrittskarte für Ihr Leben in Deutschland.“',
    sampleAudio: 'Wenn ich mehr Zeit hätte, würde ich gerne ein Auslandspraktikum in Frankfurt absolvieren.',
    color: 'from-forest-500/20 to-teal-500/20'
  },
  {
    code: 'B2',
    stage: 'Phase 04',
    title: 'Professionelle Eloquenz & Verhandlungssicherheit',
    subtitle: 'Goethe-Zertifikat B2 / TestDaF',
    hours: '120 Intensiv-Stunden',
    description:
      'Fachsprache für Ingenieure, Ärzte, IT-Spezialisten und Universitätszulassungen. Komplexe Argumentationen, Nominalstil, Nuancen und spontane Fachdiskussionen.',
    badge: 'C-Level & Universität',
    skills: ['Nominalstil & Fachterminologie', 'Spontane Fachdebatten', 'Wissenschaftliches Schreiben', 'Verhandlungstaktik'],
    quote: '„Verhandeln und überzeugen auf Augenhöhe mit Muttersprachlern.“',
    sampleAudio: 'Hinsichtlich der vorgeschlagenen Optimierung möchte ich auf wirtschaftliche Rahmenbedingungen hinweisen.',
    color: 'from-mint/20 to-emerald-400/20'
  }
];

export function HomePage() {
  const { t, language } = useLanguage();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const phase = CEFR_JOURNEY[selectedIndex];
  const german = language === 'de';
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [expandedFaq, setExpandedFaq] = useState<number | null>(0);

  // Scroll Progress for Hairline Top Indicator
  const heroRef = useRef<HTMLDivElement>(null);
  const journeyRef = useRef<HTMLDivElement>(null);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });

  // Native Speech Synthesis for Authentic German Audio
  const speakGerman = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setIsPlayingAudio(true);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'de-DE';
      utterance.rate = 0.92;
      utterance.pitch = 1.0;

      utterance.onend = () => {
        setIsPlayingAudio(false);
      };
      utterance.onerror = () => {
        setIsPlayingAudio(false);
      };

      window.speechSynthesis.speak(utterance);
    } else {
      // Fallback timer simulation
      setIsPlayingAudio(true);
      setTimeout(() => setIsPlayingAudio(false), 3000);
    }
  };

  const features = [
    {
      icon: Video,
      title: t('home.features.f1.title'),
      desc: t('home.features.f1.desc')
    },
    {
      icon: Layers,
      title: t('home.features.f2.title'),
      desc: t('home.features.f2.desc')
    },
    {
      icon: Mic,
      title: t('home.features.f3.title'),
      desc: t('home.features.f3.desc')
    },
    {
      icon: Award,
      title: t('home.features.f4.title'),
      desc: t('home.features.f4.desc')
    }
  ];

  const faqs = [
    {
      q: t('home.faq.q1'),
      a: t('home.faq.a1')
    },
    {
      q: t('home.faq.q2'),
      a: t('home.faq.a2')
    },
    {
      q: t('home.faq.q3'),
      a: t('home.faq.a3')
    },
    {
      q: t('home.faq.q4'),
      a: t('home.faq.a4')
    }
  ];

  return (
    <div className="relative font-sans selection:bg-mint selection:text-forest-950 overflow-x-hidden">
      {/* ============================================================== */}
      {/* 0. CINEMATIC SCROLL PROGRESSION BAR                            */}
      {/* ============================================================== */}
      <motion.div
        style={{ scaleX: smoothProgress }}
        className="fixed top-0 left-0 right-0 h-1 bg-gradient-to-r from-forest-800 via-mint to-forest-500 origin-left z-50 pointer-events-none shadow-[0_0_12px_rgba(46,206,134,0.6)]"
      />

      {/* ============================================================== */}
      {/* 1. CINEMATIC HERO SECTION WITH 3D INTERACTIVE COCKPIT          */}
      {/* ============================================================== */}
      <section ref={heroRef} className="atlas-cover">
        <div className="atlas-cover-inner">
          <div className="atlas-intro">
            <p className="text-xs font-bold uppercase tracking-widest text-forest-700">{t('home.hero.badge')}</p>
            <h1>{t('home.hero.titlePrefix')} <span>{t('home.hero.titleHighlight')}</span></h1>
            <p className="max-w-xl text-base leading-relaxed text-dark-muted sm:text-lg">{t('home.hero.subtitle')}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/register" className="atlas-primary">{t('home.hero.cta.start')} <ArrowRight size={17} /></Link>
              <Link to="/courses" className="atlas-secondary">{t('home.hero.cta.courses')}</Link>
            </div>
          </div>
          <figure className="academy-postcard">
            <img src="/german-hero.jpg" alt={german ? 'Das Brandenburger Tor in Berlin' : 'The Brandenburg Gate in Berlin'} fetchPriority="high" />
            <figcaption><Compass size={16} aria-hidden="true" /> {german ? 'Brandenburger Tor · Berlin' : 'Brandenburg Gate · Berlin'}</figcaption>
          </figure>
          <dl className="atlas-facts">
            {[
              [t('home.launch.levels'), 'A1–B2'],
              [t('home.launch.locationLabel'), t('home.launch.locationValue')],
              [t('home.launch.hours'), '60–120 h'],
              [t('home.launch.formatLabel'), t('home.launch.formatValue')],
            ].map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
          </dl>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 2. CINEMATIC SCROLL-BASED GERMAN MASTERY TRAJECTORY (A1 -> B2) */}
      {/* ============================================================== */}
      <section ref={journeyRef} className="academy-levels">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-heading text-3xl font-bold tracking-tight text-forest-950 sm:text-5xl">
            {german ? 'Ihr Weg von A1 bis B2' : 'Your path from A1 to B2'}
          </h2>
          <div className="level-layout">
            <div className="level-selector" role="group" aria-label={german ? 'Sprachniveau' : 'Language level'}>
              {CEFR_JOURNEY.map((level, index) => (
                <button key={level.code} type="button" aria-pressed={index === selectedIndex}
                  aria-controls="level-details" onClick={() => { window.speechSynthesis?.cancel(); setIsPlayingAudio(false); setSelectedIndex(index); }}>
                  <span>{level.code}</span>
                  <span>{(german ? ['Einstieg', 'Grundlagen', 'Aufbau', 'Vertiefung'] : ['First steps', 'Foundations', 'Independent use', 'Advanced practice'])[index]}</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              ))}
            </div>
            <article id="level-details" className="level-details" key={phase.code}>
              <p className="text-sm font-semibold text-forest-700">{phase.subtitle}</p>
              <h3 className="mt-2 font-heading text-2xl font-bold text-forest-950">{phase.title}</h3>
              <p className="mt-3 leading-relaxed text-dark-muted">{phase.description}</p>
              <ul className="my-5 grid gap-2 sm:grid-cols-2">
                {phase.skills.map(skill => <li key={skill} className="flex items-start gap-2 text-sm"><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-forest-600" />{skill}</li>)}
              </ul>
              <div className="level-audio">
                <p lang="de" data-no-translate>„{phase.sampleAudio}“</p>
                <button type="button" disabled={isPlayingAudio || !('speechSynthesis' in window)} onClick={() => speakGerman(phase.sampleAudio)}>
                  <Volume2 size={17} />{isPlayingAudio ? (german ? 'Wiedergabe …' : 'Playing…') : (german ? 'Anhören' : 'Listen')}
                </button>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-sm text-dark-muted">{phase.hours}</span>
                <Link className="inline-flex items-center gap-2 font-bold text-forest-800 hover:underline" to={'/courses?level=' + phase.code}>{german ? 'Kurse ansehen' : 'Explore courses'} <ArrowRight size={16}/></Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 3. PLATFORM HIGHLIGHTS (Cinematic 4-Grid with Entrance Physics) */}
      {/* ============================================================== */}
      <section className="bg-canvas py-14 sm:py-20 text-gray-900 relative">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <span className="text-xs font-bold uppercase tracking-widest text-forest-800 bg-forest-50 px-3.5 py-1.5 rounded-full border border-forest-200">
              {t('home.features.badge')}
            </span>
            <h2 className="text-3xl sm:text-4xl font-heading font-semibold text-gray-950 tracking-tight">
              {t('home.features.title')}
            </h2>
            <p className="text-sm text-gray-600">
              {t('home.features.subtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((f, i) => {
              const Icon = f.icon;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: i * 0.1 }}
                  className="rounded-3xl bg-white p-7 border border-gray-200/90 shadow-xs flex flex-col justify-between hover:shadow-card hover:border-forest-400 transition-all group"
                >
                  <div>
                    <div className="w-12 h-12 rounded-2xl bg-forest-50 text-forest-900 group-hover:bg-forest-900 group-hover:text-mint flex items-center justify-center mb-5 border border-forest-100 transition-colors shadow-xs">
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-heading font-bold text-gray-950 mb-2">
                      {f.title}
                    </h3>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      {f.desc}
                    </p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================== */}
      {/* 4. FAQ ACCORDION                                               */}
      {/* ============================================================== */}
      <section className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12 space-y-2">
          <h2 className="text-3xl font-heading font-semibold text-gray-950 tracking-tight">
            {t('home.faq.title')}
          </h2>
          <p className="text-sm text-gray-500">
            {t('home.faq.badge')}
          </p>
        </div>

        <div className="space-y-3">
          {faqs.map((faq, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-white border border-gray-200/90 shadow-xs overflow-hidden transition-all"
            >
              <button
                onClick={() => setExpandedFaq(expandedFaq === idx ? null : idx)}
                className="w-full p-5 text-left flex items-center justify-between gap-4 font-heading font-bold text-sm text-gray-950 hover:text-forest-900"
              >
                <span>{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-gray-400 transition-transform duration-200 shrink-0 ${
                    expandedFaq === idx ? 'rotate-180 text-forest-900' : ''
                  }`}
                />
              </button>
              {expandedFaq === idx && (
                <div className="px-5 pb-5 text-xs text-gray-600 leading-relaxed border-t border-gray-100 pt-3">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================== */}
      {/* 5. CINEMATIC CALL TO ACTION FOOTER BANNER                      */}
      {/* ============================================================== */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="rounded-4xl bg-[#0A1612] text-white p-8 sm:p-14 shadow-card border border-emerald-500/30 flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden"
        >
          {/* Subtle Ambient Radial Flare */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-mint/15 rounded-full blur-3xl pointer-events-none" />

          <div className="space-y-3 max-w-xl text-center md:text-left z-10">
            <span className="text-xs font-bold uppercase tracking-wider text-mint flex items-center justify-center md:justify-start gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-mint" />
              {t('home.cta.badge')}
            </span>
            <h2 className="text-3xl sm:text-4xl font-heading font-semibold tracking-tight text-white leading-tight">
              {t('home.cta.title')}
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100/70">
              {t('home.cta.subtitle')}
            </p>
          </div>

          <div className="z-10 flex flex-col sm:flex-row items-center gap-3 shrink-0">
            <Link to="/contact" className="text-center px-8 py-4 rounded-full bg-mint hover:bg-emerald-400 text-forest-950 font-black text-sm shadow-card transition-all transform hover:scale-105">
                {t('home.cta.btn')}
              </Link>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
