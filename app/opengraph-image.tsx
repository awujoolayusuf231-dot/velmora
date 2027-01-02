import { ImageResponse } from "next/og";
import { VelmoraSocialCard } from "@/lib/velmora-social-card";

export const runtime = "edge";
export const alt = "Velmora — Discover More. Live Better.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(<VelmoraSocialCard />, { ...size });
}
