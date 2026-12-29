export type SitePage = {
  section: "explore" | "customer-care" | "about";
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  sections: { heading: string; body: string[]; bullets?: string[] }[];
  actionLabel: string;
  actionHref: string;
  related: { label: string; href: string }[];
};

export const sitePages: SitePage[] = [
  {
    section: "explore", slug: "shop-all", eyebrow: "EXPLORE VELMORA", title: "Shop all",
    description: "Browse the complete Velmora selection, with useful finds for home, work and everyday living.",
    sections: [
      { heading: "A considered selection", body: ["Explore the products currently published in the Velmora catalogue. Product descriptions, available options and displayed prices are shown on each product page."] },
      { heading: "Before you order", body: ["Please review the product details and selected options before adding an item to your bag. Product availability is confirmed against the live catalogue during checkout."] }
    ],
    actionLabel: "Browse all products", actionHref: "/#shop",
    related: [{label:"Collections",href:"/explore/collections"},{label:"Featured products",href:"/explore/featured"},{label:"Digital essentials",href:"/explore/digital-essentials"}]
  },
  {
    section: "explore", slug: "collections", eyebrow: "FIND YOUR EVERYDAY", title: "Collections",
    description: "Explore products by collection and discover items selected around the way you live, work and move.",
    sections: [
      { heading: "Browse by interest", body: ["Collections group related products to make discovery easier. Open a collection on the storefront to see the products currently available in that category."] },
      { heading: "New additions", body: ["The catalogue may change as products are added, updated or become unavailable. The storefront is the current source for live product listings."] }
    ],
    actionLabel: "Explore collections", actionHref: "/#collections",
    related: [{label:"Shop all",href:"/explore/shop-all"},{label:"Featured products",href:"/explore/featured"}]
  },
  {
    section: "explore", slug: "featured", eyebrow: "THE VELMORA EDIT", title: "Featured products",
    description: "A closer look at products highlighted by Velmora.",
    sections: [
      { heading: "Handpicked highlights", body: ["Featured items are selected from the live catalogue. Open a product to review its full description, price, images, options and availability before ordering."] },
      { heading: "Availability can change", body: ["Featured status does not guarantee stock. The product page and checkout availability checks take precedence."] }
    ],
    actionLabel: "See featured products", actionHref: "/#featured",
    related: [{label:"Shop all",href:"/explore/shop-all"},{label:"Collections",href:"/explore/collections"}]
  },
  {
    section: "explore", slug: "digital-essentials", eyebrow: "DOWNLOADABLE FINDS", title: "Digital essentials",
    description: "Discover practical digital products for work, learning and everyday life.",
    sections: [
      { heading: "Digital product details", body: ["Digital products are identified in their product details. Please read the product description and any delivery or access instructions before placing an order."] },
      { heading: "Access after purchase", body: ["Digital fulfilment instructions are provided as part of the order process where the product supports digital delivery. If you need help locating an order, visit your customer account."] }
    ],
    actionLabel: "Explore digital products", actionHref: "/#digital",
    related: [{label:"Shop all",href:"/explore/shop-all"},{label:"Customer FAQs",href:"/customer-care/faqs"}]
  },
  {
    section: "customer-care", slug: "contact-us", eyebrow: "WE'RE HERE TO HELP", title: "Contact Velmora",
    description: "Need help with an order or a product? Start with the information attached to your customer account.",
    sections: [
      { heading: "Order assistance", body: ["Sign in to your Velmora account to review your recent orders and open an order's details. Keep your order reference and the email address used at checkout available when requesting assistance."] },
      { heading: "Before contacting support", body: ["For a faster resolution, include the order reference, the product name and a clear description of the issue. For delivery questions, include your delivery city and state."] },
      { heading: "Official contact channels", body: ["Use the verified contact details provided by Velmora on its official customer communications. We do not publish an unverified phone number or email address on this page."] }
    ],
    actionLabel: "View your orders", actionHref: "/account/orders",
    related: [{label:"Delivery information",href:"/customer-care/delivery-information"},{label:"Returns & refunds",href:"/customer-care/returns-refunds"},{label:"FAQs",href:"/customer-care/faqs"}]
  },
  {
    section: "customer-care", slug: "delivery-information", eyebrow: "DELIVERY & FULFILMENT", title: "Delivery information",
    description: "Clear information about how delivery is arranged for Velmora orders across Nigeria.",
    sections: [
      { heading: "Delivery fee is separate", body: ["Delivery fees are not included in product prices or the checkout subtotal. The applicable fee is communicated separately before dispatch."] },
      { heading: "How delivery is arranged", body: ["After an order is placed, Velmora coordinates fulfilment with the buyer and the delivery partner. The delivery partner communicates the applicable delivery fee and arrangement."] },
      { heading: "Your approval comes first", body: ["An order must not be dispatched until the buyer has accepted the delivery arrangement. Please ensure your phone number and delivery address are accurate at checkout."] },
      { heading: "Need an update?", body: ["Sign in and open your order details to review the latest order information. If you contact customer care, include your order reference."] }
    ],
    actionLabel: "Track an order", actionHref: "/account/orders",
    related: [{label:"Contact us",href:"/customer-care/contact-us"},{label:"FAQs",href:"/customer-care/faqs"}]
  },
  {
    section: "customer-care", slug: "returns-refunds", eyebrow: "AFTER YOUR ORDER", title: "Returns & refunds",
    description: "Guidance for raising a concern about an item received from Velmora.",
    sections: [
      { heading: "Raise a concern first", body: ["If an item arrives damaged, incorrect or materially different from its product description, contact Velmora before sending anything back. Include your order reference and clear photos where relevant."] },
      { heading: "Keep the item and packaging", body: ["Please keep the item, accessories and original packaging while your request is being reviewed. Do not ship an item to an address that has not been confirmed by Velmora."] },
      { heading: "Review and resolution", body: ["Each request is reviewed against the order details and the nature of the issue. Where a return, replacement or refund is approved, Velmora will explain the next steps and applicable arrangements before proceeding."] },
      { heading: "Important", body: ["This page does not promise an automatic refund or a fixed return window. Contact customer care promptly so the issue can be assessed."] }
    ],
    actionLabel: "Get help with an order", actionHref: "/customer-care/contact-us",
    related: [{label:"Delivery information",href:"/customer-care/delivery-information"},{label:"FAQs",href:"/customer-care/faqs"}]
  },
  {
    section: "customer-care", slug: "faqs", eyebrow: "QUICK ANSWERS", title: "Frequently asked questions",
    description: "Helpful answers to common questions about shopping with Velmora.",
    sections: [
      { heading: "Are delivery fees included in product prices?", body: ["No. Delivery fees are separate and are communicated before dispatch. An order is dispatched only after the buyer accepts the delivery arrangement."] },
      { heading: "How do I place an order?", body: ["Choose a product, review its details and options, add it to your bag, then continue to checkout. Sign in is required to place an order."] },
      { heading: "How can I view my orders?", body: ["Sign in and open My Orders from your customer account. You can review order details from there."] },
      { heading: "What if my item arrives damaged or incorrect?", body: ["Contact Velmora before returning the item. Keep the packaging and include your order reference and clear photos of the issue."] },
      { heading: "How do digital products work?", body: ["Read the product page for its specific access and fulfilment instructions. If you need help after ordering, use your order details when contacting customer care."] },
      { heading: "Can product availability change?", body: ["Yes. Product availability is checked against the live catalogue during checkout."] }
    ],
    actionLabel: "Browse the shop", actionHref: "/#shop",
    related: [{label:"Contact us",href:"/customer-care/contact-us"},{label:"Delivery information",href:"/customer-care/delivery-information"}]
  },
  {
    section: "about", slug: "our-story", eyebrow: "ABOUT VELMORA", title: "Our story",
    description: "Velmora is built around a simple idea: discovering useful, thoughtfully selected products should feel straightforward.",
    sections: [
      { heading: "A better everyday", body: ["Velmora brings together everyday essentials, lifestyle finds, practical accessories and digital products in one considered shopping experience."] },
      { heading: "Thoughtful discovery", body: ["We aim to make product discovery clear and convenient, with useful descriptions, visible pricing and a simple path from browsing to checkout."] },
      { heading: "Shopping with clarity", body: ["We keep important information visible, including product details, order information and the fact that delivery fees are communicated separately before dispatch."] }
    ],
    actionLabel: "Discover the collection", actionHref: "/explore/shop-all",
    related: [{label:"Why Velmora",href:"/about/why-velmora"},{label:"Contact us",href:"/customer-care/contact-us"}]
  },
  {
    section: "about", slug: "why-velmora", eyebrow: "THE VELMORA DIFFERENCE", title: "Why Velmora",
    description: "A considered catalogue, clear product information and a shopping journey designed around everyday convenience.",
    sections: [
      { heading: "Useful finds", body: ["Discover products selected for practical use across home, lifestyle, work and digital needs."] },
      { heading: "Clear product information", body: ["Product pages bring together descriptions, images, pricing and available options so you can make an informed choice."] },
      { heading: "A straightforward order journey", body: ["Your bag, checkout and customer account help keep the order process organised. Delivery fees are communicated separately before dispatch."] }
    ],
    actionLabel: "Start exploring", actionHref: "/explore/shop-all",
    related: [{label:"Our story",href:"/about/our-story"},{label:"Customer FAQs",href:"/customer-care/faqs"}]
  },
  {
    section: "about", slug: "privacy-policy", eyebrow: "YOUR INFORMATION", title: "Privacy policy",
    description: "An overview of how information is used when you browse, create an account or place an order with Velmora.",
    sections: [
      { heading: "Information you provide", body: ["When you create an account or place an order, the store may process details such as your name, email address, phone number, delivery address and order information."] },
      { heading: "How information is used", body: ["Account and order information is used to operate the store, process orders, coordinate delivery, provide customer support, maintain security and meet applicable legal obligations."] },
      { heading: "Payments", body: ["Payment details are handled through the payment provider used at checkout. Velmora should not ask you to send your full card details or payment PIN by message."] },
      { heading: "Storage, access and sharing", body: ["Information is stored and processed using the service providers required to operate the store. Access should be limited to people and providers who need it for legitimate store operations. Information is not sold as a customer list."] },
      { heading: "Your choices and questions", body: ["You may review account information through your customer account and can contact Velmora with privacy questions using its verified official contact channel."] },
      { heading: "Policy review", body: ["This page is a general store privacy notice. Velmora should complete a legal and operational review and add its verified controller contact details before relying on it as its final legal policy."] }
    ],
    actionLabel: "Contact customer care", actionHref: "/customer-care/contact-us",
    related: [{label:"Terms & conditions",href:"/about/terms-conditions"},{label:"Contact us",href:"/customer-care/contact-us"}]
  },
  {
    section: "about", slug: "terms-conditions", eyebrow: "PLEASE READ", title: "Terms & conditions",
    description: "The basic terms for browsing, ordering and using the Velmora online store.",
    sections: [
      { heading: "Product listings and prices", body: ["Product descriptions, images, options, prices and availability are displayed to help you make a purchase decision. Product availability is subject to confirmation against the live catalogue."] },
      { heading: "Orders and payment", body: ["Submitting an order starts the order process. Payment must be completed through the payment options presented at checkout. An order is not treated as paid until the payment provider confirms the transaction."] },
      { heading: "Delivery", body: ["Delivery fees are separate from product prices and checkout totals. The applicable delivery arrangement and fee are communicated before dispatch. Dispatch proceeds only after the buyer accepts the arrangement."] },
      { heading: "Returns and concerns", body: ["If an item arrives damaged, incorrect or materially different from its description, contact Velmora before returning it. See the Returns & Refunds page for the process."] },
      { heading: "Store use", body: ["You are responsible for providing accurate account, contact and delivery details and for keeping your account credentials secure. Do not misuse the store, interfere with its operation or attempt unauthorised access."] },
      { heading: "Updates and legal review", body: ["Store information and these terms may be updated as the service develops. These general terms should receive a legal review and be completed with Velmora's verified business details and applicable jurisdiction before being treated as final legal advice."] }
    ],
    actionLabel: "Read customer FAQs", actionHref: "/customer-care/faqs",
    related: [{label:"Privacy policy",href:"/about/privacy-policy"},{label:"Returns & refunds",href:"/customer-care/returns-refunds"}]
  }
];
