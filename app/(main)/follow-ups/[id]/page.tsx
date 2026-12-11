"use client";
import { useParams } from "next/navigation";
import { FollowUpDetailScreen } from "@/components/screens/records";
export default function Page() {
  const params = useParams<{ id: string }>();
  return <FollowUpDetailScreen followUpId={params.id} />;
}
