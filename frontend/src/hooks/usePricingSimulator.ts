import { useMemo, useState } from 'react';
export function usePricingSimulator(basePrice:number){ const [tier,setTier]=useState(1); const price=useMemo(()=>basePrice*tier,[basePrice,tier]); return {tier,setTier,price}; }
