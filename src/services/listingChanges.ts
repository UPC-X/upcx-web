type Handler = () => void;
const handlers = new Set<Handler>();

/** Called after this student changes a listing or a favorite, whichever screen did it. */
export function onListingsChanged(handler: Handler) {
  handlers.add(handler);
  return () => handlers.delete(handler);
}

export function notifyListingsChanged() {
  handlers.forEach((handler) => handler());
}
