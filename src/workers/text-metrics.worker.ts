import { calculateTextMetrics } from '../lib/text-metrics';

type MetricsRequest = { id: number; text: string };
type MetricsWorkerScope = {
  onmessage: ((event: MessageEvent<MetricsRequest>) => void) | null;
  postMessage(message: unknown): void;
};

const workerScope = self as unknown as MetricsWorkerScope;

workerScope.onmessage = (event: MessageEvent<MetricsRequest>) => {
  const { id, text } = event.data;
  workerScope.postMessage({ id, metrics: calculateTextMetrics(text) });
};
