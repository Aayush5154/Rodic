"""Build the 9-slide Rodic project deck with a light formal design.

Run from the repository root:
    python docs/presentation/build_simple_deck.py
"""

import sys
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

HERE = Path(__file__).resolve().parent
SHOTS = HERE / "screenshots"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "Rodic_Project_Presentation.pptx"

NAVY = RGBColor(0x17, 0x23, 0x3C)
NAVY_SOFT = RGBColor(0x2C, 0x3D, 0x60)
NAVY_LINE = RGBColor(0x3B, 0x4E, 0x74)
SLATE_700 = RGBColor(0x33, 0x41, 0x55)
SLATE_600 = RGBColor(0x47, 0x55, 0x69)
SLATE_500 = RGBColor(0x64, 0x74, 0x8B)
SLATE_400 = RGBColor(0x94, 0xA3, 0xB8)
SLATE_200 = RGBColor(0xE2, 0xE8, 0xF0)
SLATE_100 = RGBColor(0xF1, 0xF5, 0xF9)
SLATE_50 = RGBColor(0xF8, 0xFA, 0xFC)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
ACCENT = RGBColor(0xC2, 0x56, 0x1B)
ACCENT_SOFT = RGBColor(0xFB, 0xEF, 0xE7)

FONT = "Segoe UI"
TOTAL = 9
MARGIN = 0.85
CONTENT_W = 11.63

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def slide():
    return prs.slides.add_slide(BLANK)


def shape(s, kind, x, y, w, h, fill=None, line=None, line_w=1.0, radius=None):
    shp = s.shapes.add_shape(kind, Inches(x), Inches(y), Inches(w), Inches(h))
    if radius is not None:
        shp.adjustments[0] = radius
    if fill is None:
        shp.fill.background()
    else:
        shp.fill.solid()
        shp.fill.fore_color.rgb = fill
    if line is None:
        shp.line.fill.background()
    else:
        shp.line.color.rgb = line
        shp.line.width = Pt(line_w)
    shp.shadow.inherit = False
    return shp


def box(s, x, y, w, h, fill, line=None, line_w=1.0):
    return shape(s, MSO_SHAPE.RECTANGLE, x, y, w, h, fill, line, line_w)


def card(s, x, y, w, h, fill=SLATE_50, line=SLATE_200, radius=0.04):
    return shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, x, y, w, h, fill, line, 1.0, radius)


def text(s, x, y, w, h, value, size=16, color=SLATE_700, bold=False,
         align=PP_ALIGN.LEFT, spacing=1.15, italic=False):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = tb.text_frame
    frame.word_wrap = True
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    paragraph = frame.paragraphs[0]
    paragraph.alignment = align
    paragraph.line_spacing = spacing
    run = paragraph.add_run()
    run.text = value
    run.font.name = FONT
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    return tb


def bullets(s, x, y, w, h, items, size=15, color=SLATE_700, gap=10, marker="\u2022"):
    tb = s.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = tb.text_frame
    frame.word_wrap = True
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    for index, item in enumerate(items):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.line_spacing = 1.22
        paragraph.space_after = Pt(gap)
        run = paragraph.add_run()
        run.text = f"{marker}  {item}"
        run.font.name = FONT
        run.font.size = Pt(size)
        run.font.color.rgb = color
    return tb


def rule(s, x, y, w, color=SLATE_200, height=0.012):
    return box(s, x, y, w, height, color)


def content_slide(eyebrow, title, number):
    s = slide()
    # Left navy edge marks every content slide.
    box(s, 0, 0, 0.2, 7.5, NAVY)
    box(s, MARGIN, 0.68, 0.13, 0.13, ACCENT)
    text(s, MARGIN + 0.27, 0.62, 9, 0.28, eyebrow.upper(), size=10.5,
         color=SLATE_500, bold=True)
    text(s, MARGIN, 0.95, CONTENT_W, 0.6, title, size=26, color=NAVY, bold=True)
    rule(s, MARGIN, 1.6, CONTENT_W)
    return s


