// Size of the small photo box beside the homepage hero text (kept in components/ so Tailwind sees the classes).
export const heroSideImageClass = (size?: string) =>
  size === "small"
    ? "w-32 h-32 sm:w-44 sm:h-44 md:w-52 md:h-52"
    : size === "large"
    ? "w-48 h-48 sm:w-72 sm:h-72 md:w-80 md:h-80"
    : "w-40 h-40 sm:w-56 sm:h-56 md:w-64 md:h-64";
