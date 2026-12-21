"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="container page-space">
      <section className="empty">
        <h1>Something went wrong</h1>
        <p>Try loading the page again.</p>
        <button className="button" onClick={reset}>
          Try again
        </button>
      </section>
    </div>
  );
}
