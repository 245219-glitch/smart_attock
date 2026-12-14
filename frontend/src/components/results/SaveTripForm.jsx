import { useState } from "react";
import { Icons } from "../common/Icons";

export default function SaveTripForm({ saved, disabled, onSave }) {
  const [title, setTitle] = useState("");
  return (
    <form className="save" onSubmit={(e) => { e.preventDefault(); onSave(title); }}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name this trip"
             maxLength={120} aria-label="Trip name" />
      <button className="btn primary small" type="submit" disabled={saved || disabled}>
        <Icons.save width="16" height="16" />{saved ? "Saved" : "Save trip"}
      </button>
    </form>
  );
}
