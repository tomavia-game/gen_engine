import type { Metadata } from "next";
import { JobFlow } from "../../../../components/make/JobFlow";

export const metadata: Metadata = {
  title: "Making your game",
  robots: { index: false, follow: false },
};

export default async function MakePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="page">
      <JobFlow id={id} />
    </div>
  );
}
