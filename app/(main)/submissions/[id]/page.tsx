"use client";
import { useParams } from "next/navigation";
import { SubmissionDetailScreen } from "@/components/screens/records";
export default function Page() {
  const params = useParams<{ id: string }>();
  return <SubmissionDetailScreen submissionId={params.id} />;
}
