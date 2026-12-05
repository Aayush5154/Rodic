"""Build the 12-slide Rodic RFI Workflow presentation.

Run from the repository root:
    python docs/presentation/build_deck.py
"""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Emu, Inches, Pt

OUT = Path(__file__).resolve().parent / "Rodic_RFI_Workflow_Assignment4_with_screens.pptx"
SHOTS = Path(__file__).resolve().parent / "screenshots"

# ---------------------------------------------------------------- palette ----
INK = RGBColor(0x17, 0x23, 0x3C)
INK_2 = RGBColor(0x22, 0x31, 0x4F)
INK_3 = RGBColor(0x2C, 0x3D, 0x60)
ACCENT = RGBColor(0xE8, 0x78, 0x32)
ACCENT_SOFT = RGBColor(0xFD, 0xEE, 0xE3)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
SLATE_900 = RGBColor(0x0F, 0x17, 0x2A)
SLATE_700 = RGBColor(0x33, 0x41, 0x55)
SLATE_600 = RGBColor(0x47, 0x55, 0x69)
SLATE_500 = RGBColor(0x64, 0x74, 0x8B)
SLATE_400 = RGBColor(0x94, 0xA3, 0xB8)
SLATE_300 = RGBColor(0xCB, 0xD5, 0xE1)
SLATE_200 = RGBColor(0xE2, 0xE8, 0xF0)
SLATE_100 = RGBColor(0xF1, 0xF5, 0xF9)
SLATE_50 = RGBColor(0xF8, 0xFA, 0xFC)
GREEN = RGBColor(0x10, 0xB9, 0x81)
GREEN_DARK = RGBColor(0x0F, 0x76, 0x6E)
GREEN_BG = RGBColor(0xEC, 0xFD, 0xF5)
AMBER = RGBColor(0xF5, 0x9E, 0x0B)
AMBER_BG = RGBColor(0xFF, 0xFB, 0xEB)
RED = RGBColor(0xEF, 0x44, 0x44)
RED_BG = RGBColor(0xFE, 0xF2, 0xF2)
BLUE = RGBColor(0x3B, 0x82, 0xF6)
BLUE_BG = RGBColor(0xEF, 0xF6, 0xFF)

FONT = "Segoe UI"
TOTAL = 16

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


# ---------------------------------------------------------------- helpers ----
def slide():
    return prs.slides.add_slide(BLANK)


def rect(slide, x, y, w, h, fill, line=None, radius=0.06, line_w=0.75):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    shape.adjustments[0] = radius
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    if line is None:
        shape.line.fill.background()
    else:
        shape.line.color.rgb = line
        shape.line.width = Pt(line_w)
    shape.shadow.inherit = False
    return shape


def box(slide, x, y, w, h, fill, line=None):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = fill
    if line is None:
        shape.line.fill.background()
    else:
        shape.line.color.rgb = line
        shape.line.width = Pt(0.75)
    shape.shadow.inherit = False
    return shape


def text(slide, x, y, w, h, value, size=14, color=SLATE_700, bold=False,
         align=PP_ALIGN.LEFT, anchor=MSO_ANCHOR.TOP, spacing=1.05, italic=False):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    tf.vertical_anchor = anchor
    p = tf.paragraphs[0]
    p.alignment = align
    p.line_spacing = spacing
    run = p.add_run()
    run.text = value
    run.font.name = FONT
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    run.font.color.rgb = color
    return tb


def bullets(slide, x, y, w, h, items, size=13.5, color=SLATE_600,
            gap=7, bullet_color=ACCENT, spacing=1.08):
    tb = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    tf = tb.text_frame
    tf.word_wrap = True
    tf.margin_left = 0
    tf.margin_right = 0
    tf.margin_top = 0
    tf.margin_bottom = 0
    for index, item in enumerate(items):
        p = tf.paragraphs[0] if index == 0 else tf.add_paragraph()
        p.alignment = PP_ALIGN.LEFT
        p.line_spacing = spacing
        p.space_after = Pt(gap)
        pPr = p._p.get_or_add_pPr()
        pPr.set("marL", str(Inches(0.24)))
        pPr.set("indent", str(-Inches(0.24)))
        dot = p.add_run()
        dot.text = "\u2022  "
        dot.font.name = FONT
        dot.font.size = Pt(size)
        dot.font.bold = True
        dot.font.color.rgb = bullet_color
        if isinstance(item, tuple):
            lead, rest = item
            r1 = p.add_run()
            r1.text = lead
            r1.font.name = FONT
            r1.font.size = Pt(size)
            r1.font.bold = True
            r1.font.color.rgb = SLATE_900
            r2 = p.add_run()
            r2.text = rest
            r2.font.name = FONT
            r2.font.size = Pt(size)
            r2.font.color.rgb = color
        else:
            run = p.add_run()
            run.text = item
            run.font.name = FONT
            run.font.size = Pt(size)
            run.font.color.rgb = color
    return tb


def pill(slide, x, y, w, h, label, fill, color, size=11.5, bold=True, line=None):
    shape = rect(slide, x, y, w, h, fill, line=line, radius=0.5)
    tf = shape.text_frame
    tf.word_wrap = False
    tf.margin_left = Inches(0.05)
    tf.margin_right = Inches(0.05)
    tf.margin_top = 0
    tf.margin_bottom = 0
    tf.vertical_anchor = MSO_ANCHOR.MIDDLE
    p = tf.paragraphs[0]
    p.alignment = PP_ALIGN.CENTER
    run = p.add_run()
    run.text = label
    run.font.name = FONT
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.color.rgb = color
    return shape


def takeaway(slide, x, y, w, h, label, body, fill, color):
    """Small tinted callout used to close a card without adding noise."""
    rect(slide, x, y, w, h, fill, radius=0.1)
    text(slide, x + 0.16, y + 0.07, w - 0.32, 0.18, label.upper(), size=7.5,
         color=color, bold=True)
    text(slide, x + 0.16, y + 0.23, w - 0.32, h - 0.28, body, size=9.5,
         color=SLATE_700, spacing=1.02)


