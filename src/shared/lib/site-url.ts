const PRODUCTION_URL = "https://sketchly.egsaher979.workers.dev";

export const siteUrl =
  process.env.NODE_ENV === "production"
    ? PRODUCTION_URL
    : (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
