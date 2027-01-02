import Link from "next/link";
import { Building2, Boxes, Home, Package, ShoppingBag, Store, ChartNoAxesCombined, ShoppingCart, ArrowUpRight } from "lucide-react";
export function PartnerPortalNav({kind,active}:{kind:"vendor"|"supplier";active:"overview"|"products"|"catalogue"|"orders"|"analytics"}) {
 const vendor=kind==="vendor";
 const links=vendor
  ? [{label:"Overview",href:"/vendor",key:"overview",Icon:Home},{label:"Storefront",href:"/vendor#store-setup",key:"store",Icon:Store},{label:"Products",href:"/vendor/products",key:"products",Icon:Package},{label:"Orders",href:"/vendor/orders",key:"orders",Icon:ShoppingBag},{label:"Analytics",href:"/vendor/analytics",key:"analytics",Icon:ChartNoAxesCombined}]
  : [{label:"Overview",href:"/supplier",key:"overview",Icon:Home},{label:"Wholesale catalogue",href:"/supplier/catalogue",key:"catalogue",Icon:Boxes},{label:"Public profile",href:"/supplier#business-profile",key:"profile",Icon:Building2}];
 const mobile=vendor
  ? [{label:"Home",href:"/vendor",key:"overview",Icon:Home},{label:"Products",href:"/vendor/products",key:"products",Icon:Package},{label:"Orders",href:"/vendor/orders",key:"orders",Icon:ShoppingBag},{label:"Insights",href:"/vendor/analytics",key:"analytics",Icon:ChartNoAxesCombined}]
  : [{label:"Home",href:"/supplier",key:"overview",Icon:Home},{label:"Catalogue",href:"/supplier/catalogue",key:"catalogue",Icon:Boxes},{label:"Profile",href:"/supplier#business-profile",key:"profile",Icon:Building2},{label:"Shop",href:"/account",key:"customer",Icon:ShoppingCart}];
 return <div className="partner-nav-shell">
  <div className="partner-nav-topline"><div className="partner-nav-identity"><span className="partner-nav-mark">{vendor?<Store size={17}/>:<Boxes size={17}/>}</span><span><strong>{vendor?"Vendor studio":"Supplier studio"}</strong><small>{vendor?"Your retail business":"Your wholesale business"}</small></span></div><Link href="/account" className="partner-nav-switch"><ShoppingCart size={15}/><span>Customer account</span><ArrowUpRight size={13}/></Link></div>
  <nav aria-label={vendor?"Vendor navigation":"Supplier navigation"} className="partner-nav-links">{links.map(({label,href,key,Icon})=><Link key={key} href={href} aria-current={active===key?"page":undefined} className={active===key?"partner-nav-link active":"partner-nav-link"}><Icon size={17}/><span>{label}</span></Link>)}</nav>
  <nav aria-label={vendor?"Vendor mobile navigation":"Supplier mobile navigation"} className="partner-mobile-nav">{mobile.map(({label,href,key,Icon})=><Link key={key} href={href} aria-current={active===key?"page":undefined} className={active===key?"partner-mobile-link active":"partner-mobile-link"}><Icon size={19}/><span>{label}</span></Link>)}</nav>
 </div>;
}
