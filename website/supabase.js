import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

export const db = createClient(
  "https://bqbphhzlulrlyakztzic.supabase.co",
  "sb_publishable_L3iHyoSEPIYpHzQ0hO1nGg_ukQHkRLj"
);

export function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

export function statusColor(value) {
  return /^#[0-9a-f]{6}$/i.test(value || "") ? value : "#a99aff";
}
