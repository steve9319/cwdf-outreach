"use client";
import { QuickVisitForm } from "@/components/forms/quick-visit-form";
import { Guard } from "@/components/shell";
export default function Page() {
  return <Guard><h1 className="mb-4 text-3xl font-bold text-navy">Quick visit</h1><QuickVisitForm /></Guard>;
}
