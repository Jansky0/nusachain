import { useState } from "react";
import { AnchorIcon } from "./Icons";

export function BrandMark({
  className = "w-7 h-7",
  surface = "dark",
  roundedClass = "rounded-md",
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`${className} ${roundedClass} inline-flex items-center justify-center shrink-0 ${
          surface === "dark"
            ? "bg-[#0f4c81] text-sky-300 ring-1 ring-white/15"
            : "bg-[#0c233c] text-sky-300 ring-1 ring-slate-900/10"
        }`}
      >
        <AnchorIcon className="w-[62%] h-[62%]" />
      </span>
    );
  }

  return (
    <img
      src="/nusachain-logo.png"
      alt=""
      aria-hidden="true"
      onError={() => setFailed(true)}
      className={`${className} ${roundedClass} object-cover shrink-0 ${
        surface === "dark"
          ? "ring-1 ring-white/15"
          : "ring-1 ring-slate-900/10"
      }`}
    />
  );
}
