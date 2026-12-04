import React from 'react';
import Head from 'next/head';
import SiteLayout from './SiteLayout';
import ToolPageFrame, { LocalProcessingNote } from './ToolPageFrame';

type Props = {
  title: string;
  category?: string;
  description: string;
  icon?: string;
  instructions: string[];
  relatedHref: string;
  relatedTitle: string;
  children: React.ReactNode;
  prototype?: boolean;
};

export default function TextToolPage({
  title,
  category = 'Text tools',
  description,
  icon,
  instructions,
  relatedHref,
  relatedTitle,
  children,
  prototype,
}: Props) {
  return (
    <SiteLayout prototype={prototype ?? true} footerNote="Text and developer utilities run locally in your browser tab.">
      <Head>
        <title>{title} | PrivaTools</title>
        <meta name="description" content={`${description} Process locally in your browser with PrivaTools.`} />
      </Head>
      <ToolPageFrame
        title={title}
        category={category}
        description={description}
        icon={icon}
        instructions={instructions}
        relatedHref={relatedHref}
        relatedTitle={relatedTitle}
        faqs={[
          {
            question: 'Is my input sent to a server?',
            answer:
              'This tool performs its transformation in the current browser page and does not call a document-processing service. Hosting and browser network behavior are not independently verified.',
          },
          {
            question: 'Can I use the result elsewhere?',
            answer: 'Select and copy the displayed result. The page does not save a processing history.',
          },
        ]}
      >
        <LocalProcessingNote>
          {prototype
            ? 'Input is transformed in this browser tab; it is not sent to a PrivaTools processing endpoint.'
            : 'Text is processed in this browser tab.'}
        </LocalProcessingNote>
        <section
          className="tool-interface rounded-2xl border shadow-[0_1px_3px_rgba(15,30,54,0.05)]"
          aria-label={`${title} controls`}
        >
          {children}
        </section>
      </ToolPageFrame>
    </SiteLayout>
  );
}
