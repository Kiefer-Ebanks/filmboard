// File: CastPage.tsx
// An idea's cast: everyone in the story, as cards with their portrait, name,
// role and what they want. Tap a card to open their profile. Add someone
// with the box at the bottom.

import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import CastNav from "../components/CastNav.tsx";
import Portrait from "../components/Portrait.tsx";
import PremiseStrip from "../components/PremiseStrip.tsx";
import { createCharacter, useCharacters, useParticipants } from "../data/characters.ts";
import { useIdea } from "../data/ideas.ts";
import NotFoundPage from "./NotFoundPage.tsx";

export default function CastPage() {
  const { ideaId } = useParams();
  const idea = useIdea(ideaId);
  const cast = useCharacters(ideaId);
  const links = useParticipants(ideaId);
  const navigate = useNavigate();
  const [name, setName] = useState("");

  if (idea === undefined || cast === undefined || links === undefined) return null; // still loading
  if (idea === null) return <NotFoundPage />;

  // How many events each character is in, shown on their card.
  const eventCount = new Map<string, number>();
  for (const link of links) eventCount.set(link.characterId, (eventCount.get(link.characterId) ?? 0) + 1);

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    const character = await createCharacter(idea!.id, { name });
    setName("");
    navigate(`/ideas/${idea!.id}/cast/c/${character.id}`); // straight to their profile
  }

  return (
    <section className="page">
      <PremiseStrip idea={idea} />
      <h1 className="page-title on-paper">Cast</h1>
      <CastNav ideaId={idea.id} />

      {cast.length === 0 ? (
        <div className="card">
          <p>Who's in this story? Add your first character below, then fill in what they want and need.</p>
        </div>
      ) : (
        <ul className="cast-grid">
          {cast.map((character) => (
            <li key={character.id}>
              <Link to={`/ideas/${idea.id}/cast/c/${character.id}`} className="card cast-card">
                <Portrait character={character} size={56} />
                <span className="cast-card-text">
                  <strong>{character.name || "Unnamed"}</strong>
                  {character.role ? (
                    <span className="cast-role" style={{ color: character.color }}>
                      {character.role}
                    </span>
                  ) : null}
                  {character.want ? <span className="muted small">Wants: {character.want}</span> : null}
                  <span className="muted small">
                    {eventCount.get(character.id) ?? 0} {eventCount.get(character.id) === 1 ? "event" : "events"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <form className="card stack" onSubmit={add}>
        <label className="field">
          <span>Add a character</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" />
        </label>
        <button type="submit" className="button button-primary" disabled={!name.trim()}>
          Add character
        </button>
      </form>
    </section>
  );
}
