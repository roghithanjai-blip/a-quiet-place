'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ADMIN_LOGIN_QUOTES } from '@/data/content';
import {
  downloadCardPng,
  type ExportCardKind,
  type ExportFormat,
} from '@/lib/card-render';
import { formatAdminDate } from '@/lib/format';
import type {
  AdminLogRecord,
  AdminTier,
  AdminUserSession,
  LoginLogRecord,
  ModerationStatus,
} from '@/lib/types';
import { CardPreview } from './CardPreview';
import { RichParagraphs } from './RichParagraphs';

type SectionKey = 'primary' | 'comfort' | 'void' | 'suggestions' | 'reflections';
type SuggestionFilter = 'unreviewed' | 'reviewed' | 'all';

interface AdminItem {
  id: number;
  created_at: string;
  content: string;
  addressed_to?: string;
  question?: string;
  status?: ModerationStatus;
  reviewed?: boolean;
}

interface PageResult {
  items: AdminItem[];
  nextCursor: string | null;
  hasMore: boolean;
}

interface SectionConfig {
  label: string;
  short: string;
  icon: IconName;
  kind: ExportCardKind;
  hasStatus: boolean;
  noun: string;
  sub: string;
  deleteUrl?: string;
  load: (before?: string | null) => Promise<PageResult>;
}

interface SectionState {
  items: AdminItem[];
  loaded: boolean;
  loading: boolean;
  loadingMore: boolean;
  nextCursor: string | null;
  hasMore: boolean;
  error: boolean;
  filter: ModerationStatus;
  suggestionFilter: SuggestionFilter;
  q: string;
  sort: 'new' | 'old';
  sel: number | null;
  picked: number[];
}

type IconName =
  | 'check'
  | 'x'
  | 'pause'
  | 'download'
  | 'trash'
  | 'search'
  | 'sort'
  | 'back'
  | 'up'
  | 'down'
  | 'mail'
  | 'heart'
  | 'void'
  | 'bulb'
  | 'feather'
  | 'lock';

const ROLE_LABEL: Record<AdminTier, string> = {
  1: 'Viewer',
  2: 'Moderator',
  3: 'Admin',
};

const SECTION_ORDER: SectionKey[] = [
  'primary',
  'comfort',
  'void',
  'suggestions',
  'reflections',
];

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as T;
}

function withCursor(base: string, before?: string | null): string {
  return before ? `${base}&before=${encodeURIComponent(before)}` : base;
}

const SECTIONS: Record<SectionKey, SectionConfig> = {
  primary: {
    label: 'Primary Letters',
    short: 'Primary',
    icon: 'mail',
    kind: 'letter',
    hasStatus: true,
    noun: 'letters',
    sub: 'Via “Write a letter”',
    load: (before) =>
      getJson<{
        letters: AdminItem[];
        nextCursor?: string | null;
        hasMore?: boolean;
      }>(withCursor('/api/admin?action=letters&type=primary', before)).then(
        (d) => ({
          items: d.letters || [],
          nextCursor: d.nextCursor ?? null,
          hasMore: Boolean(d.hasMore),
        })
      ),
  },
  comfort: {
    label: 'Comfort Letters',
    short: 'Comfort',
    icon: 'heart',
    kind: 'letter',
    hasStatus: true,
    noun: 'letters',
    sub: 'Via “Write for someone”',
    load: (before) =>
      getJson<{
        letters: AdminItem[];
        nextCursor?: string | null;
        hasMore?: boolean;
      }>(withCursor('/api/admin?action=letters&type=comfort', before)).then(
        (d) => ({
          items: d.letters || [],
          nextCursor: d.nextCursor ?? null,
          hasMore: Boolean(d.hasMore),
        })
      ),
  },
  void: {
    label: 'Void Letters',
    short: 'Void',
    icon: 'void',
    kind: 'void',
    hasStatus: false,
    noun: 'void letters',
    sub: 'Private — never displayed publicly',
    deleteUrl: '/api/admin?action=void',
    load: (before) =>
      getJson<{
        letters: AdminItem[];
        nextCursor?: string | null;
        hasMore?: boolean;
      }>(withCursor('/api/admin?action=void', before)).then((d) => ({
        items: d.letters || [],
        nextCursor: d.nextCursor ?? null,
        hasMore: Boolean(d.hasMore),
      })),
  },
  suggestions: {
    label: 'Suggestions',
    short: 'Ideas',
    icon: 'bulb',
    kind: 'suggestion',
    hasStatus: false,
    noun: 'suggestions',
    sub: 'Feedback left by visitors',
    deleteUrl: '/api/admin?action=suggestions',
    load: (before) =>
      getJson<{
        suggestions: AdminItem[];
        nextCursor?: string | null;
        hasMore?: boolean;
      }>(withCursor('/api/admin?action=suggestions', before)).then((d) => ({
        items: d.suggestions || [],
        nextCursor: d.nextCursor ?? null,
        hasMore: Boolean(d.hasMore),
      })),
  },
  reflections: {
    label: 'Reflections',
    short: 'Reflect',
    icon: 'feather',
    kind: 'reflect',
    hasStatus: true,
    noun: 'reflections',
    sub: 'Answers from the Reflect section',
    load: (before) =>
      getJson<{
        reflections: AdminItem[];
        nextCursor?: string | null;
        hasMore?: boolean;
      }>(withCursor('/api/reflections?action=get-all', before)).then((d) => ({
        items: d.reflections || [],
        nextCursor: d.nextCursor ?? null,
        hasMore: Boolean(d.hasMore),
      })),
  },
};

function createInitialSection(): SectionState {
  return {
    items: [],
    loaded: false,
    loading: false,
    loadingMore: false,
    nextCursor: null,
    hasMore: false,
    error: false,
    filter: 'pending',
    suggestionFilter: 'unreviewed',
    q: '',
    sort: 'new',
    sel: null,
    picked: [],
  };
}

