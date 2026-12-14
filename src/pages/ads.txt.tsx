import type { GetServerSideProps } from 'next';
import { buildAdsTxt } from '../lib/adsense';

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const text = buildAdsTxt(process.env.ADSENSE_PUBLISHER_ID);
  res.statusCode = text ? 200 : 404;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', text ? 'public, max-age=300' : 'no-store');
  res.end(text ?? '');
  return { props: {} };
};

export default function AdsTxt() {
  return null;
}
