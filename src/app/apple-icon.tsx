import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Apple touch icon — olive mark with G (GLOOP / GarmentLoop). */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#4A5F43",
          borderRadius: 36,
          color: "#F5F1E8",
          fontSize: 96,
          fontFamily: "Georgia, serif",
          fontWeight: 500,
          letterSpacing: "-0.02em",
        }}
      >
        G
      </div>
    ),
    { ...size },
  );
}