def arrow(slide, x, y, w=0.32, h=0.22, color=SLATE_300):
    shape = slide.shapes.add_shape(
        MSO_SHAPE.RIGHT_ARROW, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    shape.shadow.inherit = False
    return shape


def header(slide, eyebrow, title, subtitle=None):
    box(slide, 0.6, 0.42, 0.5, 0.06, ACCENT)
    text(slide, 0.6, 0.55, 9.5, 0.3, eyebrow.upper(), size=10.5,
         color=ACCENT, bold=True)
    text(slide, 0.6, 0.82, 12.1, 0.55, title, size=26, color=INK, bold=True,
         spacing=0.95)
    if subtitle:
        text(slide, 0.6, 1.32, 12.1, 0.35, subtitle, size=12.5, color=SLATE_500)


def footer(slide, number):
    box(slide, 0.6, 7.02, 12.13, 0.01, SLATE_200)
    text(slide, 0.6, 7.1, 7.0, 0.25,
         "Rodic RFI Workflow  \u00b7  Assignment 4  \u00b7  Variant A",
         size=9, color=SLATE_400)
    text(slide, 11.4, 7.1, 1.33, 0.25, f"{number} / {TOTAL}", size=9,
         color=SLATE_400, align=PP_ALIGN.RIGHT)


def notes(slide, value):
    slide.notes_slide.notes_text_frame.text = value


def shot(slide, name, x, y, w, caption=None, index=None):
    """Place a real screenshot with a hairline frame and a small caption."""
    pic = slide.shapes.add_picture(str(SHOTS / name), Inches(x), Inches(y),
                                   width=Inches(w))
    frame = slide.shapes.add_shape(
        MSO_SHAPE.RECTANGLE, pic.left, pic.top, pic.width, pic.height
    )
    frame.fill.background()
    frame.line.color.rgb = SLATE_200
    frame.line.width = Pt(0.75)
    frame.shadow.inherit = False

    caption_y = y + Emu(pic.height).inches + 0.13
    if index:
        text(slide, x, caption_y, 0.36, 0.22, index, size=9, color=ACCENT,
             bold=True)
    if caption:
        offset = 0.34 if index else 0
        text(slide, x + offset, caption_y, w - offset, 0.3, caption,
             size=9.5, color=SLATE_500)
    return pic


# =============================================================== slide 1 ====
s = slide()
box(s, 0, 0, 13.333, 7.5, INK)
# soft background shapes
for cx, cy, d in [(-1.6, 4.6, 4.8), (10.9, -1.8, 4.4)]:
    circle = s.shapes.add_shape(
        MSO_SHAPE.OVAL, Inches(cx), Inches(cy), Inches(d), Inches(d)
    )
    circle.fill.solid()
    circle.fill.fore_color.rgb = INK_2
    circle.line.fill.background()
    circle.shadow.inherit = False

box(s, 0.75, 0.9, 0.55, 0.07, ACCENT)
text(s, 0.75, 1.05, 7.0, 0.3, "FULL STACK CASE STUDY  \u00b7  ASSIGNMENT 4",
     size=11, color=ACCENT, bold=True)
text(s, 0.75, 1.5, 7.3, 1.9,
     "RFI Workflow with\nLayer-wise Progress\nMonitoring", size=40,
     color=WHITE, bold=True, spacing=0.92)
text(s, 0.75, 3.62, 7.1, 1.05,
     "Approved chainage is the only source of truth \u2014 enforced on the "
     "server, split into revisions, and visible on one dashboard.",
     size=15.5, color=SLATE_300, spacing=1.18)

chips = [("Variant A", 1.05), ("MERN + Docker", 1.55), ("Tested", 0.95)]
cx = 0.75
for label, width in chips:
    pill(s, cx, 4.95, width, 0.4, label, INK_3, WHITE, size=11, line=INK_3)
    cx += width + 0.18

text(s, 0.75, 6.05, 7.2, 0.3, "React 19  \u00b7  Node.js 22  \u00b7  MongoDB 9  \u00b7  Recharts  \u00b7  Jest",
     size=12, color=SLATE_400)
text(s, 0.75, 6.55, 7.4, 0.3,
     "Live demo  \u00b7  docker compose up  \u00b7  http://localhost:5173",
     size=11, color=SLATE_500)

# layer stack motif
layers = [
    ("BC", 3.55, ACCENT),
    ("DBM", 3.25, RGBColor(0xE9, 0x9A, 0x55)),
    ("WMM", 3.0, GREEN_DARK),
    ("GSB", 2.8, RGBColor(0x13, 0x8A, 0x7E)),
    ("SUB", 2.6, RGBColor(0x3A, 0x4B, 0x6B)),
    ("EMB", 2.4, RGBColor(0x2E, 0x3D, 0x5C)),
]
top = 1.95
for index, (name, width, color) in enumerate(layers):
    y = top + index * 0.66
    x = 12.55 - width
    rect(s, x, y, width, 0.5, color, radius=0.12)
    text(s, x - 0.95, y + 0.1, 0.8, 0.3, name, size=9.5, color=SLATE_400,
         align=PP_ALIGN.RIGHT)
text(s, 8.75, 6.0, 3.8, 0.3, "Bottom \u2192 top, 20 km per package",
     size=9.5, color=SLATE_500, align=PP_ALIGN.RIGHT)

notes(s, "Title. Introduce Assignment 4: an RFI workflow where approved "
         "chainage is the only source of progress. Mention Variant A curing "
         "time, the MERN stack, and that everything runs with one Docker "
         "command and seeded demo data.")

# =============================================================== slide 2 ====
s = slide()
header(s, "Problem", "Separate progress reports never match approvals",
       "The workflow rules are the product; the dashboard is a consequence of them.")
rect(s, 0.6, 1.85, 6.0, 4.25, WHITE, SLATE_200)
text(s, 0.9, 2.05, 5.4, 0.3, "WHAT GOES WRONG TODAY", size=10.5, color=RED, bold=True)
bullets(s, 0.9, 2.45, 5.4, 3.4, [
    "Progress is typed into separate reports, so it never matches approved RFIs.",
    "Layer order is easy to break along chainage, especially around gaps.",
    "Partial approvals and rejected stretches get lost in spreadsheets.",
    "Stuck stretches and slow inspections stay invisible until a review.",
    "Two engineers can overwrite each other's decision on the same RFI.",
], size=13, bullet_color=RED)

rect(s, 6.73, 1.85, 6.0, 4.25, SLATE_50, SLATE_200)
text(s, 7.03, 2.05, 5.4, 0.3, "WHAT THIS APP ENFORCES", size=10.5, color=GREEN_DARK, bold=True)
bullets(s, 7.03, 2.45, 5.4, 3.4, [
    ("Server-side state machine", " with role gates and actor timestamps."),
    ("Chainage layer rule", ": the lower layer must cover the whole range."),
    ("Partial approval", " splits the RFI; rejected stretches become Draft revisions."),
    ("Approvals-only progress", " drives the strip, monthly chart and days behind."),
    ("Concurrency + audit", ": stale writes return 409 and every change is recorded."),
], size=13, bullet_color=GREEN_DARK)

takeaway(s, 0.9, 5.42, 5.4, 0.52, "Net effect", "Three versions of the truth.", RED_BG, RED)
takeaway(s, 7.03, 5.42, 5.4, 0.52, "Net effect", "One derived truth.", GREEN_BG, GREEN_DARK)

rect(s, 0.6, 6.3, 12.13, 0.52, INK, radius=0.12)
text(s, 0.9, 6.41, 11.6, 0.3,
     "Core rule: if it is not approved, it does not count.",
     size=13, color=WHITE, bold=True)
footer(s, 2)
notes(s, "Frame the problem in the client's words: progress is reported "
         "separately and never reconciles. Then say the app fixes it at the "
         "source: the server refuses invalid work and progress is derived, "
         "not typed. End on the core rule.")

# =============================================================== slide 3 ====
s = slide()
header(s, "Architecture", "One origin, one API, one replica set",
       "Nginx serves the SPA and proxies /api, so the browser never needs CORS or a second host.")
boxes = [
    ("React 19 + Vite", "Tailwind \u00b7 Router \u00b7 Recharts", "Role-aware SPA", INK),
    ("Nginx", "Static build", "Proxies /api \u2192 backend", SLATE_600),
    ("Express 5", "JWT \u00b7 Zod \u00b7 services", "State machine + rules", GREEN_DARK),
    ("MongoDB 9", "Single-node replica set", "Transactions + indexes", ACCENT),
]
x = 0.6
for title, line1, line2, color in boxes:
    rect(s, x, 1.85, 2.75, 1.4, WHITE, SLATE_200)
    box(s, x, 1.85, 0.08, 1.4, color)
    text(s, x + 0.25, 2.02, 2.35, 0.3, title, size=14, color=INK, bold=True)
    text(s, x + 0.25, 2.4, 2.4, 0.3, line1, size=10.5, color=SLATE_500)
    text(s, x + 0.25, 2.75, 2.4, 0.3, line2, size=10.5, color=SLATE_600)
    x += 3.12
for ax in (3.42, 6.54, 9.66):
    arrow(s, ax, 2.44, 0.24, 0.22)

rect(s, 0.6, 3.62, 6.0, 3.0, WHITE, SLATE_200)
text(s, 0.9, 3.82, 5.4, 0.3, "WHY THIS STACK", size=10.5, color=ACCENT, bold=True)
bullets(s, 0.9, 4.2, 5.4, 2.3, [
    "MERN matches the brief and keeps one language across API and UI.",
    "MongoDB transactions need a replica set; Compose starts one and waits for primary.",
    "React Router and Recharts cover role pages and cumulative charts without extra services.",
    "Jest + Supertest test the rules at the API boundary.",
], size=11.5, gap=4)

rect(s, 6.73, 3.62, 6.0, 3.0, SLATE_50, SLATE_200)
text(s, 7.03, 3.82, 5.4, 0.3, "ONE-COMMAND START", size=10.5, color=GREEN_DARK, bold=True)
bullets(s, 7.03, 4.2, 5.4, 2.3, [
    "docker compose up builds the frontend, backend and MongoDB.",
    "Demo data seeds once: 5 users, 6 layers, 11 RFIs, 18 plans, 42 audit entries.",
    "Readiness gates the frontend on database and replica-set health.",
    "Reset is deliberate: ALLOW_DB_RESET=true.",
], size=12, gap=5, bullet_color=GREEN_DARK)

takeaway(s, 0.9, 5.65, 5.4, 0.55, "Trade-off",
         "One deployable, but the API and UI scale together.", ACCENT_SOFT, ACCENT)
takeaway(s, 7.03, 5.65, 5.4, 0.55, "Reset is opt-in",
         "Demo data is never lost by accident.", GREEN_BG, GREEN_DARK)
footer(s, 3)
notes(s, "Walk the four boxes left to right. Stress that transactions are the "
         "reason for the replica set and that the frontend waits for "
         "readiness. Mention the stack rationale: one language, no extra "
         "services, API-level tests.")

# =============================================================== slide 4 ====
s = slide()
header(s, "Data model", "Seven collections carry the whole workflow",
       "RFIs self-reference for revisions; layer state keeps numbering atomic; audit logs are append-only.")
cards = [
    ("User", "name, email, role", "assignedPackages[], isActive", None),
    ("Package", "code, name", "lengthM = 20,000, isActive", None),
    ("LayerConfiguration", "packageId, name, order 1\u20136", "curingHours \u00b7 unique(package, layer)", None),
    ("RFI", "number, rootRfiId, parentRfiId, revision", "package, layer, fromM/toM, status, version", "approvedRanges[] \u00b7 rejectedRanges[]"),
    ("RfiLayerState", "packageId, layerId", "nextSequence", "Atomic RFI numbering"),
    ("MonthlyPlan", "packageId, layerId, month", "plannedM", "unique(layer, month)"),
    ("AuditLog", "actor, action, entity", "oldValue, newValue, timestamp", "No update or delete route"),
]
positions = [
    (0.6, 1.85), (3.75, 1.85), (6.9, 1.85), (10.05, 1.85),
    (0.6, 3.98), (3.75, 3.98), (6.9, 3.98),
]
for (title, line1, line2, line3), (x, y) in zip(cards, positions):
    rect(s, x, y, 2.85, 1.95, WHITE, SLATE_200)
    text(s, x + 0.22, y + 0.16, 2.45, 0.3, title, size=13, color=INK, bold=True)
    text(s, x + 0.22, y + 0.55, 2.45, 0.55, line1, size=10, color=SLATE_500, spacing=1.05)
    text(s, x + 0.22, y + 1.02, 2.45, 0.55, line2, size=10, color=SLATE_600, spacing=1.05)
    if line3:
        text(s, x + 0.22, y + 1.5, 2.45, 0.35, line3, size=9, color=SLATE_400, spacing=1.0)

rect(s, 10.05, 3.98, 2.68, 1.95, INK, INK, radius=0.08)
text(s, 10.28, 4.16, 2.25, 0.3, "RELATIONSHIPS", size=10, color=ACCENT, bold=True)
text(s, 10.28, 4.5, 2.25, 1.3,
     "Package \u2192 6 layers\nPackage \u2192 RFIs, plans\nRFI \u2192 root + parent RFI\nPackage \u2192 users",
     size=10, color=SLATE_300, spacing=1.35)

rect(s, 0.6, 6.18, 12.13, 0.62, SLATE_50, SLATE_200)
text(s, 0.9, 6.32, 11.6, 0.35,
     "Every multi-document write \u2014 decision + revisions + audit, or plan upsert + audit \u2014 runs in one MongoDB transaction.",
     size=11.5, color=SLATE_600)
footer(s, 4)
notes(s, "Do not read every field. Point out the three design choices: RFIs "
         "self-reference for revisions, RfiLayerState gives atomic numbering, "
         "and AuditLog is append-only. Close on transactions covering the "
         "decision, revisions and audit together.")

# =============================================================== slide 5 ====
s = slide()
header(s, "Workflow", "The server owns every transition",
       "The UI can send anything; only the allowed move by the right role succeeds.")
states = ["Draft", "Submitted", "Scheduled", "Inspected"]
x = 0.6
for name in states:
    rect(s, x, 2.0, 2.05, 0.9, WHITE, SLATE_300, radius=0.14)
    text(s, x, 2.28, 2.05, 0.35, name, size=15, color=INK, bold=True, align=PP_ALIGN.CENTER)
    x += 2.45
for ax in (2.68, 5.13, 7.58):
    arrow(s, ax, 2.35, 0.24, 0.22)

outcomes = [("Approved", GREEN_BG, GREEN_DARK), ("Rejected", RED_BG, RED), ("Partly Approved", BLUE_BG, BLUE)]
for index, (name, fill, color) in enumerate(outcomes):
    pill(s, 10.2, 1.63 + index * 0.58, 2.53, 0.48, name, fill, color, size=11.5, line=color)
arrow(s, 9.95, 2.35, 0.2, 0.22)

rect(s, 0.6, 3.6, 6.0, 2.35, WHITE, SLATE_200)
text(s, 0.9, 3.8, 5.4, 0.3, "REVISION PATH", size=10.5, color=ACCENT, bold=True)
bullets(s, 0.9, 4.16, 5.4, 1.65, [
    "Rejected: contractor raises a revision of the same base number \u2014 PKG-1/GSB/0042/R1.",
    "Partly Approved: one Draft revision per contiguous rejected stretch.",
    "A revision keeps its own status, ranges and audit history.",
], size=12, gap=5)

rect(s, 6.73, 3.6, 6.0, 2.35, SLATE_50, SLATE_200)
text(s, 7.03, 3.8, 5.4, 0.3, "WHO CAN MOVE IT", size=10.5, color=GREEN_DARK, bold=True)
bullets(s, 7.03, 4.16, 5.4, 1.65, [
    ("Contractor", ": create, edit a Draft, submit, raise revisions."),
    ("Engineer", ": schedule, inspect, approve, reject, partial approve."),
    ("Everyone", ": every transition stores actor and timestamp."),
], size=12, gap=5, bullet_color=GREEN_DARK)

takeaway(s, 0.9, 5.38, 5.4, 0.48, "No silent edits",
         "A revision is a new record with its own history.", ACCENT_SOFT, ACCENT)
takeaway(s, 7.03, 5.38, 5.4, 0.48, "Role gate first",
         "No state change is applied before the check.", GREEN_BG, GREEN_DARK)

rect(s, 0.6, 6.15, 12.13, 0.62, AMBER_BG, RGBColor(0xFD, 0xE6, 0x8A))
text(s, 0.9, 6.29, 11.6, 0.35,
     "Invalid moves return a reason, not a silent no-op. Stale versions return HTTP 409.",
     size=11.5, color=RGBColor(0x92, 0x40, 0x0E))
footer(s, 5)
notes(s, "Trace one RFI through the four states. Then explain the two loops: "
         "rejection produces a revision, partial approval produces one "
         "revision per rejected stretch. Emphasise that roles and timestamps "
         "are enforced server-side.")

# =============================================================== slide 6 ====
s = slide()
header(s, "Layer rule", "The layer below must cover the whole range",
       "Approvals are checked per metre, not per RFI, so gaps are named exactly.")
rect(s, 0.6, 1.8, 6.05, 2.5, INK, INK, radius=0.08)
text(s, 0.9, 1.98, 5.4, 0.3, "PANEL SCENARIO", size=10.5, color=ACCENT, bold=True)
text(s, 0.9, 2.35, 5.5, 0.3, "GSB approved on 10+000\u201310+500 and 10+700\u201311+000.",
     size=12, color=WHITE)
text(s, 0.9, 2.72, 5.5, 0.3, "WMM RFI for 10+000\u201311+000 \u2192 HTTP 422",
     size=12, color=WHITE, bold=True)
text(s, 0.9, 3.12, 5.5, 0.3, "LAYER_DEPENDENCY_FAILED", size=12, color=RGBColor(0xFC, 0xA5, 0xA5), bold=True)
text(s, 0.9, 3.48, 5.5, 0.3, "Missing: 10+500 to 10+700", size=12, color=SLATE_300)

text(s, 0.6, 4.5, 6.05, 0.3, "STRIP PREVIEW \u00b7 GSB", size=10, color=SLATE_400, bold=True)
strip_y = 4.9
segments = [
    (0.0, 2.7, GREEN, "10+000\u201310+500"),
    (2.7, 1.08, RED, "10+500\u201310+700"),
    (3.78, 1.62, GREEN, "10+700\u201311+000"),
]
for offset, width, color, label in segments:
    box(s, 0.6 + offset, strip_y, width, 0.55, color)
    text(s, 0.6 + offset, strip_y + 0.62, width, 0.25, label, size=8.5,
         color=SLATE_500, align=PP_ALIGN.CENTER)
text(s, 0.6, 5.85, 6.05, 0.3,
     "Green = approved \u00b7 red = the gap that blocks WMM",
     size=9.5, color=SLATE_400)

rect(s, 6.9, 1.8, 5.83, 4.4, WHITE, SLATE_200)
text(s, 7.2, 2.0, 5.2, 0.3, "RULES ENFORCED", size=10.5, color=ACCENT, bold=True)
bullets(s, 7.2, 2.4, 5.2, 3.6, [
    "The lower layer must be approved over every metre requested.",
    "Adjacent approvals count as continuous; a real gap is named.",
    "Open and approved RFIs for the same layer may not overlap.",
    "Ranges are merged, so progress never counts a stretch twice.",
    "Submission is serialized, so two creates cannot both claim a range.",
], size=12.5, gap=8)

takeaway(s, 7.2, 5.22, 5.2, 0.62, "Panel result",
         "WMM cannot start until the 200 m gap is approved.",
         AMBER_BG, RGBColor(0x92, 0x40, 0x0E))
footer(s, 6)
notes(s, "This is the panel's first scenario. Say the numbers out loud: GSB "
         "covers two stretches, WMM asks for the whole kilometre, and the "
         "server names 10+500 to 10+700. Then note adjacency and overlap "
         "rules.")

# =============================================================== slide 7 ====
s = slide()
header(s, "Variant A", "Curing time is configurable and checked per stretch",
       "The next layer waits for the lower layer's configured curing hours after each approval.")
rect(s, 0.6, 1.8, 6.05, 1.5, INK, INK, radius=0.08)
text(s, 0.9, 1.98, 5.4, 0.3, "ELIGIBILITY", size=10.5, color=ACCENT, bold=True)
text(s, 0.9, 2.38, 5.5, 0.4, "approvedAt + curingHours  \u2264  now",
     size=20, color=WHITE, bold=True)
text(s, 0.9, 2.86, 5.5, 0.3, "Evaluated per approved stretch, using the lower layer's configuration.",
     size=9.5, color=SLATE_400)

text(s, 0.6, 3.5, 6.05, 0.3, "CONFIGURED CURING HOURS", size=10, color=SLATE_400, bold=True)
pills = [
    ("Embankment", "0 h"), ("Subgrade", "0 h"), ("GSB", "24 h"),
    ("WMM", "0 h"), ("DBM", "72 h"), ("BC", "0 h"),
]
for index, (name, hours) in enumerate(pills):
    row, col = divmod(index, 3)
    px = 0.6 + col * 2.05
    py = 3.85 + row * 0.62
    fill = ACCENT_SOFT if hours != "0 h" else WHITE
    line = ACCENT if hours != "0 h" else SLATE_200
    rect(s, px, py, 1.9, 0.5, fill, line)
    text(s, px + 0.12, py + 0.14, 1.0, 0.25, name, size=9.5, color=SLATE_600)
    text(s, px + 1.0, py + 0.12, 0.8, 0.25, hours, size=11, color=INK, bold=True,
         align=PP_ALIGN.RIGHT)

rect(s, 0.6, 5.35, 6.05, 1.05, GREEN_BG, RGBColor(0xA7, 0xF3, 0xD0))
text(s, 0.85, 5.5, 5.6, 0.8,
     "GSB approved 1 h ago with 24 h curing \u2192 WMM blocked.\n"
     "After 25 h the same request is accepted.",
     size=10.5, color=RGBColor(0x06, 0x5F, 0x46), spacing=1.3)

rect(s, 6.9, 1.8, 5.83, 4.6, WHITE, SLATE_200)
text(s, 7.2, 2.0, 5.2, 0.3, "BEHAVIOUR", size=10.5, color=ACCENT, bold=True)
bullets(s, 7.2, 2.4, 5.2, 3.8, [
    ("Config table", ": hours live on LayerConfiguration; Admin edits are audited."),
    ("Immediate effect", ": a change applies to existing approvals too."),
    ("Re-checked", " on create, Draft update and submit \u2014 not only at creation."),
    ("Failure order", ": missing approval first, curing second."),
    ("Error details", ": lowerLayer, curingHours, missingRanges."),
], size=12.5, gap=8)

takeaway(s, 7.2, 5.35, 5.2, 0.75, "Example",
         "GSB approved 10:00 with 24 h curing → WMM eligible 10:00 the next day.",
         ACCENT_SOFT, ACCENT)
footer(s, 7)
notes(s, "Explain the formula and that it is per stretch, not per RFI. Point "
         "at GSB 24 h and DBM 72 h. Say a configuration change applies "
         "immediately, and that the check runs again on update and submit so "
         "a Draft cannot bypass curing.")

# =============================================================== slide 8 ====
s = slide()
header(s, "Partial approval", "Approve what passed, revise what failed",
       "The engineer can accept part of the range; the rest becomes a correction task.")
text(s, 0.6, 1.85, 6.0, 0.3, "REQUEST 12+000 \u2013 12+500  \u00b7  500 m", size=10, color=SLATE_400, bold=True)
box(s, 0.6, 2.2, 5.4, 0.55, SLATE_300)
text(s, 0.75, 2.33, 5.1, 0.3, "Submitted RFI", size=10.5, color=SLATE_700, bold=True)

text(s, 0.6, 3.1, 6.0, 0.3, "APPROVED 12+000 \u2013 12+300  \u00b7  300 m", size=10, color=GREEN_DARK, bold=True)
box(s, 0.6, 3.45, 3.24, 0.55, GREEN)
text(s, 0.75, 3.58, 3.0, 0.3, "Counts as progress", size=10.5, color=WHITE, bold=True)

text(s, 3.95, 3.1, 2.2, 0.3, "REJECTED  \u00b7  200 m", size=10, color=RED, bold=True)
box(s, 3.84, 3.45, 2.16, 0.55, RED)
text(s, 3.95, 3.58, 2.0, 0.3, "Needs revision", size=10.5, color=WHITE, bold=True)

for lx, label in [(0.6, "12+000"), (3.84, "12+300"), (6.0, "12+500")]:
    text(s, lx, 4.12, 0.9, 0.25, label, size=8.5, color=SLATE_400)

rect(s, 0.6, 4.65, 5.4, 1.55, WHITE, SLATE_200)
text(s, 0.85, 4.8, 5.0, 0.3, "AUTOMATIC REVISION", size=10, color=ACCENT, bold=True)
text(s, 0.85, 5.15, 4.95, 0.9,
     "PKG-1/GSB/0042/R1  \u00b7  Draft\n12+300 \u2013 12+500  \u00b7  same base number",
     size=11, color=SLATE_700, spacing=1.35)
text(s, 0.85, 5.86, 4.95, 0.25,
     "Original RFI stays Partly Approved; the revision is separate.",
     size=9, color=SLATE_500)

rect(s, 6.9, 1.8, 5.83, 3.3, WHITE, SLATE_200)
text(s, 7.2, 2.0, 5.2, 0.3, "ONE TRANSACTION WRITES", size=10.5, color=ACCENT, bold=True)
bullets(s, 7.2, 2.4, 5.2, 2.5, [
    "The RFI becomes Partly Approved with approvedRanges.",
    "Rejected stretches are stored for the strip.",
    "One Draft revision per contiguous rejected stretch.",
    "Decision, revisions and audit commit together \u2014 or not at all.",
    "Stale expectedVersion returns 409; no partial write.",
], size=12, gap=6)

rect(s, 6.9, 5.25, 5.83, 1.2, BLUE_BG, RGBColor(0xBF, 0xDB, 0xFE))
text(s, 7.15, 5.39, 5.35, 0.9,
     "Progress rises by 300 m only. The rejected 200 m waits for a corrected revision.\n"
     "Nothing is written unless the whole decision succeeds.",
     size=10.5, color=RGBColor(0x1E, 0x3A, 0x8A), bold=True, spacing=1.2)
footer(s, 8)
notes(s, "Use the 500 m example: approve 300, reject 200. The rejected piece "
         "is not lost: it becomes a Draft revision with the same base number. "
         "The transaction point matters: decision, revisions and audit either "
         "all land or none do.")

# =============================================================== slide 9 ====
s = slide()
header(s, "Progress", "Approved chainage drives every number",
       "The strip, the chart, days behind and stuck work all read the same approved ranges.")
rect(s, 0.6, 1.8, 6.05, 4.6, WHITE, SLATE_200)
text(s, 0.9, 2.0, 5.4, 0.3, "HOW PROGRESS IS COMPUTED", size=10.5, color=ACCENT, bold=True)
bullets(s, 0.9, 2.4, 5.45, 3.8, [
    "Only Approved and Partly Approved ranges count.",
    "Rejected, Draft, Submitted, Scheduled and Inspected are excluded.",
    "Overlaps are merged, so a stretch is never counted twice.",
    "Monthly actual uses approvedAt; cumulative actual is as at month end.",
    "Days behind starts at the earliest missed target; zero if met or in the future.",
], size=12.5, gap=8)

takeaway(s, 0.9, 5.32, 5.45, 0.82, "Worked example",
         "20 km package · 12.4 km approved → 62% complete; 7.6 km still open.",
         ACCENT_SOFT, ACCENT)

rect(s, 6.9, 1.8, 5.83, 2.2, WHITE, SLATE_200)
text(s, 7.2, 1.98, 5.2, 0.3, "CHAINAGE STRIP", size=10.5, color=ACCENT, bold=True)
bullets(s, 7.2, 2.34, 5.2, 1.5, [
    "20 km per layer, four statuses, precedence approved > inspecting > rejected > not started.",
    "Click a stretch to list its RFIs; Drafts show as not started but stay clickable.",
], size=11, gap=5)

rect(s, 6.9, 4.15, 5.83, 2.25, WHITE, SLATE_200)
text(s, 7.2, 4.33, 5.2, 0.3, "STUCK & DELAYED", size=10.5, color=ACCENT, bold=True)
bullets(s, 7.2, 4.69, 5.2, 1.55, [
    "Stuck: lower layer approved over 30 days ago with no next-layer coverage.",
    "Delayed: Submitted RFI waiting more than 48 hours.",
    "Both are surfaced on the dashboard and a dedicated page.",
    "Both are package-scoped and role-aware.",
], size=11, gap=5)
footer(s, 9)
notes(s, "Tie everything back to the core rule. Explain the strip precedence "
         "and the click-through. Then define stuck and delayed exactly: 30 "
         "days with no next-layer coverage, and 48 hours waiting for "
         "inspection.")

# =============================================================== slide 10 ===
s = slide()
header(s, "Application screens", "Sign-in and the progress dashboard",
       "Demo role accounts open the app; every number on the dashboard comes from approved chainage.")
shot(s, "01-login.png", 0.6, 1.78, 5.9, "Role-based demo sign-in", "01")
shot(s, "02-dashboard.png", 6.83, 1.78, 5.9,
     "Approved length, days behind and stuck stretches", "02")
rect(s, 0.6, 6.15, 12.13, 0.55, INK, radius=0.12)
text(s, 0.9, 6.27, 11.6, 0.3,
     "The dashboard is a consequence of the workflow rules, not a separate report.",
     size=12.5, color=WHITE, bold=True)
footer(s, 10)
notes(s, "Open the app as a demo user. Point at the KPI row and say each value "
         "is derived from approved ranges. Mention the 3D model and the "
         "planned-versus-actual chart.")

# =============================================================== slide 11 ===
s = slide()
header(s, "Application screens", "RFI register and revision history",
       "One filtered table for the queue; one detail page for decisions, timestamps and revisions.")
shot(s, "03-rfi-register.png", 0.6, 1.78, 5.9,
     "Filterable register with status, layer and chainage", "01")
shot(s, "04-rfi-detail.png", 6.83, 1.78, 5.9,
     "Detail view with actions and PKG-1/GSB/0003/R1", "02")
rect(s, 0.6, 6.15, 12.13, 0.55, INK, radius=0.12)
text(s, 0.9, 6.27, 11.6, 0.3,
     "A rejected stretch is never edited in place \u2014 it becomes a draft revision.",
     size=12.5, color=WHITE, bold=True)
footer(s, 11)
notes(s, "Show the register filters, then open one RFI and walk the timeline. "
         "Point at the revision link with the same base number.")

# =============================================================== slide 12 ===
s = slide()
header(s, "Application screens", "The chainage strip",
       "Approved, under inspection, rejected and not started \u2014 per layer, over the full package.")
shot(s, "05-chainage-strip.png", 0.6, 1.75, 8.0,
     "Exploded 3D layers with a clickable 2D strip below")
text(s, 8.9, 1.85, 3.7, 0.3, "READING THE STRIP", size=10.5, color=ACCENT, bold=True)
bullets(s, 8.9, 2.25, 3.7, 2.2, [
    "Green counts as progress; amber is under inspection.",
    "Red is rejected or partly approved and needs a revision.",
    "Grey has no approved RFI yet, including drafts.",
], size=10.5, gap=6)
takeaway(s, 8.9, 4.35, 3.7, 0.8, "Precedence",
         "Approved > inspecting > rejected > not started.",
         ACCENT_SOFT, ACCENT)
takeaway(s, 8.9, 5.3, 3.7, 0.8, "Click-through",
         "Select a stretch to list the RFIs behind it.",
         GREEN_BG, GREEN_DARK)
footer(s, 12)
notes(s, "Rotate the 3D model once, then use the 2D strip. Explain the "
         "status precedence and that clicking a stretch lists its RFIs.")

# =============================================================== slide 13 ===
s = slide()
header(s, "Application screens", "Monthly plan and audit trail",
       "Planned metres are the target; audit entries are the record of who changed what.")
shot(s, "06-monthly-plan.png", 0.6, 1.78, 5.9,
     "Planned metres per layer and month, editable by the PM", "01")
shot(s, "07-audit-log.png", 6.83, 1.78, 5.9,
     "Append-only audit log for every workflow decision", "02")
rect(s, 0.6, 6.15, 12.13, 0.55, INK, radius=0.12)
text(s, 0.9, 6.27, 11.6, 0.3,
     "Plan edits and RFI decisions both write an audit entry in the same transaction.",
     size=12.5, color=WHITE, bold=True)
footer(s, 13)
notes(s, "Show the monthly grid and how days behind is derived from it. Then "
         "open the audit log and point at the actor and timestamp.")

# =============================================================== slide 14 ===
s = slide()
header(s, "Robustness", "Concurrency, audit and access control",
       "The rules hold under simultaneous users, and every change leaves a trail.")
cards = [
    ("CONCURRENCY", GREEN_DARK, [
        "expectedVersion on every decision; stale writes return 409.",
        "Serialized submission and unique numbering.",
        "Test: two simultaneous approvals \u2192 one 200, one 409.",
    ], "No lost updates.", GREEN_BG),
    ("AUDIT TRAIL", ACCENT, [
        "Who, what, old value, new value and when.",
        "Append-only: no update or delete endpoint.",
        "RFI timeline plus an Admin-wide log.",
    ], "Nothing is overwritten.", ACCENT_SOFT),
    ("SECURITY", BLUE, [
        "bcrypt (12 rounds), JWT, login rate limiting.",
        "RBAC and package scoping on every read and write.",
        "Zod at every boundary; centralized error envelope; Helmet.",
    ], "Least privilege, every request.", BLUE_BG),
]
x = 0.6
for title, color, items, guarantee, bg in cards:
    rect(s, x, 1.85, 3.9, 3.75, WHITE, SLATE_200)
    box(s, x, 1.85, 3.9, 0.08, color)
    text(s, x + 0.28, 2.08, 3.35, 0.3, title, size=10.5, color=color, bold=True)
    bullets(s, x + 0.28, 2.5, 3.35, 2.2, items, size=12, gap=12, bullet_color=color)
    takeaway(s, x + 0.28, 4.78, 3.34, 0.56, "Guarantee", guarantee, bg, color)
    x += 4.12

rect(s, 0.6, 5.9, 12.13, 0.55, INK, radius=0.12)
text(s, 0.9, 6.02, 11.6, 0.35,
     "Defence in depth: the client cannot bypass a rule that lives on the server.",
     size=13, color=WHITE, bold=True)
footer(s, 14)
notes(s, "Three independent guarantees. Concurrency: the second engineer "
         "sees 409, not a silent overwrite. Audit: append-only and visible in "
         "the UI. Security: hashing, rate limit, RBAC, package scoping and "
         "Zod validation at every boundary.")

# =============================================================== slide 11 ===
s = slide()
header(s, "Verification", "The tricky rules are covered by tests",
       "Unit tests for pure logic, integration tests for API and database behaviour.")
stats = [("112", "unit tests"), ("60", "integration tests"), ("9", "integration suites"), ("0", "failures")]
x = 0.6
for value, label in stats:
    rect(s, x, 1.8, 2.8, 1.15, SLATE_50, SLATE_200)
    text(s, x + 0.25, 1.95, 1.4, 0.5, value, size=26, color=INK, bold=True)
    text(s, x + 0.25, 2.48, 2.3, 0.3, label, size=10.5, color=SLATE_500)
    x += 3.1

rect(s, 0.6, 3.2, 6.0, 3.05, WHITE, SLATE_200)
text(s, 0.9, 3.4, 5.4, 0.3, "PANEL SCENARIO, AUTOMATED", size=10.5, color=ACCENT, bold=True)
bullets(s, 0.9, 3.8, 5.4, 2.3, [
    "GSB gap refusal names 10+500 to 10+700.",
    "300 m partial approval yields 0.3 km progress.",
    "Simultaneous approvals produce one success and one 409.",
    "Curing before/after expiry, mixed eligibility and config changes.",
    "30-day and 48-hour boundaries, including the edges.",
], size=12, gap=5)

takeaway(s, 0.9, 5.5, 5.4, 0.55, "Test focus",
         "Exact error codes and named missing ranges.", ACCENT_SOFT, ACCENT)

rect(s, 6.73, 3.2, 6.0, 3.05, SLATE_50, SLATE_200)
text(s, 7.03, 3.4, 5.4, 0.3, "VERIFIED END TO END", size=10.5, color=GREEN_DARK, bold=True)
bullets(s, 7.03, 3.8, 5.4, 2.3, [
    "Docker test profile rebuilt, then run against rodic_test.",
    "Browser smoke tests for Contractor, Engineer, PM and Admin.",
    "No console errors; mobile layout checked.",
    "Seed: 5 users, 6 layers, 11 RFIs, 18 plans, 42 audit entries.",
    "Readiness confirms database and replica set.",
], size=12, gap=5, bullet_color=GREEN_DARK)

takeaway(s, 7.03, 5.5, 5.4, 0.55, "Regression net",
         "The suite protects the rules the panel will probe.", GREEN_BG, GREEN_DARK)
footer(s, 15)
notes(s, "Lead with the numbers, then map tests to the panel scenario. "
         "Mention the Docker test image must be rebuilt after test changes. "
         "Close with browser verification across the four roles.")

# =============================================================== slide 12 ===
s = slide()
header(s, "Wrap-up", "What is done, what is deliberately not",
       "Core requirements and Variant A are complete; the optional stretch is out of scope.")
rect(s, 0.6, 1.8, 6.0, 4.2, WHITE, SLATE_200)
text(s, 0.9, 2.0, 5.4, 0.3, "KNOWN LIMITS", size=10.5, color=RED, bold=True)
bullets(s, 0.9, 2.4, 5.4, 3.4, [
    "Optional stretch not built: as-on progress, weekly PDF, strip PNG.",
    "No frontend end-to-end suite yet; UI is browser-verified.",
    "Single ~785 kB bundle; code-splitting is a next step.",
    "Seed dates are fixed to Jan 2026, so the demo shows large days-behind.",
], size=12.5, gap=9, bullet_color=RED)

rect(s, 6.73, 1.8, 6.0, 4.2, SLATE_50, SLATE_200)
text(s, 7.03, 2.0, 5.4, 0.3, "NEXT STEPS", size=10.5, color=GREEN_DARK, bold=True)
bullets(s, 7.03, 2.4, 5.4, 3.4, [
    "Code-split the SPA and lazy-load role pages.",
    "Playwright flows for the four roles.",
    "Notifications for stuck stretches and delayed inspections.",
    "Portfolio analytics across packages.",
], size=12.5, gap=9, bullet_color=GREEN_DARK)

takeaway(s, 0.9, 5.32, 5.4, 0.55, "Impact",
         "The graded core is unaffected.", RED_BG, RED)
takeaway(s, 7.03, 5.32, 5.4, 0.55, "First step",
         "Code-split, then add Playwright flows.", GREEN_BG, GREEN_DARK)

rect(s, 0.6, 6.2, 12.13, 0.62, INK, INK, radius=0.12)
text(s, 0.9, 6.33, 7.4, 0.35, "Thank you \u2014 questions?", size=14, color=WHITE, bold=True)
text(s, 7.6, 6.36, 4.9, 0.3, "Demo: localhost:5173  \u00b7  RodicDemo@123",
     size=10.5, color=SLATE_400, align=PP_ALIGN.RIGHT)
footer(s, 16)
notes(s, "Be explicit about scope: core rules and Variant A are complete; "
         "the optional stretch is not built. Offer the next steps. Then "
         "close with the demo URL and password for questions.")

prs.save(OUT)
print(f"Saved {OUT} with {len(prs.slides)} slides.")
