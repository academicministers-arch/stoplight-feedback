export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { bootstrap } = await import("./lib/db/bootstrap");
    try { await bootstrap(); console.log("[db] migrations applied"); }
    catch (e) { console.error("[db] bootstrap failed:", (e as Error).message); }
  }
}
