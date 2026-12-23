import type { Metadata } from "next";
import { PlayDataGame } from "../PlayDataGame";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = {
  title: "Play data",
  robots: { index: false, follow: false },
};

export default async function PlayDataGamePage({ params }: Props) {
  const { id } = await params;
  return (
    <div className="page">
      <PlayDataGame id={id} />
    </div>
  );
}
