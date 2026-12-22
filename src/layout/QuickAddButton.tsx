// File: QuickAddButton.tsx
// The purple + button. It sits in the middle of the phone tab bar and in the
// desktop top bar. In phase 0 it starts a new idea; phase 1 turns it into
// the full quick add (notes, photos, filing into the inbox).

import { useNavigate } from "react-router-dom";
import Icon from "../components/Icon.tsx";

export default function QuickAddButton({ variant }: { variant: "tab" | "toolbar" }) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      className={`quick-add quick-add-${variant}`}
      aria-label="New idea"
      onClick={() => navigate("/new")}
    >
      <Icon name="plus" />
      {/* On desktop there is room for a word next to the icon */}
      {variant === "toolbar" ? <span>New</span> : null}
    </button>
  );
}
