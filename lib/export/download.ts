import { exportBundle, type Sheet } from "@/lib/export/spreadsheet";

export function sheetsToDownload(sheets: Sheet[]) {
  return exportBundle(sheets);
}

export function downloadText(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
