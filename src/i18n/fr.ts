export interface Dictionary {
  brand: {
    name: string;
    tagline: string;
    address: string;
  };
  nav: {
    menu: string;
    cart: string;
    track: string;
    admin: string;
  };
  status: {
    deliveryOnly: string;
    deliveryFee: string;
    preorderBanner: string;
    unavailable: string;
  };
  cart: {
    empty: string;
    subtotal: string;
    delivery: string;
    total: string;
    addToCart: string;
    notePlaceholder: string;
    checkout: string;
  };
}

export const fr: Dictionary = {
  brand: {
    name: "Fry The Kitchen",
    tagline: "Fait avec amour et Passion",
    address: "Q Katindo, 206 Ave Beni, Goma",
  },
  nav: {
    menu: "Menu",
    cart: "Panier",
    track: "Suivi",
    admin: "Admin",
  },
  status: {
    deliveryOnly: "Livraison uniquement",
    deliveryFee: "Frais de livraison",
    preorderBanner:
      "Cuisine fermee actuellement. Votre commande sera enregistree en precommande et confirmee a la reouverture.",
    unavailable: "Indisponible",
  },
  cart: {
    empty: "Votre panier est vide.",
    subtotal: "Sous-total",
    delivery: "Livraison",
    total: "Total",
    addToCart: "Ajouter",
    notePlaceholder: "Note (ex: sans oignons, epice)...",
    checkout: "Commander sur WhatsApp",
  },
};
