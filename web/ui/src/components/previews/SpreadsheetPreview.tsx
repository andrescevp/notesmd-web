import { useEffect, useState } from "react";
import type { Sheet } from "read-excel-file/universal";
import { fetchFileBytes } from "../../api/client";
import { errorMessage } from "../../lib/format";
import { LoadingState, StateMessage } from "../StateMessage";
import { DataTable } from "./DataTable";

interface SpreadsheetState {
  status: "loading" | "ready" | "error";
  sheets: Sheet[];
  message?: string;
}

export interface SpreadsheetPreviewProps {
  vault: string;
  path: string;
}

export function SpreadsheetPreview({ vault, path }: SpreadsheetPreviewProps) {
  const [state, setState] = useState<SpreadsheetState>({ status: "loading", sheets: [] });
  const [activeSheet, setActiveSheet] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // `attempt` is a retry nonce: reading it only restarts the effect.
    void attempt;
    let active = true;
    setState({ status: "loading", sheets: [] });

    const load = async () => {
      try {
        const readXlsxFile = (await import("read-excel-file/universal")).default;
        const buffer = await fetchFileBytes(vault, path);
        const sheets = await readXlsxFile(buffer);
        if (active) {
          setState({ status: "ready", sheets });
          setActiveSheet(0);
        }
      } catch (cause) {
        if (active) {
          setState({ status: "error", sheets: [], message: errorMessage(cause) });
        }
      }
    };
    void load();

    return () => {
      active = false;
    };
  }, [vault, path, attempt]);

  if (state.status === "loading") {
    return <LoadingState label="Parsing spreadsheet" />;
  }

  if (state.status === "error") {
    return (
      <StateMessage
        title="Could not preview this spreadsheet"
        description={state.message}
        onRetry={() => setAttempt((value) => value + 1)}
      />
    );
  }

  const sheet = state.sheets[activeSheet];
  if (!sheet) {
    return <p className="text-sm text-muted-foreground">This spreadsheet has no sheets.</p>;
  }

  return (
    <div className="space-y-3">
      {state.sheets.length > 1 ? (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Sheet
          <select
            value={activeSheet}
            onChange={(event) => setActiveSheet(Number(event.target.value))}
            className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground"
          >
            {state.sheets.map((entry, index) => (
              <option key={entry.sheet} value={index}>
                {entry.sheet}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <DataTable rows={sheet.data} label={`${sheet.sheet} sheet`} />
    </div>
  );
}
