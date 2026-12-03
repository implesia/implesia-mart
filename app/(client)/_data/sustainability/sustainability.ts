export type SustainabilityCommitment = {
  icon: string;
  title: string;
  description: string;
};

export type SustainabilityImpactStat = {
  icon: string;
  value: string;
  label: string;
};

export const sustainabilityCopy = {
  hero: {
    eyebrow: "সাসটেইনেবিলিটি",
    title: "দায়িত্বশীল শপিং, দীর্ঘস্থায়ী প্রোডাক্ট",
    subtitle:
      "ভালো প্রোডাক্ট মানেই কম রিপ্লেসমেন্ট, কম বর্জ্য। প্রতিটি গ্যাজেট ও ইলেকট্রনিক্স যাচাই করে দায়িত্বশীল প্যাকেজিংয়ে পাঠাই।",
    primaryCta: { label: "সব প্রোডাক্ট", href: "/products" },
    secondaryCta: { label: "আমাদের সম্পর্কে", href: "/about-us" },
    imageSrc: "/images/products/lamp/lamp-1.jpg",
    imageAlt: "সানসেট ল্যাম্প — কোয়ালিটি চেক করা গ্যাজেট",
    secondaryImageSrc: "/images/products/selfie-stand/stand-1.jpg",
    secondaryImageAlt: "AI ফেস ট্র্যাকিং ফোন হোল্ডার — কোয়ালিটি চেক করা গ্যাজেট",
  },
  origin: {
    eyebrow: "আমাদের দৃষ্টিভঙ্গি",
    title: "কোয়ালিটি এখন বিলাসিতা নয়, দায়িত্ব",
    body: "ইমপ্লেসিয়া মার্ট শুরু হয়েছিল একটা সহজ প্রশ্ন থেকে — কেন ভালো প্রোডাক্ট মানেই বেশি ঝুঁকি হবে? প্রতিটি গ্যাজেট ও ইলেকট্রনিক্স অর্ডারের আগে নিজেরা চালু করে টেস্ট করে পাঠাই — যাতে প্রথমবারেই সঠিক জিনিস হাতে পান। কম রিটার্ন, কম ই-বর্জ্য।",
    images: [
      {
        src: "/images/products/lamp/lamp-2.jpg",
        alt: "সানসেট ল্যাম্প — কোয়ালিটি চেক করা প্রোডাক্ট",
      },
      {
        src: "/images/products/selfie-stand/stand-5.jpg",
        alt: "AI ফেস ট্র্যাকিং ফোন হোল্ডার — কোয়ালিটি চেক করা গ্যাজেট",
      },
    ],
    quote: "কোয়ালিটি একটি অভ্যাস, একবারের কাজ নয়।",
  },
  commitment: {
    kicker: "আমাদের অঙ্গীকার",
    title: "আমরা যেভাবে দায়িত্ব পালন করি",
    subtitle: "প্রতিটি সিদ্ধান্তে মানুষ ও পরিবেশ — দুটোকেই মাথায় রাখি।",
    items: [
      {
        icon: "verified",
        title: "কোয়ালিটি চেকড",
        description: "ডেলিভারির আগে প্রতিটি গ্যাজেট চালিয়ে ও ফিনিশিং দেখে যাচাই।",
      },
      {
        icon: "eco",
        title: "কম প্লাস্টিক প্যাক",
        description: "যতটা সম্ভব রিসাইক্লেবল ও কম প্লাস্টিক প্যাকেজিং।",
      },
      {
        icon: "devices",
        title: "দীর্ঘস্থায়ী ইলেকট্রনিক্স",
        description: "টেকসই মানের গ্যাজেট — যাতে দ্রুত নষ্ট না হয়।",
      },
      {
        icon: "assignment_return",
        title: "৩ দিন রিটার্ন",
        description: "সমস্যা হলে তিন দিনের মধ্যে সহজেই রিটার্ন।",
      },
    ] satisfies SustainabilityCommitment[],
  },
  quality: {
    title: "কোয়ালিটি নিশ্চয়তা প্রক্রিয়া",
    body: "প্রোডাক্ট আপনার কাছে পৌঁছানোর আগে আমরা নিজে যাচাই করি — প্রতিটি গ্যাজেট চালিয়ে টেস্ট ও অ্যাকসেসরিজ আলাদা করে চেক। যা অর্ডার করছেন, তা-ই হাতে পাবেন।",
    imageSrc: "/images/products/lamp/lamp-3.jpg",
    imageAlt: "সানসেট ল্যাম্প — কোয়ালিটি টেস্টেড প্রোডাক্ট",
    steps: [
      "প্রতিটি গ্যাজেট চালিয়ে ও অ্যাকসেসরিজ দেখে পরীক্ষা",
      "নিরাপদে প্যাক করে পাঠানো",
      "হাতে পেয়ে দেখে তারপর পেমেন্ট (COD)",
    ],
    badges: [
      { icon: "check_circle", label: "চেক করে পাঠাই" },
      { icon: "payments", label: "ক্যাশ অন ডেলিভারি" },
    ],
  },
  durability: {
    title: "দীর্ঘস্থায়ী প্রোডাক্ট, কম বর্জ্য",
    body: "শুধু ট্রেন্ডিং নয় — যেগুলো দীর্ঘদিন কাজে লাগে। ভালো গ্যাজেট ও ইলেকট্রনিক্স মানে কম রিপ্লেসমেন্ট আর কম ই-বর্জ্য।",
    bullets: [
      "মানসম্পন্ন ম্যাটেরিয়াল ও বিল্ড",
      "পাঠানোর আগে পূর্ণ ফাংশনাল টেস্ট",
      "কম রিপ্লেসমেন্ট, কম ই-বর্জ্য",
      "হাতে পেয়ে দেখে তারপর পেমেন্ট",
    ],
    imageSrc: "/images/products/earbuts/earbuts.jpg",
    imageAlt: "কোয়ালিটি চেক করা ইলেকট্রনিক্স ও গ্যাজেট",
  },
  impact: {
    kicker: "আমাদের অভ্যাস",
    title: "যা আমরা প্রতিদিন মেনে চলি",
    subtitle: "বড় সংখ্যা নয় — যাচাই করা প্রক্রিয়া।",
    stats: [
      { icon: "payments", value: "COD", label: "ক্যাশ অন ডেলিভারি" },
      { icon: "assignment_return", value: "৩ দিন", label: "ইজি রিটার্ন" },
      { icon: "verified", value: "চেক", label: "পাঠানোর আগে যাচাই" },
      { icon: "eco", value: "কম", label: "প্লাস্টিক প্যাক" },
    ] satisfies SustainabilityImpactStat[],
  },
  cta: {
    title: "কোয়ালিটি চেক করা গ্যাজেট ও ইলেকট্রনিক্স",
    subtitle: "হাতে পেয়ে দেখে তারপর ক্যাশ অন ডেলিভারি — সারাদেশে।",
    primaryCta: { label: "সব প্রোডাক্ট", href: "/products" },
    secondaryCta: { label: "যোগাযোগ", href: "/contact-us" },
  },
} as const;
