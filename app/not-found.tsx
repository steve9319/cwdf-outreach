import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold text-navy">Page not found</h1>
      <Link href="/" className="mt-4 inline-flex min-h-12 items-center font-semibold text-leaf">
        Return to CDWF Outreach
      </Link>
    </main>
  );
}
