// ENGLISH — Home page (/en). Editing this file only changes the English website.
// Icons are lucide-react names, see src/lib/icons.js.
export const home = {
  meta: {
    // the home page uses the site title from site.js
    description:
      "Akira Consulting bridges India and Japan: Japan market entry and business consulting, IT talent hiring and bilingual staffing with 15+ years of IT industry experience.",
  },

  hero: {
    badge: "India ⇄ Japan",
    badgeText: "Business & HR consulting",
    title: "Grow your business with us.",
    highlight: ["business"],
    text: "From Japan market entry to bilingual IT talent, Akira Consulting bridges the skill gap that Japan is facing and helps global businesses innovate and grow.",
    primary: "Know more",
    secondary: "Contact us",
    experience: "15+ years across",
  },

  geographies: ["Japan", "India", "USA", "UK", "Germany"],

  welcome: {
    eyebrow: "Who we are",
    title: "Welcome to Akira Consulting",
    highlight: ["Akira"],
    text: "We intelligently connect job opportunities with qualified candidates, collaborate in providing skill development training to meet the job demand, and contribute towards the development of the international economic society. We are a team of professionals with engineering and management backgrounds having vast experience of 15+ years in the IT industry working across geographies including Japan, USA, UK, Germany, and India.",
    link: "Learn more about us",
  },

  goalVision: [
    {
      icon: "Target",
      title: "Our Goal",
      text: "Akira Consulting is founded with the simple goal of bridging the skill gap that Japan is facing currently. Also to equip Japanese professionals to work in a Global setup and vice versa.",
    },
    {
      icon: "Eye",
      title: "Our Vision",
      text: "Our vision is to make our customers efficient by giving them flexible support which helps them to achieve their professional goals and commitments quickly and efficiently.",
    },
  ],

  highlights: [
    { value: 15, suffix: "+", label: "Years of IT industry experience" },
    { value: 2021, suffix: "", label: "Founded in Japan", plain: true },
    { value: 5, suffix: "", label: "Countries of experience" },
    { value: 3, suffix: "", label: "Phase business journey" },
  ],

  focus: {
    eyebrow: "Akira Consulting : Focussed areas",
    title: "Two practices. One bridge between India and Japan.",
    highlight: ["bridge"],
    explore: "Explore {title}",
    areas: [
      {
        key: "business",
        icon: "Building2",
        title: "Business Consulting",
        href: "/business-consulting",
        points: [
          "Support global firms for their Japan market strategy & entry.",
          "Help in setting up a branch with all support systems.",
          "Localization for Japan market including translation support.",
          "Follow strategic ways leading to the success of business keeping in mind business objectives.",
        ],
        revenueModel: "Flexible Revenue Model",
        feeLabel: null,
      },
      {
        key: "hr",
        icon: "Handshake",
        title: "HR Consulting",
        href: "/hr-consulting",
        points: [
          "Staffing support for IT organizations in Japan with a special focus on bilinguals.",
          "Work with the right partners in India to support the right talent.",
          "Special focus on Japanese & Indian graduate hiring / skilling / reskilling to make them work in the Japanese environment.",
        ],
        revenueModel: "Flexible Revenue Model: % Fee / One-time Fee",
        feeLabel: "% Fee / One-time",
      },
    ],
  },

  journey: {
    eyebrow: "Business consulting",
    title: "We help businesses innovate and grow",
    highlight: ["innovate"],
    text: "A three-phase journey that takes you from first analysis to a fully scaled business in Japan.",
  },

  langTech: {
    eyebrow: "LangTech",
    title: "Leading Language & Technology (LangTech) Services and Solutions Provider in Japan",
    highlight: ["LangTech"],
    cardTitle: "Language + Technology",
    cardSub: "Japanese · English",
    points: [
      "Fluent in Japanese & English",
      "Highly proficient in technology",
      "Requirement analysis & process streamlining",
      "Customized solutions with local language support",
    ],
    badge: "India → Japan",
    headingEyebrow: "India to Japan",
    heading: "Bilingual Staffing",
    text: "We support global firms for their Japan market entry as well as work with local Japanese firms for implementing technology solutions with local language support. We specialize in analyzing business requirements, streamlining processes and developing customized solutions.",
    link: "Learn more",
  },
};
