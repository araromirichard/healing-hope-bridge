import { PhotoStrip } from "@/components/PhotoStrip";
import { GetInvolvedSection } from "@/components/GetInvolvedSection";
import { pageMetadata } from "@/lib/i18n/meta";
import { INTENTS, type Intent } from "@/lib/validation";

export const generateMetadata = () => pageMetadata("getInvolved");

export default async function GetInvolvedPage({ searchParams }: { searchParams: Promise<{ intent?: string | string[] }> }) {
  const { intent } = await searchParams;
  const requested = (Array.isArray(intent) ? intent : [intent]).filter((i): i is Intent => INTENTS.includes(i as Intent));
  return (
    <>
      <GetInvolvedSection initialIntents={requested} heading="h1" />
      <PhotoStrip place="volunteer" fallback={false} />
    </>
  );
}
