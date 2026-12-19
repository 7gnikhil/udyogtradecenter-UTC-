import { goals, validCategory, suggestQuestions } from "../../../industries";
// Stateless public matching. No database, external inference or company identifiers.
export async function POST(req: Request) {
  try {
    const reader = req.body?.getReader();
    if (!reader) throw Error();
    const decoder = new TextDecoder();
    let bytes = 0,
      text = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 4096) {
        await reader.cancel();
        throw Error();
      }
      text += decoder.decode(value, { stream: true });
    }
    const { category, summary, goal } = JSON.parse(text + decoder.decode());
    if (
      typeof category !== "string" ||
      !validCategory(category) ||
      typeof summary !== "string" ||
      summary.length > 300 ||
      !goals.includes(goal)
    )
      throw Error();
    return Response.json(suggestQuestions(category, summary, goal), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "Invalid business description" },
      { status: 400 },
    );
  }
}
