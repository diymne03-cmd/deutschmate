import { ImageResponse } from "next/og";

// PWA icons rendered once at build time: German-flag stripes with "DM", content kept inside the maskable safe zone.
export const dynamic = "force-static";
export const generateStaticParams = () => [{ size: "192" }, { size: "512" }];

export async function GET(_: Request, { params }: { params: Promise<{ size: string }> }) {
  const size = (await params).size === "512" ? 512 : 192;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", position: "relative" }}>
        <div style={{ flex: 1, background: "#111111" }} />
        <div style={{ flex: 1, background: "#DD0000" }} />
        <div style={{ flex: 1, background: "#FFCE00" }} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "white",
            fontSize: size * 0.38,
            fontWeight: 800,
            textShadow: "0 2px 8px rgba(0,0,0,0.5)",
          }}
        >
          DM
        </div>
      </div>
    ),
    { width: size, height: size },
  );
}
