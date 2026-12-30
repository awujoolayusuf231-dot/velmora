"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, House, Search, ShoppingBag, UserRound } from "lucide-react";
const items = [
  { href: "/", label: "Home", icon: House, matches: (path: string) => path === "/" },
  { href: "/explore/shop-all", label: "Shop", icon: Search, matches: (path: string) => path.startsWith("/explore") || path.startsWith("/products") },
  { href: "/explore/featured", label: "Discover", icon: Compass, matches: (path: string) => path === "/explore/featured" },
  { href: "/checkout", label: "Bag", icon: ShoppingBag, matches: (path: string) => path.startsWith("/checkout") || path.startsWith("/order-confirmation") },
  { href: "/account", label: "Account", icon: UserRound, matches: (path: string) => path.startsWith("/account") },
];
export function MobileDock() {
  const pathname = usePathname() || "/";
  return <nav className="mobile-dock" aria-label="Primary mobile navigation">
    {items.map(({ href, label, icon: Icon, matches }) => {
      const active = matches(pathname);
      return <Link key={label} href={href} aria-label={label} aria-current={active ? "page" : undefined}><Icon aria-hidden="true"/><span>{label}</span></Link>;
    })}
  </nav>;
}