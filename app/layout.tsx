import type { Metadata, Viewport } from "next";
import "@fontsource/bagel-fat-one/400.css";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";

const site = process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: "아무거나",
  description: "친구들한테 공유하면 날짜부터 식당, 카페까지 한 번에 정해드려요",
  openGraph: { title: "아무거나 · 이번엔 진짜 만나자", description: "약속 잡기", images: ["/opengraph-image.png"] },
};

export const viewport: Viewport = { themeColor: "#FFE691" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // 카카오톡 같은 앱 안 브라우저가 html에 자기 속성을 붙여서 나는 경고는 무시한다.
    <html lang="ko" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
