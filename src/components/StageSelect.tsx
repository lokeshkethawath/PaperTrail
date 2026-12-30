"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ALL_STAGES, STAGE_LABELS } from "@/lib/domain/types";

/** Stage filter that updates the URL as soon as it changes (filters live in the URL). */
export function StageSelect({ value }: { value: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <select
      aria-label="Filter by stage"
      value={value}
      onChange={(e) => {
        const next = new URLSearchParams(params.toString());
        if (e.target.value) next.set("stage", e.target.value);
        else next.delete("stage");
        const qs = next.toString();
        router.push(qs ? `${pathname}?${qs}` : pathname);
      }}
    >
      <option value="">All stages</option>
      {ALL_STAGES.map((s) => (
        <option key={s} value={s}>
          {STAGE_LABELS[s]}
        </option>
      ))}
    </select>
  );
}
