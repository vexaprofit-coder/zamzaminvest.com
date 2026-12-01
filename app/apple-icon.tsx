import { ImageResponse } from "next/og"

export const runtime = "edge"

export const size = {
  width: 180,
  height: 180,
}

export const contentType = "image/png"

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#1e293b",
      }}
    >
      <img src="/zamzam-logo.png" alt="Zamzam Invest" width="180" height="180" />
    </div>,
    {
      ...size,
    },
  )
}
