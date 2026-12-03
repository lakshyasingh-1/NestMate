export type Gender = "Woman" | "Man" | "Non-binary";
export type GenderCode = "F" | "M" | "NB";
export type WorkCode = "W" | "O" | "H";
export type PetCode = "h" | "o" | "a";
export type FoodCode = "V" | "N" | "E";
export type ExpCode = "S" | "G";

export type DealbreakerKey =
  | "smoking"
  | "drinking"
  | "pets"
  | "food"
  | "guests"
  | "noise"
  | "clean"
  | "sleep"
  | "work"
  | "expense";

export interface SeedProfile {
  id: string;
  uid?: string;
  isRealUser?: boolean;
  name: string;
  age: number;
  g: GenderCode;
  city: string;
  locs: string[];
  job: string;
  b: [number, number];
  sb: number;
  sw: number;
  work: WorkCode;
  clean: number; // 1..5 (5 = spotless)
  smk: number; // 0=Never, 1=Outside only, 2=Yes
  drk: number; // 0=Never, 1=Socially, 2=Often
  pet: PetCode;
  gst: number; // 0=Rarely, 1=Sometimes, 2=Open door
  noi: number; // 0=Library, 1=Normal, 2=Loud
  food: FoodCode;
  exp: ExpCode;
  db: DealbreakerKey[];
  wo: boolean;
  bio?: string;
  photo?: string;
}

export interface UserProfile {
  name: string;
  age: number;
  gender: Gender;
  who: string;
  role: string;
  occ: string;
  city: string;
  locs: string[];
  b: [number, number];
  move: string;
  lease: string;
  langs: string[];
  bio: string;
  about: string;
  photos: string[];
  womenOnly: boolean;
  health: {
    on: boolean;
    tags: string[];
    note: string;
    vis: "me" | "match" | "all";
  };
  ls: {
    sb: number;
    sw: number;
    work: "WFH" | "Office" | "Hybrid";
    clean: number; // 1..5
    cooking: string;
    smk: "Never" | "Outside only" | "Yes";
    drk: "Never" | "Socially" | "Often";
    pet: "Have a pet" | "Okay with pets" | "Allergic";
    gst: "Rarely" | "Sometimes" | "Open-door policy";
    noi: "Library mode" | "Normal" | "Speaker enthusiast";
    food: "Veg" | "Non-veg" | "Eggetarian";
    exp: "Split everything" | "Separate groceries";
    partner: string;
  };
  db: DealbreakerKey[];
}

export interface BadgesState {
  phone: boolean;
  id: boolean;
  selfie: boolean;
  work: boolean;
}

export interface ChatMessage {
  id: string;
  who: "me" | "them" | "sys";
  senderUid?: string;
  text: string;
  image?: string;
  ts: number;
}

export const VIDEO_CALL_INVITE_PREFIX = "__nestmate_video_call__:";

export interface HouseRules {
  clean: string;
  guests: string;
  quiet: string;
  bills: string;
  ag: [boolean, boolean];
  agreedBy?: string[];
}

export interface ChatThread {
  id: string;
  peerUid?: string;
  isRealUser?: boolean;
  participants?: string[];
  name: string;
  age: number;
  city: string;
  loc: string;
  score: number;
  step: number; // 0..3
  pend: boolean;
  stepRequestedByOther?: boolean;
  photos: boolean;
  photosAgreedBy?: string[];
  pph: boolean;
  ri: number;
  room?: string;
  msgs: ChatMessage[];
  rules: HouseRules;
}

export interface RoomListing {
  id: string;
  ownerUid?: string;
  ownerName?: string;
  createdAt?: number;
  city: string;
  loc: string;
  title: string;
  rent: number;
  dep: number;
  furn: string;
  am: string[];
  from: string;
  fm: string;
  fit: number;
  fr: string;
  ver: number;
  mine?: boolean;
  photos?: string[];
  until?: string;
}

export interface ListingInquiry {
  id: string;
  listingId: string;
  listingTitle: string;
  ownerUid: string;
  ownerName: string;
  requesterUid: string;
  requesterName: string;
  message: string;
  preferredVisit: string;
  status: "pending" | "accepted" | "declined";
  ownerResponse: string;
  createdAt: number;
  updatedAt: number;
}

export interface ListingInquiryMessage {
  id: string;
  senderUid: string;
  recipientUid: string;
  text: string;
  createdAt: number;
}

export interface HabitStory {
  id: number;
  t: string;
  c: string;
  v: number;
  s: "live" | "pending";
  mine?: boolean;
}

export const LOCATIONS: Record<string, string[]> = {
  Bengaluru: ["Koramangala", "HSR Layout", "Indiranagar", "Whitefield", "Bellandur", "JP Nagar"],
  Pune: ["Kothrud", "Viman Nagar", "Baner", "Hinjewadi", "Kharadi"],
  Hyderabad: ["Gachibowli", "Madhapur", "Kondapur", "Hitech City", "Jubilee Hills"],
  "Delhi NCR": ["Gurugram Sector 56", "Noida Sector 62", "Saket", "Dwarka", "Lajpat Nagar"],
  Mumbai: ["Andheri West", "Powai", "Bandra", "Thane", "Navi Mumbai Vashi"],
  Chennai: ["Adyar", "OMR", "Velachery"],
  Lucknow: ["Gomti Nagar", "Hazratganj", "Aliganj", "Indira Nagar", "Alambagh"],
};

export const ALL_CITIES = Object.keys(LOCATIONS);

