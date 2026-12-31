import Link from "next/link";

export function PartnerPortalNav({kind,active}:{kind:"vendor"|"supplier";active:"overview"|"products"|"catalogue"}) {
  const vendor=kind==="vendor";
  const links=vendor
    ? [{label:"Overview",href:"/vendor",key:"overview"},{label:"Store setup",href:"/vendor#store-setup",key:"store"},{label:"Products",href:"/vendor/products",key:"products"}]
    : [{label:"Overview",href:"/supplier",key:"overview"},{label:"Business profile",href:"/supplier#business-profile",key:"profile"},{label:"Wholesale catalogue",href:"/supplier/catalogue",key:"catalogue"}];
  return (
    <nav aria-label={vendor?"Vendor navigation":"Supplier navigation"} className="sticky top-0 z-40 -mx-4 mt-6 flex gap-2 overflow-x-auto border-y border-neutral-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:-mx-8 sm:px-8">
      {links.map(link=><Link key={link.key} href={link.href} aria-current={active===link.key?"page":undefined} className={active===link.key?"shrink-0 rounded-lg bg-[#c9142d] px-4 py-2.5 text-sm font-semibold text-white":"shrink-0 rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-600 hover:border-neutral-400"}>{link.label}</Link>)}
    </nav>
  );
}
