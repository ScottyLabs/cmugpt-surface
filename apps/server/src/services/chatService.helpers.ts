import { and, desc, eq, or } from "drizzle-orm";
import { db } from "../db/index.ts";
import { chats, messages } from "../db/schema.ts";
import { fetchChatTitle } from "../lib/agentClient.ts";
import { agentUserId } from "../lib/agentUserId.ts";
import { BadRequestError, NotFoundError } from "../middlewares/errorHandler.ts";
import type { ChatListItemDto, ChatRow, MessageDto, MessageRow } from "./chatService.types.ts";

export const DEFAULT_CHAT_TITLE = "New chat";

// The agent rejects longer queries with a 400. Fail before persisting the user row, or the chat keeps a message that can never get a reply.
const MAX_MESSAGE_CHARS = 8_000;

export function titleFromFirstMessage(content: string): string {
  const line = content.trim().split("\n")[0]?.trim() ?? "";
  if (!line) {
    return DEFAULT_CHAT_TITLE;
  }
  if (line.length <= 80) {
    return line;
  }
  return `${line.slice(0, 77)}...`;
}

export function messageRowToDto(row: MessageRow): MessageDto {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
    cmuMaps: row.cmuMaps ?? null,
    savedMemory: row.savedMemory ?? null,
  };
}

export function chatRowToListDto(row: ChatRow): ChatListItemDto {
  return {
    id: row.id,
    title: row.title,
    starred: row.starred,
    isPublic: row.isPublic,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getOwnedChat(chatId: string, userSub: string): Promise<ChatRow | undefined> {
  const [row] = await db
    .select()
    .from(chats)
    .where(and(eq(chats.id, chatId), eq(chats.userSub, userSub)))
    .limit(1);
  return row;
}

export async function getReadableChat(
  chatId: string,
  userSub: string,
): Promise<ChatRow | undefined> {
  const [row] = await db
    .select()
    .from(chats)
    .where(and(eq(chats.id, chatId), or(eq(chats.userSub, userSub), eq(chats.isPublic, true))))
    .limit(1);
  return row;
}

async function touchChatAfterUserMessage(chatId: string): Promise<void> {
  await db.update(chats).set({ updatedAt: new Date() }).where(eq(chats.id, chatId));
}

/** Generate a title for an untitled chat.
 *
 * Request the title alongside the chat response, using the same Agent user ID
 * for usage accounting. Fall back to a truncated message if title generation
 * fails. If the Agent returns "New chat" for a flagged message, leave the chat
 * untitled so a later message can trigger another attempt. Update the title
 * only if it is still the default, preserving any concurrent manual rename. */
export async function upgradeChatTitle(
  chatId: string,
  userSub: string,
  firstMessage: string,
): Promise<void> {
  const title =
    (await fetchChatTitle(firstMessage, agentUserId(userSub))) ??
    titleFromFirstMessage(firstMessage);
  if (title === DEFAULT_CHAT_TITLE) {
    return;
  }
  await db
    .update(chats)
    .set({ title })
    .where(and(eq(chats.id, chatId), eq(chats.title, DEFAULT_CHAT_TITLE)));
}

/** Select up to 200 recent messages, then restore chronological order and
 *  exclude the current user message. In longer chats, older messages are
 *  omitted from the conversation history sent to the Agent. */
async function fetchMessageHistoryExcluding(
  chatId: string,
  excludeId: string | undefined,
): Promise<{ role: string; content: string }[]> {
  const history = await db
    .select()
    .from(messages)
    .where(eq(messages.chatId, chatId))
    .orderBy(desc(messages.createdAt))
    .limit(200);
  history.reverse();
  return history
    .filter((m) => m.id !== excludeId)
    .map((m) => ({ role: m.role, content: m.content }));
}

/** Persist user message, touch the chat, return rows for agent context.
 * `titledByThisMessage` is true while the chat still has the default title,
 * which triggers title generation for this message. */
export async function prepareAssistantTurn(
  chatId: string,
  userSub: string,
  content: string,
): Promise<{
  userRow: MessageRow;
  messageHistory: { role: string; content: string }[];
  titledByThisMessage: boolean;
}> {
  const trimmed = content.trim();
  if (!trimmed) {
    throw new BadRequestError("Message content is required");
  }
  if (trimmed.length > MAX_MESSAGE_CHARS) {
    throw new BadRequestError(
      `Message is too long (max ${MAX_MESSAGE_CHARS.toLocaleString("en-US")} characters)`,
    );
  }

  const chat = await getOwnedChat(chatId, userSub);
  if (chat === undefined) {
    throw new NotFoundError("Chat not found");
  }

  const [userRow] = await db
    .insert(messages)
    .values({
      chatId,
      role: "user",
      content: trimmed,
    })
    .returning();

  await touchChatAfterUserMessage(chatId);

  const messageHistory = await fetchMessageHistoryExcluding(chatId, userRow?.id);

  if (userRow === undefined) {
    throw new Error("Failed to persist user message");
  }

  return { userRow, messageHistory, titledByThisMessage: chat.title === DEFAULT_CHAT_TITLE };
}
