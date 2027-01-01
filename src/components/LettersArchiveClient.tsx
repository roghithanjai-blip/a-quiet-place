'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { PUBLIC_ARCHIVE_FILTERS } from '@/data/content';
import { timeAgo } from '@/lib/format';
import type { LetterRecord } from '@/lib/types';
import { RichParagraphs } from './RichParagraphs';

export function LettersArchiveClient({
  initialLetters,
  initialNextCursor,
  initialHasMore,
  initialError = false,
}: {
  initialLetters: LetterRecord[];
  initialNextCursor: string | null;
  initialHasMore: boolean;
  initialError?: boolean;
}) {
  const [letters, setLetters] = useState<LetterRecord[]>(initialLetters);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(initialError);
  const [filter, setFilter] = useState<string>('All');
  const [index, setIndex] = useState(0);
  const [reachedIds, setReachedIds] = useState<Record<number, boolean>>({});

  const retryLoad = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/letters?action=get&limit=50');
      if (!res.ok) throw new Error('Failed to load');
      const data = (await res.json()) as {
        letters?: LetterRecord[];
        nextCursor?: string | null;
        hasMore?: boolean;
      };
      setLetters(data.letters ?? []);
      setNextCursor(data.nextCursor ?? null);
      setHasMore(Boolean(data.hasMore));
      setIndex(0);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!hasMore || !nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(
        `/api/letters?action=get&limit=50&before=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        letters?: LetterRecord[];
        nextCursor?: string | null;
        hasMore?: boolean;
      };
      setLetters((prev) => {
        const seen = new Set(prev.map((l) => l.id));
        const added = (data.letters ?? []).filter((l) => !seen.has(l.id));
        return [...prev, ...added];
      });
      setNextCursor(data.nextCursor ?? null);
      setHasMore(Boolean(data.hasMore));
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, nextCursor]);

  const filtered = useMemo(() => {
    if (filter === 'All') return letters;
    return letters.filter((l) => l.addressed_to === filter);
  }, [filter, letters]);

  const currentLetter = filtered[index] ?? null;

  const goPrev = useCallback(() => {
    setIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNext = useCallback(() => {
    setIndex((prev) => Math.min(filtered.length - 1, prev + 1));
  }, [filtered.length]);

  const pickAnother = useCallback(() => {
    if (filtered.length <= 1) return;
    let next = index;
    while (next === index) {
      next = Math.floor(Math.random() * filtered.length);
    }
    setIndex(next);
  }, [filtered.length, index]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  const isReached = currentLetter ? Boolean(reachedIds[currentLetter.id]) : false;

  return (
    <div className="aqp-public">
      <div className="letters-view">
        <div className="letters-view-topbar">
          <Link href="/" className="letters-home-btn">
            ← Home
          </Link>
          <span className="letters-view-brand">
            a quiet <em>place</em>
          </span>
          <Link href="/#write" className="letters-write-btn">
            Write a letter
          </Link>
        </div>

        <div
          className="archive-filter-row"
          role="tablist"
          aria-label="Filter letters by recipient"
        >
          {PUBLIC_ARCHIVE_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={filter === cat}
              className={`archive-filter-btn ${filter === cat ? 'active' : ''}`}
              onClick={() => {
                setFilter(cat);
                setIndex(0);
              }}
            >
              {cat}
            </button>
          ))}
        </div>

        <main className="letters-view-main">
          {loading ? (
            <div className="empty-state">
              <p>Loading letters…</p>
            </div>
          ) : error ? (
            <div className="empty-state">
              <h2>Could not load letters.</h2>
              <p>Please try again in a moment.</p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void retryLoad()}
              >
                Try again
              </button>
            </div>
          ) : !currentLetter ? (
            <div className="empty-state">
              <h2>No letters here yet.</h2>
              <p>Be the first to leave something behind.</p>
              {hasMore ? (
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={loadingMore}
                  onClick={() => void loadMore()}
                >
                  {loadingMore ? 'Loading…' : 'Load older letters'}
                </button>
              ) : (
                <Link href="/#write" className="btn-primary">
                  Write a letter
                </Link>
              )}
            </div>
          ) : (
            <>
              <article className="letter-archive-wrapper">
                <span className="letter-archive-addressed">
                  A letter to — {currentLetter.addressed_to}
                </span>
                <div className="letter-archive-text">
                  <RichParagraphs text={currentLetter.content} />
                </div>
                <div className="letter-meta-row">
                  <button
                    type="button"
                    className={`reached-btn ${isReached ? 'noted' : ''}`}
                    onClick={() =>
                      setReachedIds((prev) => ({
                        ...prev,
                        [currentLetter.id]: true,
                      }))
                    }
                  >
                    {isReached ? 'Quietly noted' : 'This reached me'}
                  </button>
                  <div className="letter-meta-right">
                    <button
                      type="button"
                      className="print-link-btn"
                      onClick={() => window.print()}
                    >
                      Print
                    </button>
                    <span className="letter-timestamp">
                      {timeAgo(currentLetter.created_at)}
                    </span>
                  </div>
                </div>
              </article>

              <div className="letter-archive-nav">
                <button
                  type="button"
                  className="archive-nav-btn"
                  onClick={goPrev}
                  disabled={index === 0}
                >
                  ← Previous
                </button>
                <div className="archive-nav-center">
                  {filtered.length > 1 ? (
                    <button
                      type="button"
                      className="archive-shuffle-btn"
                      onClick={pickAnother}
                    >
                      Another letter
                    </button>
                  ) : null}
                  {hasMore && index >= filtered.length - 1 ? (
                    <button
                      type="button"
                      className="archive-shuffle-btn"
                      disabled={loadingMore}
                      onClick={() => void loadMore()}
                    >
                      {loadingMore ? 'Loading…' : 'Load older'}
                    </button>
                  ) : null}
                </div>
                <button
                  type="button"
                  className="archive-nav-btn"
                  onClick={goNext}
                  disabled={index >= filtered.length - 1}
                >
                  Next →
                </button>
              </div>
            </>
          )}
        </main>

        <footer className="letters-view-footer">
          <div className="footer-logo">a quiet place</div>
          <p>
            Letters left behind by strangers.
            <br />
            <span style={{ opacity: 0.72 }}>Anonymous. Unfiltered. Real.</span>
          </p>
        </footer>
      </div>
    </div>
  );
}
