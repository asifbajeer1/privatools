import React from 'react';
import Head from 'next/head';
import SiteLayout from '../../components/SiteLayout';
import ImageToolWorkbench from '../../components/ImageToolWorkbench';

export default function ImageCropperPage() {
  return <SiteLayout prototype><Head><title>Image Cropper | PrivaTools</title><meta name="description" content="Crop a JPEG, PNG or WebP image by setting an exact pixel rectangle in your browser." /><meta property="og:title" content="Image Cropper | PrivaTools" /></Head><ImageToolWorkbench mode="crop" /></SiteLayout>;
}
