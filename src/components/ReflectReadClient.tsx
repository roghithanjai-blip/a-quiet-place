'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { timeAgo } from '@/lib/format';
import type { ReflectionRecord } from '@/lib/types';
import { RichParagraphs } from './RichParagraphs';

export function ReflectReadClient({
  initialReflections,
  initialNextCursor,
  initialHasMore,
  initialError = false,
}: {
  initialReflections: ReflectionRecord[];
  initialNextCursor: string | null;
  initialHasMore: boolean;
  initialError?: boolean;
}) {
  const [reflections, setReflections] =
    useState<ReflectionRecord[]>(initialReflections);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(initialError);
  const [index, setIndex] = useState(0);
  const [reachedIds, setReachedIds] = useState<Record<number, boolean>>({});

  const retryLoad = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await fetch('/api/reflections?action=get-approved&limit=50');
      if (!res.ok) throw new Error('Failed to load');
      const data = (await res.json()) as {
        reflections?: ReflectionRecord[];
        nextCursor?: string | null;
        hasMore?: boolean;
      };
      setReflections(data.reflections ?? []);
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
        `/api/reflections?action=get-approved&limit=50&before=${encodeURIComponent(nextCursor)}`
      );
      if (!res.ok) return;
      const data = (await res.json()) as {
        reflections?: ReflectionRecord[];
        nextCursor?: string | null;
        hasMore?: boolean;
      };
      setReflections((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        const added = (data.reflections ?? []).filter((r) => !seen.has(r.id));
        return [...prev, ...added];
      });
      setNextCursor(data.nextCursor ?? null);
      setHasMore(Boolean(data.hasMore));
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, loadingMore, nextCursor]);

  const current = reflections[index] ?? null;

  const goPrev = useCallback(() => {
    setIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNext = useCallback(() => {
    setIndex((prev) => Math.min(reflections.length - 1, prev + 1));
  }, [reflections.length]);

  const pickAnother = useCallback(() => {
    if (reflections.length <= 1) return;
    let next = index;
    while (next === index) {
      next = Math.floor(Math.random() * reflections.length);
    }
    setIndex(next);
  }, [index, reflections.length]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrev]);

  const isReached = current ? Boolean(reachedIds[current.id]) : false;

  return (
    <div className="aqp-public">
      <div className="letters-view" style={{ background: 'var(--reflect-bg)' }}>
        <div
          className="letters-view-topbar"
          style={{
            background: 'var(--reflect-bg)',
            borderBottom: '1px solid var(--reflect-border)',
          }}
        >
          <Link href="/?reflect=write" className="letters-home-btn">
            ← Write yours
          </Link>
          <span
            className="letters-view-brand"
            style={{ color: 'var(--reflect-mist)' }}
          >
            a quiet <em style={{ color: 'var(--reflect-accent)' }}>place</em>
          </span>
          <Link
            href="/?reflect=write"
            className="letters-write-btn"
            style={{
              borderColor: 'var(--reflect-border)',
              color: 'var(--reflect-mist)',
            }}
          >
            Reflect
          </Link>
        </div>

        <main className="letters-view-main">
          {loading ? (
            <div className="empty-state">
              <p>Loading…</p>
            </div>
          ) : error ? (
            <div className="empty-state">
              <h2>Could not load reflections.</h2>
              <p>Please try again in a moment.</p>
              <button
                type="button"
                className="reflect-submit-btn"
                onClick={() => void retryLoad()}
              >
                Try again
              </button>
            </div>
          ) : !current ? (
            <div className="empty-state">
              <h2>No reflections yet.</h2>
              <p>Be the first to leave one.</p>
              <Link href="/?reflect=write" className="btn-primary">
                Write yours
              </Link>
            </div>
          ) : (
            <>
              <article className="letter-archive-wrapper">
                <span
                  className="letter-archive-addressed"
                  style={{
                    color: '#54797a',
                    letterSpacing: '0.18em',
                    fontSize: '0.9rem',
                    textTransform: 'none',
                  }}
                >
                  {current.question}
                </span>
                <div className="letter-archive-text">
                  <RichParagraphs text={current.content} />
                </div>
                <div className="letter-meta-row">
                  <button
                    type="button"
                    className={`reached-btn ${isReached ? 'noted' : ''}`}
                    onClick={() =>
                      setReachedIds((prev) => ({
                        ...prev,
                        [current.id]: true,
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
                      {timeAgo(current.created_at)}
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
                  {reflections.length > 1 ? (
                    <button
                      type="button"
                      className="archive-shuffle-btn"
                      onClick={pickAnother}
                    >
                      Another reflection
                    </button>
                  ) : null}
                  {hasMore && index >= reflections.length - 1 ? (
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
                  disabled={index >= reflections.length - 1}
                >
                  Next →
                </button>
              </div>
            </>
          )}
        </main>

        <footer
          className="letters-view-footer"
          style={{ background: '#e2e8e8' }}
        >
          <div className="footer-logo" style={{ color: 'var(--reflect-mist)' }}>
            a quiet place
          </div>
          <p style={{ color: 'var(--reflect-mist)' }}>
            Reflections left behind by strangers.
            <br />
            <span style={{ opacity: 0.72 }}>Anonymous. Honest. Real.</span>
          </p>
        </footer>
      </div>
    </div>
  );
}