def footer(s, number):
    rule(s, MARGIN, 6.95, CONTENT_W)
    text(s, MARGIN, 7.05, 7, 0.25, "Rodic RFI Workflow  \u00b7  Project presentation",
         size=9, color=SLATE_400)
    text(s, 12.0, 7.0, 0.48, 0.3, f"{number:02d}", size=11, color=NAVY,
         bold=True, align=PP_ALIGN.RIGHT)


def picture(s, path, x, y, w, caption=None, index=None):
    image = s.shapes.add_picture(str(path), Inches(x), Inches(y), width=Inches(w))
    frame = s.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, image.left, image.top, image.width, image.height
    )
    frame.fill.background()
    frame.line.color.rgb = SLATE_200
    frame.line.width = Pt(0.9)
    frame.shadow.inherit = False

    caption_y = y + image.height.inches + 0.14
    if index:
        text(s, x, caption_y, 0.5, 0.22, index, size=10, color=ACCENT, bold=True)
    if caption:
        text(s, x + (0.42 if index else 0), caption_y, w - (0.42 if index else 0),
             0.3, caption, size=9.5, color=SLATE_500)
    return image


def number_chip(s, x, y, value, size=0.42):
    chip = shape(s, MSO_SHAPE.OVAL, x, y, size, size, WHITE, NAVY, 1.25)
    frame = chip.text_frame
    frame.word_wrap = False
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    frame.vertical_anchor = MSO_ANCHOR.MIDDLE
    paragraph = frame.paragraphs[0]
    paragraph.alignment = PP_ALIGN.CENTER
    run = paragraph.add_run()
    run.text = str(value)
    run.font.name = FONT
    run.font.size = Pt(11)
    run.font.bold = True
    run.font.color.rgb = NAVY


def layer_card(s, x, y, w, h, number, label, detail):
    card(s, x, y, w, h)
    box(s, x, y, w, 0.05, NAVY)
    text(s, x + 0.28, y + 0.26, 0.6, 0.3, number, size=11, color=ACCENT, bold=True)
    text(s, x + 0.28, y + 0.56, w - 0.56, 0.3, label, size=12.5, color=NAVY, bold=True)
    text(s, x + 0.28, y + 0.9, w - 0.56, 0.6, detail, size=11, color=SLATE_500)


# ------------------------------------------------------------------ slide 1 --
s = slide()
box(s, 0, 0, 13.333, 7.5, NAVY)

# Stacked pavement layers echo the product's 3D model on the right.
bar_colors = [NAVY_LINE, NAVY_SOFT, NAVY_LINE, NAVY_SOFT, ACCENT]
bar_widths = [3.35, 3.05, 2.75, 2.45, 2.15]
bar_y = 2.55
for width, color in zip(bar_widths, bar_colors):
    shape(s, MSO_SHAPE.ROUNDED_RECTANGLE, 12.45 - width, bar_y, width, 0.42,
          color, None, 0.0, 0.18)
    bar_y += 0.62

text(s, MARGIN, 1.35, 9, 0.3, "PROJECT PRESENTATION", size=11.5, color=ACCENT, bold=True)
box(s, MARGIN, 1.78, 1.5, 0.04, ACCENT)
text(s, MARGIN, 2.05, 8.6, 1.1, "Rodic RFI Workflow", size=44, color=WHITE, bold=True)
text(
    s, MARGIN, 3.3, 7.6, 1.2,
    "A MERN application for road-construction inspection\nrequests and approved-only progress monitoring",
    size=17, color=RGBColor(0xC7, 0xD2, 0xE4),
)
rule(s, MARGIN, 5.05, 4.0, color=NAVY_LINE, height=0.01)
text(s, MARGIN, 5.28, 8.4, 0.4,
     "React  \u00b7  Express  \u00b7  MongoDB  \u00b7  Deployed on Vercel and Render",
     size=12, color=RGBColor(0x9F, 0xAE, 0xC6))
text(s, MARGIN, 6.6, 6, 0.3, "December 2026", size=10.5,
     color=RGBColor(0x7F, 0x8F, 0xA8))

