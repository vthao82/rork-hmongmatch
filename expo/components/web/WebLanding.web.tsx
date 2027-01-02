import React, { useEffect, useState } from "react";
import { EventPreviews } from "./EventPreviews";

// The exported site already has a complete, readable homepage. Enhance only
// the public event slot so the page keeps its scroll position as auth loads.
const { createPortal } = require("react-dom");

export default function WebLanding() {
  const [wide, setWide] = useState(() => window.innerWidth >= 980);
  const slot = document.getElementById("event-slot");
  useEffect(() => {
    if (!slot && document.querySelector('meta[name="hd-member-shell"]')) {
      // A signed-out member returned to / through client navigation.
      window.location.replace("/");
      return;
    }
    const resize = () => setWide(window.innerWidth >= 980);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [slot]);
  if (!slot) {
    if (document.querySelector('meta[name="hd-member-shell"]')) return null;
    // Expo development server without the Firebase predeploy step.
    const Preview = require("./WebLanding.tsx").default;
    return <Preview />;
  }
  return createPortal(<EventPreviews wide={wide} onJoin={() => window.location.assign("/login")} />, slot);
}
