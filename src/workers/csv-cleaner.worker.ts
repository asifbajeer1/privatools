import { processCsv, type CsvCleaningOptions } from '../lib/csv';

type CsvRequest = { id: number; input: string; options: CsvCleaningOptions };
type CsvWorkerScope = {
  onmessage: ((event: MessageEvent<CsvRequest>) => void) | null;
  postMessage(message: unknown): void;
};

const workerScope = self as unknown as CsvWorkerScope;

workerScope.onmessage = (event: MessageEvent<CsvRequest>) => {
  const { id, input, options } = event.data;
  try {
    workerScope.postMessage({ id, result: processCsv(input, options) });
  } catch (cause) {
    workerScope.postMessage({
      id,
      error: cause instanceof Error ? cause.message : 'This CSV could not be parsed.',
    });
  }
};
