import { PWA_BRAND_COLOR } from "@/lib/brand-appearance";
import { ImageResponse } from "next/og";

const sizes = { "192.png": 192, "512.png": 512, "apple.png": 180 } as const;

export function generateStaticParams() {
  return Object.keys(sizes).map(size => ({ size }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  if (!Object.hasOwn(sizes, size)) return new Response(null, { status: 404 });
  const pixels = sizes[size as keyof typeof sizes];
  return new ImageResponse(
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", background: PWA_BRAND_COLOR }}>
      <svg width="58%" height="58%" viewBox="0 0 100 100">
        <rect x="10" y="54" width="20" height="36" rx="4" fill="white" />
        <rect x="40" y="32" width="20" height="58" rx="4" fill="white" />
        <rect x="70" y="10" width="20" height="80" rx="4" fill="white" />
      </svg>
    </div>,
    { width: pixels, height: pixels },
  );
}
