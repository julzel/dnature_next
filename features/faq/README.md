# Preguntas frecuentes

## Interactive guide

The [Spanish review and full index](organizacion.md) groups the current FAQ by
customer task. [The ordered map](data/customer-guide.json) references existing
question IDs. Each task opens its `answer_id` directly. Optional `details` belong
to that task, while `related` and `paths` reuse answers from elsewhere. Only
identical answers with matching sources and links may use `duplicate_of`.

`findGuideAnswer` in [the guide lookup](lib/customer-guide.ts) resolves a known
question, label or alternate phrase. An unknown phrase returns `undefined`.
The [interactive guide](../guide-map/search.ts) uses that match first, then
ranks partial queries using titles, alternate phrases and answer text.
The public FAQ retains its independent search and topic filters. Run
`node --import tsx --test features/faq/tests/server/customer-guide.test.ts`
to check coverage, destinations and phrase collisions after edits.

## Public FAQ

The public FAQ contains 70 questions in seven topics. The December 2026
review of `Preguntas frecuentes.pdf` revised 56 existing entries and added
five. Entries marked `faq_pdf_revision` reflect this review. A null
`source_question_id` identifies a new question absent from the development
archive. Earlier answer hashes below describe the historical review.

The PDF leaves the age and weight question blank. Its answer draws on the
existing puppy guidance and linked CDC and WSAVA sources. The transition
example retains the proportions and omits overlapping day ranges. The PDF
both allows one refreeze and discourages refreezing, so the public answer
keeps the guide's recommendation to avoid it. The feline fasting answer
links to Cornell and encourages prompt veterinary advice.

`data/development-faq.json` preserves the seven categories and 65 questions,
including original answer blocks and links, from the remote `development`
branch. Its tracked commit and Git blob are recorded in the JSON; the blob was
verified against GitHub's current branch content. The local `development` branch
is older and contains the same eleven questions as `canary`. The earlier
`data/canary-faq.json` extraction remains available for comparison. Both files
are historical source material and are not rendered as public copy.

`data/faq.json` is the public, categorized FAQ. Each item records its source
question ID and whether its wording was adapted. The source includes product
claims, storage periods and operational details that require confirmation from
current product labels, veterinary guidance, or business operations. The public
copy avoids unverified claims, points individual nutrition decisions to a
veterinarian, and cites relevant sources for raw-food handling and nutrition.
Update the public JSON after verifying new information; retain the source
extractions for traceability.

The welcome guide review is recorded in
[`DNAture_Welcome_Reference.json`](../../docs/nutrition/DNAture_Welcome_Reference.json).
It contains the source fingerprint, section index, scoped claims with physical
PDF page citations, review flags, all 96 pages of extracted source text, and an
audit of all 65 FAQ questions. The review updates 28 answers and leaves 37
unchanged. `document_supported_revision` identifies the revised answers; the
reference maps each one to its evidence and records its answer hash.

Use the normalized claims and their scope when editing. Raw source text is
archival material, not approved advice: conflicting schedules, dosage tables,
therapeutic claims and product-specific restrictions must not be generalized.
Existing safety qualifications and external source links remain in place. The
reference stays in `docs/` and is not imported by the page or its search index.

The transition answer links to `/preguntas-frecuentes/transicion-alimentaria`.
Its server-rendered guide presents four gradual steps, species-specific native
disclosures, and signs that call for veterinary help. It uses the shared page
hero, metadata, breadcrumbs and support section. The guide is listed in the
public sitemap registry and footer; `public_guides` in the welcome reference
maps each section to document claims and retained FAQ qualifications. No fixed
schedule or dosage is derived from the source's disputed protocols.

The page is statically rendered with all questions in HTML. Search and topic
filters operate on the public JSON in the browser; the topic index and native
disclosures remain usable without JavaScript. Questions can be edited or added
by updating the public JSON and assigning each item to a topic. Add source links
where appropriate. The page uses ordinary metadata and breadcrumbs; it does not
rely on FAQ rich results.

## Help-center experience (2026-11-17)

The shared interior hero retains its height, heading and breadcrumb alignment;
its decorative dog-and-cat artwork reuses an approved engraving. Four editorial
shortcuts lead directly to existing answers (they are not popularity claims).
A pictographic topic index is sticky on desktop; on mobile it becomes a sticky,
native disclosure that closes after a selection. There are no content cards.

Live search covers questions, answers, lists, search terms and topic descriptions.
It ignores accents and case, accepts multiple terms, and recognizes common query
forms such as “envíos” and “porciones”. Typing searches all topics, so a previous
filter cannot silently hide an answer. Discovery shortcuts give way to results
while searching. Empty results have both a reset and a WhatsApp contact path.

Topic and question anchors restore the appropriate topic on arrival and with
Back/Forward. A question link also opens its answer and moves keyboard focus to
its summary. Each answer can copy a bookmarkable link; when clipboard access is
blocked (including some HTTP/local browsers), a labeled, selectable URL is shown.
Native disclosures allow more than one answer to remain open, animate when
supported, and respect reduced motion. All answers and source links remain in
the server-rendered HTML and readable without JavaScript. Search and clipboard
controls are hidden in that fallback. Public nutritional and business answers
remain in `data/faq.json`; this redesign does not introduce new health claims.
