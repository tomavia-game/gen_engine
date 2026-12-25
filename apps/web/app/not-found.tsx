import { NotFoundCard } from "../components/NotFoundCard";
import { SiteHeader } from "../components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <NotFoundCard title="Nothing on this shelf" text="This page doesn’t exist. Perhaps one of these will do instead." />
      </main>
    </>
  );
}
