import { Head, Html, Main, NextScript, type DocumentProps } from 'next/document';

export default function Document({ __NEXT_DATA__ }: DocumentProps) {
  const publisher = process.env.ADSENSE_PUBLISHER_ID;
  const showVerificationSnippet = __NEXT_DATA__.page === '/'
    && process.env.ADSENSE_VERIFICATION_SNIPPET === '1'
    && publisher;
  return (
    <Html lang="en">
      <Head>
        {showVerificationSnippet && (
          <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisher}`} crossOrigin="anonymous" />
        )}
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
