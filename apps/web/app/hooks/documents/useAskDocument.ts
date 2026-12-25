import { useMutation } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { ApiError } from "../../lib/api-error";
import { documentsService } from "../../services/documents.service";
import type { QaSource } from "../../types/documents";

// The mutation gives us loading/error state; the streamed text lives in local state
export function useAskDocument(documentId: string) {
  const [answer, setAnswer] = useState("");
  const [sources, setSources] = useState<QaSource[]>([]);
  const [cited, setCited] = useState<number[]>([]);
  const [notFound, setNotFound] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const mutation = useMutation({
    mutationFn: async (question: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setAnswer("");
      setSources([]);
      setCited([]);
      setNotFound(false);

      try {
        await documentsService.ask(
          documentId,
          question,
          (event) => {
            if (event.type === "sources") setSources(event.sources);
            else if (event.type === "token")
              setAnswer((prev) => prev + event.text);
            else if (event.type === "done") {
              setCited(event.cited);
              setNotFound(event.notFound);
            } else throw new ApiError(500, event.message);
          },
          controller.signal,
        );
      } catch (e) {
        // "Stop" was pressed: keep what we have, no error
        if (e instanceof DOMException && e.name === "AbortError") return;
        throw e;
      }
    },
  });

  return {
    ask: mutation.mutate,
    isPending: mutation.isPending,
    error: mutation.error,
    answer,
    sources,
    cited,
    notFound,
    stop: () => abortRef.current?.abort(),
  };
}
