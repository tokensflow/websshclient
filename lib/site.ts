export const SITE_URL = (process.env.SITE_URL ?? "https://websshclient.com").replace(/\/$/, "");
export const SITE_NAME = "Web SSH Client";
// Set at build time by the Docker image. Self-hosted builds have no waitlist
// and send no analytics events: those belong to websshclient.com.
export const SELF_HOSTED = process.env.NEXT_PUBLIC_SELF_HOSTED === "1";
