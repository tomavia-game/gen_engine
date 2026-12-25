import { NotFoundCard } from "../../../components/NotFoundCard";

export default function GameNotFound() {
  return (
    <NotFoundCard
      title="This game wandered off"
      text="We couldn’t find a game at this link. Check the link for typos, or pick another game in the gallery."
    />
  );
}
