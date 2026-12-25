import { NotFoundCard } from "../components/NotFoundCard";
import { SiteHeader } from "../components/SiteHeader";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main">
        <NotFoundCard title="Page not found" text="There is no page at this address. You can look through the gallery or make a game." />
      </main>
    </>
  );
}
