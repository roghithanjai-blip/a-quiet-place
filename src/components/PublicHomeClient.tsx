'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CHIP_PLACEHOLDERS,
  CRISIS_RESOURCES,
  GUIDE_DATA,
  LETTER_RECIPIENTS,
  REFLECT_QUESTIONS,
  REFLECT_QUESTION_GROUPS,
  type LetterRecipient,
} from '@/data/content';
import { downloadCardPng, type ExportFormat } from '@/lib/card-render';
import { timeAgo } from '@/lib/format';
import type { ComfortLetterRecord } from '@/lib/types';
import { RichParagraphs } from './RichParagraphs';

const DRAFT_KEYS = {
  letter: 'aqp_draft_letter',
  letterTo: 'aqp_draft_letter_to',
  comfort: 'aqp_draft_comfort',
  reflect: 'aqp_draft_reflect',
  suggestion: 'aqp_draft_suggestion',
  reflectIntroSeen: 'aqp_reflect_intro_seen',
} as const;

type ReflectDepth = 'any' | 'stays' | 'carry';

function readStorage(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) {
      window.localStorage.setItem(key, value);
    } else {
      window.localStorage.removeItem(key);
    }
  } catch {
    // ignore storage quota/privacy-mode errors
  }
}

function getQuestionsForDepth(depth: ReflectDepth): string[] {
  if (depth === 'any') return REFLECT_QUESTIONS;
  const targetMoods =
    depth === 'stays'
      ? new Set(['Presence & Now', 'Love & Light'])
      : new Set(['Grief & Loss', 'Anger & Distance', 'Fear & Unsaid']);
  return REFLECT_QUESTION_GROUPS.filter((g) => targetMoods.has(g.mood)).flatMap(
    (g) => g.questions
  );
}

function pickRandomQuestion(depth: ReflectDepth, exclude?: string): string {
  const pool = getQuestionsForDepth(depth);
  if (pool.length <= 1) return pool[0] || REFLECT_QUESTIONS[0] || '';
  let candidate = pool[0];
  do {
    candidate = pool[Math.floor(Math.random() * pool.length)];
  } while (candidate === exclude);
  return candidate;
}

interface ExportTarget {
  kind: 'letter' | 'reflect';
  content: string;
  addressedTo?: string;
  question?: string;
  filenamePrefix: string;
}

