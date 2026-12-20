import type { Metadata } from "next";
import { FeedbackList } from "./FeedbackList";

export const metadata: Metadata = {
  title: "Player feedback",
  robots: { index: false, follow: false },
};

/** The operator's page: every piece of feedback players left, with the game it is about. */
export default function FeedbackPage() {
  return (
    <div className="page">
      <FeedbackList />
    </div>
  );
}
