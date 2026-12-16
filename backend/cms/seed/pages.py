"""The website as it was before the dashboard existed, rebuilt from editable sections."""

OFFICIAL = "https://longhorn-associates.com"
LOGIN = "https://longsmart.longhorn-associates.com/web/login"


def page(name, path, eyebrow, heading, intro, seo_description, *blocks, show_intro=True, seo_title=""):
    return {
        "name": name,
        "path": path,
        "content": {
            "show_intro": show_intro, "eyebrow": eyebrow, "heading": heading, "intro": intro,
            "seo_title": seo_title or name, "seo_description": seo_description,
            "blocks": [{"type": kind, **values} for kind, values in blocks],
        },
    }  # fmt: skip


def portal(name, path, eyebrow, heading, intro, button, link, extra=""):
    return page(
        name, path, eyebrow, heading, intro, intro,
        ("text_panel", {
            "heading": "A secure, familiar next step.",
            "body": "<p>Continue on Longhorn’s official service. We will never ask you to enter your client "
                    "password or upload identity documents on an unconnected form.</p>" + extra,
            "button_label": button, "button_link": link, "new_tab": True,
            "note": "Opens the existing official service in a new tab. No application or account request is "
                    "submitted by this button.",
            "panel_heading": "Need a hand?",
            "panel_body": "<p>Our team can help with your application or account access.</p>"
                          '<p><a href="mailto:info@longhorn-associates.com">Email Longhorn</a></p>'
                          '<p><a href="tel:+260211252540">+260 211 25 25 40</a></p>',
            "panel_link_label": "Find your branch", "panel_link": "/contact",
        }),
    )  # fmt: skip


