'use client';

import { useEffect, useState } from 'react';

export default function TepLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Hide the main store header and footer when in TEP portal
    const header = document.querySelector('header');
    const footer = document.querySelector('footer');
    const main = document.querySelector('main');
    
    if (header) header.style.display = 'none';
    if (footer) footer.style.display = 'none';
    if (main) main.style.paddingTop = '0';

    return () => {
      // Restore when leaving TEP portal
      if (header) header.style.display = '';
      if (footer) footer.style.display = '';
      if (main) main.style.paddingTop = '';
    };
  }, []);

  if (!mounted) {
    return null;
  }

  return <>{children}</>;
}
