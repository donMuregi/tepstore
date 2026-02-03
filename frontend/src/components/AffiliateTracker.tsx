'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

export default function AffiliateTracker() {
  const searchParams = useSearchParams();

  useEffect(() => {
    const refCode = searchParams.get('ref');
    
    if (refCode) {
      // Store the affiliate code in localStorage
      localStorage.setItem('affiliate_code', refCode);
      
      // Track the click on the backend
      fetch(`${API_URL}/affiliate/track-click/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ affiliate_code: refCode }),
      }).catch(console.error);
    }
  }, [searchParams]);

  return null; // This component doesn't render anything
}
