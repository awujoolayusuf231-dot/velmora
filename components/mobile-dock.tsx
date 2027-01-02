"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House, Package, Search, ShoppingBag, UserRound } from "lucide-react";
import { NotificationBadge } from "@/components/notification-bell";

const items = [
  { href: "/", label: "Home", icon: House, matches: (path: string) => path === "/" },
  { href: "/explore/shop-all", label: "Shop", icon: Search, matches: (path: string) => path.startsWith("/explore") || path.startsWith("/products") },
  { href: "/checkout", label: "Bag", icon: ShoppingBag, matches: (path: string) => path.startsWith("/checkout") || path.startsWith("/order-confirmation") },
  { href: "/account/orders", label: "Orders", icon: Package, matches: (path: string) => path.startsWith("/account/orders") },
  { href: "/account", label: "Account", icon: UserRound, matches: (path: string) => path === "/account" || path.startsWith("/account/") && !path.startsWith("/account/orders") },
];

export function MobileDock() {
  const pathname = usePathname() || "/";
  if (pathname.startsWith("/vendor") || pathname.startsWith("/supplier")) return null;
  return <nav className="mobile-dock" aria-label="Primary mobile navigation">
    {items.map(({ href, label, icon: Icon, matches }) => {
      const active = matches(pathname);
      return <Link key={label} href={href} aria-label={label} aria-current={active ? "page" : undefined}><span className="relative"><Icon aria-hidden="true"/>{label === "Orders" ? <NotificationBadge/> : null}</span><span>{label}</span></Link>;
    })}
  </nav>;
}
