import type { Metadata } from "next";
import { PlayDataList } from "./PlayDataList";

export const metadata: Metadata = {
  title: "Play data",
  robots: { index: false, follow: false },
};

export default function PlayDataPage() {
  return (
    <div className="page">
      <PlayDataList />
    </div>
  );
}