function createInitialSections(): Record<SectionKey, SectionState> {
  return {
    primary: createInitialSection(),
    comfort: createInitialSection(),
    void: createInitialSection(),
    suggestions: createInitialSection(),
    reflections: createInitialSection(),
  };
}

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, React.ReactNode> = {
    check: <path d="M20 6 9 17l-5-5" />,
    x: <path d="M18 6 6 18M6 6l12 12" />,
    pause: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M10 9v6M14 9v6" />
      </>
    ),
    download: <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />,
    trash: (
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),
    sort: <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />,
    back: <path d="M15 18l-6-6 6-6" />,
    up: <path d="M18 15l-6-6-6 6" />,
    down: <path d="M6 9l6 6 6-6" />,
    mail: (
      <>
        <rect x="3" y="5" width="18" height="14" />
        <path d="m3 7 9 7 9-7" />
      </>
    ),
    heart: (
      <path d="M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11z" />
    ),
    void: (
      <>
        <circle cx="12" cy="12" r="9" />
        <circle cx="12" cy="12" r="3" />
      </>
    ),
    bulb: (
      <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z" />
    ),
    feather: (
      <path d="M20 4c-8 0-14 5-14 12v4M20 4c0 8-5 12-12 12M9 15l6-6" />
    ),
    lock: (
      <>
        <rect x="5" y="11" width="14" height="9" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </>
    ),
  };

  return (
    <svg className="i" viewBox="0 0 24 24" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function getVisibleItems(sec: SectionKey, st: SectionState): AdminItem[] {
  const cfg = SECTIONS[sec];
  const q = st.q.trim().toLowerCase();
  const filtered = st.items.filter((it) => {
    if (cfg.hasStatus && it.status !== st.filter) return false;
    if (sec === 'suggestions') {
      const rev = Boolean(it.reviewed);
      if (st.suggestionFilter === 'unreviewed' && rev) return false;
      if (st.suggestionFilter === 'reviewed' && !rev) return false;
    }
    if (
      q &&
      ![it.content, it.addressed_to, it.question].some(
        (v) => v && String(v).toLowerCase().includes(q)
      )
    ) {
      return false;
    }
    return true;
  });

  const timeKey = (it: AdminItem) => {
    const n = new Date(it.created_at).getTime();
    return Number.isNaN(n) ? Number(it.id) || 0 : n;
  };

  return [...filtered].sort((a, b) =>
    st.sort === 'new' ? timeKey(b) - timeKey(a) : timeKey(a) - timeKey(b)
  );
}

function rowTitle(sec: SectionKey, it: AdminItem): string {
  const kind = SECTIONS[sec].kind;
  if (kind === 'letter') return `To — ${it.addressed_to || 'Someone'}`;
  if (kind === 'reflect') return it.question || 'Reflection';
  if (kind === 'void') return 'Void letter';
  return 'Suggestion';
}

export function AdminClient({
  initialQuoteIdx = 0,
}: {
  initialQuoteIdx?: number;
}) {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const applyChangesRef = useRef<
    | ((
        sec: SectionKey,
        changes: Array<{ id: number; to: ModerationStatus }>,
        label: string,
        canUndo?: boolean
      ) => Promise<void>)
    | null
  >(null);
  const toggleSuggestionRef = useRef<
    | ((id: number, reviewed: boolean, canUndo?: boolean) => Promise<void>)
    | null
  >(null);

  // Auth
  const [checkingSession, setCheckingSession] = useState(true);
  const [user, setUser] = useState<AdminUserSession | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Login quote
  const [quoteIdx, setQuoteIdx] = useState(initialQuoteIdx);
  const [quoteSpin, setQuoteSpin] = useState(false);
  const [quoteFade, setQuoteFade] = useState(false);

  // Workspace
  const [cur, setCur] = useState<SectionKey>('primary');
  const [sections, setSections] = useState<Record<SectionKey, SectionState>>(
    createInitialSections
  );
  const [isMobile, setIsMobile] = useState(false);

  // Modals & drawers
  const [dlOpen, setDlOpen] = useState(false);
  const [dlFmt, setDlFmt] = useState<ExportFormat>('square');
  const [dlBusy, setDlBusy] = useState(false);

  const [delTarget, setDelTarget] = useState<{
    sec: SectionKey;
    id: number;
    quote: string;
    kind: ExportCardKind;
  } | null>(null);
  const [delBusy, setDelBusy] = useState(false);

  const [logOpen, setLogOpen] = useState(false);
  const [logState, setLogState] = useState<'loading' | 'ok' | 'error'>(
    'loading'
  );
  const [logEntries, setLogEntries] = useState<AdminLogRecord[]>([]);
  const [logActionFilter, setLogActionFilter] = useState('all');
  const [logUserFilter, setLogUserFilter] = useState('all');

  const [loginLogOpen, setLoginLogOpen] = useState(false);
  const [loginLogState, setLoginLogState] = useState<
    'loading' | 'ok' | 'error'
  >('loading');
  const [loginLogEntries, setLoginLogEntries] = useState<LoginLogRecord[]>([]);
  const [loginLogUserFilter, setLoginLogUserFilter] = useState('all');

  // Toast
  const [toast, setToast] = useState<{
    open: boolean;
    msg: string;
    bad: boolean;
    undo?: () => void;
  }>({ open: false, msg: '', bad: false });

  const showToast = useCallback(
    (msg: string, undo?: () => void, bad = false) => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      setToast({ open: true, msg, bad, undo });
      toastTimerRef.current = setTimeout(() => {
        setToast((prev) => ({ ...prev, open: false, undo: undefined }));
      }, bad ? 5000 : 6000);
    },
    []
  );

  // Responsive check
  useEffect(() => {
    const mq = window.matchMedia('(max-width:900px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const loadSection = useCallback(
    async (sec: SectionKey, mobileFlag: boolean) => {
      setSections((prev) => ({
        ...prev,
        [sec]: { ...prev[sec], loading: true, error: false },
      }));
      try {
        const page = await SECTIONS[sec].load(null);
        setSections((prev) => {
          const nextState: SectionState = {
            ...prev[sec],
            items: page.items,
            nextCursor: page.nextCursor,
            hasMore: page.hasMore,
            loaded: true,
            loading: false,
            error: false,
          };
          const vis = getVisibleItems(sec, nextState);
          const selValid =
            nextState.sel !== null && vis.some((i) => i.id === nextState.sel);
          if (!selValid) {
            nextState.sel = !mobileFlag && vis.length ? vis[0].id : null;
          }
          return { ...prev, [sec]: nextState };
        });
      } catch {
        setSections((prev) => ({
          ...prev,
          [sec]: { ...prev[sec], loading: false, error: true },
        }));
      }
    },
    []
  );

  const loadMoreSection = useCallback(
    async (sec: SectionKey) => {
      const st = sections[sec];
      if (!st.hasMore || !st.nextCursor || st.loadingMore) return;
      setSections((prev) => ({
        ...prev,
        [sec]: { ...prev[sec], loadingMore: true },
      }));
      try {
        const page = await SECTIONS[sec].load(st.nextCursor);
        setSections((prev) => {
          const current = prev[sec];
          const seen = new Set(current.items.map((i) => i.id));
          const added = page.items.filter((i) => !seen.has(i.id));
          return {
            ...prev,
            [sec]: {
              ...current,
              items: [...current.items, ...added],
              nextCursor: page.nextCursor,
              hasMore: page.hasMore,
              loadingMore: false,
            },
          };
        });
      } catch {
        setSections((prev) => ({
          ...prev,
          [sec]: { ...prev[sec], loadingMore: false },
        }));
        showToast('Could not load older items.', undefined, true);
      }
    },
    [sections, showToast]
  );

  // Check existing cookie session on mount and load initial queue
  useEffect(() => {
    let active = true;
    fetch('/api/admin/session', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : { user: null }))
      .then((data: { user?: AdminUserSession | null }) => {
        if (!active) return;
        if (data.user) {
          setUser(data.user);
          const mobileNow = window.matchMedia('(max-width:900px)').matches;
          void loadSection('primary', mobileNow);
        }
      })
      .catch(() => {
        // stay on login screen
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [loadSection]);

  const gotoSection = useCallback(
    (sec: SectionKey) => {
      setCur(sec);
      const st = sections[sec];
      if (!st.loaded && !st.loading) {
        void loadSection(sec, isMobile);
      }
    },
    [isMobile, loadSection, sections]
  );

  const canMod = Boolean(user && user.tier >= 2);
  const isAdmin = Boolean(user && user.tier >= 3);

  const curState = sections[cur];
  const curConfig = SECTIONS[cur];
  const visibleItems = useMemo(
    () => getVisibleItems(cur, curState),
    [cur, curState]
  );

  const selectedItem = useMemo(() => {
    if (curState.sel === null) return null;
    return curState.items.find((i) => i.id === curState.sel) ?? null;
  }, [curState.items, curState.sel]);

  const selectedIdx = selectedItem
    ? visibleItems.findIndex((i) => i.id === selectedItem.id)
    : -1;

  const updateCurrentSection = useCallback(
    (updater: (prev: SectionState) => SectionState) => {
      setSections((prev) => ({
        ...prev,
        [cur]: updater(prev[cur]),
      }));
    },
    [cur]
  );

  const selectItem = useCallback(
    (id: number | null) => {
      updateCurrentSection((st) => ({ ...st, sel: id }));
    },
    [updateCurrentSection]
  );

  const stepItem = useCallback(
    (delta: number) => {
      if (!visibleItems.length) return;
      const idx = visibleItems.findIndex((i) => i.id === curState.sel);
      const nextIdx = Math.min(
        visibleItems.length - 1,
        Math.max(0, (idx < 0 ? 0 : idx) + delta)
      );
      selectItem(visibleItems[nextIdx].id);
    },
    [curState.sel, selectItem, visibleItems]
  );

  const apiUpdateStatus = async (
    sec: SectionKey,
    id: number,
    status: ModerationStatus
  ) => {
    const url =
      sec === 'reflections'
        ? '/api/reflections?action=update'
        : '/api/admin?action=update';
    const body = sec === 'reflections' ? { id, status } : { type: sec, id, status };
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error('Failed to update');
  };

  const applyChanges = useCallback(
    async (
      sec: SectionKey,
      changes: Array<{ id: number; to: ModerationStatus }>,
      label: string,
      canUndo = true
    ) => {
      const st = sections[sec];
      const before = getVisibleItems(sec, st);
      const selIdx = before.findIndex((i) => i.id === st.sel);
      const prevStatuses: Record<number, ModerationStatus> = {};

      for (const c of changes) {
        const found = st.items.find((i) => i.id === c.id);
        if (found?.status) prevStatuses[c.id] = found.status;
      }

      setSections((prev) => {
        const current = prev[sec];
        const changeMap = new Map(changes.map((c) => [c.id, c.to]));
        const nextItems = current.items.map((it) =>
          changeMap.has(it.id) ? { ...it, status: changeMap.get(it.id) } : it
        );
        const nextPicked = current.picked.filter((id) => !changeMap.has(id));
        const nextState: SectionState = {
          ...current,
          items: nextItems,
          picked: nextPicked,
        };
        const after = getVisibleItems(sec, nextState);
        if (!after.some((i) => i.id === nextState.sel)) {
          nextState.sel = after.length
            ? after[Math.min(Math.max(selIdx, 0), after.length - 1)].id
            : null;
        }
        return { ...prev, [sec]: nextState };
      });

      const undoChanges = changes
        .filter((c) => prevStatuses[c.id])
        .map((c) => ({ id: c.id, to: prevStatuses[c.id] }));

      if (canUndo && undoChanges.length) {
        showToast(label, () => {
          void applyChangesRef.current?.(sec, undoChanges, 'Restored', false);
        });
      } else {
        showToast(label);
      }

      const results = await Promise.allSettled(
        changes.map((c) => apiUpdateStatus(sec, c.id, c.to))
      );
      const failed = changes.filter(
        (_c, idx) => results[idx].status === 'rejected'
      );

      if (failed.length) {
        setSections((prev) => {
          const current = prev[sec];
          const revertMap = new Map(
            failed
              .filter((c) => prevStatuses[c.id])
              .map((c) => [c.id, prevStatuses[c.id]])
          );
          const revertedItems = current.items.map((it) =>
            revertMap.has(it.id) ? { ...it, status: revertMap.get(it.id) } : it
          );
          return {
            ...prev,
            [sec]: { ...current, items: revertedItems },
          };
        });
        showToast(
          `Couldn’t save ${failed.length} change${failed.length > 1 ? 's' : ''}. Reverted.`,
          undefined,
          true
        );
      }
    },
    [sections, showToast]
  );

  useEffect(() => {
    applyChangesRef.current = applyChanges;
  }, [applyChanges]);

  const setStatus = useCallback(
    (to: ModerationStatus) => {
      if (!canMod || !curConfig.hasStatus || !selectedItem) return;
      if (selectedItem.status === to) return;
      const labels: Record<ModerationStatus, string> = {
        approved: 'Approved',
        rejected: 'Rejected',
        pending: 'Moved to pending',
      };
      void applyChanges(cur, [{ id: selectedItem.id, to }], labels[to]);
    },
    [applyChanges, canMod, cur, curConfig.hasStatus, selectedItem]
  );

  const toggleSuggestionReviewed = useCallback(
    async (id: number, reviewed: boolean, canUndo = true) => {
      if (!canMod) return;
      const before = getVisibleItems('suggestions', sections.suggestions);
      const selIdx = before.findIndex((i) => i.id === sections.suggestions.sel);

      setSections((prev) => {
        const current = prev.suggestions;
        const nextItems = current.items.map((it) =>
          it.id === id ? { ...it, reviewed } : it
        );
        const nextState: SectionState = { ...current, items: nextItems };
        const after = getVisibleItems('suggestions', nextState);
        if (!after.some((i) => i.id === nextState.sel)) {
          nextState.sel = after.length
            ? after[Math.min(Math.max(selIdx, 0), after.length - 1)].id
            : null;
        }
        return { ...prev, suggestions: nextState };
      });

      if (canUndo) {
        showToast(reviewed ? 'Marked as reviewed' : 'Reopened', () => {
          void toggleSuggestionRef.current?.(id, !reviewed, false);
        });
      } else {
        showToast('Restored');
      }

      try {
        const res = await fetch('/api/admin?action=review_suggestion', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ id, reviewed }),
        });
        if (!res.ok) throw new Error('Failed');
      } catch {
        setSections((prev) => ({
          ...prev,
          suggestions: {
            ...prev.suggestions,
            items: prev.suggestions.items.map((it) =>
              it.id === id ? { ...it, reviewed: !reviewed } : it
            ),
          },
        }));
        showToast('Could not update suggestion. Reverted.', undefined, true);
      }
    },
    [canMod, sections.suggestions, showToast]
  );

  useEffect(() => {
    toggleSuggestionRef.current = toggleSuggestionReviewed;
  }, [toggleSuggestionReviewed]);

  const handleBulk = (to: ModerationStatus) => {
    if (!canMod || !curState.picked.length) return;
    const ids = curState.picked.filter((id) => {
      const it = curState.items.find((x) => x.id === id);
      return it && it.status !== to;
    });
    if (!ids.length) return;
    const verbs: Record<ModerationStatus, string> = {
      approved: 'approved',
      rejected: 'rejected',
      pending: 'moved to pending',
    };
    void applyChanges(
      cur,
      ids.map((id) => ({ id, to })),
      `${ids.length} ${verbs[to]}`
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          username: usernameInput.trim().toLowerCase(),
          password: passwordInput,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        user?: AdminUserSession;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setLoginError(data.error || 'Incorrect username or password.');
        return;
      }
      setUser(data.user);
      setPasswordInput('');
      setCur('primary');
      void loadSection('primary', isMobile);
    } catch {
      setLoginError('Network error. Please try again.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'include',
    }).catch(() => {});
    setUser(null);
    setUsernameInput('');
    setPasswordInput('');
    setLoginError('');
    setSections(createInitialSections());
    setCur('primary');
    setDlOpen(false);
    setDelTarget(null);
    setLogOpen(false);
    setLoginLogOpen(false);
  };

  const openLogDrawer = async () => {
    if (!isAdmin) return;
    setLogOpen(true);
    setLogState('loading');
    setLogActionFilter('all');
    setLogUserFilter('all');
    try {
      const data = await getJson<{ logs: AdminLogRecord[] }>(
        '/api/admin?action=log'
      );
      setLogEntries(data.logs || []);
      setLogState('ok');
    } catch {
      setLogState('error');
    }
  };

  const openLoginLogDrawer = async () => {
    if (!isAdmin) return;
    setLoginLogOpen(true);
    setLoginLogState('loading');
    setLoginLogUserFilter('all');
    try {
      const data = await getJson<{ logs: LoginLogRecord[] }>(
        '/api/admin?action=login_logs'
      );
      setLoginLogEntries(data.logs || []);
      setLoginLogState('ok');
    } catch {
      setLoginLogState('error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!delTarget || !isAdmin) return;
    const deleteUrl = SECTIONS[delTarget.sec].deleteUrl;
    if (!deleteUrl) return;
    setDelBusy(true);
    try {
      const res = await fetch(deleteUrl, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ id: delTarget.id }),
      });
      if (!res.ok) throw new Error('Delete failed');

      const { sec, id } = delTarget;
      setSections((prev) => {
        const st = prev[sec];
        const before = getVisibleItems(sec, st);
        const idx = before.findIndex((i) => i.id === id);
        const nextItems = st.items.filter((i) => i.id !== id);
        const nextState: SectionState = { ...st, items: nextItems };
        const after = getVisibleItems(sec, nextState);
        if (st.sel === id) {
          nextState.sel = after.length
            ? after[Math.min(Math.max(idx, 0), after.length - 1)].id
            : null;
        }
        return { ...prev, [sec]: nextState };
      });
      setDelTarget(null);
      showToast('Deleted');
    } catch {
      setDelTarget(null);
      showToast('Couldn’t delete. Please try again.', undefined, true);
    } finally {
      setDelBusy(false);
    }
  };

  const handleDownload = async () => {
    if (!selectedItem || !canMod) return;
    setDlBusy(true);
    try {
      const kind = curConfig.kind;
      const slug =
        kind === 'reflect'
          ? 'reflect'
          : kind === 'suggestion'
            ? 'suggestion'
            : (selectedItem.addressed_to || 'letter')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '') || 'letter';

      await downloadCardPng(
        {
          kind,
          content: selectedItem.content,
          addressedTo: selectedItem.addressed_to,
          question: selectedItem.question,
          fontFamilySans: "'DM Sans', system-ui, sans-serif",
          fontFamilySerif: "'DM Serif Display', Georgia, serif",
        },
        dlFmt,
        `aqp-${slug}`
      );
      setDlOpen(false);
      showToast('Image downloaded');
    } catch {
      showToast('Download failed. Please try again.', undefined, true);
    } finally {
      setDlBusy(false);
    }
  };

  // Keyboard shortcuts
  useEffect(() => {
    if (!user) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const modalOpen = dlOpen || delTarget !== null || logOpen || loginLogOpen;
      if (e.key === 'Escape') {
        if (modalOpen) {
          setDlOpen(false);
          setDelTarget(null);
          setLogOpen(false);
          setLoginLogOpen(false);
          return;
        }
        if (document.activeElement === searchInputRef.current) {
          searchInputRef.current?.blur();
          return;
        }
        if (isMobile && curState.sel !== null) {
          selectItem(null);
        }
        return;
      }

      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      if (
        modalOpen ||
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select'
      ) {
        return;
      }

      switch (e.key.toLowerCase()) {
        case '/':
          e.preventDefault();
          searchInputRef.current?.focus();
          break;
        case 'j':
          stepItem(1);
          break;
        case 'k':
          stepItem(-1);
          break;
        case 'a':
          if (cur === 'suggestions' && canMod && selectedItem) {
            void toggleSuggestionReviewed(
              selectedItem.id,
              !selectedItem.reviewed
            );
          } else {
            setStatus('approved');
          }
          break;
        case 'r':
          setStatus('rejected');
          break;
        case 'p':
          setStatus('pending');
          break;
        case 'd':
          if (canMod && selectedItem) {
            setDlFmt('square');
            setDlOpen(true);
          }
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    canMod,
    cur,
    curState.sel,
    delTarget,
    dlOpen,
    isMobile,
    logOpen,
    loginLogOpen,
    selectItem,
    selectedItem,
    setStatus,
    stepItem,
    toggleSuggestionReviewed,
    user,
  ]);

  const navBadge = (sec: SectionKey): { value: number | ''; hot: boolean } => {
    const st = sections[sec];
    const cfg = SECTIONS[sec];
    if (!st.loaded) return { value: '', hot: false };
    if (cfg.hasStatus) {
      const n = st.items.filter((i) => i.status === 'pending').length;
      return { value: n, hot: n > 0 };
    }
    if (sec === 'suggestions') {
      const n = st.items.filter((i) => !i.reviewed).length;
      return { value: n, hot: n > 0 };
    }
    return { value: st.items.length, hot: false };
  };

  const cycleQuote = () => {
    setQuoteSpin(true);
    setQuoteFade(true);
    setTimeout(() => setQuoteSpin(false), 500);
    setTimeout(() => {
      setQuoteIdx((prev) => {
        if (ADMIN_LOGIN_QUOTES.length <= 1) return 0;
        let next = prev;
        while (next === prev) {
          next = Math.floor(Math.random() * ADMIN_LOGIN_QUOTES.length);
        }
        return next;
      });
      setQuoteFade(false);
    }, 300);
  };

  if (checkingSession) {
    return (
      <div className="aqp-admin">
        <div className="login-screen">
          <div className="brand">a quiet place</div>
        </div>
      </div>
    );
  }

  if (!user) {
    const quote = ADMIN_LOGIN_QUOTES[quoteIdx] || ADMIN_LOGIN_QUOTES[0];
    return (
      <div className="aqp-admin">
        <div className="login-screen">
          <div className="login-wrap">
            <div className={`lq ${quoteFade ? 'fade' : ''}`}>
              <div className="lq-text">“{quote.t}”</div>
              <div className="lq-by">
                <span>{quote.by}</span>
                <button
                  type="button"
                  className={`lq-btn ${quoteSpin ? 'spin' : ''}`}
                  title="Another thought"
                  aria-label="Another thought"
                  onClick={cycleQuote}
                >
                  <svg className="i" viewBox="0 0 24 24">
                    <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
                  </svg>
                </button>
              </div>
            </div>

            <form className="login-card" onSubmit={(e) => void handleLogin(e)}>
              <div className="brand">a quiet place</div>
              <div className="login-title">Admin Access</div>
              <div className="field">
                <label htmlFor="u">Username</label>
                <input
                  id="u"
                  type="text"
                  placeholder="Enter username"
                  autoComplete="username"
                  autoCapitalize="off"
                  required
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="p">Password</label>
                <input
                  id="p"
                  type="password"
                  placeholder="Enter password"
                  autoComplete="current-password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                />
              </div>
              <button className="btn-dark" type="submit" disabled={loggingIn}>
                {loggingIn ? 'Checking…' : 'Enter'}
              </button>
              {loginError ? (
                <div className="login-error">{loginError}</div>
              ) : null}
            </form>
          </div>
        </div>
      </div>
    );
  }

  const allVisiblePicked =
    visibleItems.length > 0 &&
    visibleItems.every((i) => curState.picked.includes(i.id));

  const logUsers = Array.from(
    new Set(logEntries.map((e) => e.username).filter(Boolean))
  ).sort();
  const filteredLogs = logEntries.filter(
    (e) =>
      (logActionFilter === 'all' || e.action === logActionFilter) &&
      (logUserFilter === 'all' || e.username === logUserFilter)
  );

  const loginLogUsers = Array.from(
    new Set(loginLogEntries.map((e) => e.username).filter(Boolean))
  ).sort();
  const filteredLoginLogs = loginLogEntries.filter(
    (e) => loginLogUserFilter === 'all' || e.username === loginLogUserFilter
  );

  const countStatus = (s: ModerationStatus) =>
    curState.items.filter((i) => i.status === s).length;

  const countSuggestions = (mode: SuggestionFilter) => {
    if (mode === 'all') return curState.items.length;
    if (mode === 'reviewed') {
      return curState.items.filter((i) => Boolean(i.reviewed)).length;
    }
    return curState.items.filter((i) => !i.reviewed).length;
  };

  return (
    <div className="aqp-admin">
      <div className="app-shell">
        <aside className="side">
          <div>
            <div className="side-brand">
              <div className="brand">a quiet place</div>
            </div>
            <div className="side-label">Queues</div>
            <nav>
              {SECTION_ORDER.map((k) => {
                const cfg = SECTIONS[k];
                const { value, hot } = navBadge(k);
                return (
                  <button
                    key={k}
                    type="button"
                    data-sec={k}
                    className={`nav-item ${k === cur ? 'active' : ''}`}
                    onClick={() => gotoSection(k)}
                  >
                    <Icon name={cfg.icon} />
                    <span className="nl">{cfg.label}</span>
                    {value !== '' ? (
                      <span className={`badge ${hot ? 'hot' : ''}`}>
                        {value}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="side-foot">
            {isAdmin ? (
              <>
                <button
                  type="button"
                  className="side-foot-link"
                  onClick={() => void openLogDrawer()}
                >
                  <svg className="i" viewBox="0 0 24 24">
                    <path d="M12 8v4l3 2" />
                    <circle cx="12" cy="12" r="9" />
                  </svg>
                  Activity Log
                </button>
                <button
                  type="button"
                  className="side-foot-link"
                  onClick={() => void openLoginLogDrawer()}
                >
                  <svg className="i" viewBox="0 0 24 24">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                  </svg>
                  Login Log
                </button>
              </>
            ) : null}

            <div className="side-user">
              <div>
                <div className="side-user-name">{user.username}</div>
                <div className="side-user-role">{ROLE_LABEL[user.tier]}</div>
              </div>
              <button
                type="button"
                className="icon-btn"
                title="Log out"
                aria-label="Log out"
                onClick={() => void handleLogout()}
              >
                <svg className="i" viewBox="0 0 24 24">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                </svg>
              </button>
            </div>
          </div>
        </aside>

        <div className="main">
          <div className="topbar">
            <div className="brand">a quiet place</div>
            <div className="topbar-r">
              <span className="topbar-role">{ROLE_LABEL[user.tier]}</span>
              {isAdmin ? (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Activity log"
                    aria-label="Activity log"
                    onClick={() => void openLogDrawer()}
                  >
                    <svg className="i" viewBox="0 0 24 24">
                      <path d="M12 8v4l3 2" />
                      <circle cx="12" cy="12" r="9" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Login Log"
                    aria-label="Login Log"
                    onClick={() => void openLoginLogDrawer()}
                  >
                    <svg className="i" viewBox="0 0 24 24">
                      <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3" />
                    </svg>
                  </button>
                </>
              ) : null}
              <button
                type="button"
                className="icon-btn"
                title="Log out"
                aria-label="Log out"
                onClick={() => void handleLogout()}
              >
                <svg className="i" viewBox="0 0 24 24">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
                </svg>
              </button>
            </div>
          </div>

          <div className="split">
            <section className="listcol">
              <div className="list-head">
                <div className="list-title-row">
                  <div className="list-title">{curConfig.label}</div>
                  <div className="list-sub">{curConfig.sub}</div>
                </div>

                {curConfig.hasStatus ? (
                  <div className="seg">
                    {(['pending', 'approved', 'rejected'] as const).map(
                      (status) => (
                        <button
                          key={status}
                          type="button"
                          className={curState.filter === status ? 'active' : ''}
                          onClick={() =>
                            updateCurrentSection((st) => ({
                              ...st,
                              filter: status,
                              picked: [],
                            }))
                          }
                        >
                          {status}
                          <b>{curState.loaded ? countStatus(status) : '–'}</b>
                        </button>
                      )
                    )}
                  </div>
                ) : null}

                {cur === 'suggestions' ? (
                  <div className="seg">
                    {(['unreviewed', 'reviewed', 'all'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        className={
                          curState.suggestionFilter === mode ? 'active' : ''
                        }
                        onClick={() =>
                          updateCurrentSection((st) => ({
                            ...st,
                            suggestionFilter: mode,
                          }))
                        }
                      >
                        {mode}
                        <b>{curState.loaded ? countSuggestions(mode) : '–'}</b>
                      </button>
                    ))}
                  </div>
                ) : null}

                <div className="tools">
                  <label className="search">
                    <Icon name="search" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      placeholder="Search…  ( / )"
                      value={curState.q}
                      autoComplete="off"
                      onChange={(e) =>
                        updateCurrentSection((st) => ({
                          ...st,
                          q: e.target.value,
                        }))
                      }
                    />
                  </label>
                  <button
                    type="button"
                    className="sort-btn"
                    onClick={() =>
                      updateCurrentSection((st) => ({
                        ...st,
                        sort: st.sort === 'new' ? 'old' : 'new',
                      }))
                    }
                  >
                    <Icon name="sort" />
                    {curState.sort === 'new' ? 'Newest' : 'Oldest'}
                  </button>
                </div>

                {curConfig.hasStatus && canMod && curState.picked.length > 0 ? (
                  <div className="bulk">
                    <input
                      type="checkbox"
                      checked={allVisiblePicked}
                      aria-label="Select all"
                      onChange={(e) =>
                        updateCurrentSection((st) => ({
                          ...st,
                          picked: e.target.checked
                            ? visibleItems.map((i) => i.id)
                            : [],
                        }))
                      }
                    />
                    <span className="bulk-count">
                      {curState.picked.length} selected
                    </span>
                    {curState.filter !== 'approved' ? (
                      <button
                        type="button"
                        className="mini g"
                        onClick={() => handleBulk('approved')}
                      >
                        Approve
                      </button>
                    ) : null}
                    {curState.filter !== 'rejected' ? (
                      <button
                        type="button"
                        className="mini r"
                        onClick={() => handleBulk('rejected')}
                      >
                        Reject
                      </button>
                    ) : null}
                    {curState.filter !== 'pending' ? (
                      <button
                        type="button"
                        className="mini a"
                        onClick={() => handleBulk('pending')}
                      >
                        Pending
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="mini x"
                      aria-label="Clear selection"
                      onClick={() =>
                        updateCurrentSection((st) => ({ ...st, picked: [] }))
                      }
                    >
                      <Icon name="x" />
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="list">
                {curState.loading && !curState.loaded ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <div key={idx} className="skel">
                      <i />
                      <i />
                      <i />
                    </div>
                  ))
                ) : curState.error && !curState.loaded ? (
                  <div className="err">
                    Couldn’t load {curConfig.noun}.
                    <br />
                    <button
                      type="button"
                      onClick={() => void loadSection(cur, isMobile)}
                    >
                      Try again
                    </button>
                  </div>
                ) : !visibleItems.length ? (
                  <div className="empty">
                    {curState.q.trim() ? (
                      <>Nothing matches “{curState.q.trim()}”.</>
                    ) : cur === 'suggestions' ? (
                      <>
                        No {curState.suggestionFilter === 'all' ? '' : `${curState.suggestionFilter} `}
                        suggestions.
                      </>
                    ) : !curConfig.hasStatus ? (
                      <>No {curConfig.noun} yet.</>
                    ) : curState.filter === 'pending' ? (
                      <>
                        No pending {curConfig.noun}.
                        <br />
                        All caught up.
                      </>
                    ) : (
                      <>
                        No {curState.filter} {curConfig.noun}.
                      </>
                    )}
                  </div>
                ) : (
                  <>
                    {visibleItems.map((it) => {
                      const showCheckbox = curConfig.hasStatus && canMod;
                      const checked = curState.picked.includes(it.id);
                      return (
                        <div
                          key={it.id}
                          className={`row ${
                            curConfig.kind === 'reflect' ? 'reflect' : ''
                          } ${it.id === curState.sel ? 'active' : ''}`}
                          onClick={() => selectItem(it.id)}
                        >
                          {showCheckbox ? (
                            <input
                              type="checkbox"
                              checked={checked}
                              aria-label="Select"
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                updateCurrentSection((st) => ({
                                  ...st,
                                  picked: e.target.checked
                                    ? [...st.picked, it.id]
                                    : st.picked.filter((id) => id !== it.id),
                                }))
                              }
                            />
                          ) : null}
                          <div className="row-main">
                            <div className="row-top">
                              <span className="row-title">
                                {rowTitle(cur, it)}
                              </span>
                              {curConfig.hasStatus && it.status ? (
                                <span
                                  className={`dot ${it.status}`}
                                  title={it.status}
                                />
                              ) : cur === 'suggestions' ? (
                                <span
                                  className={`dot ${
                                    it.reviewed ? 'approved' : 'pending'
                                  }`}
                                  title={
                                    it.reviewed ? 'reviewed' : 'unreviewed'
                                  }
                                />
                              ) : null}
                            </div>
                            <div className="row-prev">
                              {curConfig.kind === 'suggestion'
                                ? `“${it.content}”`
                                : it.content}
                            </div>
                            <div className="row-time">
                              {formatAdminDate(it.created_at)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {curState.hasMore ? (
                      <div className="load-more-row">
                        <button
                          type="button"
                          className="load-more-btn"
                          disabled={curState.loadingMore}
                          onClick={() => void loadMoreSection(cur)}
                        >
                          {curState.loadingMore ? 'Loading…' : 'Load older'}
                        </button>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </section>

            <section
              className={`detail ${selectedItem && isMobile ? 'open' : ''}`}
            >
              {!selectedItem ? (
                <div className="detail-empty">
                  {curState.loaded && !visibleItems.length
                    ? ''
                    : `Select a ${
                        curConfig.kind === 'reflect'
                          ? 'reflection'
                          : curConfig.kind === 'suggestion'
                            ? 'suggestion'
                            : 'letter'
                      } to read.`}
                </div>
              ) : (
                <>
                  <div className="detail-scroll">
                    <div
                      className={`paper ${
                        curConfig.kind === 'reflect' ? 'reflect' : ''
                      }`}
                    >
                      <div className="paper-meta">
                        {curConfig.kind === 'letter' ? (
                          <span className="eyebrow">
                            A letter to —{' '}
                            {selectedItem.addressed_to || 'Someone'}
                          </span>
                        ) : curConfig.kind === 'reflect' ? (
                          <span className="eyebrow">Reflection</span>
                        ) : curConfig.kind === 'void' ? (
                          <span className="eyebrow note">
                            <Icon name="lock" /> Private — never displayed
                            publicly
                          </span>
                        ) : (
                          <span className="eyebrow">Visitor suggestion</span>
                        )}

                        {curConfig.hasStatus && selectedItem.status ? (
                          <span className={`chip ${selectedItem.status}`}>
                            {selectedItem.status}
                          </span>
                        ) : cur === 'suggestions' ? (
                          <span
                            className={`chip ${
                              selectedItem.reviewed ? 'approved' : 'pending'
                            }`}
                          >
                            {selectedItem.reviewed ? 'reviewed' : 'unreviewed'}
                          </span>
                        ) : null}
                      </div>

                      <div className="paper-date">
                        {formatAdminDate(selectedItem.created_at)}
                      </div>

                      {curConfig.kind === 'reflect' ? (
                        <div className="paper-q">{selectedItem.question}</div>
                      ) : null}

                      <div className="paper-body">
                        {curConfig.kind === 'suggestion' ? (
                          <>“{selectedItem.content}”</>
                        ) : (
                          <RichParagraphs text={selectedItem.content} />
                        )}
                      </div>

                      <div className="paper-foot">a quiet place</div>
                    </div>
                  </div>

                  <div className="actionbar">
                    <div className="ab-left">
                      <button
                        type="button"
                        className="abtn sq back"
                        aria-label="Back"
                        onClick={() => selectItem(null)}
                      >
                        <Icon name="back" />
                      </button>
                      <button
                        type="button"
                        className="abtn sq"
                        disabled={selectedIdx <= 0}
                        aria-label="Previous"
                        onClick={() => stepItem(-1)}
                      >
                        <Icon name="up" />
                      </button>
                      <button
                        type="button"
                        className="abtn sq"
                        disabled={selectedIdx >= visibleItems.length - 1}
                        aria-label="Next"
                        onClick={() => stepItem(1)}
                      >
                        <Icon name="down" />
                      </button>
                      <span className="pos">
                        {selectedIdx + 1} of {visibleItems.length} · J / K
                      </span>
                    </div>

                    <div className="ab-right">
                      {canMod ? (
                        <button
                          type="button"
                          className="abtn"
                          onClick={() => {
                            setDlFmt('square');
                            setDlOpen(true);
                          }}
                        >
                          <Icon name="download" />
                          <span>Download</span>
                          <kbd>D</kbd>
                        </button>
                      ) : null}

                      {cur === 'suggestions' && canMod ? (
                        <button
                          type="button"
                          className={`abtn ${
                            selectedItem.reviewed ? 'a' : 'g'
                          }`}
                          onClick={() =>
                            void toggleSuggestionReviewed(
                              selectedItem.id,
                              !selectedItem.reviewed
                            )
                          }
                        >
                          <Icon
                            name={selectedItem.reviewed ? 'pause' : 'check'}
                          />
                          <span>
                            {selectedItem.reviewed ? 'Reopen' : 'Mark reviewed'}
                          </span>
                          <kbd>A</kbd>
                        </button>
                      ) : null}

                      {curConfig.hasStatus && canMod ? (
                        <>
                          {selectedItem.status !== 'pending' ? (
                            <button
                              type="button"
                              className="abtn a"
                              onClick={() => setStatus('pending')}
                            >
                              <Icon name="pause" />
                              <span>Pending</span>
                              <kbd>P</kbd>
                            </button>
                          ) : null}
                          {selectedItem.status !== 'rejected' ? (
                            <button
                              type="button"
                              className="abtn r"
                              onClick={() => setStatus('rejected')}
                            >
                              <Icon name="x" />
                              <span>Reject</span>
                              <kbd>R</kbd>
                            </button>
                          ) : null}
                          {selectedItem.status !== 'approved' ? (
                            <button
                              type="button"
                              className="abtn g"
                              onClick={() => setStatus('approved')}
                            >
                              <Icon name="check" />
                              <span>Approve</span>
                              <kbd>A</kbd>
                            </button>
                          ) : null}
                        </>
                      ) : null}

                      {curConfig.deleteUrl && isAdmin ? (
                        <button
                          type="button"
                          className="abtn r"
                          onClick={() => {
                            const raw = String(selectedItem.content || '');
                            setDelTarget({
                              sec: cur,
                              id: selectedItem.id,
                              kind: curConfig.kind,
                              quote:
                                raw.length > 140
                                  ? `${raw.slice(0, 140)}…`
                                  : raw,
                            });
                          }}
                        >
                          <Icon name="trash" />
                          <span>Delete</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>

          <nav className="bottomnav">
            {SECTION_ORDER.map((k) => {
              const cfg = SECTIONS[k];
              const { value, hot } = navBadge(k);
              return (
                <button
                  key={k}
                  type="button"
                  className={`bn ${k === cur ? 'active' : ''}`}
                  onClick={() => gotoSection(k)}
                >
                  <Icon name={cfg.icon} />
                  {cfg.short}
                  {hot ? <span className="badge hot">{value}</span> : null}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* DOWNLOAD MODAL */}
      <div
        className={`overlay ${dlOpen ? 'on' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDlOpen(false);
        }}
      >
        <div className="modal">
          <h3>Download as image</h3>
          <div className="sub">Choose a format for the image.</div>
          {selectedItem ? (
            <div className="fmt">
              {(['square', 'portrait'] as const).map((fmt) => {
                const h = fmt === 'portrait' ? 1920 : 1080;
                const W = 130;
                const scale = W / 1080;
                const H = Math.round(h * scale);
                return (
                  <button
                    key={fmt}
                    type="button"
                    className={`fmt-choice ${dlFmt === fmt ? 'sel' : ''}`}
                    onClick={() => setDlFmt(fmt)}
                  >
                    <div
                      className="fmt-thumb"
                      style={{ width: `${W}px`, height: `${H}px` }}
                    >
                      <div style={{ transform: `scale(${scale})` }}>
                        <CardPreview
                          kind={curConfig.kind}
                          content={selectedItem.content}
                          addressedTo={selectedItem.addressed_to}
                          question={selectedItem.question}
                          width={1080}
                          height={h}
                        />
                      </div>
                    </div>
                    <div>
                      <span className="fmt-label">
                        {fmt === 'square' ? 'Square' : 'Portrait'}
                      </span>
                      <span className="fmt-size">1080 × {h}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}
          <div className="modal-actions">
            <button
              type="button"
              className="mbtn"
              onClick={() => setDlOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="mbtn pri"
              disabled={dlBusy}
              onClick={() => void handleDownload()}
            >
              {dlBusy ? 'Generating…' : 'Download'}
            </button>
          </div>
        </div>
      </div>

      {/* DELETE MODAL */}
      <div
        className={`overlay ${delTarget ? 'on' : ''}`}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDelTarget(null);
        }}
      >
        <div className="modal">
          <h3>
            {delTarget?.kind === 'void'
              ? 'Delete this void letter?'
              : 'Delete this suggestion?'}
          </h3>
          <div className="sub">This can’t be undone.</div>
          <div className="del-quote">{delTarget?.quote}</div>
          <div className="modal-actions">
            <button
              type="button"
              className="mbtn"
              onClick={() => setDelTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="mbtn danger"
              disabled={delBusy}
              onClick={() => void handleConfirmDelete()}
            >
              {delBusy ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </div>

      {/* ACTIVITY LOG DRAWER */}
      <div className={`drawer-wrap ${logOpen ? 'on' : ''}`}>
        <div className="drawer-bg" onClick={() => setLogOpen(false)} />
        <div className="drawer">
          <div className="drawer-head">
            <div className="drawer-top">
              <div className="drawer-title">Activity Log</div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setLogOpen(false)}
              >
                <Icon name="x" />
              </button>
            </div>
            <div className="chips">
              {(
                [
                  'all',
                  'approved',
                  'rejected',
                  'pending',
                  'reviewed',
                  'unreviewed',
                  'deleted',
                ] as const
              ).map((action) => (
                <button
                  key={action}
                  type="button"
                  className={`fchip ${logActionFilter === action ? 'on' : ''}`}
                  onClick={() => setLogActionFilter(action)}
                >
                  {action}
                </button>
              ))}
              <select
                aria-label="Filter by user"
                value={logUserFilter}
                onChange={(e) => setLogUserFilter(e.target.value)}
              >
                <option value="all">All users</option>
                {logUsers.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="drawer-body">
            {logState === 'loading' ? (
              <div className="log-empty">Loading…</div>
            ) : logState === 'error' ? (
              <div className="log-empty">Could not load log.</div>
            ) : !filteredLogs.length ? (
              <div className="log-empty">
                {logEntries.length
                  ? 'Nothing matches these filters.'
                  : 'No activity yet.'}
              </div>
            ) : (
              filteredLogs.map((entry) => {
                const known = [
                  'approved',
                  'rejected',
                  'pending',
                  'reviewed',
                  'unreviewed',
                  'deleted',
                ];
                return (
                  <div key={entry.id} className="log-entry">
                    <span className="log-time">
                      {formatAdminDate(entry.created_at)}
                    </span>
                    <span className="log-user">{entry.username}</span>
                    <span
                      className={`log-action ${
                        known.includes(entry.action) ? entry.action : 'other'
                      }`}
                    >
                      {entry.action}
                    </span>
                    <span className="log-note">{entry.note || ''}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* LOGIN LOG DRAWER */}
      <div className={`drawer-wrap ${loginLogOpen ? 'on' : ''}`}>
        <div className="drawer-bg" onClick={() => setLoginLogOpen(false)} />
        <div className="drawer">
          <div className="drawer-head">
            <div className="drawer-top">
              <div className="drawer-title">Login Log</div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close"
                onClick={() => setLoginLogOpen(false)}
              >
                <Icon name="x" />
              </button>
            </div>
            <div className="chips">
              <select
                aria-label="Filter by user"
                value={loginLogUserFilter}
                onChange={(e) => setLoginLogUserFilter(e.target.value)}
              >
                <option value="all">All users</option>
                {loginLogUsers.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="drawer-body">
            {loginLogState === 'loading' ? (
              <div className="log-empty">Loading…</div>
            ) : loginLogState === 'error' ? (
              <div className="log-empty">Could not load log.</div>
            ) : !filteredLoginLogs.length ? (
              <div className="log-empty">
                {loginLogEntries.length
                  ? 'Nothing matches these filters.'
                  : 'No logins yet.'}
              </div>
            ) : (
              filteredLoginLogs.map((entry) => (
                <div key={entry.id} className="log-entry">
                  <span className="log-time">
                    {formatAdminDate(entry.logged_in_at)}
                  </span>
                  <span className="log-user">{entry.username}</span>
                  <span className="log-action other">login</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* TOAST */}
      <div
        className={`toast ${toast.open ? 'on' : ''} ${toast.bad ? 'bad' : ''}`}
      >
        <span>
          {toast.msg}
          {toast.undo ? ' · ' : ''}
        </span>
        {toast.undo ? (
          <button
            type="button"
            onClick={() => {
              const fn = toast.undo;
              setToast((prev) => ({ ...prev, open: false, undo: undefined }));
              fn?.();
            }}
          >
            Undo
          </button>
        ) : null}
      </div>
    </div>
  );
}
