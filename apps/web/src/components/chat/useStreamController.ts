import { useEffect, useRef, useState } from "react";
import { StreamBuffer } from "./StreamBuffer.ts";
import type { CmuMapsPayload } from "./types.ts";

/** Manage the status shown before streamed answer text arrives. Skip redundant state updates when processing text deltas. */
function useStreamStatus() {
  const [streamStatus, setStreamStatusState] = useState<string | null>(null);
  // Update the ref synchronously rather than through useLatestRef. A status event and a text delta can arrive in the same network chunk, so the delta may be processed before React commits the new status.
  const streamStatusRef = useRef<string | null>(null);

  function setStreamStatus(value: string | null) {
    streamStatusRef.current = value;
    setStreamStatusState(value);
  }

  function clearStreamStatus() {
    if (streamStatusRef.current !== null) {
      setStreamStatus(null);
    }
  }

  return { streamStatus, setStreamStatus, clearStreamStatus };
}

/** One AbortController per send, so Stop can cancel the request in flight. */
function useStreamRequest() {
  const requestRef = useRef<AbortController | null>(null);
  return {
    beginRequest: () => {
      const controller = new AbortController();
      requestRef.current = controller;
      return controller.signal;
    },
    stopStream: () => {
      requestRef.current?.abort();
    },
  };
}

export function useStreamController(chatId: string | undefined) {
  const [streamChatId, setStreamChatId] = useState<string>();
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const { streamStatus, setStreamStatus, clearStreamStatus } = useStreamStatus();
  const [streamingCmuMaps, setStreamingCmuMaps] = useState<CmuMapsPayload | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
  const request = useStreamRequest();
  const [buffer] = useState(
    () =>
      new StreamBuffer((chunk) => {
        setStreamingText((current) => current + chunk);
      }),
  );

  useEffect(() => {
    return () => {
      buffer.dispose();
    };
  }, [buffer]);

  function resetStreamingBuffer() {
    buffer.reset();
    setStreamingText("");
    setStreamStatus(null);
    setStreamingCmuMaps(null);
  }

  return {
    isStreaming,
    isStreamingHere: isStreaming && streamChatId === chatId,
    streamChatId,
    setStreamChatId,
    setIsStreaming,
    streamingText,
    streamStatus,
    setStreamStatus,
    clearStreamStatus,
    streamingCmuMaps,
    setStreamingCmuMaps,
    streamError: streamChatId === chatId ? streamError : null,
    setStreamError,
    enqueueStreamingText: (text: string) => {
      buffer.enqueue(text);
    },
    waitForStreamingFlush: () => buffer.waitForFlush(),
    resetStreamingBuffer,
    ...request,
  };
}

export type StreamController = ReturnType<typeof useStreamController>;