def pages(about, about_points):
    return [
        page(
            "Home", "/", "", "", "",
            "A proudly Zambian investment partner. Discover professionally managed funds, pension solutions "
            "and expert financial guidance.",
            ("home_hero", {
                "eyebrow": "YOUR FUTURE. OUR COMMITMENT.", "heading": "Invest in what\ncomes",
                "highlight": "next.",
                "text": "Big ambitions start with a trusted partner. We help you grow, protect and put your "
                        "wealth to work — for the life you want to live.",
                "button_label": "Explore our solutions", "button_link": "/products",
                "link_label": "Let’s talk", "link": "/contact",
                "caption": "ROOTED IN ZAMBIA. REACHING FURTHER.", "card_line": "Small steps.",
                "card_strong": "Lasting possibilities.", "card_note": "A LONG-TERM PERSPECTIVE",
                "image_note": "A BRIGHTER TOMORROW", "proof_title": "Confidence, built on trust.",
                "proof_text": "Licensed & regulated by SEC and PIA Zambia",
            }),
            ("trust_strip", {"items": [
                {"icon": "globe", "line": "Proudly Zambian.", "strong": "Globally minded."},
                {"icon": "shield-check", "line": "SEC & PIA", "strong": "Licensed and regulated"},
                {"icon": "circle-check", "line": "Your goals.", "strong": "Our shared purpose."},
                {"icon": "chart-column", "line": "7 Unit Trust funds.", "strong": "More ways to grow."},
            ]}),
            ("solutions", {
                "eyebrow": "BUILT AROUND YOUR AMBITIONS", "heading": "Different goals.\nOne trusted partner.",
                "text": "From your first investment to your next big milestone, find the right solution for "
                        "every stage of life.",
                "link_label": "View all solutions", "link": "/products", "compact": True,
            }),
            ("stats_band", {
                "eyebrow": "THE LONGHORN DIFFERENCE", "heading": "Expertise that sees\nthe bigger picture.",
                "text": "We combine local understanding with a disciplined investment approach. A proudly "
                        "Zambian partner, focused on what matters most: your future.",
                "link_label": "Get to know Longhorn", "link": "/about",
                "items": [
                    {"value": "8", "suffix": "+", "label": "Years invested in Zambia’s future"},
                    {"value": "9,000", "suffix": "+", "label": "Investors on the journey with us"},
                ],
            }),
            ("guide", {
                "eyebrow": "MAKE YOUR FUTURE A LITTLE MORE TANGIBLE",
                "heading": "What could your\ninvestment become?",
                "text": "Explore the power of consistent investing with our earnings calculator. Your next "
                        "chapter starts with a plan.",
                "button_label": "Estimate your earnings", "button_link": "/estimate-your-earnings",
                "card_heading": "A goal. A plan.\nA place to start.",
                "steps": ["Choose what you’re investing for.", "Find a fund that fits your journey.",
                          "Start small. Keep looking forward."],
                "link_label": "Your guide to getting started", "link": "/investing-with-us",
            }),
            show_intro=False, seo_title="Invest in what comes next",
        ),
        page(
            "About us", "/about", "ABOUT LONGHORN", "Local roots. Lasting ambition.",
            "A proudly Zambian investment partner, helping individuals and institutions look forward with "
            "confidence.",
            "Meet Longhorn Associates, a wholly Zambian-owned, SEC and PIA licensed investment management "
            "company.",
            ("text_panel", {
                "heading": "Invested in your future.", "body": "".join(f"<p>{p}</p>" for p in about),
                "button_label": "Meet our team", "button_link": "/about/team",
                "panel_heading": "Confidence starts with a strong foundation.", "panel_checks": about_points,
                "panel_link_label": "Our governance", "panel_link": "/about/governance",
            }),
        ),
        page(
            "Our team", "/about/team", "OUR PEOPLE", "Experience with purpose.",
            "The people behind your investment journey. Bringing together deep local knowledge, financial "
            "expertise and a shared commitment to your goals.",
            "Meet the Board of Directors and management team guiding Longhorn Associates.",
            ("team", {}),
        ),
        page(
            "Core values", "/about/core-values", "OUR CORE VALUES", "What we stand for.",
            "Our values shape every decision, every relationship and every step of your investment journey.",
            "Integrity, performance, community and excellence guide our work at Longhorn Associates.",
            ("cards", {"items": [
                {"icon": "shield-check", "title": "Integrity", "text": "Complete transparency in all we do."},
                {"icon": "trending-up", "title": "Performance",
                 "text": "Delivering superior, consistent returns."},
                {"icon": "users", "title": "Community",
                 "text": "Investing in Zambia’s collective prosperity."},
                {"icon": "star", "title": "Excellence",
                 "text": "Highest professional standards in everything."},
            ]}),
        ),
        page(
            "Governance", "/about/governance", "GOVERNANCE", "Trust, by design.",
            "A clear governance structure, independent oversight and regulatory accountability underpin our "
            "approach to managing your investments.",
            "Learn about the regulatory oversight and tripartite governance of Longhorn Unit Trust funds.",
            ("text_panel", {
                "heading": "A stronger foundation.",
                "body": "<p>Our governance framework follows a tripartite structure comprising the Fund "
                        "Manager, Trustee and Custodian, ensuring client assets remain segregated and "
                        "protected.</p><h3>Fund Manager: Longhorn Associates</h3><p>Responsible for managing "
                        "portfolios in line with their investment mandates.</p><h3>Trustee: AMG Global</h3>"
                        "<p>Provides independent oversight of the Unit Trust funds.</p><h3>Custodian: Stanbic "
                        "Nominees</h3><p>Holds fund assets separately from the fund manager.</p>",
                "panel_heading": "Regulated and accountable.",
                "panel_checks": ["SEC-regulated Unit Trust funds", "PIA-regulated pension fund management",
                                 "Independent trustee and custodian", "Segregated client assets"],
            }),
        ),
        page(
            "Careers", "/careers", "CAREERS", "Build your career with us.",
            "See the roles open at Longhorn Associates and apply online in a few minutes.",
            "Current job openings at Longhorn Associates in Zambia. Read about each role and apply online.",
            ("jobs", {
                "heading": "Open roles.", "empty_heading": "No roles are open right now.",
                "empty_text": "New openings are posted on this page. Please check back soon.",
            }),
        ),
        page(
            "Our solutions", "/products", "OUR SOLUTIONS", "Built for what matters to you.",
            "Grow, protect and put your wealth to work with investment solutions designed around your "
            "ambitions.",
            "Explore pension management, Unit Trusts, credit, stock broking, advisory and risk management.",
            ("solutions", {}),
            ("funds", {"eyebrow": "OUR UNIT TRUST FUNDS", "heading": "More ways to look forward."}),
            ("cta", {"heading": "Not sure which fund to read about first?",
                     "text": "Put the published terms of up to three funds side by side.",
                     "button_label": "Compare funds", "button_link": "/compare-funds"}),
        ),
        page(
            "Compare funds", "/compare-funds", "UNIT TRUST FUNDS", "Every fund, side by side.",
            "Choose up to three funds to see their minimums, risk profiles, holding periods and fees together.",
            "Compare the minimum investment, risk profile, holding period and fees of Longhorn Unit Trust "
            "funds.",
            ("fund_compare", {
                "heading": "",
                "note": "General information, not a recommendation. Confirm current terms with Longhorn "
                        "before investing. Returns are not guaranteed.",
            }),
        ),
        page(
            "Insights & knowledge", "/insights", "INSIGHTS & KNOWLEDGE", "A clearer perspective.",
            "Understanding your options is the first step towards confident investing. Explore the "
            "fundamentals and find answers to your questions.",
            "Build your investment knowledge with guidance and frequently asked questions from Longhorn "
            "Associates.",
            ("articles", {
                "eyebrow": "LONGHORN NEWSROOM", "heading": "Latest insights.", "limit": "all",
                "empty_heading": "The next perspective is on its way.",
                "empty_text": "In the meantime, explore our investment guide or speak with our team.",
            }),
            ("faqs", {"eyebrow": "A LITTLE CLARITY GOES A LONG WAY",
                      "heading": "Your questions, answered."}),
        ),
        page(
            "Investing with us", "/investing-with-us", "INVESTING WITH US",
            "Your ambition has a starting point.",
            "You don’t need to have it all figured out. We’ll help you find a fund, understand your options "
            "and take the first step.",
            "Your guide to starting an investment with Longhorn Associates, including account requirements "
            "and frequently asked questions.",
            ("steps", {"items": [
                {"title": "Define your goal", "text": "Think about what you want to achieve, your investment "
                 "horizon and the level of risk you are comfortable with."},
                {"title": "Find your fund", "text": "Explore our seven Unit Trust funds and speak with an "
                 "advisor about which investment mandate fits your needs."},
                {"title": "Start your journey", "text": "Complete the official application and verification "
                 "process. Confirm your fund’s current terms and payment instructions before investing."},
            ]}),
            ("text_panel", {
                "heading": "A little preparation.\nA confident first step.",
                "body": "<p>Required documents depend on your account type and circumstances. Our official "
                        "onboarding process will confirm what you need.</p>",
                "checks": ["Identification: NRC or passport", "Proof of address or reference letter",
                           "Bank details and applicable income information",
                           "Additional company or guardian documents where required"],
                "button_label": "Explore account options", "button_link": "/portal",
                "panel_heading": "Start with a conversation.",
                "panel_body": "<p>Our advisors can explain minimum investments, fees, holding periods and "
                              "fund-specific withdrawal terms.</p>",
                "panel_link_label": "Talk to our team", "panel_link": "/contact",
            }),
            ("faqs", {"eyebrow": "A LITTLE CLARITY GOES A LONG WAY",
                      "heading": "Your questions, answered."}),
        ),
        page(
            "Estimate your earnings", "/estimate-your-earnings", "YOUR INVESTMENT CALCULATOR",
            "Estimate your earnings.",
            "Explore investment growth across our Unit Trust funds. Choose your fund, deposit approach and "
            "investment period.",
            "Explore our Unit Trust funds with monthly, varying, lumpsum or hybrid deposit scenarios over "
            "1–60 months.",
            ("calculator", {}),
        ),
        page(
            "Contact us", "/contact", "LET’S CONNECT", "Good things begin with a conversation.",
            "Tell us what you’re working towards. Our team is here to help you take the next step.",
            "Speak with Longhorn Associates or visit our branches in Lusaka, Kitwe and Solwezi.",
            ("enquiry_form", {
                "heading": "Send us a message.",
                "text": "Tell us a little about what you need and our team will get back to you.",
                "topics": ["Unit Trust funds", "Pensions", "Credit", "Stock broking", "My account",
                           "Something else"],
            }),
            ("branches", {
                "heading": "Closer than you think.", "panel_heading": "Your goals.\nOur full attention.",
                "panel_text": "Contact us directly for investment advice, fund information or help with your "
                              "account.",
            }),
        ),
        page(
            "Documents", "/documents", "DOCUMENTS", "Forms and fact sheets, in one place.",
            "Download the documents you need to choose a fund or manage your account.",
            "Download Longhorn Associates fund fact sheets, forms and guides.",
            ("documents", {"heading": "", "empty_text": "Documents are being prepared. In the meantime, our "
                           "team can send you any form or fact sheet."}),
        ),
        page(
            "Client services", "/portal", "CLIENT SERVICES", "Your journey starts here.",
            "New to Longhorn or already part of the journey? Find the right next step for you.",
            "Start an application, access an existing account or get help with your Longhorn client login.",
            ("portal_cards", {
                "items": [
                    {"eyebrow": "NEW CLIENTS", "title": "Make your first move.",
                     "text": "Start your official application for Unit Trusts, credit, stock broking or "
                             "another Longhorn service.",
                     "button_label": "New application", "button_link": "/portal/new-application"},
                    {"eyebrow": "EXISTING CLIENTS", "title": "Keep moving forward.",
                     "text": "Access your portfolio or request an additional Unit Trust account through the "
                             "official client system.",
                     "button_label": "Existing client services", "button_link": "/portal/existing-client"},
                    {"eyebrow": "ACCOUNT SUPPORT", "title": "Let’s get you connected.",
                     "text": "Get help activating your client account or resetting your password through the "
                             "official service.",
                     "button_label": "Account help", "button_link": "/portal/account-help"},
                ],
                "note": "Applications and account access continue through Longhorn’s existing official website "
                        "and client system. This site does not collect your identity documents or login "
                        "details.",
            }),
        ),
        portal(
            "New application", "/portal/new-application", "NEW APPLICATION", "Start something meaningful.",
            "Complete the official Longhorn application for your chosen service. Your identity documents and "
            "account information are handled by the existing application service.",
            "Continue to official application", f"{OFFICIAL}/portal/new-application",
        ),
        portal(
            "Existing client services", "/portal/existing-client", "EXISTING CLIENT SERVICES",
            "Your next chapter is ready.",
            "Sign in to view your investment account, or use the official website to request an additional "
            "Unit Trust account.",
            "Open client login", LOGIN,
            f'<p><a href="{OFFICIAL}/portal/existing-client">Request an additional Unit Trust account</a></p>',
        ),
        portal(
            "Account help", "/portal/account-help", "ACCOUNT HELP", "Let’s get you back on track.",
            "Use the official account support page to reset your password or request first-time activation. "
            "You can also contact our team directly.",
            "Continue to account support", f"{OFFICIAL}/portal/account-help",
        ),
    ]  # fmt: skip


