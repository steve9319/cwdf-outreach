"use client";
import Link from "next/link";
import { Guard } from "@/components/shell";
export default function Page() {
  return (
    <Guard>
      <h1 className="mb-4 text-3xl font-bold text-navy">Door-to-Door Visit</h1>
      <div className="grid gap-3">
        <Link href="/visits/quick" className="min-h-20 rounded-2xl bg-navy px-4 py-4 text-lg font-bold text-white">Quick visit</Link>
        <Link href="/visits/full" className="min-h-20 rounded-2xl bg-white px-4 py-4 text-lg font-bold text-navy">Full household visit</Link>
      </div>
    </Guard>
  );
}
