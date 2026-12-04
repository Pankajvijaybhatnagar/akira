"use client";

import Link from "next/link";
import { useEffect } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button, Card, EmptyState } from "@/components/admin/ui";

/** Shown instead of a blank screen if anything on the profile page fails to render. */
export default function CandidateProfileError({ error, reset }) {
  useEffect(() => {
    console.error("Candidate profile failed to render:", error);
  }, [error]);

  return (
    <Card>
      <EmptyState
        icon={AlertTriangle}
        title="This profile couldn't be displayed"
        text="Something in this candidate's data couldn't be shown. Try again, or go back to the list."
        action={
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={reset}><RefreshCw className="h-3.5 w-3.5" /> Try again</Button>
            <Link href="/admin/candidates" className="inline-flex h-9 items-center rounded-xl px-3 text-sm font-semibold text-brand-500 hover:bg-brand-50">Back to candidates</Link>
          </div>
        }
      />
    </Card>
  );
}
