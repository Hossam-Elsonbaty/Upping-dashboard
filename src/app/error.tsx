"use client";
import { ErrorState } from "@/components/ui";
export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main>
      <ErrorState retry={retry} />
    </main>
  );
}