# ------------------------------------------------------------------ slide 2 --
s = content_slide("Overview", "What the application does", 2)
card(s, MARGIN, 1.85, 6.0, 1.55, ACCENT_SOFT, RGBColor(0xEC, 0xD8, 0xC9))
box(s, MARGIN, 1.85, 0.055, 1.55, ACCENT)
text(
    s, MARGIN + 0.3, 2.03, 5.4, 1.2,
    "Contractors raise inspection requests for a chainage stretch of a pavement "
    "layer. Engineers schedule, inspect and decide. Progress counts only from "
    "engineer-approved chainage.",
    size=13, color=SLATE_700,
)
bullets(
    s, MARGIN, 3.7, 6.0, 3.0,
    [
        "Role-based access for Contractor, Engineer, Project Manager and Admin",
        "Layer order and curing time checked on the server before submission",
        "Partial approval splits the rejected stretch into draft revisions",
        "Approved-only progress, planned-versus-actual and days behind",
        "Stuck stretches, delayed inspections and an append-only audit trail",
    ],
    size=13,
    gap=9,
)
picture(s, SHOTS / "02-dashboard.png", 7.15, 1.9, 5.3,
        "Progress dashboard with the 3D layer model and plan shortfall")
footer(s, 2)

# ------------------------------------------------------------------ slide 3 --
s = content_slide("Architecture", "Three layers, two hosting services", 3)
layer_card(s, MARGIN, 1.85, 3.7, 1.5, "01", "Presentation",
           "React 19 + Vite single-page app, static build on Vercel")
layer_card(s, MARGIN + 3.96, 1.85, 3.7, 1.5, "02", "Application",
           "Express 5 REST API, JWT auth, Zod validation, on Render")
layer_card(s, MARGIN + 7.92, 1.85, 3.7, 1.5, "03", "Data",
           "MongoDB Atlas replica set; multi-document writes in transactions")

card(s, MARGIN, 3.65, 6.05, 2.9)
text(s, MARGIN + 0.3, 3.85, 5.4, 0.3, "How the parts connect", size=12,
     color=NAVY, bold=True)
bullets(
    s, MARGIN + 0.3, 4.25, 5.5, 2.1,
    [
        "The browser calls the API cross-origin; allowed origins are set with CORS_ORIGINS",
        "Docker Compose still runs the full stack locally on one origin",
        "Health endpoint /api/health/ready checks the database connection",
    ],
    size=12,
    gap=8,
)

card(s, 7.4, 3.65, 5.08, 2.9, WHITE)
text(s, 7.7, 3.85, 4.4, 0.3, "Workflow state machine", size=12, color=NAVY, bold=True)
text(
    s, 7.7, 4.25, 4.5, 0.9,
    "Draft \u2192 Submitted \u2192 Scheduled\n\u2192 Inspected \u2192 Approved / Rejected",
    size=12.5, color=SLATE_700,
)
rule(s, 7.7, 5.2, 4.5)
text(
    s, 7.7, 5.35, 4.5, 0.9,
    "A rejected or partly approved RFI creates a draft revision under the same "
    "base number, for example PKG-1/GSB/0003/R1.",
    size=11, color=SLATE_500,
)
footer(s, 3)

# ------------------------------------------------------------------ slide 4 --
s = content_slide("Workflow", "Roles and responsibilities", 4)
rows = [
    ("Contractor", "Creates drafts, submits RFIs for inspection, raises revisions"),
    ("Engineer", "Schedules inspections, records completion, approves or rejects ranges"),
    ("Project Manager", "Maintains monthly planned metres per layer and reviews progress"),
    ("Admin", "Manages packages, curing hours, users and the audit log"),
]
y = 1.9
for index, (role, duty) in enumerate(rows, start=1):
    card(s, MARGIN, y, CONTENT_W, 0.92, SLATE_50 if index % 2 else WHITE)
    number_chip(s, MARGIN + 0.24, y + 0.25, f"{index:02d}")
    text(s, MARGIN + 0.9, y + 0.24, 2.4, 0.3, role, size=13.5, color=NAVY, bold=True)
    text(s, MARGIN + 3.4, y + 0.26, 7.9, 0.4, duty, size=12.5, color=SLATE_600)
    y += 1.04
