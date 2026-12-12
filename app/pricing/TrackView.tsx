"use client";

import { useEffect } from "react";
import { track } from "@/lib/track";

/** Records one pricing_view event per page load. */
export default function TrackView() {
  useEffect(() => track("pricing_view"), []);
  return null;
}
