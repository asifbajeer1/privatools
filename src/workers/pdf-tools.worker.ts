import { PdfSettingError, runPdfTask, type PdfTask, type PdfTaskOptions } from '../lib/pdf/operations';

type Request = { id: number; task: PdfTask; files: ArrayBuffer[]; options: PdfTaskOptions };
const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<Request>) => void) | null;
  postMessage: (message: unknown, transfer?: Transferable[]) => void;
};

workerScope.onmessage = async (event: MessageEvent<Request>) => {
  const { id, task, files, options } = event.data;
  try {
    const output = await runPdfTask(task, files.map((buffer) => new Uint8Array(buffer)), options);
    const transfers = output.map((item) => item.bytes.buffer as ArrayBuffer);
    workerScope.postMessage({ id, output }, transfers);
  } catch (error) {
    workerScope.postMessage({
      id,
      error: error instanceof Error ? error.message : 'The PDF operation could not be completed.',
      field: error instanceof PdfSettingError ? error.field : undefined,
    });
  }
};