export const LANGUAGES = [
  "Hindi",
  "English",
  "Urdu",
  "Tamil",
  "Telugu",
  "Kannada",
  "Marathi",
  "Bengali",
  "Gujarati",
  "Punjabi",
];

export const HEALTH_TAGS = [
  "Asthma",
  "Diabetes",
  "Epilepsy",
  "Heart condition",
  "Allergy",
  "Mental health condition",
  "Needs regular medication",
  "Other long-term illness",
];

export const HEALTH_VIS: Record<"me" | "match" | "all", string> = {
  me: "Only me",
  match: "People I’ve matched and chatted with",
  all: "Anyone who views my profile",
};

export const CLEAN_LABELS = [
  "Dishes wash themselves",
  "Weekly scrub",
  "Tidy, mostly",
  "Sink is a museum",
  "Kitchen is a lab",
];

export const AMENITIES = [
  "WiFi",
  "AC",
  "Washing machine",
  "Power backup",
  "Parking",
  "Geyser",
  "Fridge",
  "Cook",
];

export const DEALBREAKER_OPTIONS: [DealbreakerKey, string][] = [
  ["smoking", "Smokes"],
  ["drinking", "Drinks often"],
  ["pets", "Has pets"],
  ["food", "Non-veg cooking"],
  ["guests", "Hosts parties"],
  ["noise", "Loud at night"],
  ["clean", "Messy kitchen"],
  ["sleep", "Night owl"],
  ["work", "Loud calls at home"],
  ["expense", "Shared-everything only"],
];

export const DEALBREAKER_LABELS: Record<DealbreakerKey, string> = Object.fromEntries(
  DEALBREAKER_OPTIONS
) as Record<DealbreakerKey, string>;

export const LADDER_STEPS = ["Chat", "Video call", "Meet in public", "Visit the flat"];
export const LADDER_TIPS = [
  "Start with a question below. Ask the awkward stuff early.",
  "Keep it to 10 minutes. Show your vibe, not your flat.",
  "Meet somewhere busy and public. Tell a friend where you’ll be.",
  "Visit with a friend if you can. Check water, power backup and the paperwork.",
  "You’ve done the full ladder. Time to decide, no rush.",
];

export const CHAT_ICEBREAKERS = [
  "What time do you usually sleep?",
  "How do you feel about guests?",
  "Veg kitchen okay with you?",
  "What’s your deal with dishes?",
];

export const HOUSE_RULE_FIELDS: { key: keyof Omit<HouseRules, "ag">; label: string; options: string[] }[] = [
  { key: "clean", label: "Cleaning", options: ["Weekly rota", "Alternate weeks", "Everyone cleans their own mess"] },
  {
    key: "guests",
    label: "Guests",
    options: ["Tell each other a day before", "2 hours’ notice is fine", "No overnight guests on weekdays"],
  },
  { key: "quiet", label: "Quiet hours", options: ["10 PM to 7 AM", "11 PM to 7 AM", "12 AM to 8 AM"] },
  {
    key: "bills",
    label: "Bills",
    options: ["Split equally", "Split by usage", "Separate groceries, split bills"],
  },
];

export const WALL_CATEGORIES = ["Dishes", "Noise", "Guests", "Food", "Bills", "Smoking", "Sleep"];
export const WALL_DEALBREAKER_MAP: Record<string, [DealbreakerKey, string]> = {
  Dishes: ["clean", "Messy kitchen"],
  Noise: ["noise", "Loud at night"],
  Guests: ["guests", "Hosts parties"],
  Smoking: ["smoking", "Smokes"],
  Sleep: ["sleep", "Night owl"],
};
export const WALL_TIPS: Record<string, string> = {
  Food: "Tip: write “label your food” into your House Rules Card.",
  Bills: "Tip: agree how bills are split in your House Rules Card.",
};

export const BADGE_DEFS: [keyof BadgesState, string, string][] = [
  ["phone", "Account verified", "Your account email was confirmed with a one-time code."],
  ["id", "ID verified", "Checked through DigiLocker. We keep only a yes/no flag, never your Aadhaar or document."],
  ["selfie", "Selfie verified", "A live camera check, not an uploaded picture. No video is stored."],
  ["work", "Work or college verified", "Confirmed with an official work or college email address."],
];

type RawRow = [
  string, number, GenderCode, string, string, string, number, number, number, number,
  WorkCode, number, number, number, PetCode, number, number, FoodCode, ExpCode, string, number
];

