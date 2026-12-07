import type { Metadata } from "next";
import { WorkflowPage } from "@/components/sections/WorkflowPage";
import { workflows } from "@/content/pages/workflows";

const c = workflows["guided-implant-workflow"];

export const metadata: Metadata = {
  title: { absolute: c.seoTitle },
  description: c.description,
  alternates: { canonical: c.canonical },
};

export default function Page() {
  return (
    <WorkflowPage
      c={c}
      discussFirstLinks={
        <p className="mt-3 text-sm text-ink">
          If you plan to print in-house, explore the{" "}
          <a href="/design-only-workflow/" className="underline underline-offset-2">
            design-only surgical guide workflow
          </a>
          . If you are gathering records, review{" "}
          <a href="/case-data-preparation/" className="underline underline-offset-2">
            CBCT and scan preparation
          </a>
          .
        </p>
      }
    />
  );
}
