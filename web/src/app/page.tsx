// Temporary page that shows the theme works. Zahid vai replaces it with the real home page.
export default function Home() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4 sm:p-8">
      <h1 className="text-display">WarrantyKeepers</h1>
      <p className="text-ink-muted">Every warranty, claim and repair in one place.</p>
      <div className="flex flex-col items-start gap-4 rounded-xl border bg-surface p-6">
        <h2 className="text-heading-m">The setup works</h2>
        <span className="rounded-sm bg-good-bg px-2 py-1 text-caption text-good-text">
          Active
        </span>
        <button
          type="button"
          className="h-11 rounded-lg bg-action px-4 text-body-s font-medium text-ink-inverse hover:bg-action-hover"
        >
          Button
        </button>
      </div>
    </main>
  );
}