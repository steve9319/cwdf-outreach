"use client";
import { ProfileWizard } from "@/components/forms/profile-wizard";
import { Guard } from "@/components/shell";
export default function Page() {
  return <Guard><h1 className="mb-4 text-3xl font-bold text-navy">New household profile</h1><ProfileWizard mode="profile_registration" /></Guard>;
}
