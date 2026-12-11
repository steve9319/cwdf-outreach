"use client";
import { useParams } from "next/navigation";
import { HouseholdDetailScreen } from "@/components/screens/household-detail";
export default function Page() {
  const params = useParams<{ id: string }>();
  return <HouseholdDetailScreen householdId={params.id} />;
}
