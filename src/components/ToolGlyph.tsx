import React from 'react';

const paths: Record<string, string> = {
  pdf: 'M6 3h8l4 4v14H6z M14 3v5h5 M9 13h6 M9 17h6',
  image: 'M3 4h18v16H3z M3 16l5-5 4 4 3-3 6 6 M15 8h.01',
  text: 'M4 5h16 M12 5v14 M8 19h8',
  excel: 'M3 4h18v16H3z M3 9h18 M3 14h18 M9 4v16 M15 4v16',
  calculators: 'M5 3h14v18H5z M8 7h8 M8 12h1 M15 12h1 M8 16h1 M15 16h1',
  developer: 'm8 6-6 6 6 6 M16 6l6 6-6 6 M14 4l-4 16',
  merge: 'M4 3h7v8H4z M13 3h7v8h-7z M8 15l4 4 4-4 M12 11v8',
  split: 'M6 3h12v7H6z M12 10v4 M12 14l-6 4 M12 14l6 4 M3 18h6v3H3z M15 18h6v3h-6z',
  rotate: 'M3 12a9 9 0 1 1 3 7 M3 5v7h7',
  crop: 'M6 3v15h15 M3 6h15v15 M6 6l12 12',
  convert: 'M3 8h17l-4-4 M21 16H4l4 4',
  compress: 'M4 4l5 5 M9 4v5H4 M20 20l-5-5 M15 20v-5h5',
  resize: 'M3 3h6 M3 3v6 M21 21h-6 M21 21v-6 M3 3l7 7 M21 21l-7-7',
  delete: 'M4 7h16 M9 7V4h6v3 M6 7l1 14h10l1-14 M10 11v6 M14 11v6',
  extract: 'M4 3h10v18H4z M9 12h12 M17 8l4 4-4 4',
  json: 'M9 3H7v6l-3 3 3 3v6h2 M15 3h2v6l3 3-3 3v6h-2',
  percent: 'M5 19 19 5 M7 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6 M17 14a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
  age: 'M3 5h18v16H3z M7 3v4 M17 3v4 M3 10h18 M8 14h3 M8 17h5',
  bmi: 'M3 4h18v16H3z M7 12l3-4 4 8 3-4h4',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18 M12 11v6 M12 7h.01',
  privacy: 'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z M8 12l3 3 5-6',
  clean: 'm4 17 10-12 6 5-10 12z M3 22h18',
  compare: 'M3 4h7v16H3z M14 4h7v16h-7z M6 9h1 M17 15h1',
  uuid: 'M5 5h14v14H5z M9 9h6v6H9z M2 9h3 M19 9h3 M9 2v3 M9 19v3',
};
const routes: Record<string,string> = {
  '/pdf/merge':'merge','/pdf/split':'split','/pdf/rotate':'rotate','/pdf/extract-pages':'extract','/pdf/delete-pages':'delete','/pdf/jpg-to-pdf':'convert',
  '/image/compress':'compress','/image/resize':'resize','/image/convert':'convert','/image/crop':'crop',
  '/text/text-cleaner':'clean','/text/compare':'compare','/text/json-formatter':'json',
  '/excel/csv-cleaner':'clean','/excel/csv-to-json':'convert','/excel/json-to-csv':'convert','/excel/duplicate-rows':'delete',
  '/calculators/percentage':'percent','/calculators/discount':'percent','/calculators/age':'age','/calculators/bmi':'bmi','/calculators/unit-converter':'convert',
  '/developer/uuid':'uuid','/about':'info','/privacy':'privacy',
};
export default function ToolGlyph({ href = '', category = 'developer' }: { href?: string; category?: string }) {
  const key = routes[href] || category || href.split('/')[1];
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[key] || paths[href.split('/')[1]] || paths.developer}/></svg>;
}
