'use client';

import React from 'react';
import { Lottie } from 'lottie-react';

export default function AppLottieCanvas({
  src,
  className = 'h-full w-full',
}: {
  src: string;
  className?: string;
}) {
  return <Lottie src={src} loop autoplay className={className} />;
}
