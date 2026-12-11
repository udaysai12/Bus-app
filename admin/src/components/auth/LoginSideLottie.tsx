'use client';

import React from 'react';
import { Lottie } from 'lottie-react';

export default function LoginSideLottie() {
  return (
    <div className="mx-auto my-3 flex aspect-[429/444] w-full max-w-[260px] items-center justify-center lg:max-w-[400px]">
      <Lottie
        src="/animations/login-leady.json"
        loop
        autoplay
        className="h-full w-full"
      />
    </div>
  );
}
