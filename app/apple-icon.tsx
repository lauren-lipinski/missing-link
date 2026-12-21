import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          background: "#09090b",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 999,
            border: "14px solid #faf8f5",
            marginRight: -18,
          }}
        />
        <div
          style={{
            width: 68,
            height: 68,
            borderRadius: 999,
            border: "14px solid #10b981",
            marginLeft: -18,
          }}
        />
      </div>
    ),
    {
      ...size,
    }
  );
}
