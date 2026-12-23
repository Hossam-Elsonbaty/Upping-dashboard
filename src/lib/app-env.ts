/** Public deployment mode, fixed when Next.js builds the application. */
export function isStaging() {
  return process.env.NEXT_PUBLIC_APP_ENV === "staging";
}
