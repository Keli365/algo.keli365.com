export interface LogoProps {
  size?: number;
}

/** 原创等距叠层 Logo：三层六面体薄板（珊瑚 / 琥珀 / 雾蓝）错位堆叠。 */
export function Logo({ size = 38 }: LogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 46"
      className="brand-logo"
      aria-hidden="true"
      focusable="false"
    >
      {/* 底层：珊瑚 */}
      <polygon points="5,31 22,40 22,45 5,36" className="logo-coral-left" />
      <polygon points="39,31 22,40 22,45 39,36" className="logo-coral-right" />
      <polygon points="22,22 39,31 22,40 5,31" className="logo-coral-top" />
      {/* 中层：琥珀 */}
      <polygon points="8,20 22,27.5 22,32.5 8,25" className="logo-amber-left" />
      <polygon points="36,20 22,27.5 22,32.5 36,25" className="logo-amber-right" />
      <polygon points="22,12.5 36,20 22,27.5 8,20" className="logo-amber-top" />
      {/* 顶层：雾蓝 */}
      <polygon points="13,9.5 22,14.5 22,18 13,13" className="logo-blue-left" />
      <polygon points="31,9.5 22,14.5 22,18 31,13" className="logo-blue-right" />
      <polygon points="22,4.5 31,9.5 22,14.5 13,9.5" className="logo-blue-top" />
    </svg>
  );
}
