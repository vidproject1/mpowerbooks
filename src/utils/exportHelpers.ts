declare global {
  interface Window {
    electronAPI?: {
      isDesktop: boolean;
      platform: string;
      savePDF: (defaultName: string) => Promise<{ canceled: boolean; filePath?: string }>;
      saveFile: (payload: {
        defaultName: string;
        content: string;
        filterName?: string;
        extensions?: string[];
      }) => Promise<{ canceled: boolean; filePath?: string }>;
      print: () => Promise<boolean>;
      dbLoad: () => Promise<{ ok: boolean; data: unknown; dbPath: string; error?: string }>;
      dbSave: (payload: unknown) => Promise<{ ok: boolean; dbPath: string; error?: string }>;
      dbInfo: () => Promise<{ dbPath: string; userDataDir: string }>;
    };
  }
}

export async function exportTextFile(
  defaultName: string,
  content: string,
  filterName = 'CSV File',
  extensions = ['csv']
): Promise<boolean> {
  if (window.electronAPI?.saveFile) {
    const res = await window.electronAPI.saveFile({ defaultName, content, filterName, extensions });
    return !res.canceled;
  }
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return true;
}

export async function exportOrPrintPDF(defaultName: string): Promise<void> {
  if (window.electronAPI?.savePDF) {
    await window.electronAPI.savePDF(defaultName);
    return;
  }
  window.print();
}

export function triggerPrint(): void {
  if (window.electronAPI?.print) {
    window.electronAPI.print();
    return;
  }
  window.print();
}
