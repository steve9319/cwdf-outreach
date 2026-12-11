export function Banners({ mode, testMode }: { mode: "demo" | "supabase"; testMode: boolean }) {
  return (
    <div className="grid gap-2">
      {testMode ? (
        <p className="bg-banner px-4 py-3 text-center text-sm font-bold tracking-wide text-white sm:text-base">
          TEST ENVIRONMENT — DO NOT ENTER REAL RESIDENT DATA
        </p>
      ) : (
        <p className="bg-navy px-4 py-3 text-center text-sm font-semibold text-white">Resident information is confidential and limited to authorised accounts.</p>
      )}
      {mode === "demo" ? (
        <p className="border-y border-warn/30 bg-warn-soft px-4 py-3 text-center text-sm text-warn">
          <strong>Fictitious Demo / Evaluation Mode.</strong> Supabase is not connected yet. Do not enter real resident data. This browser session keeps fictitious records in memory only and restores the sample dataset on refresh.
        </p>
      ) : testMode ? (
        <p className="border-y border-warn/30 bg-warn-soft px-4 py-3 text-center text-sm text-warn">
          Connected to the configured Supabase project. This environment is still marked as a test. Do not enter real resident data until PA has approved production use.
        </p>
      ) : null}
    </div>
  );
}
