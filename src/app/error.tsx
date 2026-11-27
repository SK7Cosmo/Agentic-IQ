'use client';

export default function AppError({ retry }: { retry: () => void }) {
  return (
    <section className="min-h-[60vh] flex flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-2xl font-bold text-deep-ink">Unable to load this page</h1>
      <button onClick={retry} className="rounded-xl bg-electric-indigo px-5 py-2.5 text-sm font-bold text-white">
        Try again
      </button>
    </section>
  );
}