text(
    s, MARGIN, y + 0.2, CONTENT_W, 0.55,
    "Progress is derived, never entered: the dashboard, chainage strip and reports "
    "all read from approved RFI ranges.",
    size=11.5, color=SLATE_500,
)
footer(s, 4)

# ------------------------------------------------------------------ slide 5 --
s = content_slide("Application screens", "Sign-in and dashboard", 5)
picture(s, SHOTS / "01-login.png", MARGIN, 1.85, 5.6,
        "Sign-in with role-based demo access", "01")
picture(s, SHOTS / "02-dashboard.png", MARGIN + 6.03, 1.85, 5.6,
        "Dashboard: approved length, days behind, stuck stretches", "02")
footer(s, 5)

# ------------------------------------------------------------------ slide 6 --
s = content_slide("Application screens", "RFI register and revision history", 6)
picture(s, SHOTS / "03-rfi-register.png", MARGIN, 1.85, 5.6,
        "Filterable register of RFIs with status and chainage", "01")
picture(s, SHOTS / "04-rfi-detail.png", MARGIN + 6.03, 1.85, 5.6,
        "Detail view with timestamps, actions and revisions", "02")
footer(s, 6)

# ------------------------------------------------------------------ slide 7 --
s = content_slide("Application screens", "3D chainage strip", 7)
picture(s, SHOTS / "05-chainage-strip.png", 2.77, 1.78, 7.8,
        "Exploded pavement layers coloured by approved, under-inspection, rejected and not-started status",
        "01")
footer(s, 7)

# ------------------------------------------------------------------ slide 8 --
s = content_slide("Application screens", "Monthly plan and audit trail", 8)
picture(s, SHOTS / "06-monthly-plan.png", MARGIN, 1.85, 5.6,
        "Planned metres per layer and month, editable by the Project Manager", "01")
picture(s, SHOTS / "07-audit-log.png", MARGIN + 6.03, 1.85, 5.6,
        "Append-only audit entries for every workflow decision", "02")
footer(s, 8)

# ------------------------------------------------------------------ slide 9 --
s = content_slide("Delivery", "Deployment and current status", 9)
card(s, MARGIN, 1.85, 6.05, 3.05, WHITE)
text(s, MARGIN + 0.3, 2.02, 5.4, 0.3, "Where each part runs", size=12,
     color=NAVY, bold=True)
bullets(
    s, MARGIN + 0.3, 2.42, 5.5, 2.3,
    [
        "Frontend: static Vite build on Vercel, SPA routes served from index.html",
        "Backend: Node service on Render, health-checked at /api/health/ready",
        "Database: MongoDB Atlas M0 replica set, required for transactions",
        "Local demonstration: docker compose up --build with seeded data",
    ],
    size=12,
    gap=8,
)

card(s, 7.4, 1.85, 5.08, 3.05, SLATE_50)
box(s, 7.4, 1.85, 5.08, 0.05, ACCENT)
text(s, 7.7, 2.05, 4.4, 0.3, "Verified before hand-off", size=12, color=NAVY, bold=True)
bullets(
    s, 7.7, 2.45, 4.5, 2.2,
    [
        "112 unit and 60 integration tests pass",
        "CORS preflight allowed, unknown origin blocked",
        "Production build baked with the API base URL",
    ],
    size=12,
    gap=8,
)

closing = card(s, MARGIN, 5.25, CONTENT_W, 1.3, NAVY, None)
text(s, MARGIN + 0.35, 5.45, 10.9, 0.3, "Next steps", size=11, color=ACCENT, bold=True)
text(
    s, MARGIN + 0.35, 5.75, 10.9, 0.6,
    "Browser end-to-end tests for the four roles, background jobs for scheduled "
    "reports, and cookie-based session storage.",
    size=12, color=WHITE,
)
footer(s, 9)

prs.save(OUT)
print(f"Wrote {OUT} with {len(prs.slides)} slides")