SETTINGS = {
    "tagline": "Rooted in Zambia. Invested in your future.",
    "client_login_url": LOGIN,
    "header_button_label": "Start investing",
    "header_button_link": "/portal",
    "footer_eyebrow": "LET’S LOOK FORWARD",
    "footer_heading": "Your next chapter.\nOur shared ambition.",
    "footer_button_label": "Talk to our team",
    "footer_button_link": "/contact",
    "footer_about": "A Zambian investment partner.\nA world of possibilities.",
    "regulator_note": "Regulated by SEC & PIA Zambia",
    "risk_note": "Investments carry risk. Past performance is not a guarantee of future returns. Please "
    "review the relevant fund terms before investing.",
    "assistant_greeting": "Hello. What would you like to know?",
    "assistant_intro": "Ask about funds, fees, opening an account or finding a branch.",
    "assistant_suggestions": "Which funds can I invest in?\nHow much do I need to start?\n"
    "What documents do I need?\nHow do I withdraw my money?",
}

MENUS = {
    "header": [
        ("About us", "/about", [("Our story", "/about"), ("Our team", "/about/team"),
                                ("Core values", "/about/core-values"), ("Governance", "/about/governance"),
                                ("Careers", "/careers")]),
        ("Our solutions", "/products", "services"),
        ("Investing with us", "/investing-with-us", [
            ("Getting started", "/investing-with-us"), ("Compare funds", "/compare-funds"),
            ("Estimate your earnings", "/estimate-your-earnings"), ("Documents", "/documents")]),
        ("Insights", "/insights", []),
        ("Contact", "/contact", []),
    ],
    "footer": [
        ("Explore", "", [("About Longhorn", "/about"), ("Our solutions", "/products"),
                         ("Insights & knowledge", "/insights"), ("Careers", "/careers")]),
        ("Invest with us", "", [("Getting started", "/investing-with-us"), ("Compare funds", "/compare-funds"),
                                ("Investment calculator", "/estimate-your-earnings"),
                                ("Documents", "/documents"), ("Client services", "/portal")]),
    ],
}  # fmt: skip

