"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { buildInternalSummary, buildWhatsAppSummary, type SummaryInput } from "@/lib/domain/summaries";

export function SummaryPanel({ input, allowInternal }: { input: SummaryInput; allowInternal: boolean }) {
  const safe = buildWhatsAppSummary(input);
  const internal = allowInternal ? buildInternalSummary(input) : "";
  const [copied, setCopied] = useState("");

  async function copy(text: string, label: string) {
    await navigator.clipboard.writeText(text);
    setCopied(label);
  }

  async function shareSafe() {
    if (navigator.share) {
      await navigator.share({ title: "CDWF Household Outreach", text: safe });
      return;
    }
    await copy(safe, "WhatsApp-safe summary copied");
  }

  return (
    <section className="mt-6 rounded-2xl bg-white p-4 shadow-sm">
      <h2 className="text-xl font-bold text-navy">Summaries</h2>
      <p className="mt-1 text-sm text-ink/70">External sharing uses the WhatsApp-safe summary. It leaves out names, contact numbers, addresses, race, child details, and remarks.</p>
      <pre data-testid="whatsapp-summary" className="mt-3 overflow-x-auto whitespace-pre-wrap rounded-xl bg-paper p-3 text-sm">
        {safe}
      </pre>
      <div className="mt-3 grid gap-2">
        <Button type="button" onClick={() => copy(safe, "WhatsApp-safe summary copied")}>
          Copy WhatsApp-safe summary
        </Button>
        <Button type="button" variant="outline" onClick={() => void shareSafe()}>
          Share safe summary
        </Button>
      </div>
      {allowInternal ? (
        <div className="mt-4">
          <h3 className="font-bold">Internal authorised summary</h3>
          <p className="text-sm text-banner">Do not paste this into WhatsApp or other external chats.</p>
          <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-xl bg-paper p-3 text-sm">{internal}</pre>
          <Button type="button" className="mt-2" variant="outline" onClick={() => copy(internal, "Internal summary copied")}>
            Copy internal summary
          </Button>
        </div>
      ) : null}
      {copied ? (
        <p className="mt-2 text-sm font-semibold text-leaf" role="status">
          {copied}
        </p>
      ) : null}
    </section>
  );
}
