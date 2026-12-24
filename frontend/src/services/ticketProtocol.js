// Canonical user-facing reference; the complete UUID remains internal.
export function ticketProtocol(id) {
  return typeof id === "string" && id.length ? "#" + id.slice(0, 13).toUpperCase() : "";
}
