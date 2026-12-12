// Sends an analytics event to the Worker (/api/event), which stores only the
// event name, page path, and time. waitlist_submit is recorded by the Worker
// itself when the form is submitted.
export function track(name: "terminal_connected" | "pricing_view") {
  const body = JSON.stringify({ name, path: location.pathname });
  if (navigator.sendBeacon?.(`/api/event`, new Blob([body], { type: "application/json" }))) return;
  void fetch("/api/event", { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}
