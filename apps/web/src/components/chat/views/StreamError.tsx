import type { StreamController } from "../useStreamController.ts";

/** Show the error from the latest request in this chat, if there is one. */
export function StreamError({ stream }: { stream: StreamController }) {
  if (stream.streamError === null || stream.streamError === "") {
    return null;
  }
  return (
    <p className="mx-auto mt-2 max-w-3xl text-center text-red-600 text-xs">{stream.streamError}</p>
  );
}
