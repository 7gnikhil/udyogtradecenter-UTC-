// Plain-language activity groups for discovery. These are not legal NIC codes.
const sectors = {
  Production: [
    "Manufacturing",
    "Tooling & Moulds",
    "Packaging",
    "Pharma",
    "Automotive",
    "Electrical",
    "CNC machining",
    "Metal fabrication",
    "Foundry & casting",
    "Steel & alloys",
    "Plastics",
    "Rubber products",
    "Textiles",
    "Garments",
    "Handloom & handicrafts",
    "Leather & footwear",
    "Furniture",
    "Wood products",
    "Paper & printing",
    "Chemicals",
    "Paints & coatings",
    "Glass & ceramics",
    "Electronics",
    "Medical devices",
    "Industrial machinery",
    "Precision engineering",
    "Aerospace",
    "Jewellery",
    "Toys",
    "Cosmetics",
    "Solar equipment",
    "EV components",
    "Batteries",
    "Building materials",
    "Food processing",
    "Spices & masalas",
    "Rice & flour mills",
    "Bakery",
    "Beverages",
  ],
  Farming: [
    "Agro",
    "Agriculture",
    "Horticulture",
    "Poultry & eggs",
    "Dairy",
    "Livestock",
    "Fisheries",
    "Aquaculture",
    "Farm produce trading",
    "Agricultural inputs",
    "Seeds & nurseries",
    "Forestry",
    "Animal feed",
    "Organic produce",
    "Tea & coffee",
  ],
  Trade: [
    "Retail",
    "Wholesale",
    "Kirana & grocery",
    "Distribution",
    "Import & export",
    "E-commerce",
    "Consumer goods",
    "Apparel retail",
    "Mobile & electronics stores",
    "Pharmacies",
    "Auto parts",
    "Hardware & tools",
    "Pet supplies",
    "Books & stationery",
    "Home furnishings",
  ],
  Rental: [
    "Equipment rental",
    "Farm machinery rental",
    "Vehicle hire",
    "Event equipment hire",
    "Property leasing",
    "Coworking",
  ],
  Logistics: [
    "Transport",
    "Trucking",
    "Courier & delivery",
    "Warehousing",
    "Cold chain",
    "Freight forwarding",
    "Passenger transport",
    "Fleet management",
    "Shipping",
    "Rail logistics",
    "Air cargo",
  ],
  Projects: [
    "Construction",
    "Civil engineering",
    "Roads & infrastructure",
    "Architecture",
    "Interior design",
    "Contracting",
    "Real estate development",
    "Solar installation",
    "Electrical contracting",
    "Plumbing",
  ],
  Technology: [
    "Software development",
    "IT services",
    "SaaS",
    "Web design",
    "Telecommunications",
    "Cloud services",
    "Data analytics",
    "Business process outsourcing",
    "Digital marketing",
    "Media production",
    "Publishing",
    "Advertising",
    "Animation & gaming",
  ],
  Hospitality: [
    "Hotels",
    "Restaurants",
    "Catering",
    "Cloud kitchens",
    "Cafés",
    "Travel & tourism",
    "Homestays",
    "Event management",
  ],
  Appointments: [
    "Healthcare",
    "Clinics",
    "Hospitals",
    "Dental services",
    "Diagnostics",
    "Physiotherapy",
    "Veterinary services",
    "Beauty & salons",
    "Fitness & wellness",
    "Repair workshops",
    "Home maintenance",
  ],
  Learning: [
    "Education",
    "Schools",
    "Colleges",
    "Coaching centres",
    "Vocational training",
    "Online learning",
    "Childcare",
  ],
  Resources: [
    "Mining & quarrying",
    "Oil & gas",
    "Electricity supply",
    "Renewable energy",
    "Water supply",
    "Waste management",
    "Recycling",
    "Environmental services",
  ],
  Professional: [
    "Services",
    "Consulting",
    "Accounting & tax",
    "Legal services",
    "Banking",
    "Insurance",
    "Financial services",
    "Recruitment",
    "Security services",
    "Cleaning services",
    "Facilities management",
    "Equipment servicing",
    "Research & development",
    "Property brokerage",
    "Photography",
    "Social enterprises",
    "Cooperatives",
    "Nonprofits",
    "Arts & entertainment",
    "Sports",
    "Other",
  ],
};
export const industries = Object.values(sectors).flat().sort();
export const goals = [
  "Find customers",
  "Reduce costs",
  "Improve cash flow",
  "Grow capacity",
  "Other",
];
const prompts: Record<string, string[]> = {
  Production: [
    "What products and materials do you work with?",
    "How many units can you supply each month?",
    "What is your usual delivery time?",
  ],
  Farming: [
    "What do you sell and in which seasons?",
    "How much do you sell per week and in what units?",
    "Who buys most of your output?",
  ],
  Trade: [
    "What are your main product lines?",
    "How many orders do you fill each week?",
    "Which items sell slowly?",
  ],
  Rental: [
    "Which assets do you rent out?",
    "How many days per month is each asset booked?",
    "What is your daily rate in ₹?",
  ],
  Logistics: [
    "Which routes or districts do you cover?",
    "How many deliveries do you make weekly?",
    "How often do vehicles return empty?",
  ],
  Projects: [
    "What projects do you take on?",
    "How many projects can you run together?",
    "What typically delays completion?",
  ],
  Technology: [
    "What do you build or support?",
    "How many active clients or subscriptions do you have?",
    "How do you charge customers?",
  ],
  Hospitality: [
    "What do guests usually book or order?",
    "How many customers do you serve per day?",
    "When is demand lowest?",
  ],
  Appointments: [
    "What services do clients book?",
    "How many slots are available each week?",
    "How many bookings are cancelled weekly?",
  ],
  Learning: [
    "What courses do you offer?",
    "How many places can you offer per batch?",
    "How many learners enrolled last month?",
  ],
  Resources: [
    "What resource or utility do you supply?",
    "How do you measure monthly output?",
    "Which customer segments do you serve?",
  ],
  Professional: [
    "What do clients pay you for?",
    "How many clients do you serve each month?",
    "How do you price your work?",
  ],
};
export function questions(category: string, goal: string) {
  const sector =
    Object.entries(sectors).find(([, items]) =>
      items.includes(category),
    )?.[0] || "Professional";
  const special: Record<string, string[]> = {
    "Poultry & eggs": [
      "Which products do you sell, such as eggs or poultry feed?",
      "How many trays, bags or other units do you sell weekly?",
      "What is the selling price per unit in ₹?",
      "Which buyers are retailers, wholesalers or direct customers?",
    ],
    "Tooling & Moulds": [
      "Which mould types and sectors do you supply?",
      "Which machines are available?",
      "How many moulds can you deliver each month?",
      "What is the typical lead time in days?",
    ],
  };
  return [
    ...(special[category] || prompts[sector]),
    ...([
      [
        "Which locations do you want to sell in?",
        "Where did your last three enquiries come from?",
      ],
      [
        "Which expense is growing fastest?",
        "What did it cost last month in ₹?",
      ],
      ["How many days do customers take to pay?", "How much is overdue in ₹?"],
      ["What is your current monthly output?", "What limits further growth?"],
      ["What would success look like in three months?"],
    ][goals.indexOf(goal)] || []),
  ];
}
export function validCategory(value: string) {
  return /^[\p{L}\p{N}][\p{L}\p{M}\p{N} &.,()+/'-]{0,79}$/u.test(value);
}

// Each row contains a topic, example vocabulary and two reviewed questions.
const topics = [
  [
    "Rental",
    "tractor tractors machinery rent hire lease rentals equipment leasing rented harvester",
    "How many paid rental days did you book last month?",
    "What do you charge per day, including delivery?",
  ],
  [
    "Production",
    "factory fabricate manufacture cnc injection mould mold tooling toolings machine machining tools fabrication production industrial manufacturing",
    "Which jobs have the longest order queues?",
    "How many machine hours went unused last month?",
  ],
  [
    "Farming",
    "farmer crop farm harvest fruits vegetables grains cultivation growers produce rural agriculture",
    "Which markets buy directly from you?",
    "How much of your last shipment was sold at the intended price?",
  ],
  [
    "Trade",
    "shop shops store sell distributor dealer trading wholesale stock kirana retail supermarket resell",
    "How much stock has remained unsold for 30 days?",
    "Which product brings customers back most often?",
  ],
  [
    "Logistics",
    "fleet truck goods freight transport courier warehouse logistics delivery shipment",
    "How much does a typical round trip cost?",
    "What share of deliveries arrive on time?",
  ],
  [
    "Projects",
    "builder contracts buildings real estate property contractor renovation construction projects",
    "How much work is covered by signed orders?",
    "What percentage do you collect before each project starts?",
  ],
  [
    "Technology",
    "software development website app develop coding saas tech cloud digital automation subscriptions",
    "What share of revenue comes from recurring contracts?",
    "How long does it take to onboard a client?",
  ],
  [
    "Hospitality",
    "hotel food restaurant meals cook kitchen catering tourist guests bookings travel",
    "What is the average spend per booking?",
    "What share of sales comes through booking platforms?",
  ],
  [
    "Appointments",
    "salon clinic therapy appointment consultation care patient repair fitness slots",
    "How far ahead do clients book?",
    "Which times have the most unfilled slots?",
  ],
  [
    "Learning",
    "class classes school courses teach tuition training students coaching college",
    "How many enquiries become enrolments?",
    "Which courses have a waiting list?",
  ],
  [
    "Resources",
    "mining solar energy waste recycling electricity water utility gas",
    "How much output is covered by long-term contracts?",
    "What is your monthly transportation cost?",
  ],
  [
    "Professional",
    "consulting tax legal accounting advice recruitment service support professional",
    "How many billable hours did you record last month?",
    "How many clients renewed their contracts?",
  ],
  [
    "Poultry & eggs",
    "poultry eggs hens chickens hatchery broilers layer egg trays",
    "How many orders come from regular wholesale buyers?",
    "How does the selling price differ between retail and wholesale?",
  ],
  [
    "Online sales",
    "online ecommerce marketplace instagram amazon flipkart website delivery orders",
    "What fees do you pay per online order?",
    "What percentage of orders are returned?",
  ],
  [
    "Delivery",
    "transport delivery shipping logistics courier truck rental routes",
    "Which route costs the most per order?",
    "What minimum order value covers delivery costs?",
  ],
  [
    "Repeat business",
    "subscriptions recurring retention wholesaler regular repeat monthly customers",
    "How many buyers placed a second order this month?",
    "How long is the typical gap between orders?",
  ],
  [
    "Seasonality",
    "season seasonal summer winter monsoon harvest festival wedding demand peak",
    "Which months account for most of your sales?",
    "How much do sales vary between peak and off-season months?",
  ],
];
const goalQuestions = [
  "How many enquiries became paying customers last month?",
  "What is the cost of fulfilling one typical order?",
  "How much do buyers pay upfront?",
  "How many additional orders could you accept next month?",
  "Which weekly number would show that your business is improving?",
];
function words(s: string) {
  return new Set(
    (s.toLowerCase().match(/[\p{L}\p{M}\d]+/gu) || [])
      .map((t) => (t.length > 4 ? t.replace(/s$/, "") : t))
      .filter(
        (t) =>
          t.length > 2 &&
          !["the", "other", "and", "for", "our", "with", "are"].includes(t),
      ),
  );
}
const corpus = topics.map(([label, hints]) =>
  words(
    [label, hints, ...(sectors[label as keyof typeof sectors] || [])].join(" "),
  ),
);
const weights = new Map<string, number>();
for (const w of new Set(corpus.flatMap((doc) => [...doc])))
  weights.set(
    w,
    Math.log(
      (1 + corpus.length) / (1 + corpus.filter((doc) => doc.has(w)).length),
    ) + 1,
  );
function norm(doc: Set<string>) {
  return (
    Math.sqrt(
      [...doc].reduce((sum, w) => sum + (weights.get(w) || 0) ** 2, 0),
    ) || 1
  );
}
const norms = corpus.map(norm);
// Cosine similarity with binary term frequencies and inverse document frequency.
export function suggestQuestions(
  category: string,
  summary: string,
  goal: string,
) {
  const input = words(category + " " + summary);
  const scores = corpus
    .map((doc, i) => ({
      i,
      score:
        [...input].reduce(
          (sum, w) => sum + (doc.has(w) ? (weights.get(w) || 0) ** 2 : 0),
          0,
        ) /
        (norm(input) * norms[i]),
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const candidates = scores.slice(0, 2).map((x) => topics[x.i]);
  const [first, second] = candidates;
  const suggested = first
    ? [first[2], second?.[2] || first[3], first[3]]
    : [
        "What is the main unit you sell or bill for?",
        "Which step takes the most time per order?",
      ];
  return {
    topics: candidates.map((c) => c[0]),
    questions: [
      ...new Set([goalQuestions[goals.indexOf(goal)], ...suggested]),
    ].filter(Boolean),
  };
}
