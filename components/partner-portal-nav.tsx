import Link from "next/link";
import { Building2, Boxes, Home, Package, ShoppingBag, Store, UserRound, ChartNoAxesCombined, ShoppingCart } from "lucide-react";

export function PartnerPortalNav({kind,active}:{kind:"vendor"|"supplier";active:"overview"|"products"|"catalogue"|"orders"|"analytics"}) {
  const vendor=kind==="vendor";
  const links=vendor
    ? [{label:"Overview",href:"/vendor",key:"overview"},{label:"Store setup",href:"/vendor#store-setup",key:"store"},{label:"Products",href:"/vendor/products",key:"products"},{label:"Orders",href:"/vendor/orders",key:"orders"},{label:"Analytics",href:"/vendor/analytics",key:"analytics"}]
    : [{label:"Overview",href:"/supplier",key:"overview"},{label:"Business profile",href:"/supplier#business-profile",key:"profile"},{label:"Wholesale catalogue",href:"/supplier/catalogue",key:"catalogue"}];
  const mobileLinks=vendor
    ? [{label:"Overview",href:"/vendor",key:"overview",Icon:Home},{label:"Products",href:"/vendor/products",key:"products",Icon:Package},{label:"Orders",href:"/vendor/orders",key:"orders",Icon:ShoppingBag},{label:"Store",href:"/vendor#store-setup",key:"store",Icon:Store},{label:"Insights",href:"/vendor/analytics",key:"analytics",Icon:ChartNoAxesCombined},{label:"Shop",href:"/account",key:"customer",Icon:ShoppingCart}]
    : [{label:"Overview",href:"/supplier",key:"overview",Icon:Home},{label:"Catalogue",href:"/supplier/catalogue",key:"catalogue",Icon:Boxes},{label:"Profile",href:"/supplier#business-profile",key:"profile",Icon:Building2},{label:"Account",href:"/account",key:"account",Icon:UserRound},{label:"Shop",href:"/account",key:"customer",Icon:ShoppingCart}];
  return (
    <>
      <nav aria-label={vendor?"Vendor navigation":"Supplier navigation"} className="sticky top-0 z-40 -mx-4 mt-6 flex gap-2 overflow-x-auto border-y border-neutral-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur sm:-mx-8 sm:px-8">
        {links.map(link=><Link key={link.key} href={link.href} aria-current={active===link.key?"page":undefined} className={active===link.key?"shrink-0 rounded-lg bg-[#c9142d] px-4 py-2.5 text-sm font-semibold text-white":"shrink-0 rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-600 hover:border-neutral-400"}>{link.label}</Link>)}
      </nav>
      <div className="mt-3 flex justify-end"><Link href="/account" className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 text-xs font-semibold text-neutral-600 shadow-sm hover:border-[#c9142d] hover:text-[#c9142d]"><ShoppingCart size={14}/> Switch to customer account</Link></div>
      <nav aria-label={vendor?"Vendor mobile navigation":"Supplier mobile navigation"} className="fixed inset-x-0 bottom-0 z-[70] flex items-stretch justify-around border-t border-neutral-200 bg-white/95 px-2 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.07)] backdrop-blur sm:hidden">
        {mobileLinks.map(({label,href,key,Icon})=><Link key={key} href={href} aria-current={active===key?"page":undefined} className={active===key?"flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[#c9142d]":"flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-neutral-500"}>
          <Icon size={19} strokeWidth={active===key?2.4:1.8}/>
          <span className="text-[10px] font-semibold">{label}</span>
        </Link>)}
      </nav>
    </>
  );
}
