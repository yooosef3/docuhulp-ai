"use client";

import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { AlertList } from "../../components/documents/AlertList";
import { AskPanel } from "../../components/documents/AskPanel";
import { ClauseList } from "../../components/documents/ClauseList";
import { FactsCard } from "../../components/documents/FactsCard";
import { useDeleteDocument } from "../../hooks/documents/useDeleteDocument";
import { useDocument } from "../../hooks/documents/useDocument";
import { useDocumentAlerts } from "../../hooks/documents/useDocumentAlerts";
import { useDocumentChunks } from "../../hooks/documents/useDocumentChunks";
import { isProcessing } from "../../lib/document-status";
import { SEVERITY_RANK } from "../../lib/severity";
import type { AlertDto, Severity } from "../../types/documents";

export default function DocumentPage() {
  const { id } = useParams<{ id: string }>();
  // key = id, so the selection resets when you open another document
  return <DocumentView key={id} id={id} />;
}

function scrollToClause(position: number) {
  window.document
    .getElementById(`clause-${position}`)
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
}

function DocumentView({ id }: { id: string }) {
  const router = useRouter();
  const document = useDocument(id);
  const doc = document.data;
  const ready = doc?.status === "ready";
  const chunks = useDocumentChunks(id, ready);
  const alerts = useDocumentAlerts(id, ready);
  const remove = useDeleteDocument();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [citedPosition, setCitedPosition] = useState<number | null>(null);

  const alertList = useMemo(() => alerts.data ?? [], [alerts.data]);

  // The most severe alert per clause decides its highlight colour
  const severityByPosition = useMemo(() => {
    const map = new Map<number, Severity>();
    for (const a of alertList) {
      if (a.chunkPosition === null) continue;
      const current = map.get(a.chunkPosition);
      if (!current || SEVERITY_RANK[a.severity] < SEVERITY_RANK[current]) {
        map.set(a.chunkPosition, a.severity);
      }
    }
    return map;
  }, [alertList]);

  const alertPosition =
    alertList.find((a) => a.id === selectedId)?.chunkPosition ?? null;
  const selectedPosition = citedPosition ?? alertPosition;

  function selectAlert(a: AlertDto) {
    setSelectedId(a.id);
    setCitedPosition(null);
    if (a.chunkPosition !== null) scrollToClause(a.chunkPosition);
  }

  function selectCitation(position: number) {
    setSelectedId(null);
    setCitedPosition(position);
    scrollToClause(position);
  }

  function onDelete() {
    if (!window.confirm("Delete this document and its analysis permanently?"))
      return;
    remove.mutate(id, { onSuccess: () => router.push("/documents") });
  }

  if (document.isPending) return <p className="text-slate-600">Loading…</p>;
  if (!doc) {
    return (
      <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-800">
        {document.error?.message ?? "Could not load the document"}
      </p>
    );
  }

  const errorMessage =
    remove.error?.message ?? chunks.error?.message ?? alerts.error?.message;

  return (
    <div>
      <div className="mb-4 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold">{doc.filename}</h1>
          <p className="text-sm text-slate-600">
            {doc.docType === "rental_contract"
              ? "Dutch rental contract"
              : "Document"}
            {doc.pageCount ? ` · ${doc.pageCount} page(s)` : ""} · status:{" "}
            {doc.status}
          </p>
        </div>
        <button
          onClick={onDelete}
          disabled={remove.isPending}
          className="h-10 shrink-0 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold hover:bg-red-50 disabled:opacity-60"
        >
          {remove.isPending ? "Deleting…" : "Delete"}
        </button>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-red-800"
        >
          {errorMessage}
        </p>
      )}

      {isProcessing(doc.status) && (
        <p className="rounded-lg bg-sky-50 px-4 py-3 text-sky-900">
          Processing the document… this page updates automatically.
        </p>
      )}

      {doc.status === "failed" && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-red-800">
          Processing failed: {doc.errorMessage ?? "unknown error"}
        </p>
      )}

      {ready && (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <ClauseList
            chunks={chunks.data ?? []}
            severityByPosition={severityByPosition}
            selectedPosition={selectedPosition}
          />
          <aside className="flex flex-col gap-4">
            <FactsCard facts={doc.facts} />
            <AlertList
              alerts={alertList}
              docType={doc.docType}
              selectedId={selectedId}
              onSelect={selectAlert}
            />
            <AskPanel documentId={id} onCite={selectCitation} />
            <p className="text-xs text-slate-500">
              This tool helps you understand documents. It is not legal advice.
              For disputes, contact the Huurcommissie or Huurteam.
            </p>
          </aside>
        </div>
      )}
    </div>
  );
}
