/** Plain-text version of a conversation, without unfinished or failed answers. */
export function chatTranscript(chat) {
  const finished = (chat?.messages || []).filter((message) => message.content && !["typing", "error"].includes(message.status));
  if (!finished.length) return "";
  const turns = finished.map((message) => `${message.role === "user" ? "You" : "Knowledge workspace"}:\n${message.content}`);
  return [chat.title || "Conversation", ...turns].join("\n\n");
}
