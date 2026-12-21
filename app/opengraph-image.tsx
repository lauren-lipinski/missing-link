import { ImageResponse } from "next/og";

export const alt = "The Missing Link — Daily Word Chain Game";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#FAF8F5",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "60px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: "36px",
          }}
        >
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 999,
              border: "14px solid #09090b",
              marginRight: -18,
            }}
          />
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 999,
              border: "14px solid #10b981",
              marginLeft: -18,
            }}
          />
        </div>

        <div
          style={{
            fontSize: 76,
            fontWeight: 800,
            color: "#09090b",
            letterSpacing: "-0.03em",
            marginBottom: "18px",
          }}
        >
          The Missing Link
        </div>

        <div
          style={{
            fontSize: 32,
            color: "#52525b",
            marginBottom: "40px",
          }}
        >
          5 rounds. 40 seconds each. One word connects both.
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "18px",
            background: "#ffffff",
            border: "2px solid #e7e5e4",
            borderRadius: "24px",
            padding: "18px 36px",
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: "0.08em",
            color: "#18181b",
          }}
        >
          <span>SUN</span>
          <span style={{ color: "#10b981" }}>→</span>
          <span
            style={{
              background: "#ecfdf5",
              border: "2px solid #10b981",
              color: "#065f46",
              borderRadius: "14px",
              padding: "6px 20px",
            }}
          >
            FLOWER
          </span>
          <span style={{ color: "#10b981" }}>→</span>
          <span>POT</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
