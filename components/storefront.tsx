"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronRight, Heart, Menu,
  Minus, Plus, Search, ShieldCheck, ShoppingBag, Sparkles, Truck, X, Zap
} from "lucide-react";

type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  image: string;
  badge?: string;
  description: string;
};

const products: Product[] = [
  { id: 1, name: "Foldable Aluminium Laptop Stand", category: "Tech & Accessories", price: 18900, image: "https://images.unsplash.com/photo-1525547719571-a2d4ac8945e2?w=900&q=85", badge: "Bestseller", description: "A practical, adjustable stand for a cleaner and more comfortable workspace." },
  { id: 2, name: "Minimal Desk Organiser", category: "Home & Living", price: 12500, image: "https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?w=900&q=85", badge: "New", description: "Keep everyday essentials organised with a clean, space-saving design." },
  { id: 3, name: "Everyday Travel Pouch Set", category: "Lifestyle", price: 9800, image: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=900&q=85", description: "A versatile organiser for travel, work and daily carry." },
  { id: 4, name: "Wireless Desk Charging Pad", category: "Tech & Accessories", price: 15500, image: "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=900&q=85", description: "A compact charging accessory for a tidy desk setup." },
  { id: 5, name: "Stackable Storage Basket", category: "Home & Living", price: 7600, image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=900&q=85", description: "Simple storage to help make everyday spaces feel more organised." },
  { id: 6, name: "Classic Everyday Tote", category: "Lifestyle", price: 11200, image: "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=900&q=85", badge: "Popular", description: "A lightweight carry-all for errands, work and everyday use." },
  { id: 7, name: "Digital Weekly Planner", category: "Digital Essentials", price: 4500, image: "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?w=900&q=85", badge: "Instant access", description: "A flexible digital planner designed to make weekly planning easier." },
  { id: 8, name: "Personal Budget Template", category: "Digital Essentials", price: 3500, image: "https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=900&q=85", description: "A simple spreadsheet template for tracking income, spending and savings." },
];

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

const categories = [
  { name: "Tech & Accessories", count: "Useful everyday upgrades", image: "https://images.unsplash.com/photo-1498049794561-7780e7231661?w=900&q=85", anchor: "shop" },
  { name: "Home & Living", count: "Make your space work better", image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=900&q=85", anchor: "shop" },
  { name: "Lifestyle", count: "Made for life on the move", image: "https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=900&q=85", anchor: "shop" },
  { name: "Digital Essentials", count: "Useful tools, ready instantly", image: "https://images.unsplash.com/photo-1455390582262-044cdead277a?w=900&q=85", anchor: "shop" },
];

const money = (value: number) =>
  new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(value);

export function Storefront() {
  const [slide, setSlide] = useState(0);
  const [activeCategory, setActiveCategory] = useState("All products");
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<Record<number, number>>({});
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % heroSlides.length), 6200);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2400);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filteredProducts = useMemo(() => products.filter((product) => {
    const categoryMatch = activeCategory === "All products" || product.category === activeCategory;
    const queryMatch = !search || (product.name + " " + product.category + " " + product.description).toLowerCase().includes(search.toLowerCase());
    return categoryMatch && queryMatch;
  }), [activeCategory, search]);

  const cartItems = Object.entries(cart).map(([id, quantity]) => ({
    product: products.find((item) => item.id === Number(id))!,
    quantity,
  })).filter((item) => item.product);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cartItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);

  function addToCart(product: Product) {
    setCart((current) => ({ ...current, [product.id]: (current[product.id] || 0) + 1 }));
    setNotice("Added to your bag");
  }
  function updateQuantity(id: number, delta: number) {
    setCart((current) => {
      const next = { ...current };
      const quantity = (next[id] || 0) + delta;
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
      <div className="announcement">
        <span>Shopping across Nigeria · Delivery fee is communicated separately before dispatch</span>
      </div>
      <div className="preview-notice">
        Store preview: product examples and prices are illustrative. Live ordering will open after stock, payment and delivery setup.
      </div>

      <header className="site-header">
        <button className="icon-button mobile-menu-trigger" aria-label="Open menu" onClick={() => setMobileMenu(true)}><Menu size={22}/></button>
        <a href="#" className="wordmark" aria-label="Velmora home">velmora<span>.</span></a>
        <nav className="desktop-nav" aria-label="Main navigation">
          <a href="#shop">Shop all</a>
          <a href="#collections">Collections</a>
          <a href="#featured">Featured</a>
          <a href="#digital">Digital essentials</a>
        </nav>
        <div className="header-actions">
          <button className="icon-button search-trigger" aria-label="Search products" onClick={() => setSearchOpen((v) => !v)}><Search size={21}/></button>
          <a className="header-account" href="#account">Account</a>
          <button className="icon-button wishlist-trigger" aria-label="Wishlist" onClick={() => setNotice("Wishlist is ready for your account setup")}><Heart size={21}/></button>
          <button className="bag-button" onClick={() => setCartOpen(true)} aria-label={`Shopping bag, ${cartCount} items`}>
            <ShoppingBag size={19}/><span className="bag-label">Bag</span><span className="bag-count">{cartCount}</span>
          </button>
        </div>
      </header>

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
            <button onClick={() => chooseCategory("All products")}>Shop all <ChevronRight/></button>
            {categories.map((category) => <button key={category.name} onClick={() => chooseCategory(category.name)}>{category.name}<ChevronRight/></button>)}
            <a href="#about" onClick={() => setMobileMenu(false)}>About Velmora</a>
            <a href="#contact" onClick={() => setMobileMenu(false)}>Contact & support</a>
          </div>
        </div>
      )}

      <section className="hero-wrap" aria-label="Featured collections">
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

      <section className="service-ribbon" aria-label="Shopping information">
        <div><ShieldCheck/><span><strong>Carefully selected</strong><small>Products chosen with purpose</small></span></div>
        <div><Truck/><span><strong>Nationwide reach</strong><small>Delivery arranged after ordering</small></span></div>
        <div><Zap/><span><strong>Easy shopping</strong><small>A smoother way to discover</small></span></div>
        <div><Sparkles/><span><strong>Digital essentials</strong><small>Instant access after payment</small></span></div>
      </section>

      <section className="section collections-section" id="collections">
        <div className="section-heading">
          <div><span className="section-kicker">A LITTLE OF EVERYTHING, WELL CHOSEN</span><h2>Find your kind of <em>everyday.</em></h2></div>
          <a className="subtle-link" href="#shop">Explore all collections <ArrowUpRight size={16}/></a>
        </div>
        <div className="category-grid">
          {categories.map((category, index) => (
            <button className={`category-card category-${index + 1}`} key={category.name} onClick={() => chooseCategory(category.name)}>
              <Image src={category.image} alt={category.name} fill sizes="(max-width: 700px) 50vw, 25vw"/>
              <span className="category-gradient"/>
              <span className="category-copy"><small>{category.count}</small><strong>{category.name}</strong></span>
              <span className="category-arrow"><ArrowUpRight size={18}/></span>
            </button>
          ))}
        </div>
      </section>

      <section className="section products-section" id="shop">
        <div className="section-heading">
          <div><span className="section-kicker">THE VELMORA SELECTION</span><h2>Good things, <em>found here.</em></h2></div>
          <a className="subtle-link desktop-only" href="#featured">See what’s featured <ArrowUpRight size={16}/></a>
        </div>
        <div className="shop-toolbar">
          <div className="filter-tabs">
            {["All products", ...categories.map((category) => category.name)].map((category) => (
              <button key={category} className={activeCategory === category ? "selected" : ""} onClick={() => setActiveCategory(category)}>{category}</button>
            ))}
          </div>
          <span className="product-count">{filteredProducts.length} products</span>
        </div>
        {filteredProducts.length ? (
          <div className="product-grid">
            {filteredProducts.map((product) => (
              <article className="product-card" key={product.id}>
                <div className="product-image-wrap">
                  <Image src={product.image} alt={product.name} fill sizes="(max-width: 700px) 50vw, (max-width: 1100px) 33vw, 25vw"/>
                  {product.badge && <span className="product-badge">{product.badge}</span>}
                  <button className={`product-heart ${wishlist.includes(product.id) ? "is-liked" : ""}`} aria-label={wishlist.includes(product.id) ? "Remove from wishlist" : "Add to wishlist"} onClick={() => setWishlist((list) => list.includes(product.id) ? list.filter((id) => id !== product.id) : [...list, product.id])}><Heart size={18} fill={wishlist.includes(product.id) ? "currentColor" : "none"}/></button>
                  <button className="quick-add" onClick={() => addToCart(product)}><Plus size={17}/> Quick add</button>
                </div>
                <div className="product-info">
                  <span className="product-category">{product.category}</span>
                  <h3>{product.name}</h3>
                  <p>{product.description}</p>
                  <div className="product-bottom"><strong>{money(product.price)}</strong><button onClick={() => addToCart(product)} aria-label={`Add ${product.name} to bag`}><ShoppingBag size={17}/></button></div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state"><Search size={26}/><h3>No products found</h3><p>Try another search or category.</p><button className="text-button" onClick={() => { setSearch(""); setActiveCategory("All products"); }}>Clear filters</button></div>
        )}
      </section>

      <section className="feature-banner" id="featured">
        <div className="feature-image"><Image src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?w=1400&q=90" alt="A calm, thoughtfully arranged workspace" fill sizes="(max-width: 800px) 100vw, 50vw"/></div>
        <div className="feature-copy">
          <span className="section-kicker">THE BETTER EVERYDAY EDIT</span>
          <h2>Make your everyday feel a little more <em>sorted.</em></h2>
          <p>From practical little upgrades to thoughtful digital tools, discover products that earn their place in your routine.</p>
          <a className="light-button" href="#shop">Explore the edit <ArrowUpRight size={17}/></a>
        </div>
      </section>

      <section className="section digital-section" id="digital">
        <div className="section-heading">
          <div><span className="section-kicker">DOWNLOAD. USE. REPEAT.</span><h2>Useful ideas, <em>ready instantly.</em></h2></div>
          <span className="digital-note">Digital essentials</span>
        </div>
        <div className="digital-strip">
          <div><span className="digital-icon"><Sparkles/></span><div><strong>Thoughtful digital tools</strong><small>Practical downloads for work and everyday life.</small></div></div>
          <a href="#shop" onClick={() => setActiveCategory("Digital Essentials")}>Explore digital products <ArrowUpRight size={17}/></a>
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
          <div className="footer-brand"><a href="#" className="wordmark">velmora<span>.</span></a><p>Thoughtfully selected products for a better everyday.</p><div className="social-links"><a href="#contact" aria-label="Instagram">ig</a><a href="#contact" aria-label="Facebook">f</a><a href="#contact" aria-label="TikTok">tk</a></div></div>
          <div className="footer-column"><strong>Explore</strong><a href="#shop">Shop all</a><a href="#collections">Collections</a><a href="#digital">Digital essentials</a><a href="#featured">Featured</a></div>
          <div className="footer-column"><strong>Customer care</strong><a href="#contact">Contact us</a><a href="#contact">Delivery information</a><a href="#contact">Returns & refunds</a><a href="#contact">FAQs</a></div>
          <div className="footer-column"><strong>About Velmora</strong><a href="#about">Our story</a><a href="#about">Why Velmora</a><a href="#contact">Privacy policy</a><a href="#contact">Terms & conditions</a></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Velmora. All rights reserved.</span><span>Thoughtfully selected. Made for everyday.</span></div>
      </footer>

      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <a href="#" className="mobile-nav-active"><ShoppingBag size={20}/><span>Home</span></a>
        <a href="#shop"><Search size={20}/><span>Shop</span></a>
        <button onClick={() => setCartOpen(true)}><ShoppingBag size={20}/><span>Bag {cartCount > 0 ? `(${cartCount})` : ""}</span></button>
        <a href="#account"><Heart size={20}/><span>Saved</span></a>
      </nav>

      {cartOpen && (
        <div className="drawer-overlay" onClick={() => setCartOpen(false)}>
          <aside className="cart-drawer" onClick={(event) => event.stopPropagation()} aria-label="Shopping bag">
            <div className="drawer-heading"><div><span className="section-kicker">YOUR SELECTION</span><h2>Your bag <span>({cartCount})</span></h2></div><button className="icon-button" onClick={() => setCartOpen(false)} aria-label="Close bag"><X/></button></div>
            {cartItems.length ? (
              <>
                <div className="cart-list">{cartItems.map(({ product, quantity }) => (
                  <div className="cart-row" key={product.id}>
                    <div className="cart-thumb"><Image src={product.image} alt={product.name} fill sizes="90px"/></div>
                    <div className="cart-product"><strong>{product.name}</strong><span>{money(product.price)}</span><div className="quantity-control"><button onClick={() => updateQuantity(product.id, -1)} aria-label="Decrease quantity"><Minus size={13}/></button><span>{quantity}</span><button onClick={() => updateQuantity(product.id, 1)} aria-label="Increase quantity"><Plus size={13}/></button></div></div>
                    <button className="remove-item" onClick={() => setCart((current) => { const next = { ...current }; delete next[product.id]; return next; })} aria-label="Remove product"><X size={16}/></button>
                  </div>
                ))}</div>
                <div className="delivery-disclosure"><Truck size={18}/><p><strong>Delivery fee is not included.</strong> Velmora will contact you to coordinate delivery. The delivery fee will be communicated separately by the delivery partner before dispatch.</p></div>
                <div className="cart-summary"><div><span>Subtotal</span><strong>{money(cartTotal)}</strong></div><div><span>Delivery</span><strong>Communicated separately</strong></div><button className="primary-button checkout-button" onClick={() => setNotice("Secure checkout will be enabled after payment integration.")}>Continue to checkout <ArrowRight size={17}/></button><small>Taxes, where applicable, will be shown before payment.</small></div>
              </>
            ) : <div className="empty-state cart-empty"><ShoppingBag size={30}/><h3>Your bag is waiting</h3><p>Discover something useful for your everyday.</p><button className="primary-button" onClick={() => setCartOpen(false)}>Continue shopping</button></div>}
          </aside>
        </div>
      )}

      {notice && <div className="toast"><Check size={17}/>{notice}</div>}
    </main>
  );
}