export interface LogoProps {
  size?: number;
}

/** 原创等距叠层 Logo：三层六面体薄板（曜石灰 / 焦距蓝 / 翡翠绿）错位堆叠，配色由 CSS 变量驱动。 */
export function Logo({ size = 30 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 46"
      className="brand-logo"
      aria-hidden="true"
      focusable="false"
    >
      {/* 底层：曜石灰 */}
      <polygon points="5,31 22,40 22,45 5,36" className="logo-base-left" />
      <polygon points="39,31 22,40 22,45 39,36" className="logo-base-right" />
      <polygon points="22,22 39,31 22,40 5,31" className="logo-base-top" />
      {/* 中层：焦距蓝 */}
      <polygon points="8,20 22,27.5 22,32.5 8,25" className="logo-mid-left" />
      <polygon points="36,20 22,27.5 22,32.5 36,25" className="logo-mid-right" />
      <polygon points="22,12.5 36,20 22,27.5 8,20" className="logo-mid-top" />
      {/* 顶层：翡翠绿 */}
      <polygon points="13,9.5 22,14.5 22,18 13,13" className="logo-top-left" />
      <polygon points="31,9.5 22,14.5 22,18 31,13" className="logo-top-right" />
      <polygon points="22,4.5 31,9.5 22,14.5 13,9.5" className="logo-top-top" />
    </svg>
  );
}