export function PublicHomeClient({
  initialReflectWrite = false,
  initialComfortLetters = [],
}: {
  initialReflectWrite?: boolean;
  initialComfortLetters?: ComfortLetterRecord[];
}) {
  const navRef = useRef<HTMLElement | null>(null);
  const messagesRef = useRef<HTMLElement | null>(null);
  const fsTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const wfTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const reflectTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Nav state
  const [navShrunk, setNavShrunk] = useState(false);
  const [darkNav, setDarkNav] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Primary letter composer state
  const [currentTo, setCurrentTo] = useState<LetterRecipient>('No one');
  const [fsOpen, setFsOpen] = useState(false);
  const [letterText, setLetterText] = useState('');
  const [letterError, setLetterError] = useState('');
  const [letterConfirmOpen, setLetterConfirmOpen] = useState(false);
  const [letterSubmitting, setLetterSubmitting] = useState(false);
  const [voidDissolving, setVoidDissolving] = useState(false);
  const [letterSuccessOpen, setLetterSuccessOpen] = useState(false);
  const [lastSubmittedLetter, setLastSubmittedLetter] = useState<{
    content: string;
    addressedTo: string;
  } | null>(null);
  const [handoffComfort, setHandoffComfort] =
    useState<ComfortLetterRecord | null>(null);

  // Comfort letters state (preloaded from Server Component)
  const [comfortLetters, setComfortLetters] = useState<ComfortLetterRecord[]>(
    initialComfortLetters
  );
  const [comfortIndex, setComfortIndex] = useState(0);
  const [comfortSlidingOut, setComfortSlidingOut] = useState(false);
  const [comfortHovered, setComfortHovered] = useState(false);
  const [comfortPopupOpen, setComfortPopupOpen] = useState(false);
  const [reachedComfortIds, setReachedComfortIds] = useState<
    Record<number, boolean>
  >({});

  // Write-for-someone state
  const [writeForOpen, setWriteForOpen] = useState(false);
  const [writeForText, setWriteForText] = useState('');
  const [writeForError, setWriteForError] = useState('');
  const [writeForSubmitting, setWriteForSubmitting] = useState(false);
  const [writeForSuccessOpen, setWriteForSuccessOpen] = useState(false);

  // Guide & Crisis modals
  const [activeGuideIdx, setActiveGuideIdx] = useState<number | null>(null);
  const [crisisModalOpen, setCrisisModalOpen] = useState(false);

  // Suggestions
  const [suggestionText, setSuggestionText] = useState('');
  const [suggestionError, setSuggestionError] = useState('');
  const [suggestionSubmitting, setSuggestionSubmitting] = useState(false);
  const [suggestionSuccessOpen, setSuggestionSuccessOpen] = useState(false);

  // Reflect overlay
  const [reflectOpen, setReflectOpen] = useState(initialReflectWrite);
  const [reflectStep, setReflectStep] = useState<'intro' | 'write'>(
    initialReflectWrite ? 'write' : 'intro'
  );
  const [reflectDepth, setReflectDepth] = useState<ReflectDepth>('any');
  const [reflectQuestion, setReflectQuestion] = useState(
    () => REFLECT_QUESTIONS[0] || ''
  );
  const [reflectText, setReflectText] = useState('');
  const [reflectError, setReflectError] = useState('');
  const [reflectSubmitting, setReflectSubmitting] = useState(false);
  const [reflectSuccessOpen, setReflectSuccessOpen] = useState(false);
  const [reflectLastSubmitted, setReflectLastSubmitted] = useState({
    question: '',
    answer: '',
  });

  // 30-second breath pause modal
  const [breathOpen, setBreathOpen] = useState(false);
  const [breathSeconds, setBreathSeconds] = useState(30);

  // Shared PNG export picker (used for both Letters and Reflect)
  const [exportTarget, setExportTarget] = useState<ExportTarget | null>(null);
  const [exportFormat, setExportFormat] = useState<ExportFormat>('square');
  const [exportDownloading, setExportDownloading] = useState(false);

  // Restore saved drafts asynchronously after hydration
  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const savedLetter = readStorage(DRAFT_KEYS.letter);
      const savedTo = readStorage(DRAFT_KEYS.letterTo) as LetterRecipient;
      const savedComfort = readStorage(DRAFT_KEYS.comfort);
      const savedReflect = readStorage(DRAFT_KEYS.reflect);
      const savedSuggestion = readStorage(DRAFT_KEYS.suggestion);

      if (savedLetter) setLetterText(savedLetter);
      if (
        savedTo &&
        (LETTER_RECIPIENTS as readonly string[]).includes(savedTo)
      ) {
        setCurrentTo(savedTo);
      }
      if (savedComfort) setWriteForText(savedComfort);
      if (savedReflect) setReflectText(savedReflect);
      if (savedSuggestion) setSuggestionText(savedSuggestion);
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  // 30-second breath countdown
  useEffect(() => {
    if (!breathOpen) return;
    const timer = setInterval(() => {
      setBreathSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [breathOpen]);

  // Sync scroll-driven navbar
  useEffect(() => {
    const updateNav = () => {
      setNavShrunk(window.scrollY > 80);
      const navEl = navRef.current;
      const msgEl = messagesRef.current;
      if (!navEl || !msgEl) return;
      const rect = msgEl.getBoundingClientRect();
      const navH = navEl.offsetHeight;
      setDarkNav(rect.top <= navH && rect.bottom > navH);
    };

    updateNav();
    window.addEventListener('scroll', updateNav, { passive: true });
    return () => window.removeEventListener('scroll', updateNav);
  }, []);

  // Clean ?reflect=write URL and mark intro seen when arriving from /reflect/read
  useEffect(() => {
    if (!initialReflectWrite) return;
    writeStorage(DRAFT_KEYS.reflectIntroSeen, '1');
    window.history.replaceState({}, '', '/');
    const timer = setTimeout(() => reflectTextareaRef.current?.focus(), 200);
    return () => clearTimeout(timer);
  }, [initialReflectWrite]);

  // Lock body scroll when any fullscreen overlay or modal is open
  const anyOverlayOpen =
    fsOpen ||
    letterConfirmOpen ||
    letterSuccessOpen ||
    comfortPopupOpen ||
    writeForOpen ||
    writeForSuccessOpen ||
    activeGuideIdx !== null ||
    crisisModalOpen ||
    suggestionSuccessOpen ||
    reflectOpen ||
    reflectSuccessOpen ||
    breathOpen ||
    exportTarget !== null;

  useEffect(() => {
    document.body.style.overflow = anyOverlayOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [anyOverlayOpen]);

  // Global Escape handler
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (exportTarget) {
        setExportTarget(null);
        return;
      }
      if (breathOpen) {
        setBreathOpen(false);
        return;
      }
      if (reflectSuccessOpen) {
        setReflectSuccessOpen(false);
        setReflectOpen(false);
        return;
      }
      if (letterConfirmOpen) {
        setLetterConfirmOpen(false);
        return;
      }
      if (letterSuccessOpen) {
        setLetterSuccessOpen(false);
        return;
      }
      if (writeForSuccessOpen) {
        setWriteForSuccessOpen(false);
        return;
      }
      if (suggestionSuccessOpen) {
        setSuggestionSuccessOpen(false);
        return;
      }
      if (crisisModalOpen) {
        setCrisisModalOpen(false);
        return;
      }
      if (activeGuideIdx !== null) {
        setActiveGuideIdx(null);
        return;
      }
      if (comfortPopupOpen) {
        setComfortPopupOpen(false);
        return;
      }
      if (reflectOpen) {
        setReflectOpen(false);
        return;
      }
      if (writeForOpen) {
        setWriteForOpen(false);
        return;
      }
      if (fsOpen && !voidDissolving) {
        setFsOpen(false);
        return;
      }
      if (mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeGuideIdx,
    breathOpen,
    comfortPopupOpen,
    crisisModalOpen,
    exportTarget,
    fsOpen,
    letterConfirmOpen,
    letterSuccessOpen,
    mobileMenuOpen,
    reflectOpen,
    reflectSuccessOpen,
    suggestionSuccessOpen,
    voidDissolving,
    writeForOpen,
    writeForSuccessOpen,
  ]);

  // Close mobile nav drawer on outside click
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest('.mobile-nav-drawer') ||
        target?.closest('.mobile-menu-toggle')
      ) {
        return;
      }
      setMobileMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [mobileMenuOpen]);

  // Rotate comfort preview only when >1 letter and not hovered or open
  useEffect(() => {
    if (comfortLetters.length <= 1 || comfortPopupOpen || comfortHovered) {
      return;
    }
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const intervalId = setInterval(() => {
      setComfortSlidingOut(true);
      timeoutId = setTimeout(() => {
        setComfortIndex((prev) => (prev + 1) % comfortLetters.length);
        setComfortSlidingOut(false);
      }, 450);
    }, 7000);

    return () => {
      clearInterval(intervalId);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [comfortHovered, comfortLetters.length, comfortPopupOpen]);

  const activeComfortLetter = comfortLetters[comfortIndex] ?? null;

  const startBreathPause = () => {
    setBreathSeconds(30);
    setBreathOpen(true);
  };

  const openFullscreenComposer = useCallback((recipient?: LetterRecipient) => {
    if (recipient) {
      setCurrentTo(recipient);
      writeStorage(DRAFT_KEYS.letterTo, recipient);
    }
    setLetterError('');
    setVoidDissolving(false);
    setFsOpen(true);
    setTimeout(() => fsTextareaRef.current?.focus(), 200);
  }, []);

  const handleSelectRecipient = (recipient: LetterRecipient) => {
    setCurrentTo(recipient);
    writeStorage(DRAFT_KEYS.letterTo, recipient);
  };

  const handleOpenConfirmLetter = () => {
    if (!letterText.trim()) {
      setLetterError('Write a few words before releasing your letter.');
      fsTextareaRef.current?.focus();
      return;
    }
    setLetterError('');
    setLetterConfirmOpen(true);
  };

  const pickHandoffComfort = async (): Promise<ComfortLetterRecord | null> => {
    if (comfortLetters.length > 0) {
      return comfortLetters[Math.floor(Math.random() * comfortLetters.length)];
    }
    try {
      const res = await fetch('/api/comfort?action=get');
      if (!res.ok) return null;
      const data = (await res.json()) as { letter?: ComfortLetterRecord | null };
      return data.letter ?? null;
    } catch {
      return null;
    }
  };

  const handleConfirmLetter = async () => {
    setLetterSubmitting(true);
    setLetterError('');
    const submittedContent = letterText.trim();
    const submittedRecipient = currentTo;
    const isVoidSubmission = submittedRecipient === 'The void';

    try {
      const endpoint = isVoidSubmission
        ? '/api/letters?action=submit-void'
        : '/api/letters?action=submit';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: submittedContent,
          addressed_to: submittedRecipient,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setLetterConfirmOpen(false);
        setLetterError(
          errData.error || 'Something went wrong. Please try again.'
        );
        return;
      }

      const [comfortNote] = await Promise.all([pickHandoffComfort()]);
      setHandoffComfort(comfortNote);
      setLastSubmittedLetter({
        content: submittedContent,
        addressedTo: submittedRecipient,
      });
      setLetterConfirmOpen(false);
      writeStorage(DRAFT_KEYS.letter, '');
      writeStorage(DRAFT_KEYS.letterTo, '');

      const finishReset = () => {
        setVoidDissolving(false);
        setLetterText('');
        setCurrentTo('No one');
        setFsOpen(false);
        setTimeout(() => setLetterSuccessOpen(true), 220);
      };

      if (isVoidSubmission) {
        // Gentle visual dissolve for Void Mode before showing confirmation
        setVoidDissolving(true);
        setTimeout(finishReset, 1750);
      } else {
        finishReset();
      }
    } catch {
      setLetterConfirmOpen(false);
      setLetterError('Network error. Your draft is still here—please try again.');
    } finally {
      setLetterSubmitting(false);
    }
  };

  const handleNextComfortLetter = async () => {
    if (comfortLetters.length > 1) {
      setComfortIndex((prev) => (prev + 1) % comfortLetters.length);
      return;
    }
    try {
      const res = await fetch('/api/comfort?action=get');
      if (!res.ok) return;
      const data = (await res.json()) as { letter?: ComfortLetterRecord | null };
      if (data.letter) {
        setComfortLetters([data.letter]);
        setComfortIndex(0);
      }
    } catch {
      // keep existing popup content
    }
  };

  const handleSubmitWriteFor = async () => {
    const trimmed = writeForText.trim();
    if (trimmed.length < 3) {
      setWriteForError('Please write at least 3 characters.');
      wfTextareaRef.current?.focus();
      return;
    }
    setWriteForSubmitting(true);
    setWriteForError('');
    try {
      const res = await fetch('/api/comfort?action=submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setWriteForError(
          errData.error || 'Something went wrong. Please try again.'
        );
        return;
      }
      setWriteForText('');
      writeStorage(DRAFT_KEYS.comfort, '');
      setWriteForOpen(false);
      setWriteForSuccessOpen(true);
    } catch {
      setWriteForError(
        'Network error. Your draft is still here—please try again.'
      );
    } finally {
      setWriteForSubmitting(false);
    }
  };

  const handleSubmitSuggestion = async () => {
    const trimmed = suggestionText.trim();
    if (trimmed.length < 3) {
      setSuggestionError('Please write at least 3 characters.');
      return;
    }
    setSuggestionSubmitting(true);
    setSuggestionError('');
    try {
      const res = await fetch('/api/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: trimmed }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setSuggestionError(
          errData.error || 'Something went wrong. Please try again.'
        );
        return;
      }
      setSuggestionText('');
      writeStorage(DRAFT_KEYS.suggestion, '');
      setSuggestionSuccessOpen(true);
    } catch {
      setSuggestionError('Network error. Please try again.');
    } finally {
      setSuggestionSubmitting(false);
    }
  };

  const handleOpenReflect = () => {
    const seenIntro = readStorage(DRAFT_KEYS.reflectIntroSeen) === '1';
    setReflectQuestion((prev) => prev || pickRandomQuestion(reflectDepth));
    setReflectStep(seenIntro ? 'write' : 'intro');
    setReflectError('');
    setReflectOpen(true);
    if (seenIntro) {
      setTimeout(() => reflectTextareaRef.current?.focus(), 200);
    }
  };

  const handleBeginReflect = () => {
    writeStorage(DRAFT_KEYS.reflectIntroSeen, '1');
    setReflectQuestion((prev) => prev || pickRandomQuestion(reflectDepth));
    setReflectStep('write');
    setReflectError('');
    setTimeout(() => reflectTextareaRef.current?.focus(), 200);
  };

  const handleSelectReflectDepth = (depth: ReflectDepth) => {
    setReflectDepth(depth);
    setReflectQuestion((prev) => pickRandomQuestion(depth, prev));
  };

  const handleSubmitReflection = async () => {
    const trimmed = reflectText.trim();
    if (trimmed.length < 10) {
      setReflectError('Please write at least 10 characters before releasing.');
      reflectTextareaRef.current?.focus();
      return;
    }

    setReflectSubmitting(true);
    setReflectError('');
    try {
      const res = await fetch('/api/reflections?action=submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: reflectQuestion,
          content: trimmed,
        }),
      });

      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        setReflectError(
          errData.error ||
            'Could not save your reflection right now. Your text is still safe here—please try again.'
        );
        return;
      }

      setReflectLastSubmitted({ question: reflectQuestion, answer: trimmed });
      setReflectText('');
      writeStorage(DRAFT_KEYS.reflect, '');
      setReflectQuestion((prev) => pickRandomQuestion(reflectDepth, prev));
      setReflectSuccessOpen(true);
    } catch {
      setReflectError(
        'Network error. Your reflection was not cleared—please try again.'
      );
    } finally {
      setReflectSubmitting(false);
    }
  };

  const handleConfirmExportDownload = async () => {
    if (!exportTarget) return;
    setExportDownloading(true);
    try {
      await downloadCardPng(
        {
          kind: exportTarget.kind,
          content: exportTarget.content,
          addressedTo: exportTarget.addressedTo,
          question: exportTarget.question,
        },
        exportFormat,
        exportTarget.filenamePrefix
      );
      setExportTarget(null);
    } catch {
      setExportTarget(null);
    } finally {
      setExportDownloading(false);
    }
  };

  const isVoidMode = currentTo === 'The void';
  const activeGuide =
    activeGuideIdx !== null ? GUIDE_DATA[activeGuideIdx] : null;
  const activeComfortReached = activeComfortLetter
    ? Boolean(reachedComfortIds[activeComfortLetter.id])
    : false;
  const handoffReached = handoffComfort
    ? Boolean(reachedComfortIds[handoffComfort.id])
    : false;

  // Alternate 4s inhale / 4s exhale cue during the 30-second pause
  const breathElapsed = 30 - breathSeconds;
  const breathCue =
    breathSeconds === 0
      ? 'Whenever you are ready.'
      : Math.floor(breathElapsed / 4) % 2 === 0
        ? 'Breathe in slowly…'
        : 'And let it go…';

  return (
    <div className="aqp-public with-top-nav">
      {/* NAV */}
      <nav
        id="mainNav"
        ref={navRef}
        className={`aqp-nav ${navShrunk ? 'nav-shrunk' : ''} ${
          darkNav ? 'dark-nav' : ''
        }`}
      >
        <a
          href="#"
          style={{ display: 'flex', alignItems: 'center' }}
          onClick={() => setMobileMenuOpen(false)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/a_quiet_place_logoo.png"
            alt="a quiet place"
            className="nav-logo-img"
          />
        </a>
        <ul>
          <li>
            <a href="#write">Write a Letter</a>
          </li>
          <li>
            <a href="#messages">Messages</a>
          </li>
          <li>
            <a href="#guide">How to Help</a>
          </li>
          <li>
            <button
              type="button"
              className="nav-btn-link reflect-nav-link"
              onClick={handleOpenReflect}
            >
              Reflect
            </button>
          </li>
        </ul>
        <button
          type="button"
          className="mobile-menu-toggle"
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle navigation menu"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
        >
          {mobileMenuOpen ? 'Close' : 'Menu'}
        </button>
      </nav>

      <div
        className={`mobile-nav-drawer ${mobileMenuOpen ? 'open' : ''} ${
          darkNav ? 'dark-nav' : ''
        }`}
      >
        <a href="#write" onClick={() => setMobileMenuOpen(false)}>
          Write a Letter
        </a>
        <a href="#messages" onClick={() => setMobileMenuOpen(false)}>
          Messages
        </a>
        <a href="#guide" onClick={() => setMobileMenuOpen(false)}>
          How to Help
        </a>
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            handleOpenReflect();
          }}
        >
          Reflect
        </button>
      </div>

      {/* HERO */}
      <section className="hero aqp-section">
        <div className="hero-bg" />
        <div className="hero-ornament" />
        <span className="eyebrow">
          A quiet place for everything that has no other place to go.
        </span>
        <h1>
          You don&apos;t have
          <br />
          to carry it
          <br />
          <em>silently.</em>
        </h1>
        <p className="hero-sub">
          A place to put down what you&apos;ve been holding. No judgment, no
          performance, no burden on anyone. Just space — for whatever you need
          to say.
        </p>
        <div className="hero-actions">
          <div className="hero-actions-primary">
            <a href="#write" className="btn-primary">
              Write a letter
            </a>
            <Link href="/letters" className="hero-text-link">
              Read what others have left behind →
            </Link>
          </div>
          <div className="hero-reflect-wrap">
            <p className="hero-reflect-lead">
              Or sit with a question for a while —
            </p>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleOpenReflect}
            >
              Reflect
            </button>
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section className="about aqp-section" id="about">
        <span className="section-label">What this place is</span>
        <h2 className="section-title">
          Not a fix.
          <br />
          Not a community.
          <br />
          <em>Just space.</em>
        </h2>
        <div className="divider" />
        <div className="about-grid">
          <div className="about-text">
            <p>
              Some things don&apos;t follow a timeline. They don&apos;t behave
              the way the world expects. And after a while, people stop
              expressing them — not because the pain has passed, but because
              they&apos;re afraid of becoming a burden.
            </p>
            <p>
              This is a place where that stops being a concern. Write what you
              carry. Say what you&apos;ve been holding back. Nothing here is
              measured by views, likes, or whether anyone replied.
            </p>
            <p>The act of expression is the point.</p>
          </div>
          <div className="about-principles">
            <div className="principle">
              <div className="principle-num">01</div>
              <h3>Anonymous by design</h3>
              <p>
                No account required. No names attached. Your words exist here
                without being traced back to you.
              </p>
            </div>
            <div className="principle">
              <div className="principle-num">02</div>
              <h3>No metrics</h3>
              <p>
                No likes, views, or reply counts. Nothing here is measured.
                Expression is never turned into performance.
              </p>
            </div>
            <div className="principle">
              <div className="principle-num">03</div>
              <h3>No direct interaction</h3>
              <p>
                There&apos;s no messaging, no replies between users. This
                protects everyone from unhealthy dependency or pressure.
              </p>
            </div>
            <div className="principle">
              <div className="principle-num">04</div>
              <h3>Safety moderated</h3>
              <p>
                Every submission is reviewed before appearing. Content that
                signals a crisis is never published — instead, crisis resources
                are provided.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* WRITE */}
      <section className="aqp-section" id="write">
        <span className="section-label">Letters</span>
        <h2 className="section-title">
          Write what
          <br />
          you&apos;ve been
          <br />
          <em>holding.</em>
        </h2>
        <div className="divider" />
        <div className="write-container">
          <div className="write-info">
            <p>
              Write a letter to whoever — or whatever — you need to write to.
              Someone you&apos;ve lost. Yourself. The silence. The version of
              the world that still had them in it.
            </p>
            <p>
              Your letter will be anonymous. It won&apos;t receive replies. It
              will simply exist here, quietly.
            </p>
            <p className="archive-note">
              Letters to the void are kept private for safety review and are
              never displayed publicly.
            </p>
            <div className="no-pressure">
              <p>
                &ldquo;If you visit, write something you&apos;ve been carrying
                for months, close the page, and feel even slightly lighter —
                this place has done its job.&rdquo;
              </p>
            </div>
            <p className="write-public-nudge">
              Your words might be exactly what a stranger needs to find tonight.
            </p>
          </div>

          <div
            className="letter-composer"
            role="button"
            tabIndex={0}
            aria-label="Open fullscreen letter writing space"
            onClick={() => openFullscreenComposer()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openFullscreenComposer();
              }
            }}
          >
            <div className="composer-label">A letter to —</div>
            <div className="to-options">
              {LETTER_RECIPIENTS.map((label) => (
                <button
                  key={label}
                  type="button"
                  className={`to-chip ${
                    label === 'The void' ? 'void-chip' : ''
                  } ${currentTo === label ? 'active' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    openFullscreenComposer(label);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="composer-invite">
              {letterText.trim()
                ? `${letterText.trim().slice(0, 110)}${
                    letterText.trim().length > 110 ? '…' : ''
                  }`
                : "Begin whenever you're ready…"}
            </div>
            <div className="composer-footer">
              <span className="composer-footer-hint">
                {letterText.trim()
                  ? 'Draft saved on this device · click to continue'
                  : 'Click to open writing space'}
              </span>
              <span className="anon-note">Completely anonymous</span>
            </div>
          </div>
        </div>
      </section>

      {/* MESSAGES */}
      <section
        className="messages-section aqp-section"
        id="messages"
        ref={messagesRef}
      >
        <span className="section-label">Words of comfort</span>
        <h2 className="section-title">
          You are not
          <br />
          as alone as
          <br />
          <em>it feels.</em>
        </h2>
        <div className="divider" />
        <p className="messages-top-desc">
          &ldquo;Somewhere in this quiet, others have sat where you&apos;re
          sitting now. They have felt the same weight, the same silence, the
          same ache of not knowing how to carry it. You are not as alone in this
          as it feels.&rdquo;
        </p>

        <button
          type="button"
          className="comfort-preview-box"
          onClick={() => {
            if (activeComfortLetter) setComfortPopupOpen(true);
          }}
          onMouseEnter={() => setComfortHovered(true)}
          onMouseLeave={() => setComfortHovered(false)}
          aria-label="Read comfort letter in full"
        >
          <div className="comfort-preview-track">
            <div
              className={`comfort-preview-slide ${
                comfortSlidingOut ? 'sliding-out' : 'visible'
              }`}
            >
              {activeComfortLetter ? (
                <RichParagraphs text={activeComfortLetter.content} />
              ) : (
                <p className="comfort-preview-loading">
                  Be the first to leave a letter behind.
                </p>
              )}
            </div>
          </div>
          <div className="comfort-preview-fade" />
          <div className="comfort-preview-hint">Click to read in full</div>
        </button>

        <div className="write-for-section">
          <p className="write-for-desc">
            &ldquo;Some of you carry something heavy. Some of you carry the
            memory of it. And some of you are simply here because you care —
            because somewhere in you, you know that a stranger is hurting and
            that your words might reach them. Whatever brought you here, leave
            something behind.
            <br />
            <br />
            From one of us, to one of us — it matters more than you know.&rdquo;
          </p>
          <button
            type="button"
            className="write-for-btn"
            onClick={() => {
              setWriteForError('');
              setWriteForOpen(true);
              setTimeout(() => wfTextareaRef.current?.focus(), 200);
            }}
          >
            Write for someone
          </button>
        </div>
      </section>

      {/* GUIDE */}
      <section className="guide-section aqp-section" id="guide">
        <span className="section-label">For those beside them</span>
        <h2 className="section-title">
          How to be
          <br />
          present for
          <br />
          <em>someone who is hurting.</em>
        </h2>
        <p className="section-desc">
          We know how it feels to sit beside someone you love, watching them
          carry something you cannot lift for them. You don&apos;t need to fix
          it. These are small ways to simply be there.
        </p>
        <div className="divider" />
        <div className="guide-grid">
          {GUIDE_DATA.map((item, idx) => (
            <button
              key={item.icon}
              type="button"
              className="guide-card"
              onClick={() => setActiveGuideIdx(idx)}
            >
              <span className="guide-icon">{item.icon}</span>
              <h3>{item.title}</h3>
              <p>{item.summary}</p>
              <div className="read-more">Read more →</div>
            </button>
          ))}
        </div>
      </section>

      {/* SAFETY */}
      <div className="safety-bar">
        <div className="safety-dot" />
        <p>
          All submissions are reviewed before publication. If content signals a
          mental health crisis, it won&apos;t be posted — instead, you&apos;ll
          be directed to the right support.
          <button
            type="button"
            className="safety-link-btn"
            onClick={() => setCrisisModalOpen(true)}
          >
            View crisis support resources
          </button>
        </p>
      </div>

      {/* SUGGESTIONS */}
      <div className="suggestions-section">
        <div className="suggestions-inner">
          <span className="suggestions-label">Tell us something</span>
          <p className="suggestions-desc">
            &ldquo;This place is still finding its shape. If something helped
            you, or something was missing, or you simply have a thought you
            want to leave behind — we&apos;re listening. You don&apos;t need to
            explain yourself. Just say what&apos;s true.&rdquo;
          </p>
          <textarea
            className="suggestions-textarea"
            placeholder="Say whatever is on your mind…"
            maxLength={1000}
            value={suggestionText}
            onChange={(e) => {
              const v = e.target.value;
              setSuggestionText(v);
              writeStorage(DRAFT_KEYS.suggestion, v);
              if (suggestionError) setSuggestionError('');
            }}
          />
          {suggestionError ? (
            <p className="inline-feedback">{suggestionError}</p>
          ) : null}
          <div className="suggestions-footer">
            <span className="suggestions-hint">
              Anonymous. No follow-up. Just listened to.
              {suggestionText ? (
                <>
                  {' '}
                  ·{' '}
                  <button
                    type="button"
                    className="clear-draft-btn"
                    onClick={() => {
                      setSuggestionText('');
                      writeStorage(DRAFT_KEYS.suggestion, '');
                    }}
                  >
                    Clear draft
                  </button>
                </>
              ) : null}
            </span>
            <button
              type="button"
              className="btn-primary"
              disabled={suggestionSubmitting}
              onClick={() => void handleSubmitSuggestion()}
            >
              {suggestionSubmitting ? 'Sending…' : 'Leave a word'}
            </button>
          </div>
        </div>
      </div>

      {/* FOOTER */}
      <footer className="aqp-footer">
        <div className="footer-logo">a quiet place</div>
        <p>
          A quiet place for everything that has no other place to go.
          <br />
          No accounts. No metrics. No burden.
          <br />
          <span style={{ opacity: 0.72, fontSize: '0.82rem' }}>
            Not a therapy service. Not a crisis line.
          </span>
        </p>
      </footer>

      {/* FULLSCREEN LETTER COMPOSER */}
      <div
        className={`fullscreen-overlay ${fsOpen ? 'active' : ''} ${
          isVoidMode ? 'void-mode' : ''
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Write a letter"
      >
        <button
          type="button"
          className="fullscreen-back"
          disabled={voidDissolving}
          onClick={() => setFsOpen(false)}
        >
          ← back
        </button>
        <div className="fullscreen-inner">
          <div className="fullscreen-label">A letter to —</div>
          <div className="fullscreen-chips">
            {LETTER_RECIPIENTS.map((label) => (
              <button
                key={label}
                type="button"
                disabled={voidDissolving}
                className={`to-chip ${label === 'The void' ? 'void-chip' : ''} ${
                  currentTo === label ? 'active' : ''
                }`}
                onClick={() => handleSelectRecipient(label)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="fullscreen-visibility-note">
            Letters are read anonymously by others. Choose The void if you want
            yours kept private and never published.
          </p>
          <textarea
            ref={fsTextareaRef}
            readOnly={voidDissolving}
            className={`fullscreen-textarea ${isVoidMode ? 'void-mode' : ''} ${
              voidDissolving ? 'void-dissolving' : ''
            }`}
            placeholder={
              CHIP_PLACEHOLDERS[currentTo] ||
              "Begin wherever you are. There's no wrong way to start."
            }
            maxLength={3000}
            value={letterText}
            onChange={(e) => {
              const v = e.target.value;
              setLetterText(v);
              writeStorage(DRAFT_KEYS.letter, v);
              if (letterError) setLetterError('');
            }}
          />
          <div className={`void-note ${isVoidMode ? 'visible' : ''}`}>
            {voidDissolving
              ? 'Releasing into the quiet…'
              : 'This stays private and will never be published — kept only for safety review.'}
          </div>
          {letterError ? (
            <p className={`inline-feedback ${isVoidMode ? 'dark' : ''}`}>
              {letterError}
            </p>
          ) : null}
          <div className="fullscreen-footer">
            <span className="char-count">
              {letterText.length} / 3000
              {letterText && !voidDissolving ? (
                <>
                  {' '}
                  ·{' '}
                  <button
                    type="button"
                    className="clear-draft-btn"
                    onClick={() => {
                      setLetterText('');
                      writeStorage(DRAFT_KEYS.letter, '');
                    }}
                  >
                    Clear draft
                  </button>
                </>
              ) : null}
            </span>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <span className="anon-note">Completely anonymous</span>
              <button
                type="button"
                className="btn-primary"
                disabled={voidDissolving}
                onClick={handleOpenConfirmLetter}
              >
                {voidDissolving ? 'Releasing…' : 'Release this letter'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* COMFORT LETTER POPUP */}
      <div
        className={`letter-popup-overlay ${comfortPopupOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Comfort letter"
        onClick={(e) => {
          if (e.target === e.currentTarget) setComfortPopupOpen(false);
        }}
      >
        <div className="letter-popup">
          <button
            type="button"
            className="letter-popup-close"
            aria-label="Close"
            onClick={() => setComfortPopupOpen(false)}
          >
            ✕
          </button>
          <span className="letter-popup-from">From someone who cares —</span>
          <div className="letter-popup-body">
            {activeComfortLetter ? (
              <>
                <RichParagraphs text={activeComfortLetter.content} />
                <div className="letter-meta-row">
                  <button
                    type="button"
                    className={`reached-btn ${
                      activeComfortReached ? 'noted' : ''
                    }`}
                    onClick={() =>
                      setReachedComfortIds((prev) => ({
                        ...prev,
                        [activeComfortLetter.id]: true,
                      }))
                    }
                  >
                    {activeComfortReached ? 'Quietly noted' : 'This reached me'}
                  </button>
                  {activeComfortLetter.created_at ? (
                    <span className="letter-popup-timestamp" style={{ marginTop: 0 }}>
                      {timeAgo(activeComfortLetter.created_at)}
                    </span>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
          <div className="letter-popup-nav">
            <button
              type="button"
              className="letter-popup-nav-btn"
              onClick={() => setComfortPopupOpen(false)}
            >
              ← Go back
            </button>
            <span className="letter-popup-sep">·</span>
            <button
              type="button"
              className="letter-popup-nav-btn"
              onClick={() => void handleNextComfortLetter()}
            >
              Next →
            </button>
          </div>
        </div>
      </div>

      {/* WRITE FOR SOMEONE FULLSCREEN */}
      <div
        className={`write-for-overlay ${writeForOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Write for someone"
      >
        <button
          type="button"
          className="fullscreen-back"
          style={{ color: 'rgba(196,168,130,0.8)' }}
          onClick={() => setWriteForOpen(false)}
        >
          ← back
        </button>
        <div className="write-for-inner">
          <div className="write-for-label">
            A letter for someone who needs it —
          </div>
          <textarea
            ref={wfTextareaRef}
            className="write-for-textarea"
            placeholder="Write whatever you wish someone had said to you. Or whatever you believe a stranger needs to hear tonight."
            maxLength={3000}
            value={writeForText}
            onChange={(e) => {
              const v = e.target.value;
              setWriteForText(v);
              writeStorage(DRAFT_KEYS.comfort, v);
              if (writeForError) setWriteForError('');
            }}
          />
          {writeForError ? (
            <p className="inline-feedback dark">{writeForError}</p>
          ) : null}
          <div className="write-for-footer">
            <span className="wf-char-count">
              {writeForText.length} / 3000
              {writeForText ? (
                <>
                  {' '}
                  ·{' '}
                  <button
                    type="button"
                    className="clear-draft-btn"
                    onClick={() => {
                      setWriteForText('');
                      writeStorage(DRAFT_KEYS.comfort, '');
                    }}
                  >
                    Clear draft
                  </button>
                </>
              ) : null}
            </span>
            <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <span className="wf-anon">Completely anonymous</span>
              <button
                type="button"
                className="btn-light-outline"
                disabled={writeForSubmitting}
                onClick={() => void handleSubmitWriteFor()}
              >
                {writeForSubmitting ? 'Leaving…' : 'Leave this here'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* GUIDE MODAL */}
      <div
        className={`guide-modal-overlay ${activeGuide ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={activeGuide?.title || 'Guide'}
        onClick={(e) => {
          if (e.target === e.currentTarget) setActiveGuideIdx(null);
        }}
      >
        {activeGuide ? (
          <div className="guide-modal">
            <button
              type="button"
              className="guide-modal-close"
              aria-label="Close"
              onClick={() => setActiveGuideIdx(null)}
            >
              ✕
            </button>
            <span className="guide-modal-icon">{activeGuide.icon}</span>
            <h2>{activeGuide.title}</h2>
            <div className="guide-modal-body">
              {activeGuide.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
              <div className="say-instead">
                <span className="label">{activeGuide.sayInsteadLabel}</span>
                <p>{activeGuide.sayInsteadQuote}</p>
              </div>
              <p>{activeGuide.closing}</p>
            </div>
          </div>
        ) : null}
      </div>

      {/* CRISIS RESOURCES MODAL */}
      <div
        className={`overlay ${crisisModalOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Crisis support resources"
        onClick={(e) => {
          if (e.target === e.currentTarget) setCrisisModalOpen(false);
        }}
      >
        <div className="modal">
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={() => setCrisisModalOpen(false)}
          >
            ✕
          </button>
          <h2>If you need someone right now</h2>
          <p className="sub">
            A Quiet Place is not a crisis service. If things feel too heavy to
            carry alone, free and confidential support is available 24/7:
          </p>
          <div className="crisis-list">
            {CRISIS_RESOURCES.map((item) => (
              <div key={item.service} className="crisis-item">
                <div className="crisis-region">{item.region}</div>
                <div className="crisis-service">{item.service}</div>
                <div className="crisis-detail">{item.detail}</div>
                <a href={item.href} target="_blank" rel="noopener noreferrer">
                  Visit resource →
                </a>
              </div>
            ))}
          </div>
          <div style={{ marginTop: '28px', textAlign: 'right' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setCrisisModalOpen(false)}
            >
              Close
            </button>
          </div>
        </div>
      </div>

      {/* LETTER CONFIRM MODAL */}
      <div
        className={`overlay ${letterConfirmOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Confirm letter submission"
        onClick={(e) => {
          if (e.target === e.currentTarget) setLetterConfirmOpen(false);
        }}
      >
        <div className="modal">
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={() => setLetterConfirmOpen(false)}
          >
            ✕
          </button>
          <h2>Before you release this</h2>
          <p className="sub">
            {isVoidMode
              ? 'Your letter is anonymous, will stay private for safety review, and will never be displayed publicly.'
              : 'Your letter is anonymous and will not receive replies. It will be quietly reviewed before appearing.'}
          </p>
          <textarea
            readOnly
            aria-label="Letter preview"
            value={
              letterText.trim().slice(0, 300) +
              (letterText.trim().length > 300 ? '…' : '')
            }
          />
          <div className="modal-footer">
            <button
              type="button"
              className="btn-primary"
              disabled={letterSubmitting}
              onClick={() => void handleConfirmLetter()}
            >
              {letterSubmitting ? 'Releasing…' : 'Release this letter'}
            </button>
            <button
              type="button"
              className="btn-ghost-modal"
              onClick={() => setLetterConfirmOpen(false)}
            >
              Go back
            </button>
          </div>
        </div>
      </div>

      {/* LETTER SUCCESS MODAL (with Comfort Handoff, PNG Export & 30s Breath Pause) */}
      <div
        className={`overlay ${letterSuccessOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Letter released"
        onClick={(e) => {
          if (e.target === e.currentTarget) setLetterSuccessOpen(false);
        }}
      >
        <div className="modal" style={{ textAlign: 'center' }}>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={() => setLetterSuccessOpen(false)}
          >
            ✕
          </button>
          <div className="success-state">
            <span className="icon">~</span>
            <h3>Your letter has been released.</h3>
            <p>
              It exists now, quietly, outside of you. You don&apos;t have to
              carry it alone anymore. We hope you feel, even slightly, lighter.
            </p>
          </div>

          {handoffComfort ? (
            <div className="comfort-handoff">
              <span className="comfort-handoff-label">
                Before you go — someone left this for whoever needed it tonight
              </span>
              <div className="comfort-handoff-body">
                <RichParagraphs text={handoffComfort.content} />
              </div>
              <div style={{ marginTop: '12px' }}>
                <button
                  type="button"
                  className={`reached-btn ${handoffReached ? 'noted' : ''}`}
                  onClick={() =>
                    setReachedComfortIds((prev) => ({
                      ...prev,
                      [handoffComfort.id]: true,
                    }))
                  }
                >
                  {handoffReached ? 'Quietly noted' : 'This reached me'}
                </button>
              </div>
            </div>
          ) : null}

          <div
            style={{
              marginTop: '28px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              alignItems: 'center',
            }}
          >
            <button
              type="button"
              className="btn-primary"
              style={{ width: '100%', maxWidth: '280px' }}
              onClick={() => setLetterSuccessOpen(false)}
            >
              Return to the quiet
            </button>
            <div className="modal-quiet-links">
              <button
                type="button"
                className="modal-quiet-link"
                onClick={() => {
                  setLetterSuccessOpen(false);
                  startBreathPause();
                }}
              >
                Take a 30s breath
              </button>
              {lastSubmittedLetter ? (
                <>
                  <span style={{ color: 'var(--faint)' }}>·</span>
                  <button
                    type="button"
                    className="modal-quiet-link"
                    onClick={() => {
                      setExportFormat('square');
                      setExportTarget({
                        kind: 'letter',
                        content: lastSubmittedLetter.content,
                        addressedTo: lastSubmittedLetter.addressedTo,
                        filenamePrefix:
                          lastSubmittedLetter.addressedTo
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, '-')
                            .replace(/^-|-$/g, '') || 'aqp-letter',
                      });
                    }}
                  >
                    Save as image
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* WRITE-FOR SUCCESS MODAL */}
      <div
        className={`overlay ${writeForSuccessOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Comfort letter saved"
        onClick={(e) => {
          if (e.target === e.currentTarget) setWriteForSuccessOpen(false);
        }}
      >
        <div className="modal" style={{ textAlign: 'center' }}>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={() => setWriteForSuccessOpen(false)}
          >
            ✕
          </button>
          <div className="success-state">
            <span className="icon">∿</span>
            <h3>Your letter is waiting.</h3>
            <p>
              Somewhere, a stranger will find it exactly when they need it.
              Thank you for leaving something kind behind.
            </p>
          </div>
          <div style={{ marginTop: '36px' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setWriteForSuccessOpen(false)}
            >
              Return
            </button>
          </div>
        </div>
      </div>

      {/* SUGGESTION SUCCESS MODAL */}
      <div
        className={`overlay ${suggestionSuccessOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Suggestion received"
        onClick={(e) => {
          if (e.target === e.currentTarget) setSuggestionSuccessOpen(false);
        }}
      >
        <div className="modal" style={{ textAlign: 'center' }}>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={() => setSuggestionSuccessOpen(false)}
          >
            ✕
          </button>
          <div className="success-state">
            <span className="icon">—</span>
            <h3>We heard you.</h3>
            <p>Thank you for helping this place become what it needs to be.</p>
          </div>
          <div style={{ marginTop: '36px' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setSuggestionSuccessOpen(false)}
            >
              Return
            </button>
          </div>
        </div>
      </div>

      {/* REFLECT OVERLAY */}
      <div
        className={`reflect-overlay ${reflectOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Reflect"
      >
        <button
          type="button"
          className="reflect-back"
          onClick={() => setReflectOpen(false)}
        >
          ← back
        </button>
        <div className="reflect-inner">
          <div
            className={`reflect-intro ${
              reflectStep === 'intro' ? 'visible' : ''
            }`}
          >
            <div className="reflect-intro-left">
              <span className="reflect-intro-eyebrow">Reflect</span>
              <h2 className="reflect-intro-title">
                You might surprise yourself
                <br />
                with what you <em>already know.</em>
              </h2>
            </div>
            <div className="reflect-intro-right">
              <div className="reflect-intro-body">
                <p>
                  Most of us move through our days without ever stopping to
                  truly listen to ourselves. We know how we feel about things in
                  theory — but rarely do we sit with the actual question long
                  enough to find out what we honestly think.
                </p>
                <p>
                  Reflect is a quiet space for that. You&apos;ll be given one
                  question — not to answer correctly, but to answer honestly.
                  There&apos;s no audience. No right answer. No judgment. Just
                  you, the question, and whatever surfaces when you let
                  yourself be still with it for a moment.
                </p>
                <p>People are often surprised by what they find when they do.</p>
              </div>
              <div className="reflect-divider" />
              <button
                type="button"
                className="reflect-begin-btn"
                onClick={handleBeginReflect}
              >
                Begin
              </button>
            </div>
          </div>

          <div
            className={`reflect-write ${
              reflectStep === 'write' ? 'active' : ''
            }`}
          >
            <div
              className="reflect-mood-row"
              role="group"
              aria-label="Optional prompt depth"
            >
              {(
                [
                  { id: 'any', label: 'Wherever you are' },
                  { id: 'stays', label: 'What stays' },
                  { id: 'carry', label: 'What you carry' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`reflect-mood-chip ${
                    reflectDepth === opt.id ? 'active' : ''
                  }`}
                  onClick={() => handleSelectReflectDepth(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="reflect-question-wrap">
              <div>
                <div className="reflect-question-label">Your question —</div>
                <div className="reflect-question-text">{reflectQuestion}</div>
              </div>
              <button
                type="button"
                className="reflect-refresh-btn"
                title="Try a different question"
                aria-label="Try a different question"
                onClick={() =>
                  setReflectQuestion((prev) =>
                    pickRandomQuestion(reflectDepth, prev)
                  )
                }
              >
                ↻
              </button>
            </div>
            <textarea
              ref={reflectTextareaRef}
              className="reflect-textarea"
              placeholder="Take a breath. Start wherever you are. There's no wrong way to answer this."
              maxLength={3000}
              value={reflectText}
              onChange={(e) => {
                const v = e.target.value;
                setReflectText(v);
                writeStorage(DRAFT_KEYS.reflect, v);
                if (reflectError) setReflectError('');
              }}
            />
            {reflectError ? (
              <p className="inline-feedback">{reflectError}</p>
            ) : null}
            <div className="reflect-write-footer">
              <span className="reflect-char-count">
                {reflectText.length} / 3000
                {reflectText ? (
                  <>
                    {' '}
                    ·{' '}
                    <button
                      type="button"
                      className="clear-draft-btn"
                      onClick={() => {
                        setReflectText('');
                        writeStorage(DRAFT_KEYS.reflect, '');
                      }}
                    >
                      Clear draft
                    </button>
                  </>
                ) : null}
              </span>
              <div className="reflect-footer-right">
                <Link
                  href="/reflect/read"
                  className="reflect-read-link"
                  onClick={() => setReflectOpen(false)}
                >
                  Read others&apos; reflections
                </Link>
                <button
                  type="button"
                  className="reflect-submit-btn"
                  disabled={reflectSubmitting}
                  onClick={() => void handleSubmitReflection()}
                >
                  {reflectSubmitting ? 'Releasing…' : 'Release this'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* REFLECT SUCCESS MODAL */}
      <div
        className={`reflect-success-overlay ${
          reflectSuccessOpen ? 'active' : ''
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Reflection received"
      >
        <div className="reflect-success-modal">
          <span className="reflect-success-icon">∼</span>
          <div className="reflect-success-title">It&apos;s been received.</div>
          <p className="reflect-success-body">
            Your reflection exists now — quietly, anonymously. It will be read
            before it appears here. We hope something settled, even a little, in
            the writing of it.
          </p>
          <div className="reflect-success-actions">
            <button
              type="button"
              className="reflect-return-btn"
              onClick={() => {
                setReflectSuccessOpen(false);
                setReflectOpen(false);
              }}
            >
              Return to the quiet
            </button>
            <div className="modal-quiet-links">
              <button
                type="button"
                className="modal-quiet-link"
                onClick={() => {
                  setReflectSuccessOpen(false);
                  setReflectOpen(false);
                  startBreathPause();
                }}
              >
                Take a 30s breath
              </button>
              <span style={{ color: 'var(--reflect-border)' }}>·</span>
              <button
                type="button"
                className="modal-quiet-link"
                onClick={() => {
                  setExportFormat('square');
                  setExportTarget({
                    kind: 'reflect',
                    question: reflectLastSubmitted.question,
                    content: reflectLastSubmitted.answer,
                    filenamePrefix: 'aqp-reflect',
                  });
                }}
              >
                Save as image
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 30-SECOND BREATH PAUSE MODAL */}
      <div
        className={`overlay ${breathOpen ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="30-second quiet pause"
        onClick={(e) => {
          if (e.target === e.currentTarget) setBreathOpen(false);
        }}
      >
        <div className="modal" style={{ textAlign: 'center' }}>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={() => setBreathOpen(false)}
          >
            ✕
          </button>
          <h2>Sit here a moment</h2>
          <p className="sub" style={{ marginBottom: '12px' }}>
            No rush to go back to the noise.
          </p>
          <div className="breath-pause-panel">
            <div className="breath-circle-wrap">
              <div className="breath-circle" />
            </div>
            <div className="breath-cue">{breathCue}</div>
            <div className="breath-timer">
              {breathSeconds > 0 ? `${breathSeconds}s` : 'Complete'}
            </div>
          </div>
          <div style={{ marginTop: '24px' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setBreathOpen(false)}
            >
              {breathSeconds > 0 ? 'Done' : 'Return to the quiet'}
            </button>
          </div>
        </div>
      </div>

      {/* SHARED IMAGE FORMAT PICKER */}
      <div
        className={`reflect-format-overlay ${exportTarget ? 'active' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Choose image format"
        onClick={(e) => {
          if (e.target === e.currentTarget) setExportTarget(null);
        }}
      >
        <div className="reflect-format-modal">
          <div className="reflect-format-title">Download as image</div>
          <div className="reflect-format-sub">
            Choose a format for your{' '}
            {exportTarget?.kind === 'letter' ? 'letter' : 'reflection'}.
          </div>
          <div className="reflect-format-choices">
            <button
              type="button"
              className={`reflect-format-choice ${
                exportFormat === 'square' ? 'selected' : ''
              }`}
              onClick={() => setExportFormat('square')}
            >
              <span className="reflect-format-choice-label">Square</span>
              <span className="reflect-format-choice-size">1080 × 1080</span>
            </button>
            <button
              type="button"
              className={`reflect-format-choice ${
                exportFormat === 'portrait' ? 'selected' : ''
              }`}
              onClick={() => setExportFormat('portrait')}
            >
              <span className="reflect-format-choice-label">Portrait</span>
              <span className="reflect-format-choice-size">1080 × 1920</span>
            </button>
          </div>
          <div className="reflect-format-actions">
            <button
              type="button"
              className="reflect-format-cancel"
              onClick={() => setExportTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="reflect-format-confirm"
              disabled={exportDownloading}
              onClick={() => void handleConfirmExportDownload()}
            >
              {exportDownloading ? 'Generating…' : 'Download'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