const RAW_PROFILES: RawRow[] = [
  ["Ananya", 26, "F", "Bengaluru", "Koramangala,HSR Layout", "Product designer", 12, 22, 23.5, 7.5, "H", 4, 0, 1, "o", 1, 1, "V", "S", "smoking", 1],
  ["Rohan", 28, "M", "Bengaluru", "Indiranagar,Koramangala", "Software engineer", 15, 28, 1, 9, "W", 3, 1, 1, "h", 1, 2, "N", "S", "-", 0],
  ["Meghana", 24, "F", "Bengaluru", "HSR Layout,Bellandur", "Data analyst", 10, 18, 23, 6.5, "O", 5, 0, 0, "o", 0, 0, "V", "G", "smoking,drinking", 1],
  ["Karthik", 30, "M", "Bengaluru", "Whitefield,Bellandur", "Consultant", 14, 25, 0, 8, "H", 4, 0, 2, "o", 2, 1, "N", "S", "clean", 0],
  ["Priya", 27, "F", "Bengaluru", "Koramangala,Indiranagar", "UX researcher", 13, 24, 22.5, 6, "H", 4, 0, 1, "h", 1, 1, "E", "S", "smoking", 0],
  ["Aditya", 23, "M", "Bengaluru", "JP Nagar,HSR Layout", "MBA student", 8, 15, 2, 10, "O", 2, 2, 2, "o", 2, 2, "N", "G", "-", 0],
  ["Fatima", 29, "F", "Bengaluru", "Bellandur,HSR Layout", "Doctor", 12, 20, 23, 5.5, "O", 5, 0, 0, "a", 0, 0, "N", "S", "pets,smoking", 1],
  ["Siddharth", 25, "M", "Bengaluru", "Koramangala,JP Nagar", "Startup founder", 10, 20, 3, 11, "W", 2, 1, 2, "o", 2, 2, "N", "G", "-", 0],
  ["Neha", 25, "F", "Pune", "Kothrud,Baner", "Marketing manager", 11, 19, 23.5, 7, "H", 4, 0, 1, "o", 1, 1, "V", "S", "smoking", 1],
  ["Varun", 27, "M", "Pune", "Viman Nagar,Kharadi", "Backend developer", 13, 22, 1, 9, "W", 3, 1, 2, "o", 1, 2, "N", "S", "-", 0],
  ["Isha", 23, "F", "Pune", "Kothrud,Baner", "Architecture student", 8, 14, 0.5, 8, "O", 3, 0, 1, "h", 1, 1, "E", "G", "smoking,drinking", 1],
  ["Omkar", 29, "M", "Pune", "Hinjewadi,Baner", "QA lead", 12, 20, 23, 6.5, "O", 4, 0, 1, "o", 0, 0, "V", "S", "drinking", 0],
  ["Tanvi", 26, "F", "Pune", "Kharadi,Viman Nagar", "HR associate", 12, 21, 22.5, 6, "H", 5, 0, 0, "a", 0, 0, "V", "S", "pets,smoking,drinking", 1],
  ["Rahul", 31, "M", "Pune", "Hinjewadi,Kharadi", "Engineering manager", 15, 26, 0, 8, "H", 3, 2, 2, "o", 2, 2, "N", "G", "-", 0],
  ["Sneha", 28, "F", "Pune", "Baner,Kothrud", "Content writer", 10, 17, 2, 10, "W", 2, 0, 1, "h", 1, 1, "E", "G", "-", 0],
  ["Akash", 24, "M", "Pune", "Hinjewadi,Kothrud", "Data scientist", 9, 16, 1.5, 9.5, "W", 3, 1, 1, "o", 2, 1, "N", "S", "clean", 0],
  ["Sai", 26, "M", "Hyderabad", "Gachibowli,Madhapur", "Cloud engineer", 11, 19, 0, 8, "H", 3, 0, 1, "o", 1, 1, "V", "S", "smoking", 0],
  ["Lakshmi", 27, "F", "Hyderabad", "Madhapur,Kondapur", "Financial analyst", 12, 20, 23, 6.5, "O", 5, 0, 0, "o", 0, 0, "V", "S", "smoking,drinking", 1],
  ["Arjun", 29, "M", "Hyderabad", "Hitech City,Gachibowli", "Product manager", 14, 24, 0.5, 8.5, "H", 4, 1, 2, "o", 2, 1, "N", "S", "-", 0],
  ["Divya", 24, "F", "Hyderabad", "Kondapur,Gachibowli", "Junior developer", 9, 15, 23.5, 7, "W", 3, 0, 1, "h", 1, 1, "E", "G", "smoking", 1],
  ["Imran", 30, "M", "Hyderabad", "Jubilee Hills,Madhapur", "Photographer", 13, 23, 2, 10, "W", 2, 1, 1, "h", 2, 2, "N", "G", "-", 0],
  ["Harsha", 25, "M", "Hyderabad", "Gachibowli,Kondapur", "Support engineer", 9, 16, 22.5, 6.5, "O", 4, 0, 0, "a", 0, 0, "V", "S", "pets", 0],
  ["Pooja", 28, "F", "Hyderabad", "Hitech City,Madhapur", "UI developer", 12, 21, 23.5, 7.5, "H", 4, 0, 1, "o", 1, 1, "V", "S", "smoking", 1],
  ["Naveen", 32, "M", "Hyderabad", "Madhapur,Jubilee Hills", "Sales head", 15, 27, 1, 8, "O", 3, 2, 2, "o", 2, 2, "N", "G", "-", 0],
  ["Aarav", 27, "M", "Delhi NCR", "Gurugram Sector 56,Saket", "Investment associate", 16, 28, 1, 9, "O", 4, 1, 2, "o", 1, 1, "N", "S", "-", 0],
  ["Simran", 26, "F", "Delhi NCR", "Noida Sector 62,Saket", "Journalist", 11, 19, 0.5, 8.5, "H", 3, 0, 1, "h", 1, 1, "E", "G", "smoking", 1],
  ["Vikram", 30, "M", "Delhi NCR", "Gurugram Sector 56,Noida Sector 62", "Management consultant", 15, 26, 0, 7.5, "H", 4, 2, 2, "o", 2, 1, "N", "S", "clean", 0],
  ["Ritika", 24, "F", "Delhi NCR", "Lajpat Nagar,Saket", "Law student", 8, 14, 23.5, 7, "O", 4, 0, 0, "a", 0, 0, "V", "S", "pets,smoking", 1],
  ["Mohit", 28, "M", "Delhi NCR", "Dwarka,Noida Sector 62", "Civil engineer", 9, 16, 23, 6, "O", 3, 1, 1, "o", 1, 1, "V", "S", "-", 0],
  ["Kavya", 25, "F", "Delhi NCR", "Gurugram Sector 56,Saket", "Brand strategist", 13, 22, 23.5, 7.5, "H", 4, 0, 1, "o", 1, 1, "V", "S", "smoking", 1],
  ["Harpreet", 29, "M", "Delhi NCR", "Lajpat Nagar,Dwarka", "Chartered accountant", 10, 18, 1, 9, "W", 3, 0, 2, "o", 2, 2, "N", "G", "-", 0],
  ["Deepak", 33, "M", "Delhi NCR", "Noida Sector 62,Gurugram Sector 56", "Sales manager", 12, 20, 0, 8, "O", 2, 2, 2, "h", 2, 2, "N", "G", "-", 0],
  ["Rhea", 26, "NB", "Mumbai", "Andheri West,Bandra", "Film editor", 16, 28, 2, 10, "W", 3, 1, 1, "h", 1, 1, "E", "G", "-", 0],
  ["Zubin", 28, "M", "Mumbai", "Powai,Andheri West", "Banker", 18, 30, 0, 8, "O", 4, 0, 2, "o", 2, 1, "N", "S", "smoking", 0],
  ["Kunal", 24, "M", "Mumbai", "Thane,Powai", "Analyst", 10, 17, 23.5, 7, "O", 3, 0, 1, "o", 1, 1, "V", "S", "-", 0],
  ["Aishwarya", 27, "F", "Mumbai", "Powai,Thane", "Pharma researcher", 14, 22, 23, 6.5, "O", 5, 0, 0, "o", 0, 0, "V", "S", "smoking,drinking", 1],
  ["Dev", 31, "M", "Mumbai", "Bandra,Andheri West", "Creative director", 20, 34, 3, 11, "H", 2, 2, 2, "h", 2, 2, "N", "G", "-", 0],
  ["Shreya", 25, "F", "Mumbai", "Navi Mumbai Vashi,Thane", "Teacher", 9, 15, 22.5, 6, "O", 5, 0, 0, "a", 0, 0, "V", "S", "pets,smoking", 1],
  ["Nikhil", 29, "M", "Mumbai", "Powai,Navi Mumbai Vashi", "Software engineer", 13, 21, 0.5, 8.5, "H", 3, 1, 1, "o", 1, 1, "E", "S", "-", 0],
  ["Mansi", 23, "F", "Mumbai", "Andheri West,Thane", "Fashion intern", 10, 16, 1, 9, "W", 3, 0, 1, "h", 1, 2, "V", "G", "-", 0],
  ["Ayesha", 25, "F", "Lucknow", "Gomti Nagar,Aliganj", "Content marketer", 7, 13, 23.5, 7, "H", 4, 0, 0, "o", 1, 1, "V", "S", "smoking", 1],
  ["Shivam", 27, "M", "Lucknow", "Gomti Nagar,Indira Nagar", "Software engineer", 8, 15, 0, 8.5, "W", 3, 0, 1, "o", 1, 1, "V", "S", "-", 0],
  ["Anushka", 24, "F", "Lucknow", "Hazratganj,Gomti Nagar", "Civil services aspirant", 6, 11, 22.5, 5.5, "W", 5, 0, 0, "a", 0, 0, "V", "S", "pets,smoking,drinking", 1],
  ["Aman", 29, "M", "Lucknow", "Aliganj,Alambagh", "Bank officer", 7, 12, 23, 6.5, "O", 3, 0, 1, "o", 1, 1, "N", "S", "-", 0],
  ["Prerna", 26, "F", "Lucknow", "Indira Nagar,Gomti Nagar", "Lecturer", 7, 12, 23, 6, "O", 4, 0, 0, "h", 0, 0, "V", "S", "smoking", 1],
  ["Faizan", 28, "M", "Lucknow", "Hazratganj,Aliganj", "Journalist", 8, 14, 1.5, 9.5, "H", 2, 1, 1, "o", 2, 1, "N", "G", "-", 0],
  ["Rishabh", 23, "M", "Lucknow", "Gomti Nagar,Alambagh", "MBA student", 5, 10, 2, 9, "O", 2, 2, 2, "o", 2, 2, "N", "G", "-", 0],
  ["Ishita", 30, "F", "Lucknow", "Gomti Nagar,Hazratganj", "Doctor", 9, 16, 23, 6, "O", 5, 0, 1, "o", 1, 0, "E", "S", "smoking", 0],
];

