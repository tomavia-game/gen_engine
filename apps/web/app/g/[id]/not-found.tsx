import { NotFoundCard } from "../../../components/NotFoundCard";

export default function GameNotFound() {
  return (
    <NotFoundCard
      title="This game wandered off"
      text="We couldn’t find a game at this link. It may have been mistyped, or it was never published. There’s plenty more in the gallery."
    />
  );
}
