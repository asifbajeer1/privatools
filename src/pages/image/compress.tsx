import React from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ImageToolWorkbench from '../../components/ImageToolWorkbench';

export default function ImageCompressorPage() {
  return <SiteLayout prototype><Head><title>Image Compressor | PrivaTools</title><meta name="description" content="Compress JPEG, PNG or WebP images in your browser with a selectable output format and quality." /><meta property="og:title" content="Image Compressor | PrivaTools" /></Head><ImageToolWorkbench mode="compress" /></SiteLayout>;
}