SERVICE_ICONS = ["shield-check", "layers", "briefcase", "trending-up", "landmark", "building-2"]

FUNDS = [
    ("Equity Fund", "equities", "trending-up",
     "Invest in equities with a long-term approach to capital growth."),
    ("Fixed Income Fund", "fixed-income", "landmark",
     "Build a portfolio focused on government securities, deposits and fixed income instruments."),
    ("Listed Property Fund", "property", "building-2",
     "Access in-country and global property exposure. Exiting the fund requires a buyer for your units."),
    ("Multi Asset Fund", "multi-asset", "layers",
     "Diversify across equities, bonds and money market instruments."),
    ("Education Fund", "education", "graduation-cap",
     "Plan ahead for your own education or your family’s learning journey."),
    ("White Coat Fund", "white-coat", "heart-pulse",
     "An investment fund designed for medical personnel to build financial stability."),
    ("Gratuity Fund", "gratuity", "briefcase",
     "Plan for gratuity obligations through a diversified investment portfolio."),
]  # fmt: skip

BRANCHES = [
    ("Head Office, Lusaka", "Ground Floor, Gardenview Office Park\nPlot 1146/15, Lagos Road, Rhodespark\n"
     "P.O. Box 50655, Ridgeway", "+260 211 25 25 40"),
    ("Kitwe Branch", "Unit E, Second Floor, Building 2\nECL Business Park, Stand 7732\nFreedom Avenue",
     "+260 950 85 36 41"),
    ("Solwezi Branch", "Plot No. 133, Independence Ave\nFirst Floor, New Jaids Complex",
     "+260 95 337 8634"),
]  # fmt: skip
