export type DocStatus = "uploaded" | "processing" | "ready" | "failed";
export type Severity = "high" | "medium" | "low";

export type Fact<T> = { value: T; position: number };
export type Facts = {
  monthlyRent?: Fact<number>;
  deposit?: Fact<{ amount?: number; monthsStated?: number }>;
  termMonths?: Fact<number>;
  noticeMonths?: Fact<number>;
  earlyExitFeeMonths?: Fact<number>;
  latePenaltyPerDay?: Fact<number>;
  uncappedRentIncrease?: Fact<true>;
};

export type DocumentDto = {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  docType: string;
  status: DocStatus;
  pageCount: number | null;
  errorMessage: string | null;
  facts: Facts | null;
  createdAt: string;
};

export type ChunkDto = {
  position: number;
  heading: string | null;
  content: string;
};

export type AlertDto = {
  id: string;
  ruleId: string;
  severity: Severity;
  title: string;
  explanation: string;
  chunkPosition: number | null;
  sources: string[];
  lastVerified: string;
};

export type QaSource = { position: number; heading: string | null };

export type QaEvent =
  | { type: "sources"; sources: QaSource[] }
  | { type: "token"; text: string }
  | { type: "done"; cited: number[]; notFound: boolean }
  | { type: "error"; message: string };
