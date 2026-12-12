export const STUDIO = {
  name: "The Victors Studio",
  shortName: "THE VICTORS",
  tagline: "A safe & creative space for Dance, Training, and Movement.",
  about:
    "A purpose-driven dance and creative space in Iligan City catering to dancers, performers, content creators, rehearsals, pageant trainings, workshops, and intimate artistic sessions.",
  operatingHoursLabel: "Open Daily · 8:00 AM – 11:30 PM",
  openHourMinutes: 8 * 60, // 08:00
  closeHourMinutes: 23 * 60 + 30, // 23:30 (11:30 PM)
  minDurationHours: 2,
  paymentHoldHours: 4,
  address: {
    line1: "2nd Floor, Alco Building, Quezon Ave. Extension",
    line2: "Pala-o, Iligan City 9200",
    landmarks: "Fronting Special Appliances · Landmarks: BlackBell Coffee, Montelibano Clinic",
    mapsUrl: "https://maps.app.goo.gl/ManreWbXccD6Mv5q9",
  },
  contact: {
    primaryPhone: "0917 870 0568",
    primaryPhoneRaw: "09178700568",
    secondaryPhone: "0954 168 7414",
    email: "v.omandam2020@gmail.com",
    instagram: "@thevictorsstudio",
    instagramUrl: "https://instagram.com/thevictorsstudio",
    messengerUrl: "https://m.me/thevictorsstudio",
  },
  payment: {
    gcashNumber: "0917 870 0568",
    gcashRaw: "09178700568",
    gcashAccountName: "The Victors Studio / Vencer Omandam",
    bdoNumber: "0018 0042 9329",
    bdoRaw: "001800429329",
    bdoAccountName: "Vencer Omandam",
  },
  review: {
    author: "Aries Entertainment PH",
    rating: "5.0",
    quote:
      "The studio is really clean and spacious—perfect for our personal practice sessions. We rent it regularly and the price is very affordable, which we really appreciate. The place is well-maintained and comfortable, making it easy to focus and enjoy our practice time. Definitely recommending this studio to anyone looking for a budget-friendly space!",
  },
} as const;

export type RateTier = "NON_AC" | "WITH_AC";
export type BookingStatus = "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED" | "EXPIRED";

export const RATE_TIERS: Record<
  RateTier,
  {
    id: RateTier;
    name: string;
    shortName: string;
    pricePerHour: number;
    badge: string;
    description: string;
    features: string[];
  }
> = {
  NON_AC: {
    id: "NON_AC",
    name: "Non-Aircon Studio",
    shortName: "Non-AC",
    pricePerHour: 250,
    badge: "Budget-Friendly",
    description: "Full studio access with high-powered industrial stand fans and natural cross-ventilation.",
    features: [
      "Industrial stand fans included",
      "Full-length black-framed mirror wall",
      "Natural oak sprung-feel flooring",
      "Bluetooth speaker & benches",
    ],
  },
  WITH_AC: {
    id: "WITH_AC",
    name: "Air-Conditioned Studio",
    shortName: "With AC",
    pricePerHour: 400,
    badge: "Most Popular",
    description: "Climate-controlled comfort for intense rehearsals, workshops, and content shoots.",
    features: [
      "Split-type air conditioning",
      "Full-length black-framed mirror wall",
      "Architectural track lighting",
      "Bluetooth speaker & benches",
    ],
  },
};

export const BOOKING_PURPOSES = [
  "Dance Rehearsal",
  "Pageant Training",
  "Workshop / Class",
  "Content Shoot",
  "Other",
] as const;

export const STUDIO_PROGRAMS = [
  {
    name: "DanzKids",
    tag: "Youth Program",
    description: "Foundational rhythm, confidence, and movement for young dancers.",
  },
  {
    name: "DanzTeens",
    tag: "Teen Crew",
    description: "Choreography, performance polish, and crew training for teens.",
  },
  {
    name: "DanzVibe",
    tag: "Open Classes",
    description: "High-energy community classes for all levels and styles.",
  },
  {
    name: "Open Rentals",
    tag: "Hourly Space",
    description: "Private hourly access for crews, pageants, workshops, and creators.",
  },
] as const;

export interface HeroSlide {
  src: string;
  tag: string;
  caption: string;
}

export const DEFAULT_HERO_SLIDES: HeroSlide[] = [
  {
    src: "/images/studio/hero-rehearsal.jpg",
    tag: "DanzTeens & Rehearsals",
    caption: "Full-mirror choreography sessions and crew rehearsals",
  },
  {
    src: "/images/studio/hero-danzkids.jpg",
    tag: "DanzKids",
    caption: "Youth movement, conditioning, and rhythm training",
  },
  {
    src: "/images/studio/hero-danzvibe.jpg",
    tag: "DanzVibe",
    caption: "Evening community dance classes & movement flow",
  },
  {
    src: "/images/studio/hero-pageant.jpg",
    tag: "Pageant Training",
    caption: "Pasarela walk, posture, and stage presence coaching",
  },
  {
    src: "/images/studio/hero-kids-circle.jpg",
    tag: "Studio Community",
    caption: "A safe, supportive space for young dancers in Iligan",
  },
  {
    src: "/images/studio/hero-crew.jpg",
    tag: "Open Rentals",
    caption: "Crews, performers, and content creators welcome daily",
  },
];

export const STUDIO_GALLERY = [
  {
    src: "/images/studio/studio-hero.jpg",
    fileName: "studio-hero.jpg",
    title: "Main Floor & Mirror Wall",
    caption: "Natural oak flooring, matte-black mirror frames, and daylight windows",
    span: "md:col-span-2 md:row-span-2",
  },
  {
    src: "/images/studio/studio-logo-wall.jpg",
    fileName: "studio-logo-wall.jpg",
    title: "Feature Wall & Equipment",
    caption: "Split-type AC, industrial stand fans, and perimeter benches",
    span: "md:col-span-1",
  },
  {
    src: "/images/studio/studio-fluted-mirrors.jpg",
    fileName: "studio-fluted-mirrors.jpg",
    title: "Fluted Wood Accent Wall",
    caption: "Warm architectural wood slats with black track lighting",
    span: "md:col-span-1",
  },
  {
    src: "/images/studio/studio-daylight-windows.jpg",
    fileName: "studio-daylight-windows.jpg",
    title: "Bright Daylight Windows",
    caption: "Clean gallery white walls ideal for rehearsals & video shoots",
    span: "md:col-span-1",
  },
  {
    src: "/images/studio/studio-oak-floor.jpg",
    fileName: "studio-oak-floor.jpg",
    title: "Spacious Practice Floor",
    caption: "2nd Floor, Alco Building — clean, private, and well-maintained",
    span: "md:col-span-1",
  },
] as const;
