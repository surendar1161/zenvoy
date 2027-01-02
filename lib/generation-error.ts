/** The message to show on the website when an AI generation request was refused. */
export async function generationError(res: Response): Promise<Error> {
  const body = (await res.json().catch(() => null)) as { error?: string; code?: string } | null;
  if (body?.code === "plan_limit") return new Error(`${body.error} Upgrade on the Subscription page to create more.`);
  return new Error("Generation failed. Please try again.");
}
