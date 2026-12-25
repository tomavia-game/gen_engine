import { NotFoundCard } from "../../../components/NotFoundCard";

export default function GameNotFound() {
  return (
    <NotFoundCard
      title="Game not found"
      text="There is no game at this link. Check that you have the whole link, or pick another game in the gallery."
    />
  );
}
