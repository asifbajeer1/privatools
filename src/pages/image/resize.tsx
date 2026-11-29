import React from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ImageToolWorkbench from '../../components/ImageToolWorkbench';

export default function ImageResizerPage() {
  return <SiteLayout prototype><Head><title>Image Resizer | PrivaTools</title><meta name="description" content="Resize JPEG, PNG or WebP images locally with pixel controls and aspect-ratio preservation." /><meta property="og:title" content="Image Resizer | PrivaTools" /></Head><ImageToolWorkbench mode="resize" /></SiteLayout>;
}
