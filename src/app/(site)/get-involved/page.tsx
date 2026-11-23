import type { Metadata } from "next";
import { GetInvolvedSection } from "@/components/GetInvolvedSection";
import { INTENTS, type Intent } from "@/lib/validation";

export const metadata: Metadata = {
  title: "Get involved",
  description: "Give blood, volunteer, or give food, clothes or cash with Healing & Hope Bridge.",
};

export default async function GetInvolvedPage({ searchParams }: { searchParams: Promise<{ intent?: string | string[] }> }) {
  const { intent } = await searchParams;
  const requested = (Array.isArray(intent) ? intent : [intent]).filter((i): i is Intent => INTENTS.includes(i as Intent));
  return <GetInvolvedSection initialIntents={requested} heading="h1" />;
}
