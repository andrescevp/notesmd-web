import { useEffect, useState } from "react";
import { fetchFileText } from "../../api/client";
import { errorMessage } from "../../lib/format";
import { LoadingState, StateMessage } from "../StateMessage";
import { DataTable } from "./DataTable";

interface CsvState {
  status: "loading" | "ready" | "error";
  rows: string[][];
  message?: string;
}

export interface CsvPreviewProps {
  vault: string;
  path: string;
}

export function CsvPreview({ vault, path }: CsvPreviewProps) {
  const [state, setState] = useState<CsvState>({ status: "loading", rows: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // `attempt` is a retry nonce: reading it only restarts the effect.
    void attempt;
    let active = true;
    setState({ status: "loading", rows: [] });

    const load = async () => {
      try {
        const Papa = (await import("papaparse")).default;
        const text = await fetchFileText(vault, path);
        const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
        if (parsed.errors.length > 0) {
          throw new Error(parsed.errors[0]?.message ?? "Could not parse the CSV file.");
        }
        if (active) {
          setState({ status: "ready", rows: parsed.data });
        }
      } catch (cause) {
        if (active) {
          setState({ status: "error", rows: [], message: errorMessage(cause) });
        }
      }
    };
    void load();

    return () => {
      active = false;
    };
  }, [vault, path, attempt]);

  if (state.status === "loading") {
    return <LoadingState label="Parsing CSV" />;
  }

  if (state.status === "error") {
    return (
      <StateMessage
        title="Could not preview this CSV file"
        description={state.message}
        onRetry={() => setAttempt((value) => value + 1)}
      />
    );
  }

  return <DataTable rows={state.rows} label="CSV preview" />;
}
