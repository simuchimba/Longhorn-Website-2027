// The shape of everything the dashboard sends to the website. See backend/cms/content.py.
export type Picture = { url: string; alt: string; width: number | null; height: number | null };
export type MenuLink = { label: string; link: string };
export type FundSummary = { name: string; slug: string };

export type Site = {
  /** False when the website runs without the dashboard, so forms have nowhere to send to. */
  forms_open: boolean;
  tagline: string;
  phone: string;
  email: string;
  client_login_url: string;
  header_button_label: string;
  header_button_link: string;
  footer_eyebrow: string;
  footer_heading: string;
  footer_button_label: string;
  footer_button_link: string;
  footer_about: string;
  regulator_note: string;
  risk_note: string;
  facebook: string;
  linkedin: string;
  x: string;
  whatsapp: string;
  logo: Picture | null;
  announcement: { text: string; link: string; label: string } | null;
  assistant: { greeting: string; intro: string; suggestions: string[] } | null;
  header: (MenuLink & { children: MenuLink[] })[];
  footer: (MenuLink & { children: MenuLink[] })[];
  funds: FundSummary[];
};

export type Service = {
  title: string;
  slug: string;
  subtitle: string;
  heading: string;
  paragraphs: string[];
  points: string[];
  icon: string;
  image: Picture | null;
  show_funds: boolean;
};
export type Fund = FundSummary & {
  icon: string;
  summary: string;
  paragraphs: string[];
  minimum_amount: string | null;
  minimum_period: string;
  risk_profile: string;
  management_fee: string | null;
  initial_fee: string | null;
  withdrawal_fee: string | null;
  early_withdrawal_fee: string | null;
  valuation: string;
  income: string;
  fact_sheet: string | null;
};
export type Person = { name: string; designation: string; photo: Picture | null; bio: string };
export type FaqGroup = { name: string; faqs: { question: string; answer: string }[] };
export type Branch = {
  name: string;
  address: string;
  phone: string;
  email: string;
  hours: string;
  map_url: string;
};
export type ArticleCard = {
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  cover: Picture | null;
  author: string;
  date: string;
  minutes: number;
};
export type JobCard = {
  title: string;
  slug: string;
  summary: string;
  department: string;
  location: string;
  kind: string;
  pay: string;
  closes: string | null;
};
export type JobPage = JobCard & {
  description: string;
  kind_code: string;
  posted: string;
  open: boolean;
};
export type Download = {
  title: string;
  category: string;
  description: string;
  url: string;
  size: number;
  type: string;
};
export type ServicePage = Service & { funds: Fund[] };
export type ArticlePage = ArticleCard & { body: string; more: ArticleCard[] };

type Button = { button_label: string; button_link: string };
type TextLink = { link_label: string; link: string };
type Head = { eyebrow: string; heading: string };

type Blocks = {
  home_hero: Head &
    Button &
    TextLink & {
      highlight: string;
      text: string;
      image: Picture | null;
      caption: string;
      card_line: string;
      card_strong: string;
      card_note: string;
      image_note: string;
      proof_title: string;
      proof_text: string;
    };
  cta: Button & { heading: string; text: string };
  text_panel: Button & {
    heading: string;
    body: string;
    checks: string[];
    new_tab: boolean;
    note: string;
    panel_heading: string;
    panel_body: string;
    panel_checks: string[];
    panel_link_label: string;
    panel_link: string;
  };
  rich_text: { body: string };
  quote: { quote: string; name: string; role: string; image: Picture | null };
  image: { image: Picture | null; caption: string };
  image_text: Button & {
    image: Picture | null;
    side: "left" | "right";
    heading: string;
    body: string;
  };
  gallery: { heading: string; items: { image: Picture | null; caption: string }[] };
  video: { heading: string; url: string; caption: string };
  trust_strip: { items: { icon: string; line: string; strong: string }[] };
  stats_band: Head &
    TextLink & { text: string; items: { value: string; suffix: string; label: string }[] };
  cards: Head & { items: (TextLink & { icon: string; title: string; text: string })[] };
  steps: { items: { title: string; text: string }[] };
  guide: Head & Button & TextLink & { text: string; card_heading: string; steps: string[] };
  portal_cards: {
    items: (Button & { eyebrow: string; title: string; text: string })[];
    note: string;
  };
  solutions: Head & TextLink & { text: string; compact: boolean; data: Service[] };
  funds: Head & { data: Fund[] };
  fund_compare: { heading: string; note: string; data: Fund[] };
  team: { data: { name: string; people: Person[] }[] };
  faqs: Head & { data: FaqGroup[] };
  branches: { heading: string; panel_heading: string; panel_text: string; data: Branch[] };
  jobs: Head & { empty_heading: string; empty_text: string; data: JobCard[] };
  articles: Head & { empty_heading: string; empty_text: string; data: ArticleCard[] };
  documents: { heading: string; empty_text: string; data: Download[] };
  enquiry_form: { heading: string; text: string; topics: string[] };
  calculator: Record<never, never>;
};
export type BlockType = keyof Blocks;
export type BlockOf<T extends BlockType> = Blocks[T] & { id: string; type: T };
export type Block = { [T in BlockType]: BlockOf<T> }[BlockType];

export type PageData = {
  path: string;
  name: string;
  show_intro: boolean;
  eyebrow: string;
  heading: string;
  intro: string;
  seo_title: string;
  seo_description: string;
  share_image: Picture | null;
  blocks: Block[];
};

export type Enquiry = {
  name: string;
  email: string;
  phone: string;
  topic: string;
  message: string;
  page: string;
  website: string;
};
export type SendResult =
  | { ok: true }
  | { ok: false; errors?: Record<string, string>; problem?: "busy" | "closed" | "unavailable" };
