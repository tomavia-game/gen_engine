import type { Metadata } from "next";
import { FeedbackList } from "./FeedbackList";

export const metadata: Metadata = {
  title: "Player feedback",
  robots: { index: false, follow: false },
};

export default function FeedbackPage() {
  return (
    <div className="page">
      <FeedbackList />
    </div>
  );
}
