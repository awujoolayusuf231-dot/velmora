"use client";

import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, Heart, Menu, Star,
  Minus, Plus, Search, ShieldCheck, ShoppingBag, Sparkles, Truck, X, Zap
} from "lucide-react";

type ProductVariant = { id: string; name: string; price: number | null; stock_quantity: number };
type Product = {
  id: string;
  slug: string;
  name: string;
  category: string;
  price: number;
  image: string;
  badge?: string;
  description: string;
  is_featured: boolean;
  variants: ProductVariant[];
  reviewCount?: number;
  averageRating?: number;
  compareAtPrice?: number | null;
  stockQuantity?: number;
  trackInventory?: boolean;
  supplier_id?: string | null;
  minimum_order_quantity?: number;
};

const heroSlides = [
  {
    eyebrow: "THE EVERYDAY EDIT",
    title: "Good finds.\nBetter everyday.",
    body: "Thoughtfully selected essentials for the way you live, work and move.",
    cta: "Explore the collection",
    image: "https://images.unsplash.com/photo-1490312278390-ab64016e0aa9?w=1600&q=90",
    tone: "light",
  },
  {
    eyebrow: "SMARTER SPACES",
    title: "Make room\nfor better living.",
    body: "Discover useful home and lifestyle pieces that make everyday routines feel easier.",
    cta: "Shop home essentials",
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=1600&q=90",
    tone: "dark",
  },
  {
    eyebrow: "WORK, REIMAGINED",
    title: "Small upgrades.\nBig difference.",
    body: "Explore practical accessories for a more comfortable, organised workspace.",
    cta: "Discover tech essentials",
    image: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1600&q=90",
    tone: "dark",
  },
];

const categoryFallbackImages = [
  "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=900&q=85",
  "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=900&q=85",
  "https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=900&q=85",
  "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=900&q=85",
];

const money = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