export const SEED_PROFILES: SeedProfile[] = RAW_PROFILES.map((r, idx) => ({
  id: `seed-${idx + 1}-${r[0].toLowerCase()}`,
  name: r[0],
  age: r[1],
  g: r[2],
  city: r[3],
  locs: r[4].split(","),
  job: r[5],
  b: [r[6] * 1000, r[7] * 1000],
  sb: r[8],
  sw: r[9],
  work: r[10],
  clean: r[11],
  smk: r[12],
  drk: r[13],
  pet: r[14],
  gst: r[15],
  noi: r[16],
  food: r[17],
  exp: r[18],
  db: r[19] === "-" ? [] : (r[19].split(",") as DealbreakerKey[]),
  wo: !!r[20],
}));

export const SEED_LISTINGS: RoomListing[] = [
  { id: "1", city: "Bengaluru", loc: "Koramangala", title: "Room in 2BHK", rent: 14500, dep: 29000, furn: "Semi-furnished", am: ["WiFi", "AC", "Washing machine", "Power backup"], from: "1 Dec 2026", fm: "Meghana, 24", fit: 84, fr: "Tidiness gap: you’re 4/5, they’re 3/5", ver: 1 },
  { id: "2", city: "Bengaluru", loc: "HSR Layout", title: "Room in 3BHK", rent: 11000, dep: 22000, furn: "Furnished", am: ["WiFi", "Geyser", "Fridge"], from: "15 Dec 2026", fm: "Rohan and Karthik", fit: 68, fr: "Guests: you say sometimes, they say open door", ver: 1 },
  { id: "3", city: "Pune", loc: "Baner", title: "Room in 2BHK", rent: 12000, dep: 24000, furn: "Semi-furnished", am: ["WiFi", "Parking", "Geyser"], from: "1 Jan 2027", fm: "Neha, 25", fit: 88, fr: "You sleep at 23:00, they sleep at 23:30", ver: 1 },
  { id: "4", city: "Hyderabad", loc: "Madhapur", title: "Room in 2BHK", rent: 10500, dep: 21000, furn: "Furnished", am: ["WiFi", "AC", "Fridge", "Cook"], from: "20 Nov 2026", fm: "Pooja, 28", fit: 79, fr: "Work: you’re hybrid, they’re WFH", ver: 0 },
  { id: "5", city: "Delhi NCR", loc: "Gurugram Sector 56", title: "Room in 3BHK", rent: 16000, dep: 32000, furn: "Furnished", am: ["WiFi", "AC", "Power backup", "Parking"], from: "5 Dec 2026", fm: "Aarav and Vikram", fit: 61, fr: "Smoking: you say never, they say outside only", ver: 1 },
  { id: "6", city: "Mumbai", loc: "Powai", title: "Room in 2BHK", rent: 18500, dep: 55000, furn: "Semi-furnished", am: ["WiFi", "Geyser", "Washing machine"], from: "1 Dec 2026", fm: "Kunal, 24", fit: 73, fr: "Budgets barely meet: ₹12k–22k vs ₹18k–30k", ver: 1 },
  { id: "7", city: "Lucknow", loc: "Gomti Nagar", title: "Room in 2BHK", rent: 7500, dep: 15000, furn: "Furnished", am: ["WiFi", "AC", "Power backup", "Geyser"], from: "1 Dec 2026", fm: "Ayesha, 25", fit: 86, fr: "You sleep at 23:00, they sleep at 23:30", ver: 1 },
  { id: "8", city: "Lucknow", loc: "Indira Nagar", title: "Room in 3BHK", rent: 6000, dep: 12000, furn: "Semi-furnished", am: ["WiFi", "Parking", "Cook"], from: "10 Dec 2026", fm: "Prerna, 26", fit: 77, fr: "Pets: you’re okay with pets, they have one", ver: 0 },
];

