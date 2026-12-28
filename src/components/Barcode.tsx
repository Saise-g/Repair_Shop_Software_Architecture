import { useCallback } from 'react';
import JsBarcode from 'jsbarcode';

// CODE128 disegnato subito al montaggio, quindi già presente quando parte la stampa
export default function Barcode({ value, height, showText = false }: { value: string; height: number; showText?: boolean }) {
  const draw = useCallback((svg: SVGSVGElement | null) => {
    if (svg) JsBarcode(svg, value, { format: 'CODE128', width: 1.4, height, fontSize: 11, margin: 0, displayValue: showText });
  }, [value, height, showText]);
  return <svg ref={draw} className="shrink-0" />;
}