export function Storefront({ initialProducts, categories, supplierProducts = [] }: { initialProducts: Product[]; categories: { id: string; name: string; slug: string; image_url: string | null }[]; supplierProducts?: Product[] }) {
  const products = initialProducts;
  const collectionCategories = [
    ...categories.map((category, index) => ({ name: category.name, slug: category.slug, count: "Explore this collection", image: category.image_url || categoryFallbackImages[index % categoryFallbackImages.length], anchor: "shop" })),
    ...(products.some((product) => product.category === "Uncategorised") ? [{ name: "Uncategorised", slug: null, count: "Recently added products", image: categoryFallbackImages[0], anchor: "shop" }] : []),
  ];
  const retailProducts = products.filter((product) => !product.supplier_id);
  const featuredProducts = retailProducts.filter((product) => product.is_featured);
  const [slide, setSlide] = useState(0);
  const [activeCategory, setActiveCategory] = useState("All products");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("featured");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [portalReady, setPortalReady] = useState(false);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartReady, setCartReady] = useState(false);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => { setPortalReady(true); }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % heroSlides.length), 6200);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const syncCart = () => {
      try { setCart(JSON.parse(window.localStorage.getItem("velmora-cart") || "{}")); }
      catch { setCart({}); }
      setCartReady(true);
    };
    syncCart();
    window.addEventListener("storage", syncCart);
    window.addEventListener("velmora-cart-updated", syncCart);
    return () => { window.removeEventListener("storage", syncCart); window.removeEventListener("velmora-cart-updated", syncCart); };
  }, []);

  useEffect(() => {
    if (cartReady) window.localStorage.setItem("velmora-cart", JSON.stringify(cart));
  }, [cart, cartReady]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filteredProducts = useMemo(() => retailProducts.filter((product) => {
    const categoryMatch = activeCategory === "All products" || product.category === activeCategory;
    const queryMatch = !search || (product.name + " " + product.category + " " + product.description).toLowerCase().includes(search.toLowerCase());
    return categoryMatch && queryMatch;
  }).sort((a, b) => {
    if (sortBy === "price-low") return a.price - b.price;
    if (sortBy === "price-high") return b.price - a.price;
    if (sortBy === "name") return a.name.localeCompare(b.name);
    if (sortBy === "rating") return (b.averageRating || 0) - (a.averageRating || 0);
    if (sortBy === "newest") return products.indexOf(b) - products.indexOf(a);
    return Number(b.is_featured) - Number(a.is_featured);
  }), [activeCategory, search, sortBy, retailProducts]);

  const cartItems = Object.entries(cart).flatMap(([lineKey, quantity]) => {
    const [productId, variantId] = lineKey.split("::");
    const product = products.find((item) => item.id === productId);
    if (!product) return [];
    const variant = variantId ? product.variants.find((item) => item.id === variantId) : undefined;
    return [{ lineKey, product, variant, variantMissing: Boolean(variantId && !variant), unitPrice: variant?.price ?? product.price, quantity }];
  });
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + (item.variantMissing ? 0 : item.unitPrice * item.quantity), 0);

  function addToCart(product: Product) {
    if (product.variants.length) {
      setNotice("Choose an option on the product page before adding it to your bag.");
      return;
    }
    setCart((current) => ({ ...current, [product.id]: (current[product.id] || 0) + 1 }));
    setNotice("Added to your bag");
  }
  function updateQuantity(id: string, delta: number) {
    setCart((current) => {
      const next = { ...current };
      const product = products.find((item) => item.id === id.split("::")[0]);
      const minimum = product?.supplier_id ? Math.max(1, product.minimum_order_quantity || 1) : 1;
      const quantity = (next[id] || 0) + delta;
      if (product?.supplier_id && quantity < minimum) return current;
      if (quantity <= 0) delete next[id];
      else next[id] = quantity;
      return next;
    });
  }
  function chooseCategory(category: string) {
    setActiveCategory(category);
    setMobileMenu(false);
    document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
  }

  return (
    <main className="site-shell">
      <div className="announcement"><span>VELMORA · EVERYDAY FINDS, BETTER VALUE · SHOP ACROSS NIGERIA</span><span className="announcement-right">Secure checkout <span>·</span> Customer support</span></div>
      <header className="site-header retail-header home-floating-header">
        <button className="icon-button mobile-menu-trigger" aria-label="Open menu" onClick={() => setMobileMenu(true)}><Menu size={22}/></button>
        <a href="#" className="wordmark" aria-label="Velmora home">velmora<span>.</span></a>
        <div className="header-search"><Search size={18}/><input aria-label="Search products" placeholder="Search products, brands and categories..." value={search} onChange={(event) => { setSearch(event.target.value); setActiveCategory("All products"); }}/><button onClick={() => { setSearch(""); setActiveCategory("All products"); }}>Search</button></div>
        <div className="header-actions">
          
          <Link className="header-account" href="/account">Account</Link><Link className="hidden text-xs font-semibold text-[#c9142d] lg:inline-flex" href="/signup?type=vendor">Sell on Velmora</Link><Link className="hidden text-xs font-semibold text-neutral-600 lg:inline-flex" href="/wholesale">Wholesale</Link>
          <button className="icon-button wishlist-trigger" aria-label="Wishlist" onClick={() => setNotice("Wishlist is ready for your account setup")}><Heart size={21}/></button>
          <button className="bag-button" onClick={() => setCartOpen(true)} aria-label={`Shopping bag, ${cartCount} items`}>
            <ShoppingBag size={19}/><span className="bag-label">Bag</span><span className="bag-count">{cartCount}</span>
          </button>
        </div>
      </header>

      <nav className="retail-category-nav" aria-label="Shop categories"><Link href="/explore/shop-all">All products</Link>{categories.map((category) => <Link key={category.id} href={`/explore/collections/${category.slug}`}>{category.name}</Link>)}<Link href="/explore/featured">Featured</Link><Link href="/wholesale">Wholesale</Link></nav>

      {searchOpen && (
        <div className="search-panel">
          <Search size={19}/>
          <input autoFocus placeholder="Search products, categories and more..." value={search} onChange={(event) => { setSearch(event.target.value); setActiveCategory("All products"); }} />
          {search && <button className="text-button" onClick={() => setSearch("")}>Clear</button>}
          <button className="icon-button" aria-label="Close search" onClick={() => setSearchOpen(false)}><X size={19}/></button>
        </div>
      )}

      {mobileMenu && (
        <div className="mobile-menu-overlay" onClick={() => setMobileMenu(false)}>
          <div className="mobile-menu" onClick={(event) => event.stopPropagation()}>
            <div className="drawer-heading"><span className="wordmark">velmora<span>.</span></span><button className="icon-button" onClick={() => setMobileMenu(false)} aria-label="Close menu"><X/></button></div>
            <div className="mobile-menu-section">
              <strong>Explore</strong>
              <Link href="/explore/shop-all" onClick={() => setMobileMenu(false)}>Shop all <ChevronRight/></Link><Link href="/wholesale" onClick={() => setMobileMenu(false)}>Wholesale marketplace <ChevronRight/></Link>
              <Link href="/explore/collections" onClick={() => setMobileMenu(false)}>Collections <ChevronRight/></Link>
              <Link href="/explore/digital-essentials" onClick={() => setMobileMenu(false)}>Digital essentials <ChevronRight/></Link>
              <Link href="/explore/featured" onClick={() => setMobileMenu(false)}>Featured <ChevronRight/></Link><Link href="/signup?type=vendor" onClick={() => setMobileMenu(false)}>Become a vendor <ChevronRight/></Link><Link href="/signup?type=supplier" onClick={() => setMobileMenu(false)}>Become a supplier <ChevronRight/></Link>
              {collectionCategories.map((category) => category.slug ? <Link key={category.name} href={`/explore/collections/${category.slug}`} onClick={() => setMobileMenu(false)}>{category.name}<ChevronRight/></Link> : null)}
            </div>
            <div className="mobile-menu-section">
              <strong>Customer care</strong>
              <Link href="/customer-care/contact-us" onClick={() => setMobileMenu(false)}>Contact us <ChevronRight/></Link>
              <Link href="/customer-care/delivery-information" onClick={() => setMobileMenu(false)}>Delivery information <ChevronRight/></Link>
              <Link href="/customer-care/returns-refunds" onClick={() => setMobileMenu(false)}>Returns & refunds <ChevronRight/></Link>
              <Link href="/customer-care/faqs" onClick={() => setMobileMenu(false)}>FAQs <ChevronRight/></Link>
            </div>
            <div className="mobile-menu-section">
              <strong>About Velmora</strong>
              <Link href="/about/our-story" onClick={() => setMobileMenu(false)}>Our story <ChevronRight/></Link>
              <Link href="/about/why-velmora" onClick={() => setMobileMenu(false)}>Why Velmora <ChevronRight/></Link>
              <Link href="/about/privacy-policy" onClick={() => setMobileMenu(false)}>Privacy policy <ChevronRight/></Link>
              <Link href="/about/terms-conditions" onClick={() => setMobileMenu(false)}>Terms & conditions <ChevronRight/></Link>
            </div>
          </div>
        </div>
      )}

      <section className="hero-wrap retail-hero" aria-label="Featured collections">
        <div className={`hero-slide hero-${heroSlides[slide].tone}`} key={slide}>
          <Image src={heroSlides[slide].image} alt="Velmora featured collection" fill priority sizes="100vw" className="hero-image"/>
          <div className="hero-shade"/>
          <div className="hero-content">
            <span className="eyebrow"><span className="eyebrow-line"/>{heroSlides[slide].eyebrow}</span>
            <h1>{heroSlides[slide].title.split("\n").map((line, index) => <span key={index}>{line}</span>)}</h1>
            <p>{heroSlides[slide].body}</p>
            <a className="primary-button" href="#shop">{heroSlides[slide].cta}<ArrowUpRight size={17}/></a>
          </div>
          <div className="hero-index"><strong>0{slide + 1}</strong><span/>0{heroSlides.length}</div>
          <div className="hero-controls">
            <button aria-label="Previous slide" onClick={() => setSlide((slide + heroSlides.length - 1) % heroSlides.length)}><ArrowLeft size={18}/></button>
            <button aria-label="Next slide" onClick={() => setSlide((slide + 1) % heroSlides.length)}><ArrowRight size={18}/></button>
          </div>
          <div className="hero-dots">{heroSlides.map((item, index) => <button key={item.eyebrow} aria-label={`Go to slide ${index + 1}`} className={index === slide ? "active" : ""} onClick={() => setSlide(index)}/>)}</div>
        </div>
      </section>

      <section className="service-ribbon retail-service-ribbon" aria-label="Shopping information">
        <div><ShieldCheck/><span><strong>Carefully selected</strong><small>Products chosen with purpose</small></span></div>
        <div><Truck/><span><strong>Nationwide reach</strong><small>Delivery arranged after ordering</small></span></div>
        <div><Zap/><span><strong>Easy shopping</strong><small>A smoother way to discover</small></span></div>
        <div><Sparkles/><span><strong>Digital essentials</strong><small>Instant access after payment</small></span></div>
      </section>

      <section className="section collections-section retail-collections" id="collections">
        <div className="section-heading">
          <div><span className="section-kicker">A LITTLE OF EVERYTHING, WELL CHOSEN</span><h2>Find your kind of <em>everyday.</em></h2></div>
          <Link className="subtle-link" href="/explore/collections">Explore all collections <ArrowUpRight size={16}/></Link>
        </div>
        <div className="category-grid">
          {collectionCategories.map((category, index) => (
            <Link href={category.slug ? `/explore/collections/${category.slug}` : "#shop"} className={`category-card category-${index + 1}`} key={category.name} onClick={!category.slug ? () => chooseCategory(category.name) : undefined}>
              <Image src={category.image} alt={category.name} fill sizes="(max-width: 700px) 50vw, 25vw"/>
              <span className="category-gradient"/>
              <span className="category-copy"><small>{category.count}</small><strong>{category.name}</strong></span>
              <span className="category-arrow"><ArrowUpRight size={18}/></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section products-section retail-products" id="shop">
        <div className="section-heading">
          <div><span className="section-kicker">THE VELMORA SELECTION</span><h2>Good things, <em>found here.</em></h2></div>
          <a className="subtle-link desktop-only" href="#featured">See what’s featured <ArrowUpRight size={16}/></a>
        </div>
        <div className="shop-toolbar">
          <div className="filter-tabs">
            {["All products", ...collectionCategories.map((category) => category.name)].map((category) => (
              <button key={category} className={activeCategory === category ? "selected" : ""} onClick={() => setActiveCategory(category)}>{category}</button>
            ))}
          </div>
          <div className="catalogue-controls"><span className="product-count">{filteredProducts.length} products</span><label className="sort-control">Sort by <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}><option value="featured">Featured</option><option value="newest">Newest</option><option value="price-low">Price: Low to high</option><option value="price-high">Price: High to low</option><option value="rating">Top rated</option><option value="name">Name</option></select></label></div>
        </div>
        {filteredProducts.length ? (
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-image-wrap">
                  <Link href={`/products/${product.slug}`} aria-label={`View ${product.name}`}><Image src={product.image} alt={product.name} fill sizes="(max-width: 700px) 50vw, (max-width: 1100px) 33vw, 25vw"/></Link>
                  {product.badge && <span className="product-badge">{product.badge}</span>}
                  <button className={`product-heart ${wishlist.includes(product.id) ? "is-liked" : ""}`} aria-label={wishlist.includes(product.id) ? "Remove from wishlist" : "Add to wishlist"} onClick={() => setWishlist((list) => list.includes(product.id) ? list.filter((id) => id !== product.id) : [...list, product.id])}><Heart size={18} fill={wishlist.includes(product.id) ? "currentColor" : "none"}/></button>
                  {product.variants.length ? <Link className="quick-add" href={"/products/" + product.slug}><Plus size={17}/> Choose options</Link> : <button className="quick-add" onClick={() => addToCart(product)}><Plus size={17}/> Quick add</button>}
                </div>
                <div className="product-info">
                  <span className="product-category">{product.category}</span>
                  {product.trackInventory && product.stockQuantity !== undefined && product.stockQuantity > 0 && product.stockQuantity <= 5 ? <small className="stock-hint">Only {product.stockQuantity} left</small> : null}
                  <h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3><div className="mt-1 flex items-center gap-1 text-[11px] text-neutral-500"><Star size={12} fill="#fbbf24" className="text-amber-500"/>{product.reviewCount ? <><span className="font-semibold text-neutral-700">{product.averageRating?.toFixed(1)}</span><span>({product.reviewCount} {product.reviewCount===1 ? "review" : "reviews"})</span></> : <span>0 reviews</span>}</div>
                  <p>{product.description}</p>
                  <div className="product-bottom"><strong>{money(product.price)}</strong>{product.compareAtPrice && product.compareAtPrice > product.price ? <del>{money(product.compareAtPrice)}</del> : null}{product.variants.length ? <Link href={"/products/" + product.slug} aria-label={"Choose an option for " + product.name}><ChevronRight size={18}/></Link> : <button onClick={() => addToCart(product)} aria-label={`Add ${product.name} to bag`}><ShoppingBag size={17}/></button>}</div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state"><Search size={26}/><h3>No products found</h3><p>Try another search or category.</p><button className="text-button" onClick={() => { setSearch(""); setActiveCategory("All products"); }}>Clear filters</button></div>
        )}
      </section>

      <section className="section products-section" id="featured">
        <div className="section-heading">
          <div><span className="section-kicker">HANDPICKED BY VELMORA</span><h2>Featured <em>finds.</em></h2></div>
          <a className="subtle-link" href="#shop">Shop all products <ArrowUpRight size={16}/></a>
        </div>
        {featuredProducts.length ? (
          <div className="product-grid">
            {featuredProducts.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-image-wrap">
                  <Link href={`/products/${product.slug}`} aria-label={`View ${product.name}`}><Image src={product.image} alt={product.name} fill sizes="(max-width: 700px) 50vw, (max-width: 1100px) 33vw, 25vw"/></Link>
                  <span className="product-badge">Featured</span>
                  {product.variants.length ? <Link className="quick-add" href={"/products/" + product.slug}><Plus size={17}/> Choose options</Link> : <button className="quick-add" onClick={() => addToCart(product)}><Plus size={17}/> Quick add</button>}
                </div>
                <div className="product-info">
                  <span className="product-category">{product.category}</span>
                  <h3><Link href={"/products/" + product.slug}>{product.name}</Link></h3><div className="mt-1 flex items-center gap-1 text-[11px] text-neutral-500"><Star size={12} fill="#fbbf24" className="text-amber-500"/>{product.reviewCount ? <><span className="font-semibold text-neutral-700">{product.averageRating?.toFixed(1)}</span><span>({product.reviewCount} {product.reviewCount===1 ? "review" : "reviews"})</span></> : <span>0 reviews</span>}</div>
                  <p>{product.description}</p>
                  <div className="product-bottom"><strong>{money(product.price)}</strong>{product.compareAtPrice && product.compareAtPrice > product.price ? <del>{money(product.compareAtPrice)}</del> : null}{product.variants.length ? <Link href={"/products/" + product.slug} aria-label={"Choose an option for " + product.name}><ChevronRight size={18}/></Link> : <button onClick={() => addToCart(product)} aria-label={`Add ${product.name} to bag`}><ShoppingBag size={17}/></button>}</div>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="empty-state"><Sparkles size={26}/><h3>Featured products coming soon</h3><p>Products marked as featured in the admin dashboard will appear here.</p></div>}
      </section>

      <section className="section products-section" id="wholesale">
        <div className="section-heading"><div><span className="section-kicker">BUY IN BULK, BUY WITH CONFIDENCE</span><h2>Wholesale <em>marketplace.</em></h2><p className="mt-2 max-w-xl text-sm text-neutral-500">Discover approved supplier offers. Each listing clearly states its minimum order quantity before you buy.</p></div><Link className="subtle-link" href="/wholesale">Explore all wholesale offers <ArrowUpRight size={16}/></Link></div>
        {supplierProducts.length ? <div className="product-grid">{supplierProducts.slice(0,8).map((product)=><article className="product-card" key={product.id}><div className="product-image-wrap"><Link href={`/products/${product.slug}`} aria-label={`View wholesale ${product.name}`}><Image src={product.image} alt={product.name} fill sizes="(max-width:700px) 50vw, (max-width:1100px) 33vw, 25vw"/></Link><span className="product-badge">Wholesale</span><Link className="quick-add" href={`/products/${product.slug}`}>View offer <ArrowUpRight size={16}/></Link></div><div className="product-info"><span className="product-category">{product.category}</span><h3><Link href={`/products/${product.slug}`}>{product.name}</Link></h3><p>{product.description}</p><div className="mt-2 text-xs font-semibold text-neutral-600">Minimum order: {product.minimum_order_quantity || 1} units</div><div className="product-bottom"><strong>{money(product.price)} <small className="font-normal text-neutral-500">/ unit</small></strong><Link href={`/products/${product.slug}`} aria-label={`View ${product.name}`}><ChevronRight size={18}/></Link></div></div></article>)}</div> : <div className="empty-state"><ShoppingBag size={26}/><h3>Wholesale offers are coming soon</h3><p>Approved supplier products will appear here when available.</p></div>}
      </section>

      <section className="section digital-section" id="digital">
        <div className="section-heading">
          <div><span className="section-kicker">DOWNLOAD. USE. REPEAT.</span><h2>Useful ideas, <em>ready instantly.</em></h2></div>
          <span className="digital-note">Digital essentials</span>
        </div>
        <div className="digital-strip">
          <div><span className="digital-icon"><Sparkles/></span><div><strong>Thoughtful digital tools</strong><small>Practical downloads for work and everyday life.</small></div></div>
          <Link href="/explore/digital-essentials">Explore digital products <ArrowUpRight size={17}/></Link>
        </div>
      </section>

      <section className="newsletter-section">
        <div className="newsletter-copy"><span className="section-kicker">GOOD THINGS, OCCASIONALLY</span><h2>A little inspiration<br/>for your <em>inbox.</em></h2><p>Get updates on new arrivals, useful finds and special offers.</p></div>
        <form className="newsletter-form" onSubmit={(event) => { event.preventDefault(); setNotice("Newsletter signup will be enabled soon."); }}>
          <label htmlFor="newsletter-email">Your email address</label>
          <div><input id="newsletter-email" type="email" placeholder="you@example.com" required/><button type="submit">Sign me up <ArrowUpRight size={16}/></button></div>
          <small>By subscribing, you agree to receive occasional updates from Velmora.</small>
        </form>
      </section>

      <footer className="site-footer" id="about">
        <div className="footer-main">
          <div className="footer-brand"><Link href="/" className="wordmark">velmora<span>.</span></Link><p>Thoughtfully selected products for a better everyday.</p></div>
          <div className="footer-column"><strong>Explore</strong><Link href="/explore/shop-all">Shop all</Link><Link href="/wholesale">Wholesale marketplace</Link><Link href="/explore/collections">Collections</Link><Link href="/explore/digital-essentials">Digital essentials</Link><Link href="/explore/featured">Featured</Link></div>
          <div className="footer-column"><strong>Customer care</strong><Link href="/customer-care/contact-us">Contact us</Link><Link href="/customer-care/delivery-information">Delivery information</Link><Link href="/customer-care/returns-refunds">Returns & refunds</Link><Link href="/customer-care/faqs">FAQs</Link></div>
          <div className="footer-column"><strong>About Velmora</strong><Link href="/about/our-story">Our story</Link><Link href="/about/why-velmora">Why Velmora</Link><Link href="/about/privacy-policy">Privacy policy</Link><Link href="/about/terms-conditions">Terms & conditions</Link></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Velmora. All rights reserved.</span><span>Thoughtfully selected. Made for everyday.</span></div>
      </footer>

      {cartOpen && portalReady && createPortal((
        <div className="drawer-overlay" style={{ zIndex: 10000 }} onClick={() => setCartOpen(false)}>
          <aside className="cart-drawer" onClick={(event) => event.stopPropagation()} aria-label="Shopping bag">
            <div className="drawer-heading"><div><span className="section-kicker">YOUR SELECTION</span><h2>Your bag <span>({cartCount})</span></h2></div><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close bag"><X/></button></div>
            {cartItems.length ? (
              <>
                <div className="cart-list">{cartItems.map(({ lineKey, product, variant, variantMissing, unitPrice, quantity }) => (
                  <div className="cart-row" key={lineKey}>
                    <div className="cart-thumb"><Image src={product.image} alt={product.name} fill sizes="90px"/></div>
                    <div className="cart-product"><strong>{product.name}</strong>{variant && <small>Option: {variant.name}</small>}{product.supplier_id && <small>Wholesale · MOQ {product.minimum_order_quantity} units</small>}{variantMissing && <small>This option is unavailable. Remove this item.</small>}<span>{money(unitPrice)}</span><div className="quantity-control"><button disabled={Boolean(product.supplier_id) && quantity <= Math.max(1, product.minimum_order_quantity || 1)} onClick={() => updateQuantity(lineKey, -1)} aria-label="Decrease quantity" className={Boolean(product.supplier_id) && quantity <= Math.max(1, product.minimum_order_quantity || 1) ? "cursor-not-allowed opacity-30" : ""}><Minus size={13}/></button><span>{quantity}</span><button onClick={() => updateQuantity(lineKey, 1)} aria-label="Increase quantity"><Plus size={13}/></button></div></div>
                    <button className="remove-item" onClick={() => setCart((current) => { const next = { ...current }; delete next[lineKey]; return next; })} aria-label="Remove product"><X size={16}/></button>
                  </div>
                ))}</div>
                <div className="delivery-disclosure"><Truck size={18}/><div><strong>Delivery information</strong><p><strong>Within Ibadan:</strong> Free delivery.</p><p><strong>Other Oyo State locations:</strong> ₦3,000–₦6,000 depending on parcel weight and location. Exact fee confirmed before dispatch.</p><p><strong>Outside Oyo State:</strong> Quoted with a logistics/dispatch partner and shared for your approval.</p><small>Delivery is separate from your product subtotal and is confirmed with you before dispatch.</small></div></div>
                <div className="cart-summary"><div><span>Subtotal</span><strong>{money(cartTotal)}</strong></div><div><span>Delivery</span><strong>Communicated separately</strong></div><Link href="/checkout" className="primary-button checkout-button" onClick={() => setCartOpen(false)}>Continue to checkout <ArrowRight size={17}/></Link><small>Taxes, where applicable, will be shown before payment.</small></div>
              </>
            ) : <div className="empty-state cart-empty"><ShoppingBag size={30}/><h3>Your bag is waiting</h3><p>Discover something useful for your everyday.</p><button className="primary-button" onClick={() => setCartOpen(false)}>Continue shopping</button></div>}
          </aside>
        </div>
      ), document.body)}

      {notice && <div className="toast"><Check size={17}/>{notice}</div>}
    </main>
  );
}