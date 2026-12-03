import { useEffect, useState } from "react";
import { fetchFileBytes, fetchFileText } from "../../api/client";
import { errorMessage } from "../../lib/format";
import { fileExtension } from "../../lib/paths";
import { LoadingState, StateMessage } from "../StateMessage";
import { DataTable } from "./DataTable";

interface PreviewSheet {
  sheet: string;
  data: readonly (readonly unknown[])[];
}

interface SpreadsheetState {
  status: "loading" | "ready" | "error";
  sheets: PreviewSheet[];
  message?: string;
}

const DELIMITED_EXTENSIONS = new Set(["csv", "tsv"]);

async function readDelimited(
  vault: string,
  path: string,
  extension: string,
): Promise<PreviewSheet[]> {
  const Papa = (await import("papaparse")).default;
  const text = await fetchFileText(vault, path);
  const parsed = Papa.parse<string[]>(text, {
    // CSV keeps papaparse's delimiter detection; TSV is forced to tabs.
    ...(extension === "tsv" ? { delimiter: "\t" } : {}),
    skipEmptyLines: true,
  });
  if (parsed.errors.length > 0) {
    throw new Error(parsed.errors[0]?.message ?? "Could not parse the delimited file.");
  }
  return [{ sheet: extension === "tsv" ? "TSV" : "CSV", data: parsed.data }];
}

async function readWorkbook(vault: string, path: string): Promise<PreviewSheet[]> {
  const readXlsxFile = (await import("read-excel-file/universal")).default;
  const buffer = await fetchFileBytes(vault, path);
  return readXlsxFile(buffer);
}

export interface SpreadsheetPreviewProps {
  vault: string;
  path: string;
}

/**
 * One viewer for delimited text and Excel workbooks: both become a list of
 * sheets and render through the same sheet selector and DataTable. CSV/TSV
 * files have a single sheet, so the selector stays hidden for them.
 */
export function SpreadsheetPreview({ vault, path }: SpreadsheetPreviewProps) {
  const extension = fileExtension(path);
  const delimited = DELIMITED_EXTENSIONS.has(extension);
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
        const sheets = delimited
          ? await readDelimited(vault, path, extension)
          : await readWorkbook(vault, path);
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
  }, [vault, path, extension, delimited, attempt]);

  if (state.status === "loading") {
    return <LoadingState label="Parsing spreadsheet" />;
  }

  if (state.status === "error") {
    return (
      <StateMessage
        title="Could not preview this table"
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
    <div data-testid="spreadsheet-preview" className="space-y-3">
      {state.sheets.length > 1 ? (
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Sheet
          <select
            aria-label="Sheet"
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
