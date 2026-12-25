"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useAskDocument } from "../../hooks/documents/useAskDocument";
import { askSchema, type AskFormValues } from "../../schemas/ask.schema";

const EXAMPLES = [
  "How much is the deposit?",
  "What happens if I leave early?",
  "Can the landlord raise the rent?",
];

type Props = {
  documentId: string;
  onCite: (position: number) => void;
};

export function AskPanel({ documentId, onCite }: Props) {
  const ask = useAskDocument(documentId);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<AskFormValues>({
    resolver: zodResolver(askSchema),
    defaultValues: { question: "" },
  });

  const onSubmit = (values: AskFormValues) => ask.ask(values.question);

  // A finished answer that cites nothing is not grounded in the document: warn the reader
  const ungrounded =
    !ask.isPending &&
    ask.answer !== "" &&
    ask.cited.length === 0 &&
    !ask.notFound;

  const sourceLabel = (position: number) =>
    ask.sources.find((s) => s.position === position)?.heading ??
    `Clause ${position}`;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <h2 className="mb-3 font-bold">Ask about this document</h2>

      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-2"
      >
        <label htmlFor="question" className="sr-only">
          Your question
        </label>
        <input
          id="question"
          type="text"
          placeholder="Ask in English…"
          aria-invalid={errors.question ? true : undefined}
          aria-describedby={errors.question ? "question-error" : undefined}
          className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
          {...register("question")}
        />
        {errors.question && (
          <p id="question-error" className="text-sm text-red-700">
            {errors.question.message}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={ask.isPending}
            className="h-9 flex-1 rounded-lg bg-sky-800 text-sm font-semibold text-white hover:bg-sky-900 disabled:opacity-60"
          >
            {ask.isPending ? "Answering…" : "Ask"}
          </button>
          {ask.isPending && (
            <button
              type="button"
              onClick={ask.stop}
              className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-semibold hover:bg-slate-50"
            >
              Stop
            </button>
          )}
        </div>
      </form>

      <div className="mt-2 flex flex-wrap gap-1">
        {EXAMPLES.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => setValue("question", q)}
            className="rounded-full border border-slate-200 px-2 py-1 text-xs text-slate-700 hover:bg-slate-50"
          >
            {q}
          </button>
        ))}
      </div>

      {ask.isPending && !ask.answer && (
        <p className="mt-3 text-sm text-slate-600">
          Thinking… the first answer can take a minute while the model loads.
        </p>
      )}

      {ask.error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {ask.error.message}
        </p>
      )}

      <div
        aria-live="polite"
        className="mt-3 text-sm leading-relaxed text-slate-800"
      >
        {ask.answer}
      </div>

      {ungrounded && (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          This answer does not point to a clause of the document, so it may be
          wrong. Check the clauses on the left yourself.
        </p>
      )}

      {ask.notFound && (
        <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
          The document does not seem to cover this. If you expected it to, try
          different words.
        </p>
      )}

      {ask.cited.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {ask.cited.map((position) => (
            <button
              key={position}
              type="button"
              onClick={() => onCite(position)}
              className="rounded-full bg-sky-100 px-2 py-1 text-xs font-semibold text-sky-900 hover:bg-sky-200"
            >
              [{position}] {sourceLabel(position)}
            </button>
          ))}
        </div>
      )}

      <p className="mt-3 text-xs text-slate-500">
        Answers come from a small model running on this computer and can be
        wrong. Always check the cited clause.
      </p>
    </div>
  );
}
