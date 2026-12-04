import React from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ImageToolWorkbench from '../../components/ImageToolWorkbench';

export default function ImageConverterPage() {
  return <SiteLayout prototype><Head><title>Image Format Converter | PrivaTools</title><meta name="description" content="Convert JPEG, PNG and WebP images using formats supported by your browser." /><meta property="og:title" content="Image Format Converter | PrivaTools" /></Head><ImageToolWorkbench mode="convert" /></SiteLayout>;
}