const mkChat = (
  id: string,
  name: string,
  age: number,
  city: string,
  loc: string,
  score: number,
  step: number,
  msg: string
): ChatThread => ({
  id,
  name,
  age,
  city,
  loc,
  score,
  step,
  pend: false,
  photos: false,
  pph: false,
  ri: 0,
  msgs: [{ id: `m-${id}-0`, who: "them", text: msg, ts: Date.now() - 3600000 }],
  rules: {
    clean: "Weekly rota",
    guests: "Tell each other a day before",
    quiet: "11 PM to 7 AM",
    bills: "Split equally",
    ag: [false, false],
  },
});

export const SEED_CHATS: ChatThread[] = [
  mkChat("chat-ayesha", "Ayesha", 25, "Lucknow", "Gomti Nagar", 86, 0, "Hi! We both sleep around 11. Rare find."),
  mkChat("chat-shivam", "Shivam", 27, "Lucknow", "Indira Nagar", 79, 0, "Hey! WFH too? I need quiet in the afternoons."),
  mkChat("chat-meghana", "Meghana", 24, "Bengaluru", "HSR Layout", 82, 1, "The video call was fun. Shall we meet this weekend?"),
  mkChat("chat-neha", "Neha", 25, "Pune", "Baner", 88, 0, "Hello flatmate-to-be 🙂"),
];

export const SEED_STORIES: HabitStory[] = [
  { id: 1, t: "Washed one plate in three weeks and called it “soaking.” The sink now has a fossil record.", c: "Dishes", v: 214, s: "live" },
  { id: 2, t: "Played reels on speaker at 2 AM because “headphones hurt my ears.”", c: "Noise", v: 187, s: "live" },
  { id: 3, t: "Said “just two friends” for a party. Fourteen people came. One stayed three days.", c: "Guests", v: 163, s: "live" },
  { id: 4, t: "Ate my labelled leftovers and left the label behind. Politely.", c: "Food", v: 141, s: "live" },
  { id: 5, t: "Left the AC on all day, then split the electricity bill “equally.”", c: "Bills", v: 129, s: "live" },
  { id: 6, t: "Smoked on the balcony, then the smell moved into all my clothes.", c: "Smoking", v: 96, s: "live" },
  { id: 7, t: "Lucknow summer, inverter running, and he used the geyser for fun. The bijli bill said hello.", c: "Bills", v: 88, s: "live" },
  { id: 8, t: "Alarm every 5 minutes from 6 AM to 7:30 AM. Not his wake-up. Mine.", c: "Sleep", v: 77, s: "live" },
];

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: "Riya",
  age: 25,
  gender: "Woman",
  who: "Just me",
  role: "no_flat",
  occ: "Product designer",
  city: "Bengaluru",
  locs: ["Koramangala"],
  b: [12000, 22000],
  move: "",
  lease: "11",
  langs: ["Hindi", "English"],
  bio: "",
  about: "",
  photos: [],
  womenOnly: false,
  health: { on: false, tags: [], note: "", vis: "match" },
  ls: {
    sb: 23,
    sw: 7,
    work: "Hybrid",
    clean: 4,
    cooking: "Sometimes",
    smk: "Never",
    drk: "Socially",
    pet: "Okay with pets",
    gst: "Sometimes",
    noi: "Normal",
    food: "Veg",
    exp: "Split everything",
    partner: "Never",
  },
  db: ["smoking"],
};

