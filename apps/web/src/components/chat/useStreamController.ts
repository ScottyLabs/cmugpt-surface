import { useEffect, useRef, useState } from "react";
import { StreamBuffer } from "./StreamBuffer.ts";
import type { CmuMapsPayload } from "./types.ts";

/** The status line shown before the answer text arrives. `clearStreamStatus` runs on every delta event, so it skips the state update when no status is showing, which saves a React commit per delta. */
function useStreamStatus() {
  const [streamStatus, setStreamStatusState] = useState<string | null>(null);
  // Holds the latest status set, including one React has not rendered yet. A single network chunk can carry a status event and a delta, so a ref updated after commit (useLatestRef) could miss a status that still needs clearing.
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

export function useStreamController() {
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingText, setStreamingText] = useState("");
  const { streamStatus, setStreamStatus, clearStreamStatus } = useStreamStatus();
  const [streamingCmuMaps, setStreamingCmuMaps] = useState<CmuMapsPayload | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);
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
    setIsStreaming,
    streamingText,
    streamStatus,
    setStreamStatus,
    clearStreamStatus,
    streamingCmuMaps,
    setStreamingCmuMaps,
    streamError,
    setStreamError,
    enqueueStreamingText: (text: string) => {
      buffer.enqueue(text);
    },
    waitForStreamingFlush: () => buffer.waitForFlush(),
    resetStreamingBuffer,
  };
}

export type StreamController = ReturnType<typeof useStreamController>;
