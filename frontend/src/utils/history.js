export const questionsOf = (chat) => chat.messages.filter((message) => message.role === "user").map((message) => message.content);

/** Conversations with at least one question, newest first, where the title or any question contains `query`. */
export function findConversations(chats, query = "") {
  const wanted = query.trim().toLowerCase();
  return chats
    .filter((chat) => questionsOf(chat).length > 0)
    .filter((chat) => [chat.title ?? "", ...questionsOf(chat)].some((text) => text.toLowerCase().includes(wanted)))
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

/** The first paragraph of an answer as plain text: no citation numbers, headings or other markdown. */
export function shortAnswer(markdown) {
  const lines = markdown.split("\n").map((line) => line.trim());
  const first = lines.find((line) => line && !/^(#|\||```|[-*_]{3,}$)/.test(line)) ?? "";
  return first
    .replace(/^(?:[-*+>]|\d+\.)\s+/, "")
    .replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*|__|`/g, "")
    .trim();
}

/** Where an answer says it came from: its first cited source, or undefined when it cites none. */
function sourceOf(answer) {
  const cited = answer.grounded === false ? undefined : answer.sources?.find((source) => source.cited);
  return cited?.file ? { file: cited.file.split(/[\\/]/).pop(), page: cited.page } : undefined;
}

/** Every question of a conversation in order, with its short answer and source when it was answered. */
export function turnsOf(chat) {
  return chat.messages.flatMap((message, i) => {
    if (message.role !== "user") return [];
    const reply = chat.messages[i + 1];
    const answered = reply?.role === "assistant" && reply.status === "done";
    return [{
      id: message.id, chatId: chat.id, question: message.content, answered,
      time: parseInt(message.id, 10) || 0, // message ids start with the time they were asked
      answer: answered ? shortAnswer(reply.content) : "", source: answered ? sourceOf(reply) : undefined,
    }];
  });
}

/** The latest answered questions across all conversations. */
export const recentQuestions = (chats, limit) => chats.flatMap(turnsOf).filter((turn) => turn.answered).sort((a, b) => b.time - a.time).slice(0, limit);

/** The question to show for a conversation in search results: the first that contains `query`, else its first one. */
export function matchingTurn(chat, query) {
  const turns = turnsOf(chat);
  const wanted = query.trim().toLowerCase();
  return turns.find(({ question }) => question.toLowerCase().includes(wanted)) ?? turns[0];
}