export function formatHour(h: number): string {
  const norm = ((h % 24) + 24) % 24;
  return String(Math.floor(norm)).padStart(2, "0") + ":" + (norm % 1 ? "30" : "00");
}

export function formatInr(n: number): string {
  return "₹" + Number(n).toLocaleString("en-IN");
}

export interface MatcherCriteria {
  city: string;
  locs: string[];
  g: GenderCode;
  wo: boolean;
  b: [number, number];
  sb: number;
  sw: number;
  work: WorkCode;
  clean: number;
  smk: number;
  drk: number;
  pet: PetCode;
  gst: number;
  noi: number;
  food: FoodCode;
  exp: ExpCode;
  db: DealbreakerKey[];
}

export function profileToMatcherCriteria(p: UserProfile): MatcherCriteria {
  const g: GenderCode = p.gender === "Woman" ? "F" : p.gender === "Man" ? "M" : "NB";
  const work: WorkCode = p.ls.work === "WFH" ? "W" : p.ls.work === "Office" ? "O" : "H";
  const smk = ["Never", "Outside only", "Yes"].indexOf(p.ls.smk);
  const drk = ["Never", "Socially", "Often"].indexOf(p.ls.drk);
  const pet: PetCode = p.ls.pet === "Have a pet" ? "h" : p.ls.pet === "Allergic" ? "a" : "o";
  const gst = ["Rarely", "Sometimes", "Open-door policy"].indexOf(p.ls.gst);
  const noi = ["Library mode", "Normal", "Speaker enthusiast"].indexOf(p.ls.noi);
  const food: FoodCode = p.ls.food === "Veg" ? "V" : p.ls.food === "Non-veg" ? "N" : "E";
  const exp: ExpCode = p.ls.exp === "Split everything" ? "S" : "G";
  return {
    city: p.city || "Bengaluru",
    locs: p.locs.length ? p.locs : LOCATIONS[p.city]?.slice(0, 1) || [],
    g,
    wo: !!p.womenOnly && g === "F",
    b: p.b,
    sb: p.ls.sb,
    sw: p.ls.sw,
    work,
    clean: p.ls.clean,
    smk: Math.max(0, smk),
    drk: Math.max(0, drk),
    pet,
    gst: Math.max(0, gst),
    noi: Math.max(0, noi),
    food,
    exp,
    db: p.db || [],
  };
}

const LABELS = {
  smk: ["Never", "Outside only", "Yes"],
  drk: ["Never", "Socially", "Often"],
  gst: ["Rarely", "Sometimes", "Open door"],
  noi: ["Library", "Normal", "Loud"],
  pet: { h: "has a pet", o: "okay with pets", a: "allergic" },
  food: { V: "veg", N: "non-veg", E: "eggetarian" },
  work: { W: "WFH", O: "office", H: "hybrid" },
  exp: { S: "split everything", G: "separate groceries" },
};

export const isAsleep = (t: number, b: number, w: number) =>
  b <= w ? t >= b && t < w : t >= b || t < w;

const dur = (b: number, w: number) => ((w - b + 24) % 24) || 24;

export function sharedSleepHours(
  a: { sb: number; sw: number },
  b: { sb: number; sw: number }
): { hours: number; ratio: number } {
  let n = 0;
  for (let i = 0; i < 96; i++) {
    const t = i / 4;
    if (isAsleep(t, a.sb, a.sw) && isAsleep(t, b.sb, b.sw)) n++;
  }
  const hours = n / 4;
  return { hours, ratio: Math.min(1, hours / Math.max(dur(a.sb, a.sw), dur(b.sb, b.sw))) };
}

export function compressImageFile(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * s);
        canvas.height = Math.round(img.height * s);
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Read error"));
    reader.readAsDataURL(file);
  });
}

const pairKey = (a: string, b: string) => [a, b].sort().join("");

const PET_SCORE: Record<string, number> = { hh: 1, ho: 1, ah: 0, oo: 1, ao: 0.7, aa: 1 };
const FOOD_SCORE: Record<string, number> = { VV: 1, NN: 1, EE: 1, EV: 0.7, EN: 0.8, NV: 0.35 };

export interface DimensionResult {
  key: string;
  label: string;
  weight: number;
  sim: number;
}

export interface EvaluatedMatch {
  o: SeedProfile;
  score: number;
  fric: string;
  shared: string[];
  breakdown: DimensionResult[];
}

interface DimensionSpec {
  k: string;
  label: string;
  w: number;
  s: (m: MatcherCriteria, o: SeedProfile) => number;
  sh: (m: MatcherCriteria, o: SeedProfile) => string;
  fr: (m: MatcherCriteria, o: SeedProfile) => string;
}

