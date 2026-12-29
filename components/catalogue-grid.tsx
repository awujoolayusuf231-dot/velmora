import Image from "next/image";
import Link from "next/link";
import { ArrowRight, PackageSearch } from "lucide-react";

export type CatalogueProduct = {
  id: string;
  name: string;
  slug: string;
  category: string;
  price: number;
  compareAtPrice: number | null;
  description: string;
  image: string | null;
  isFeatured?: boolean;
  productType?: "physical" | "digital";
};

const money = (amount: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(amount);

export function CatalogueGrid({ products, emptyTitle = "No products here yet", emptyDescription = "Please check back soon as Velmora adds more products." }: {
  products: CatalogueProduct[];
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (!products.length) return (
    <div className="mt-8 rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-16 text-center">
      <PackageSearch className="mx-auto text-neutral-300" size={34}/>
      <h2 className="mt-4 text-lg font-semibold">{emptyTitle}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-neutral-500">{emptyDescription}</p>
      <Link href="/explore/shop-all" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#c9142d]">Browse all products <ArrowRight size={16}/></Link>
    </div>
  );

  return (
    <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
      {products.map((product) => (
        <article key={product.id} className="group min-w-0">
          <Link href={`/products/${product.slug}`} className="block">
            <div className="relative aspect-[4/4.7] overflow-hidden rounded-xl bg-neutral-100">
              {product.image ? <Image src={product.image} alt={product.name} fill sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw" className="object-cover transition duration-500 group-hover:scale-105"/> : <div className="grid h-full place-items-center text-sm text-neutral-400">Image coming soon</div>}
              {product.isFeatured && <span className="absolute left-3 top-3 bg-[#c9142d] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white">Featured</span>}
              {product.productType === "digital" && <span className="absolute bottom-3 left-3 bg-white/95 px-2.5 py-1 text-[10px] font-semibold text-neutral-800">Digital</span>}
            </div>
            <p className="mt-3 text-[10px] font-semibold uppercase tracking-[.12em] text-neutral-500">{product.category}</p>
            <h2 className="mt-1 line-clamp-2 text-sm font-semibold leading-6 text-neutral-900 group-hover:text-[#c9142d]">{product.name}</h2>
            {product.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-neutral-500">{product.description}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-[#c9142d]">{money(product.price)}</span>
              {product.compareAtPrice !== null && product.compareAtPrice > product.price && <span className="text-xs text-neutral-400 line-through">{money(product.compareAtPrice)}</span>}
            </div>
          </Link>
        </article>
      ))}
    </div>
  );
}
