# Changelog

## Unreleased

Width-adaptive diagrams (wardley, timeline, xychart, kanban, treemap) now keep their card frame in paged reading: staged containers are detached from Obsidian's resize observer before enhancement so they are no longer redrawn and stripped mid-pagination.

Large Markdown tables open faster in Reading view and Live Preview: row-height selector generation is now linear instead of quadratic, skipped when no custom row heights are stored, and plain table cells no longer schedule redundant post-process timers.

## 1.0.26

Paged reading no longer stops after the first page in notes with kanban, treemap, wardley, event modeling or timeline diagrams: Obsidian 1.13 draws these a second time after the plugin wraps them, and paging waited for the first drawing forever. A diagram that keeps being redrawn appears on its page without the card frame.

The plugin's description in the community list no longer calls it a companion to the Ignorance theme: it works with any theme.

## 1.0.25

Palette and light / dark menu is also a ribbon icon and command on desktop, so it stays reachable when the vault-profile buttons are not shown.
Column cards for quotes and lists cycle through six palette hues with tinted surfaces, hue-matched borders and a soft lift on hover; tab bars tint each tab by content type (table, code, image, quote).
Knowledge base home: tiles, bars and product cards cycle through palette hues with tinted surfaces and a gradient fill; warning tiles keep their own colour.
A single "Knowledge base" ribbon icon opens a menu of every knowledge view; choosing one that is off turns it on and opens it. Fold, back-to-origin and row-group buttons are tinted by block type.
Knowledge base home: a soft gradient surface, rounded translucent panels, icons on the header, tiles, section titles and area bars, tinted project card headers and date pills, with roomier spacing throughout all knowledge views.
Knowledge base: one "Knowledge base" ribbon icon and one command; the views switch from a segmented control in the header (a view that is off turns on when opened). Recent notes show their folder. Panels are flat, one surface per level, with a cat in the header and in empty lists; the heatmap cells are rounded.
Knowledge base filter chips stay readable on hover and when selected (tinted fill, accent text); the map links take their node colour, nodes get a soft halo, and the timeline has pill legends and dashed grid lines.
Knowledge base charts are measured on the panel content box, so the heatmap, timeline and map are no longer clipped at the edge or bottom. All pill controls share one size and set of states, and the clip title in the inbox is a plain link.
Note check: empty notes can be deleted one by one (trash icon) or all at once after a confirmation; each note is re-read first and only a note with nothing but properties is removed, using your deletion preference.
Chart zoom steps are smaller everywhere: a mouse wheel notch is 3% (diagrams, chart blocks, the content viewer, and the knowledge map and timeline), so one scroll no longer throws the view away.
Knowledge map: click a node to focus on it and what is within 1, 2 or 3 links; click empty space or the focus chip to see everything again. Choose a force or circular layout, and reset the zoom with one button.
Quotes are a rounded card with a soft quote mark, in Reading view, Live Preview, the reader and slides; no component draws a side rail any more.
"Collapse long content" (was "Collapse long code blocks") also folds quotes over 600 characters or 8 paragraphs and tables over 15 rows. The toggle is a small round chevron that turns over when open. Paged reading now folds too (opening a block lays the pages out again), and shows the note cover and the closing mark.
After jumping within a note (heading, block or footnote link), a round button in the corner takes you back to where you were.
Tall tables in Reading view scroll inside a frame, so the header stays in view.
Links to PDF, Word, Excel, PowerPoint and archive files carry a small file glyph tinted by type.
The Ignorance cats appear on the empty tab, the note cover and at the end of a note (setting "Cat illustrations", on by default).
Images: `#icon` sizes a picture to the text line (`#icon0` keeps its own size, `#icon2x` doubles it), `#logo` floats a small mark beside the text (`#logo#left`, `#logo#right`), and `#200w` sets the width in pixels.
PDF export writes the file directly with A4 pages, without the print dialog, and falls back to the dialog when that is not possible. After any export a notice shows the file name with buttons to open it or show it in its folder.
PDF, Word and image-PDF exports start with the note cover when the note asks for one (`ib-cover`).
Command "Read block by block": in Reading view, J / K step through headings, paragraphs, list items, code blocks and tables (Ctrl or Command moves 5, Shift moves 10), the current block sits on a soft tint and stays near the middle of the screen, Esc ends it.
Full view in Reading view (desktop): a round button appears at the corner of a picture, diagram, table or code block under the pointer; it opens the content in a window with wheel zoom, drag to pan, double-click to toggle 2x, arrow keys to the previous / next item, `0` to fit and Esc to close.
Page break: a paragraph holding only `---page` starts a new page in paged reading, PDF and image exports, becomes a real page break in Word, and shows as a dashed divider in Reading view.
Click inline code in Reading view to copy it; the code flashes green to confirm. Selecting text, links and code blocks are left alone, and it follows the code enhancement switch (settings, or `ib-no-code` per note).
Quote columns: one to four `---` rules right before a quote lay its paragraphs out in two to five equal-height cards (a bold first line is that card's heading); one column on phones.
Tab groups: a line holding only `_^tab^_` turns the tables, pictures, code blocks and quotes right after it into tabs (two or more), shown one at a time in Reading view, with an icon and a short title per tab (a `*==title==*` line right before a block names its tab). Paged reading and exports show every member, one after another.
The fold button of table row groups is a chevron icon that turns when folded, instead of a text arrow.
Read-only HTML preview runs the page's own scripts by default (inline scripts only, in an isolated frame with no access to the app, forms, popups or network); a square icon in the tab header stops them, a play icon starts them again.
HTML export re-encodes embedded PNG, JPEG and BMP pictures to WebP when that makes them smaller, so single-file exports are lighter.
Knowledge-base views (Settings → Knowledge base, each off by default): one shared index built from Obsidian's metadata (never the note text), updated as notes change; the inbox, work, personal, knowledge, archive and excluded folders are settings.
- Knowledge home (command "Open knowledge home", ribbon icon, optional on startup): note counts by area, new and edited this week, unprocessed clippings with the old ones highlighted, open tasks with those due today and overdue (Tasks' 📅 dates), the three latest notes of each product line, the last ten edits and a 12-week activity grid. Every number opens its list; what needs attention follows thresholds in settings (inbox older than 30 days, any overdue task, a product line idle 14 days).
- Inbox digest (command "Start inbox digest", or the inbox number on the home view): clippings one card at a time, oldest first, with source, date, summary and up to three suggested topics (shared keywords with the topic's name, tags and titles, plus links to and from its notes). File under a topic (moved into it, with `- [[note]] — takeaway` added to the clippings section of the topic page), link to a project page, archive to the clippings archive folder, or snooze for 7 days; keys 1–3, A, S, ← →, and Ctrl/Cmd+Z or the undo button restores the file and the page.
- Activity heatmap (command "Open activity heatmap"): a year of notes created and edited per day, each note counted once a day (file sync touches edit times), colour levels by quartile so a sync burst does not wash out the rest; click a day for its notes. A ```ig-heatmap block (`range: 6m`, `folder: <path>`, `metric: created|modified`) embeds it in any note and exports as a static picture.
- Knowledge map (command "Open knowledge map"): an ECharts force graph of the knowledge folder's topics (large), their notes (small) and the work or personal projects they link to (squares), coloured by area; links inside a topic are left out. Hover highlights neighbours, a click on a topic shows its distilled paragraph and notes, a double click opens the note; filter by area or search. Graphs over 1000 nodes are filled in over several frames.
- Project timeline (command "Open project timeline"): dated work notes on one lane per product line, coloured by the subfolder they sit in (requirements, design and interfaces, progress and meetings…), with zoom and filters by product line and year; click to open. Dates come from `date` / `created`, then a YYYY-MM-DD or YYYYMMDD in the file name, then a 4-digit MMDD with the year most dated notes in the same folder carry (else the file's creation year). Notes without a date are counted apart and listed on click.
- Note health (command "Open note health"): broken links (archive left out), clippings without `source` / `url`, notes with nothing but frontmatter, clippings left in the inbox too long, knowledge notes nothing links to, and notes with remote images to download. Each finding opens its note; each group can be ignored (kept in plugin data) and restored.

## 1.0.24

The plugin now works on its own: with any other theme, or Obsidian's default one, its diagrams, badges, cards, tables tools, reader and exports keep the Ignorance look, because the plugin now carries the design tokens it used to borrow from the theme. With the Ignorance theme active nothing changes.
The title icon of the generated table of contents shows a list icon again instead of a filled square.
Diagrams drawn by Obsidian 1.13 show in their cards again: flowcharts were blank and swimlanes cut off in Reading view, and diagrams overlapped the text in paged reading. Obsidian's own zoom buttons no longer sit on top of the card toolbar.

Extended Markdown syntax (Reading view and exports; the note text stays as written):
- Colour codes: `text_~Rd~_` colours the text before it, `_~Rd~_` at the start colours the whole paragraph, list item or cell, `_~RdSe~_` makes a gradient, a highlight or underline takes the colour too, and a quote whose first line is only `_~Og~_` takes the colour on its rail and background. T1/T2 follow the accent palette.
- Tables: `_~Bu!~_` colours a cell's background; `==` and `:` join a cell to its left or above neighbour (as `<` and `^` do); a header that is wholly bold, italic or highlighted formats its column, and a struck-through header leaves the column out; a header containing `[ ]` turns the column into checkboxes (`Y`, `N`, `?`, `[x]`, `[-]`); right-aligned signed numbers are coloured and `¥ 12800` shows its currency apart; a wholly empty row or column becomes a gap that sets totals apart.
- Images, written in the address: `#line` / `#block` put a grid behind a transparent image, `#padding` adds room around it, `#invert` `#blur` `#aged` `#gray` filter it (with `!`, the filter lifts on hover), `#card` / `#cardd` turn it into a postcard (`#border` adds an edge; Obsidian drops the `"title"` of local images, so the card shows the alt text only), `?fill=text` or `?fill=Rd` shows its silhouette in the text colour or a colour code, and `?darksrc=invert`, `?darksrc=~` or `?darksrc=other.png` adapt it to dark mode. Addresses with `?` no longer show "not found".
- Lists and progress: one to four `---` rules right before a list lay it out in two to five columns (the rules themselves are hidden); `**==72==**` is a progress bar (red below zero, green at 100, orange past it, or the colour code after it), and `**==?==**` shows how many tasks are ticked in the list below it, or in a task's own subtasks.
- Back cover: a level-1 heading on a note's last line closes it as a back cover, with the `copyright` and `rights` properties under it; in print it starts a new page.

## 1.0.23

Enabling the plugin in an already-open vault no longer fails while applying custom callouts: saved settings now load before workspace callbacks and editor extensions are installed.
Image filters and alignment chosen from the image toolbar now take effect straight away in Live Preview (and go away again when you pick "no filter"): Live Preview reuses the same image element when its alt text is edited, which the markers that drive the filter styles did not notice until the note was reopened.

Cancelling the "Save as" window of "Choose where to save each export" now says "Save cancelled" everywhere (Word, PDF, HTML, PPTX, e-book, layouts, template pack, table CSV) instead of reporting a failed export, and a save that fails for another reason is reported instead of ignored.

Holding Alt while dragging a note's tab out to another app now hands over the file too (before, only the file list did).

Process, matrix and roadmap items get their intended padding again (in Reading view and Live Preview alike, Obsidian's list item padding was cutting it to about 1px, so the boxes looked squeezed).

The page-width handle in the editor, the column widths of tables in paged reading, and the minimum column share of tables on paper now take the page zoom out of the sizes they measure on screen, so they stay correct when the zoom is not 100%.

A code block with no language no longer shows two copy buttons in Live Preview (Obsidian's own one next to ours).

## 1.0.22
Dragging a file out to another app no longer leaves the file list highlighted and unclickable: while the native drag is running Obsidian's own drop handling is paused, and its drag state (drop highlight, overlay) is cleared when the pointer or window comes back.

Dragging a file out to another app clears Obsidian's own drag state (the "move to" label) right away and again when the pointer or window returns, in case the label stayed behind.

Dragging a file out to another app no longer leaves Obsidian's "move to" drag label stuck on screen afterwards.

The drag image used when a file is dragged out to another app now follows the file type (colour and extension badge, e.g. DOCX, PDF, PPTX) and shows the file name under it.

"Choose where to save each export" (settings, desktop): every export opens the system "Save as" window, starting in the folder you used last; cancelling skips that export.

Exports can be saved outside the vault: Settings → Templates and language → "Export folder" takes an absolute path or a folder picked with "Choose…" (empty keeps the vault's 导出 folder; desktop only; if the folder cannot be written the file goes to the vault folder and a notice says so).

Dragging a file from the file list into another app (a chat window, a mail draft, Finder) hands over the file itself instead of an obsidian:// address: hold Alt while dragging, or drag a file from the export folder. "Drag files out" in settings can make it always or never; moving files inside the vault is unchanged.

Mermaid diagrams are no longer cut off at the sides when the page zoom is not 100%: the card width was worked out from on-screen sizes that already included the zoom, so it came out too narrow for the drawing.

In the editor the caret and the selection stay on the text when the page zoom is not 100%: the zoom was applied below CodeMirror, which then corrected for it a second time, so the caret sat further from its line the lower in the note it was (a selected heading showed its caret a line lower).

Paged reading is centred in the pane again: when the zoom made the pages narrower than the pane (for example a landscape page at 59%), the whole page stack sat against the left edge.

Timeline blocks in Live Preview no longer show blank lines between the items (the newline between list items was being drawn as an empty line, which spread the dots far apart). The axis now runs only from one dot to the next and no longer sticks out above the first or below the last; dots have a soft halo instead of a ring and sit inside the text column. KPI cards are roomier (padding was being reset to zero in Live Preview), with a solid background, a soft shadow and the change figure (`_+12%_`) in the accent colour instead of italics.

The built-in layouts (论文 / 汇报 / 公文 / 博客) and your saved layouts are now one list in the page menu's Layouts submenu, each with a check mark when the page matches it; the API's `listLayouts`, `exportNote` and template `ib-layout` also accept the built-in ones. A note can set `ib-layout: <name>` in its properties: that layout applies while the note is open and your own page settings return when you leave it. The menu can pin the current layout to the note or unpin it.

The layout presets in the page settings menu (论文 / 汇报 / 公文 / 博客) now show a check mark on the one the page settings currently match; before, none was ever checked.

Review warnings cleared: no more `column-gap` or `:has()` in the stylesheet (the table tools bar now shows from a class set on pointer enter/leave), and `npm run lint:css` plus CI fail on any browser feature Obsidian 1.7.4 only partly supports.

The three page widths are wider: 窄 62% (up to 800px, was 55% / 720px), 标准 84% (up to 1100px, was 70% / 900px) and 宽 95% (up to 1400px, was 88% / 1200px).

The presentation and Mermaid styles that lived in the theme now ship with this plugin, so the theme stays small.

Undo after writing a sorted table back now restores only that table's rows; edits made elsewhere in the note in the meantime are kept. If the table itself was changed after the write, undo is refused with a notice instead of overwriting it.

Merging several notes into one Word file resolves each note's images and links from its own folder, so two notes that both use `assets/图.png` each get their own picture.

The plugin marks the page with `ib-header-path` while it manages the note-header folder path, so the Ignorance theme hides Obsidian's path only when the plugin is there to bring it back.

Table width and alignment styles now apply only to tables this plugin enhances: they step back when table enhancement is off in settings or for a note with `ib-no-tables`, and leave Dataview and Bases tables alone.

Keyboard: in the 导航 sidebar, ↓ from the search box enters the list, ↑/↓/Home/End move, Enter or Space jumps (Enter in the search box opens the first match). In reading view, table headings can be focused with Tab and sorted with Enter or Space, and report their sort state to screen readers.

Closing the batch web-clip dialog stops the links not yet started instead of clipping them in the background.

E-books keep ECharts charts as static SVG figures, and wait for a note to finish rendering (quiet DOM, 10s ceiling) instead of a fixed 700ms. The dropdown reports notes that timed out. The book language follows the note's `lang`, else the Obsidian locale.

Saved page layouts carry `updatedAt` and deletion tombstones, so layouts changed on two devices are merged by id instead of one side overwriting the other.

User templates: Markdown files in a chosen folder become new-note templates with controlled fields (title, date, author) and an optional linked layout. API: `app.plugins.plugins[...].api` lets QuickAdd or Templater apply a layout, pre-check and export a file, returning the path, warnings or failure.

A support table (content block × export format) and a starter page with a feature gallery are available from the command palette; the first run offers them in a notice. A performance baseline (cold start, first chart, 100 charts, large table) is recorded in `docs/性能基线.md`.

Interface language: 中文 / English / follow Obsidian, in the 模板与语言 settings group. Chinese text is the key, so untranslated strings fall back to Chinese. command names, the page toolbar and its menus, dialogs, export preview, the support table, task examples and the exported HTML reader follow it; the inserted Mermaid, ECharts and block templates use English sample text, and the cover and document labels follow the language too. File and folder names (such as the example folder) and caption keywords stay as they are. `npm run lint:i18n` (also in CI and `npm run check`) fails when a translated string has no English entry.

## 1.0.21
Making an e-book now has a note picker (从库中选择笔记或文件夹…): only Markdown notes are listed, a folder can be chosen to list everything in it including subfolders, and 全选当前列表 ticks them all.

WeChat and Zhihu copies no longer carry a measured height on text blocks, which left blank space at the bottom of quote blocks.

Export check in the preview follows the new design: a one-line banner (icon, count, summary) that expands to a detail list, a confirmation before it is closed, and a 查看导出检查 link to bring it back. Items that need fixing open by default and use the warning colour.

WeChat and Zhihu copies no longer keep a hand-wrapped line break after a comma or enumeration mark, which left a stub line in a narrow column.

The HTML preview no longer flashes dark while chart colours are read: the preview window stays light over a flat backdrop. The action is now named 导出为 HTML.

Export check notices in the preview are now a clear card (amber when something needs fixing, blue for notes) instead of small grey text.

合成电子书（多篇）is in the export menu, next to the other export actions.

Page-based previews (PDF, Word, page images) now show the next pages in a second step before the whole note is laid out, so less waits behind the first page.

The WeChat and Zhihu previews sit in a centred reading column on a soft backdrop, with padding, instead of a stretched full-width block.

Presentation mode no longer blinks when the full deck replaces the first slide: the new deck is laid out underneath and swapped in once ready.

Export previews load more smoothly: the HTML reader preview shows the first screen with a "loading more" bar and cross-fades to the finished page instead of swapping abruptly, and slide previews add slides in batches without waiting for the whole deck.

Saved layouts are reachable from the command palette too (保存当前页面设置为版式, 套用已保存的版式, 管理已保存的版式), so they can be used on a phone where the page toolbar is not shown.

Your own callout types: in settings, one line per type as `名称 | 颜色 | 图标` (colour as #RGB, #RRGGBB or one of info, warning, success, error; icon is a Lucide name), then write `> [!名称]`. Unreadable lines are reported and ignored.

E-book export now passes epubcheck 5.4 with no errors or warnings on a test book (images, table, code, callout, heading links): callout icons and resize handles are left out, and chapters with inline SVG or MathML are declared as such in the package file.

On phones the table tools (filter, copy, save, write back) are 36 px buttons, easier to hit with a finger.

Tables span the full width of the text column by default. Tables whose column widths were set by hand keep those widths (checked on the full-syntax sample).

The azure palette's light paper is warm white (#FAF8F4, was #F5F8FD); dark mode is unchanged. Heading numbers take the heading's colour.

Heading numbers follow the heading's weight instead of always being bold.

The command 把链接变成来源卡片 replaces a selected link (or the one on the clipboard) with a small `[!source]` callout holding the page title, description and site. The page is fetched only when you run the command, never while reading or exporting; if it cannot be read, a plain Markdown link is inserted.

The command 把标题结构插入为思维导图 turns the current note's headings into a Mermaid mindmap block at the cursor, so zoom and export of the existing diagram tools apply. Headings in code blocks and front matter are skipped.

Combine notes into an e-book: the command 把多篇笔记合成电子书 takes a list of notes (prefilled from the current note's links), makes each one a chapter in that order and writes an ePub 3 file to the export folder. Links between the listed notes point at the right chapter, a repeated image is stored once, and remote images, missing images and links leaving the book are counted in the final notice. Links to a heading (`[[note#heading]]`, `[[#heading]]`) jump to that heading. Charts cannot be stored in an ePub, so they are left out and counted. The same dialog has 生成文档版, which writes the notes in that order as one Word document (front matter removed).

Two commands, 章节上移 and 章节下移, swap the section under the cursor with its neighbour of the same level, taking sub-sections along. Headings inside code blocks and front matter are ignored, only the swapped lines are rewritten, and one undo restores them.

Batch clipping lists every link with its result (clipped, already there, failed) and offers a retry for the failures. A link counts as already clipped even if it differs only by tracking parameters, a #fragment or a trailing slash, so a retry never makes a second file.

Charts from a note's table: start an `echarts` block with `source: {#tab-id}` and the table whose caption ends in that id becomes the chart data (header row first, `1,200` and `5%` read as numbers). The chart redraws when the note changes; a missing id or a non-table caption shows a clear error. An authored `dataset` is kept.

Banner image: add `ib-banner` to `cssclasses` and a `banner` property (vault image or https address) and Reading view shows it above the text; a missing or broken image leaves no empty box.

Image processing for the current note: the command "Process this note's images" lists the PNG, JPEG, WebP and BMP images the note uses and shrinks them to a longest edge and quality you choose (optionally to WebP). The result sizes are shown before anything is written; confirming saves copies next to the originals and points this note's links at them in one edit that a single undo reverses. Originals and other notes are never changed, transparent images stay PNG, GIF and SVG are skipped, a failed image can be retried, the queue can be cancelled, and a write error rolls back the copies it made.

Speaker notes and presenter view: write notes for a slide as an Obsidian comment, `%%notes: what to say%%` (also `备注：` / `讲稿：`, one or many lines). They never appear on the slides, in the reading view or in HTML, PDF and image exports. The presentation toolbar has a new presenter view button that opens a window with the current slide's notes, a preview of the next slide, a timer with pause and reset, and previous and next buttons; it follows the presentation in both directions and closes with it (on a phone it opens beside the slides instead). PPTX exports put the notes in PowerPoint's notes pane.

Code block options: after the language, a fence can carry `title:"src/app.js"` (shown in the block header in place of the language name), `start=10` (line numbers begin at 10; `{2}` highlights still count from the block's first line), and `wrap` or `nowrap` (the block's starting wrap state). In `diff` blocks, `+` and `-` lines get a green or red background. With the plugin off the code is still complete, because Obsidian only reads the language.

Structure and typesetting check: the note check command now also reports heading levels that skip a step, cross references without a caption id, repeated caption ids, missing spaces between Chinese and English text, and half-width punctuation after Chinese. Typesetting problems can be repaired after a line-by-line before/after preview, as one edit that a single undo reverses. Code blocks, math, front matter, links, URLs and inline syntax are never touched, and repairing twice gives the same result as once.

Formats for selected text: right-click a selection and choose "Ignorance" for highlight colours, badges, spoiler, ruby, caption, cross reference, callout conversion, tabs and columns. Every item is also a command named "Format: …", so you can give it a shortcut, and each is one edit that a single undo reverses. A new command, "New task example", writes one of four example notes (weekly report, ten-slide deck, Word hand-off, web clipping) into its own folder, only when you choose one.

Enhancement switches: tables, images, code blocks and charts can each be turned off in settings ("Enhancement scope"), or for a single note by adding `ib-no-tables`, `ib-no-images`, `ib-no-code` or `ib-no-charts` to its cssclasses. Turning one off removes what it added to open notes. Blocks that Code Styler, Dataview, Bases or Excalidraw have already handled are no longer wrapped a second time. The command "Active enhancements for this note" lists what is on and why anything is off.

My layouts: in the page menu's layout submenu you can save the current page settings (reading width, paper, margins, page numbers, header and footer, paged reading and the Word font) under a name, and apply one later. Before it is applied a list shows exactly which settings change; colours and zoom are never part of a layout. A manage window renames, copies and deletes layouts and imports or exports them as a JSON file; unknown or invalid fields in an imported file are ignored and reported, and a file made by a newer version is refused.

Table aids in reading view: click a column heading to sort (ascending, descending, original order; numbers with signs, thousands separators and percents, dates and Chinese text are understood, empty cells stay last), filter rows, copy the table as TSV for a spreadsheet, or save it as CSV. Sorting only changes what is shown; "write back" rewrites the Markdown table in the note and offers an undo. Tables with merged cells or row groups are left alone.

Export check: the export preview now lists what the chosen format cannot carry over, read from the note itself and each with a line number that jumps to it. It finds images that cannot be found, broken cross references, dynamic blocks (dataview, base, tasks), remote images that are only fetched while exporting, Mermaid diagrams and the Word font. Word export also tells you how many images or diagrams did not make it into the file.

Paste enhancement: pasting a URL over selected text makes a Markdown link, and spreadsheet cells copied from Excel or Numbers paste as a Markdown table (not inside code blocks). Each has its own switch in settings and nothing is fetched from the network.

One page entry in the toolbar, labelled with the current width (for example "Standard · 785px"). Its menu is down to five items: width (narrow, standard, wide, custom, plus an optional width for this note only), heading font, layout preset, paged reading on/off, and paper & print (paper and orientation, margins, page numbers, header, footer, page breaks). In paged reading the width figure is dimmed but the menu stays available.

Word export now includes remote images (fetched once while exporting), HTML `<img>` tags and SVG pictures on phones, and keeps image paths with a Markdown title. Image and embed syntax inside code blocks and inline code is left as written.

## 1.0.20
Word export offers Microsoft YaHei (default), the current theme body font for both body text and headings, or SimSun in settings. Standalone HTML readers preserve light/dark mode, content width and chapter anchors in the URL fragment across reloads without browser storage. Chapter restoration waits for page load, and the initial theme is applied before styles load. Embedded previews keep their URL unchanged.

Page zoom keeps table and image controls aligned, and block resizing, diagram panning and chart zooming use consistent coordinates. The width menu separates the current note from the device default. On phones code blocks start wrapped (the wrap button still switches it). Use with Ignorance 1.0.20 or later.

## 1.0.19
Split slides lay out in two balanced grid columns measured at build time instead of CSS multi-column (a single list is split between the columns, numbered lists keep counting). Exported HTML pages no longer store reader choices in the browser (they last while the page is open), and web clipping no longer reads the clipboard by itself when it finds a failed shared page; the clipboard is read only when you open the clip dialog, run the re-clip command, or turn on link detection.

Word export: body text and headings use Microsoft YaHei, headings 1–3 get their own sizes, code keeps a real monospace family instead of a CSS system alias, and a diagram that fails to render no longer leaves an error box in the note window. Mermaid 12-only snippets, styles and layout helpers are gone, and the quadrant chart template quotes its Chinese labels so Obsidian's Mermaid 11 parses it. Code blocks fill the reading column unless the fence sets `{align=…}` or `{width=…}`. Export and image-tool hints name the supported formats, desktop PDF export explains how to save from the print dialog, and the diagram illustration no longer advertises removed engines.

## 1.0.18
Store review follow-up: main.js no longer contains code that creates script elements. The build removes the old-IE setImmediate fallbacks in the bundled zip and Word libraries and Reveal's script-dependency loader (the plugin never used either); the release check now refuses any such code.

## 1.0.17
Store review follow-up: the Office / PDF / Notion import converters are now TypeScript, so the directory's type-checked lint finds nothing left to flag. Exports look up each image by its path instead of listing every file in the vault, and web clipping only scans the clip folder (plus the vault root and the new-note folder when repairing shared pages) instead of the whole vault.

## 1.0.16
Store review clean-up: main.js shrinks from 7.2 MB to 3.6 MB and the code passes the directory's ESLint rules with no errors or warnings. Diagrams now use Obsidian's built-in Mermaid (11), so the families only Mermaid 12 offered (use case, Wardley, Ishikawa, event modeling, tree view), ZenUML and ELK layout are gone. The plugin no longer touches the file system, other programs or Electron: every export is saved into the vault's `导出/` folder, PDF on desktop goes through the system print dialog ("Save as PDF" keeps text selectable), and Word, Excel, PowerPoint, PDF, HTML and Notion imports run inside Obsidian (PDF and HTML through Obsidian's own converters). Removed with that: editing files outside the vault, "Open with" external apps and Pandoc. No `eval`, no `fetch`, no `!important` in the stylesheets.

The plugin now carries the styles for its own inline chips, bars and sparklines, the clip dialog, the path toggle, writing focus, heading badges and callout animations (they used to ship in the theme). Use with Ignorance 1.0.16 or later.

## 1.0.15
Page width: each preset (narrow, standard, wide) is a share of the window with a pixel cap, so lines stay readable on wide screens; drag the page edge to set a custom width; the width button shows the laid-out width; per-note width (wider / narrower) from the width menu. Zoom (Ctrl + wheel) is kept as a preview scale and only magnifies the laid-out page. With Obsidian's "Readable line length" off the page fills the window. Phones: the page uses the full screen width, and the note menu gets "Jump to heading, chart or table". Reading positions merge across synced devices instead of overwriting each other. Fixes: PDF export produced a single blank page on recent Obsidian versions; chart left / center / right alignment; empty [toc] in paged reading for new or just-edited notes. Text element styles (quotes, highlights, keys, footnotes, details, checkboxes, definition lists, tables) moved to the theme. Use with Ignorance 1.0.15 or later.

## 1.0.14
Store review fixes: no more inline styles assigned from script (static ones are now CSS classes, the rest use `setCssStyles` / `setCssProps`), and the print page-size rules use a constructable stylesheet instead of `<style>` elements.

## 1.0.13
New: inline badges, click-to-reveal, ruby, breadcrumbs and cross references; `::: tabs` and `::: compare`; heading numbers (Reading view, Live Preview, paged view, exports; two styles, start level and depth are configurable); captions for figures, tables, code and equations; table extras (merged cells, tick boxes, thousands separators, percent bars, foldable rows, frozen header, crosshair); image filters and click-to-play GIFs (set from the image toolbar, no source editing needed); presentation aids (laser pointer, spotlight, step-by-step, quiet view, theme picker with palette previews, seven entrance animations with live previews); layout presets, page footer text, cover block, card layout; page width as a share of the window and Ctrl + wheel zoom that magnifies the whole page without reflowing it; unpublished (struck-through) sections; tables typed without a blank line above are still recognised (Reading view, pages, exports; a blank line is added while editing, plus a command for old notes); auto-folded long code; navigation list, sidebar and link check; batch clipping with sort by site; reading time; gray-mode dates; syntax guide; searchable settings on Obsidian 1.13+. Smaller main.js, no `innerHTML`, official ESLint rules in the repo. Use with Ignorance 1.0.13 or later.

## 1.0.12
Web clipping now saves to a folder you choose in settings (default Clippings).

## 1.0.11
Partial fixes for known issues. Zooming a diagram or chart (Ctrl/⌘ + wheel, trackpad pinch, the +/- buttons) only magnifies the picture inside its frame, so the note no longer reflows; canvas charts are redrawn crisply when zoomed and diagrams can zoom up to 800%. Opening a note that is already open switches to its tab instead of making another. Class-diagram members no longer wrap on iOS, and calendar / visualMap ECharts keep enough height on narrow screens. The plugin now carries the styles for its own features, including all Mermaid diagram theming, so use it with Ignorance 1.0.11 or later. Dependencies updated for security advisories, build provenance attestations on releases, and fewer `!important` declarations and no `:has()` selectors in the stylesheets.

## 1.0.0
First public release.
