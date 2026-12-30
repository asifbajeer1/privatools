export type ProductTool = {
  title: string;
  description: string;
  category: string;
  href: string;
  icon: string;
  action: string;
  keywords: string;
  aliases?: string;
};

export const productTools: ProductTool[] = [
  { title: 'PDF Merge', description: 'Combine PDF files in the order you choose.', category: 'PDF tools', href: '/pdf/merge', icon: '▱', action: 'Combine PDF files', keywords: 'join combine documents' },
  { title: 'PDF Split', description: 'Create PDF parts with a chosen number of consecutive pages.', category: 'PDF tools', href: '/pdf/split', icon: '⋮', action: 'Split PDF pages', keywords: 'divide ranges', aliases: 'partition parts pages per part' },
  { title: 'PDF Rotate', description: 'Rotate pages in a PDF and download the result.', category: 'PDF tools', href: '/pdf/rotate', icon: '⟳', action: 'Rotate pages', keywords: 'turn orientation' },
  { title: 'PDF Page Extractor', description: 'Keep selected pages and save them as a new PDF.', category: 'PDF tools', href: '/pdf/extract-pages', icon: '▤', action: 'Extract pages', keywords: 'select keep', aliases: 'extract retain selected pages' },
  { title: 'PDF Page Deleter', description: 'Remove selected pages and keep the rest in a PDF.', category: 'PDF tools', href: '/pdf/delete-pages', icon: '−', action: 'Delete pages', keywords: 'remove', aliases: 'delete remaining pages' },
  { title: 'JPG to PDF', description: "Create a PDF from JPEG images, or use the mixed-image option for PNG and WebP.", category: 'PDF tools', href: '/pdf/jpg-to-pdf', icon: '▧', action: 'Create a PDF', keywords: "image convert image to pdf png webp" },
  { title: "PDF to JPG", description: "Convert selected PDF pages into downloadable JPEG images.", category: 'PDF tools', href: "/pdf/to-jpg", icon: '▧', action: "Convert PDF", keywords: "pdf to jpg jpeg convert page image" },
  { title: "Compress PDF", description: "Reduce PDF file size locally with structural optimization or optional image-based compression.", category: 'PDF tools', href: "/pdf/compress", icon: '▧', action: "Compress PDF", keywords: "compress pdf reduce pdf file size smaller pdf shrink pdf kb mb" },
  { title: "Organize PDF", description: "Preview, reorder, rotate and remove PDF pages locally.", category: 'PDF tools', href: "/pdf/organize", icon: '▧', action: "Organize PDF", keywords: "organize pdf rearrange reorder rotate remove pages pdf" },
  { title: "PDF to PNG", description: "Render selected PDF pages into downloadable PNG images.", category: 'PDF tools', href: "/pdf/to-png", icon: '▧', action: "Convert PDF", keywords: "pdf to png convert page image lossless" },
  { title: "PDF to Text", description: "Extract embedded selectable text from PDF pages into a plain text file.", category: 'PDF tools', href: "/pdf/to-text", icon: '▧', action: "Extract text", keywords: "pdf to text txt extract selectable text" },
  { title: 'Image Compressor', description: 'Reduce image file size with adjustable output quality.', category: 'Image tools', href: '/image/compress', icon: '▧', action: 'Compress an image', keywords: 'optimize' },
  { title: 'Image Resizer', description: 'Resize an image to exact pixel dimensions.', category: 'Image tools', href: '/image/resize', icon: '↔', action: 'Resize an image', keywords: 'dimensions scale' },
  { title: 'Image Format Converter', description: 'Convert browser-supported images to JPEG, PNG or WebP.', category: 'Image tools', href: '/image/convert', icon: '⇄', action: 'Convert an image', keywords: 'jpg png webp' },
  { title: 'Image Cropper', description: 'Crop an image to a chosen area and download it.', category: 'Image tools', href: '/image/crop', icon: '▣', action: 'Crop an image', keywords: 'trim' },
  { title: 'Word & Character Counter', description: 'Count words, grapheme-based characters, sentences and paragraphs as you write.', category: 'Text tools', href: '/text/word-counter', icon: 'Aa', action: 'Count and measure text', keywords: 'writing words characters' },
  { title: 'Text Case Converter', description: 'Convert text to upper, lower, title or sentence case.', category: 'Text tools', href: '/text/case-converter', icon: 'Aa', action: 'Convert text case', keywords: 'uppercase lowercase' },
  { title: 'Text Cleaner', description: 'Trim extra spaces, remove blank lines or deduplicate lines.', category: 'Text tools', href: '/text/text-cleaner', icon: '≋', action: 'Clean text', keywords: 'whitespace duplicate lines' },
  { title: 'Text Comparison', description: 'Compare two text blocks and inspect changed lines.', category: 'Text tools', href: '/text/compare', icon: '⇄', action: 'Compare text', keywords: 'diff changes' },
  { title: 'JSON Formatter & Validator', description: 'Format JSON or identify where the input is invalid.', category: 'Text tools', href: '/text/json-formatter', icon: '{ }', action: 'Format JSON', keywords: 'pretty print validate' },
  { title: 'Lorem Ipsum Generator', description: 'Generate placeholder text with a chosen word and paragraph count.', category: 'Text tools', href: '/text/lorem-ipsum', icon: '¶', action: 'Generate placeholder text', keywords: 'sample dummy' },
  { title: 'CSV Data Cleaner', description: 'Tidy CSV data by trimming cells, removing blank rows and deduplicating records.', category: 'Excel & data', href: '/excel/csv-cleaner', icon: '▤', action: 'Clean spreadsheet data', keywords: 'spreadsheet file upload', aliases: 'clean tidy trim empty rows formula protection' },
  { title: 'CSV to JSON', description: 'Convert CSV rows into JSON objects using the header row.', category: 'Excel & data', href: '/excel/csv-to-json', icon: '⇢', action: 'Convert CSV to JSON', keywords: 'data convert' },
  { title: 'JSON to CSV', description: 'Convert an array of JSON objects into protected CSV output.', category: 'Excel & data', href: '/excel/json-to-csv', icon: '⇠', action: 'Convert JSON to CSV', keywords: 'data convert' },
  { title: 'Duplicate Row Remover', description: 'Remove repeated CSV records and download a protected result.', category: 'Excel & data', href: '/excel/duplicate-rows', icon: '⊖', action: 'Remove duplicate rows', keywords: 'spreadsheet deduplicate', aliases: 'remove duplicates repeated records' },
  { title: 'CSV Formatter', description: 'Parse and reformat CSV with a selected delimiter.', category: 'Excel & data', href: '/excel/formatter', icon: '≡', action: 'Format CSV', keywords: 'delimiter semicolon tab', aliases: 'change comma semicolon pipe tab separator' },
  { title: 'Percentage Calculator', description: 'Work out a percentage, compare proportions or find percentage change.', category: 'Calculators', href: '/calculators/percentage', icon: '%', action: 'Solve a percentage', keywords: 'increase decrease' },
  { title: 'Discount Calculator', description: 'Calculate a sale price and savings from a discount.', category: 'Calculators', href: '/calculators/discount', icon: '−%', action: 'Calculate a discount', keywords: 'sale savings' },
  { title: 'Age Calculator', description: 'Calculate the elapsed age between two calendar dates.', category: 'Calculators', href: '/calculators/age', icon: '◷', action: 'Calculate age', keywords: 'birthday date' },
  { title: 'BMI Calculator', description: 'Calculate BMI from height and weight with neutral category context.', category: 'Calculators', href: '/calculators/bmi', icon: '↕', action: 'Calculate BMI', keywords: 'body mass index' },
  { title: 'Unit Converter', description: 'Convert common length, weight and temperature units.', category: 'Calculators', href: '/calculators/unit-converter', icon: '⇄', action: 'Convert a unit', keywords: 'measurement metric imperial' },
  { title: 'URL Encoder & Decoder', description: 'Encode or decode URL components without sending them anywhere.', category: 'Developer tools', href: '/developer/url-encoder', icon: '%', action: 'Encode a URL value', keywords: 'percent escape' },
  { title: 'Base64 Encoder & Decoder', description: 'Encode UTF-8 text to Base64 or decode valid Base64 text.', category: 'Developer tools', href: '/developer/base64', icon: '64', action: 'Convert Base64', keywords: 'encode decode' },
  { title: 'UUID Generator', description: 'Generate random version 4 UUIDs with the browser cryptographic API.', category: 'Developer tools', href: '/developer/uuid', icon: '✳', action: 'Generate UUIDs', keywords: 'guid identifier' },
];

export const productCategories = ['All tools', ...Array.from(new Set(productTools.map((tool) => tool.category)))];

export const categoryDetails = {
  'PDF tools': { slug: 'pdf', icon: '▤', intro: 'Combine files and organize PDF pages.' },
  'Image tools': { slug: 'image', icon: '▧', intro: 'Prepare images for sharing or uploading.' },
  'Text tools': { slug: 'text', icon: 'Aa', intro: 'Count, clean, compare, and format text.' },
  'Excel & data': { slug: 'excel', icon: '▦', intro: 'Clean spreadsheet data and convert formats.' },
  Calculators: { slug: 'calculators', icon: '%', intro: 'Work out everyday numbers and conversions.' },
  'Developer tools': { slug: 'developer', icon: '{ }', intro: 'Encode values and generate UUIDs.' },
} as const;
export const categoryLandingPages = Object.entries(categoryDetails).map(([title, detail]) => ({
  title, ...detail, href: `/categories/${detail.slug}`,
}));
