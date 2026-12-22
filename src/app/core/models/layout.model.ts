export interface BgDecorIcon {
  src: string;
  top: string;
  left: string;
  size: number;
  rotation: number;
  opacity: number;
}

export interface NavItem {
  name: string;
  path: string;
  icon: string;
  permission?: string;
  permissions?: string[];
  children?: NavItem[];
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export interface FooterLinkItem {
  label: string;
  href: string;
}

export interface FooterLinkGroup {
  title: string;
  links: FooterLinkItem[];
}

export interface HeaderNavLink {
  label: string;
  href: string;
}