const DIMENSIONS: DimensionSpec[] = [
  {
    k: "sleep",
    label: "Sleep",
    w: 20,
    s: (m, o) => sharedSleepHours(m, o).ratio,
    sh: (m, o) => `Similar sleep: bed ${formatHour(m.sb)} and ${formatHour(o.sb)}`,
    fr: (m, o) => `You sleep at ${formatHour(m.sb)}, they sleep at ${formatHour(o.sb)}`,
  },
  {
    k: "clean",
    label: "Cleanliness",
    w: 20,
    s: (m, o) => 1 - Math.abs(m.clean - o.clean) / 4,
    sh: (m, o) => `Similar tidiness (${m.clean}/5, ${o.clean}/5)`,
    fr: (m, o) => `Tidiness gap: you’re ${m.clean}/5, they’re ${o.clean}/5`,
  },
  {
    k: "smk",
    label: "Smoking",
    w: 5,
    s: (m, o) => 1 - Math.abs(m.smk - o.smk) / 2,
    sh: (_m, o) => `Smoking: ${LABELS.smk[o.smk].toLowerCase()} for both`,
    fr: (m, o) => `Smoking: you say ${LABELS.smk[m.smk].toLowerCase()}, they say ${LABELS.smk[o.smk].toLowerCase()}`,
  },
  {
    k: "drk",
    label: "Drinking",
    w: 5,
    s: (m, o) => 1 - Math.abs(m.drk - o.drk) / 2,
    sh: (_m, o) => `Drinking: ${LABELS.drk[o.drk].toLowerCase()} for both`,
    fr: (m, o) => `Drinking: you say ${LABELS.drk[m.drk].toLowerCase()}, they say ${LABELS.drk[o.drk].toLowerCase()}`,
  },
  {
    k: "pet",
    label: "Pets",
    w: 5,
    s: (m, o) => PET_SCORE[pairKey(m.pet, o.pet)] ?? 0.5,
    sh: (m, o) => `Pets: no clash (${LABELS.pet[m.pet]} / ${LABELS.pet[o.pet]})`,
    fr: (m, o) => `Pets: you’re ${LABELS.pet[m.pet]}, they’re ${LABELS.pet[o.pet]}`,
  },
  {
    k: "gst",
    label: "Guests",
    w: 7.5,
    s: (m, o) => 1 - Math.abs(m.gst - o.gst) / 2,
    sh: (_m, o) => `Guests: ${LABELS.gst[o.gst].toLowerCase()} for both`,
    fr: (m, o) => `Guests: you say ${LABELS.gst[m.gst].toLowerCase()}, they say ${LABELS.gst[o.gst].toLowerCase()}`,
  },
  {
    k: "noi",
    label: "Noise",
    w: 7.5,
    s: (m, o) => 1 - Math.abs(m.noi - o.noi) / 2,
    sh: (_m, o) => `Noise: ${LABELS.noi[o.noi].toLowerCase()} for both`,
    fr: (m, o) => `Noise: you’re ${LABELS.noi[m.noi].toLowerCase()}, they’re ${LABELS.noi[o.noi].toLowerCase()}`,
  },
  {
    k: "bud",
    label: "Budget",
    w: 15,
    s: (m, o) => {
      const ov = Math.min(m.b[1], o.b[1]) - Math.max(m.b[0], o.b[0]);
      const w = Math.min(m.b[1] - m.b[0], o.b[1] - o.b[0]) || 1;
      return ov <= 0 ? 0 : Math.min(1, ov / w);
    },
    sh: (_m, o) => `Budgets overlap (₹${o.b[0] / 1000}k–${o.b[1] / 1000}k)`,
    fr: (m, o) =>
      `Budgets barely meet: ₹${m.b[0] / 1000}k–${m.b[1] / 1000}k vs ₹${o.b[0] / 1000}k–${o.b[1] / 1000}k`,
  },
  {
    k: "loc",
    label: "Location",
    w: 10,
    s: (m, o) =>
      m.city !== o.city
        ? m.city === "Any city"
          ? 0.3
          : 0
        : m.locs.some((l) => o.locs.includes(l))
        ? 1
        : 0.45,
    sh: (m, o) => `Same area: ${o.locs.find((l) => m.locs.includes(l)) || o.city}`,
    fr: (m, o) =>
      m.city !== o.city ? `Different city: ${o.city}` : `Different areas: they want ${o.locs[0]}`,
  },
  {
    k: "food",
    label: "Food",
    w: 2,
    s: (m, o) => FOOD_SCORE[pairKey(m.food, o.food)] ?? 0.5,
    sh: (m, o) => `Food: ${LABELS.food[m.food]} and ${LABELS.food[o.food]} kitchens mix fine`,
    fr: (m, o) => `Kitchen clash: you’re ${LABELS.food[m.food]}, they’re ${LABELS.food[o.food]}`,
  },
  {
    k: "work",
    label: "Work style",
    w: 2,
    s: (m, o) => (m.work === o.work ? 1 : m.work === "H" || o.work === "H" ? 0.75 : 0.5),
    sh: (m, o) => `Work style fits (${LABELS.work[m.work]} / ${LABELS.work[o.work]})`,
    fr: (m, o) => `Work: you’re ${LABELS.work[m.work]}, they’re ${LABELS.work[o.work]}`,
  },
  {
    k: "exp",
    label: "Money",
    w: 1,
    s: (m, o) => (m.exp === o.exp ? 1 : 0.4),
    sh: (_m, o) => `Money: both ${LABELS.exp[o.exp]}`,
    fr: (m, o) => `Money: you prefer ${LABELS.exp[m.exp]}, they prefer ${LABELS.exp[o.exp]}`,
  },
];

export function hitsDealbreaker(
  k: DealbreakerKey,
  o: Pick<MatcherCriteria, "smk" | "drk" | "pet" | "food" | "gst" | "noi" | "clean" | "sb" | "work" | "exp">
): boolean {
  return {
    smoking: o.smk > 0,
    drinking: o.drk === 2,
    pets: o.pet === "h",
    food: o.food === "N",
    guests: o.gst === 2,
    noise: o.noi === 2,
    clean: o.clean <= 2,
    sleep: o.sb >= 1 && o.sb <= 5,
    work: o.work === "W",
    expense: o.exp === "S",
  }[k];
}

export function userProfileToSeedProfile(uid: string, p: UserProfile): SeedProfile {
  const c = profileToMatcherCriteria(p);
  return {
    id: `user-${uid}`,
    uid,
    isRealUser: true,
    name: p.name || "NestMate member",
    age: p.age || 25,
    g: c.g,
    city: c.city,
    locs: c.locs.length ? c.locs : LOCATIONS[c.city]?.slice(0, 1) || ["Central"],
    job: p.occ || "NestMate member",
    b: c.b,
    sb: c.sb,
    sw: c.sw,
    work: c.work,
    clean: c.clean,
    smk: c.smk,
    drk: c.drk,
    pet: c.pet,
    gst: c.gst,
    noi: c.noi,
    food: c.food,
    exp: c.exp,
    db: c.db,
    wo: c.wo,
    bio: p.bio || "",
    photo: p.photos?.[0] || "",
  };
}

export function evaluateMatches(
  me: MatcherCriteria,
  blockedNames: string[] = [],
  extraProfiles: SeedProfile[] = [],
  includeSeedProfiles = true
): { shown: EvaluatedMatch[]; out: { profile: SeedProfile; reason: string }[]; inCity: number } {
  const shown: EvaluatedMatch[] = [];
  const out: { profile: SeedProfile; reason: string }[] = [];
  let inCity = 0;

  const seenIds = new Set<string>();
  const allCandidates: SeedProfile[] = [];
  for (const cand of [...extraProfiles, ...(includeSeedProfiles ? SEED_PROFILES : [])]) {
    if (!seenIds.has(cand.id)) {
      seenIds.add(cand.id);
      allCandidates.push(cand);
    }
  }

  for (const o of allCandidates) {
    if (blockedNames.includes(o.name)) {
      out.push({ profile: o, reason: "Blocked by you" });
      continue;
    }
    if (me.city !== "Any city" && o.city !== me.city) continue;
    inCity++;

    let why: string | null = null;
    if (me.wo && o.g !== "F") why = "Women-only mode (yours)";
    else if (o.wo && me.g !== "F") why = "They want women-only";
    else {
      const a = me.db.find((k) => hitsDealbreaker(k, o));
      if (a) why = `Your dealbreaker: ${DEALBREAKER_LABELS[a]}`;
      else {
        const b = o.db.find((k) => hitsDealbreaker(k, me));
        if (b) why = `Their dealbreaker: ${DEALBREAKER_LABELS[b]}`;
      }
    }

    if (why) {
      out.push({ profile: o, reason: why });
      continue;
    }

    const items = DIMENSIONS.map((d) => ({ d, sim: d.s(me, o) }));
    const score = Math.round(items.reduce((acc, x) => acc + x.d.w * x.sim, 0));
    const loss = [...items].sort((a, b) => b.d.w * (1 - b.sim) - a.d.w * (1 - a.sim));
    const f = loss[0];
    const fric = f.sim < 1 ? f.d.fr(me, o) : "No real friction on paper. Still, meet before you sign.";
    let sh = items
      .filter((x) => x.sim >= 0.8 && x !== f)
      .sort((a, b) => b.d.w * b.sim - a.d.w * a.sim)
      .slice(0, 3);
    if (!sh.length) {
      sh = [...items]
        .filter((x) => x !== f)
        .sort((a, b) => b.sim - a.sim)
        .slice(0, 1);
    }

    shown.push({
      o,
      score,
      fric,
      shared: sh.map((x) => x.d.sh(me, o)),
      breakdown: items.map((x) => ({
        key: x.d.k,
        label: x.d.label,
        weight: x.d.w,
        sim: x.sim,
      })),
    });
  }

  shown.sort((a, b) => b.score - a.score);
  return { shown, out, inCity };
}

export function getProfileCompletion(p: UserProfile): {
  pct: number;
  doneCount: number;
  total: number;
  missing: string[];
} {
  const checks: [string, boolean][] = [
    ["a photo", p.photos.length > 0],
    ["your name", !!p.name.trim()],
    ["your age", p.age >= 18],
    ["gender", !!p.gender],
    ["occupation", !!p.occ.trim()],
    ["city", !!p.city],
    ["an area you like", p.locs.length > 0],
    ["a move-in date", !!p.move],
    ["languages", p.langs.length > 0],
    ["a short bio (10+ characters)", p.bio.trim().length >= 10],
    ["an About me section (30+ characters)", p.about.trim().length >= 30],
    ["budget", true],
    ["lifestyle", true],
  ];
  const doneCount = checks.filter((x) => x[1]).length;
  const pct = Math.round((doneCount / checks.length) * 100);
  const missing = checks.filter((x) => !x[1]).map((x) => x[0]);
  return { pct, doneCount, total: checks.length, missing };
}
