const CHANGELOG = [
  { v: '0.21.0', items: [
    'Po odebrání obrázku z nástěnky (do koše i při přesunu na jinou záložku) se další obrázky za ním posunou na uvolněné místo, takže nezůstávají mezery. Zamknuté obrázky zůstávají na svých místech. Lze vypnout v Nastavení → Nástěnka.' ] },
  { v: '0.20.0', items: [
    'Editor: nové tlačítko Vložit obrázek – do snímku lze vložit jiný obrázek (z nástěnky, ze souboru nebo ze schránky). Vpravo, vlevo, dole či nahoře se plátno rozšíří a oba obrázky jsou vedle sebe přímo ve výsledném snímku, takže srovnání je zřetelné i pro ostatní. Volba Do obrázku vloží obrázek, který lze nástrojem Výběr přesunout a zvětšit.' ] },
  { v: '0.19.0', items: [
    'Report (PDF, Markdown i kopírovaný text) nově zohledňuje propojení obrázků šipkou: propojené obrázky se seskupí k sobě, označí společnou skupinou a barvou a u každého je uvedeno, na co navazuje a kam pokračuje (včetně popisku šipky). Lze vypnout zaškrtnutím v okně reportu.' ] },
  { v: '0.18.0', items: [
    'Nastavení → Vzhled a jazyk: nová volba Výchozí nástroj v editoru – vybraný nástroj (např. šipka, obdélník, text) je po otevření snímku hned aktivní, takže si každý nastaví ten, který používá nejčastěji.' ] },
  { v: '0.17.0', items: [
    'Kurzor na snímku se nově zobrazuje ve skutečném tvaru (šipka, ručička, textový kurzor…), ne jen jako šipka. Pokud kurzor není k dispozici nebo je skrytý (např. ve hře), nakreslí se šipka, resp. se nedokresluje nic.' ] },
  { v: '0.16.0', items: [
    'Na snímku se nově zobrazuje kurzor myši na místě, kde byl v okamžiku stisku klávesové zkratky (celý monitor i výřez). Vypnout to lze v Nastavení → Snímání.' ] },
  { v: '0.15.0', items: [
    'Snímek pořízený klávesovou zkratkou (celý monitor i výřez) se nově zároveň zkopíruje do schránky a lze ho hned vložit (Ctrl+V) do jiné aplikace. Vypnout to lze v Nastavení → Snímání.' ] },
  { v: '0.14.0', items: [
    'Editor: nové tlačítko Plátno – přidá kolem obrázku okraj (nahoře, dole, vlevo, vpravo) v bílé nebo jiné barvě, např. místo pro poznámky, které by jinak zakrývaly obrázek. Okraj lze kdykoliv změnit nebo odebrat a nakreslené objekty se nehýbou.',
    'Nastavení → Vzhled: nová volba Velikost ikon v editoru (Automaticky podle výšky okna, Malé, Střední, Velké).' ] },
  { v: '0.13.0', items: [
    'Editor: nový nástroj Výběr – nakreslené objekty (text, rámečky, elipsy, šipky, čísla, zvýraznění, rozmazání, pravítko, značky pipety) lze vybrat, přesouvat tažením, měnit za úchyty, přebarvit, zvětšit či zmenšit a smazat (Delete); text se upravuje dvojklikem, šipky na klávesnici posouvají objekt.',
    'Odebrána ikona gamepadu z horní lišty.',
    'Ikony i tlačítka v bočním panelu editoru jsou přibližně poloviční.' ] },
  { v: '0.12.2', items: [
    'Opraveno: okno aplikace se po odpojení monitoru (nebo na počítači s menším počtem monitorů) mohlo otevřít mimo obrazovku. Aplikace nyní hlídá, zda je okno vidět, a případně ho sama přesune na připojený monitor – při spuštění i za běhu.' ] },
  { v: '0.12.1', items: [
    'Nová ikona aplikace (okno, hlavní panel, instalátor, zástupci) a instalační balíček pro Windows (instalátor a přenosná verze).' ] },
  { v: '0.12.0', items: [
    'Data a synchronizace: snímky a nástěnku lze uložit do sdílené složky (např. ve OneDrivu) a používat na dvou počítačích; zkratky, monitor, pozice okna a složky pro uložení zůstávají na každém počítači zvlášť.',
    'Bezpečné ukládání nástěnky (přes dočasný soubor a záloha), načtení změn z druhého počítače při návratu do okna a oznámení konfliktních kopií.',
    'Soubory, které OneDrive ještě nestáhl, se zobrazí jako zástupný text a obrázek se načte, jakmile je k dispozici.',
    'Nový návod Sdílení nástěnek mezi dvěma počítači v části Tipy a návody.' ] },
  { v: '0.11.0', items: [
    'Štítky se nově spravují v Nastavení (část Štítky): přidávání, přejmenování (promítne se do všech obrázků), barva a mazání.',
    'U obrázku (ikona i) je pro štítky jen nabídka – štítek se přidá nebo odebere kliknutím na něj; štítky mají na obrázcích svou barvu.' ] },
  { v: '0.10.0', items: [
    'Nástěnka: nastavuje se jen počet sloupců, řádky se přidávají automaticky podle počtu obrázků (vždy zůstává volný řádek navíc) a nástěnka se posouvá posuvníkem; při automatické výšce pole vyplní dva řádky okno.',
    'Kolečko myši na obrázku nově umí i oddálit: v režimu „Vyplnit buňku" lze obrázek oddálit tak, aby byl vidět celý.' ] },
  { v: '0.9.1', items: [
    'Ikony pro vložení obrázku ze souboru a ze schránky jsou nově přímo v prázdných polích nástěnky a vkládají obrázek do toho pole, na které klikneš.',
    'Nastavení nástěnky: nová volba velikosti jednoho pole (šířka a výška v pixelech). Při pevné velikosti se obrázky nezmenšují a nástěnka se místo toho posouvá posuvníkem; kolečko myši pak nástěnku posouvá a obrázek se přibližuje s klávesou Ctrl.',
    'Přepínač jazyka je už jen v Nastavení (z lišty byl odebrán).' ] },
  { v: '0.9.0', items: [
    'Pole galerie: ikona složky (vložení obrázku ze souboru) a ikona vložení ze schránky, vpravo v liště záložek.',
    'Návod v části Tipy a návody je přepsán ve formálním stylu; české a anglické názvy v prohlížeči jsou zapsány ve tvaru CZ (EN) a český název příkazu je upraven na „…s celou velikostí".',
    'Přepínač jazyka CZ / EN (v záhlaví i v Nastavení) a kompletní anglická verze aplikace včetně nápovědy a poznámek k verzím.' ] },
  { v: '0.8.3', items: [
    'Nastavení: nová část „Tipy a návody" – postup pro snímek celé webové stránky přes vývojářské nástroje prohlížeče (česky i anglicky), jak snímek dostat do ScreenBoardu a řešení potíží.' ] },
  { v: '0.8.2', items: [
    'Vložení obrázku ze schránky: Ctrl+V v galerii přidá obrázek do první volné buňky aktivní nástěnky (hodí se pro snímky stránek vytvořené v prohlížeči nebo jiném nástroji).' ] },
  { v: '0.8.1', items: [
    'Editor: Uložit a Zrušit jsou ikony s popiskem při najetí; Zpět a Znovu jsou před Velikostí.',
    'Kopírování obrázku do schránky: v editoru i s úpravami ještě před uložením, v galerii tlačítkem u každého obrázku.' ] },
  { v: '0.8.0', items: [
    'Editor: nástroje jsou svislý pás ikon vlevo (jako ve Photoshopu), bez popisků – název se ukáže až po najetí myší.',
    'Editor: výběr barev je pod nástroji – velké okénko aktuální barvy (klik = vlastní barva) a paleta rychlých barev.',
    'Editor: potvrzení a zrušení ořezu jsou ikony s popiskem při najetí.',
    'Další ikony: zvýrazňovač, potvrdit (✔), zavřít okno, přidat nástěnku, export PDF a Markdown, motiv (slunce / měsíc / podle systému).' ] },
  { v: '0.7.1', items: [
    'Nové ikony (Lucide) v celé aplikaci: horní lišta, tlačítka na obrázku, nástroje editoru, zámek a mazání šipek.',
    'Nastavení je přehlednější: vlevo nabídka částí (Nástěnka, Snímání, Vzhled, Ukládání do složek, Nástroje a nápověda), vpravo vždy jen jedna část s popisky u každé volby.',
    'Motiv se volí přepínačem, složky pro ukládání jsou přehledné karty (název, složka, barva).' ] },
  { v: '0.7.0', items: [
    'Aplikace se jmenuje ScreenBoard (dříve PrintScreen). Stávající snímky a nástěnky se při prvním spuštění převezmou.',
    'Nové barevné podání: teplá šedá, bílé karty, jemné okraje, záložky nástěnek s podtržením; světlý motiv je výchozí.',
    'Nastavení: části Ovládání (přehledná tabulka) a Verze jsou rozbalovací; u verze je uvedeno, že na vývoji pomáhala AI (Claude Sonnet 5.5).',
    'Dvě barevná tlačítka uložení na každém obrázku – každé ukládá kopii do jiné složky; složky, názvy a barvy tlačítek se volí v Nastavení.',
    'Ořez v editoru: výběr se nejdřív potvrdí, potom se zobrazí jen vybraná oblast; „Zrušit ořez" vrátí celý snímek.',
    'Editor: „Tloušťka" je nově „Velikost" s číselným polem, které lze přepsat.',
    'Texty zapsané do obrázku (text, pravítko, pipeta) mají zvolenou barvu, takže lze vždy zvolit kontrastní. Pipeta s volbou „Barva do obrázku" už aktuální barvu nepřepisuje.' ] },
  { v: '0.6.1', items: [
    'Dvojklik na obrázek otevře rovnou režim úprav (QA); zvětšení přes celé okno je nově tlačítko ⤢.',
    'Pipeta: zaškrtávátko „Barva do obrázku" zapíše do snímku značku + a vedle ní text s kódem barvy.',
    'Šipky mezi obrázky se zobrazují jen v galerii (ne v editoru ani ve zvětšeném obrázku).',
    'Opraveno: chyby mezipaměti při spuštění na Windows (přístup odepřen); aplikace běží jen v jedné kopii.' ] },
  { v: '0.6.0', items: [
    'Světlý motiv (a volba tmavý / světlý / podle systému) v Nastavení.',
    'Nastavení je teď samostatné okno (ozubené kolo), obsahuje i poznámky k verzím.',
    'Koš: smazané a přepsané obrázky se ukládají do koše, jdou obnovit nebo smazat natrvalo.',
    'Šipky: zamykání, volba přímé nebo zalomené šipky, šipky mezi stejnými obrázky se už nepřekrývají.',
    'Porovnání dvou snímků: překrytí, posuvník a zvýraznění rozdílů (tlačítko ⇄).',
    'Editor: pipeta (zjištění barvy) a pravítko (měření v pixelech).',
    'Report z vybraných obrázků do PDF nebo Markdownu, případně zkopírování textu.',
    'Název, poznámka a štítky u obrázků (ⓘ) a hledání přes všechny nástěnky.' ] },
  { v: '0.5.2', items: ['Opraveno: výřez oblasti se už nezasekává při tažení myši.', 'V záznamu událostí je vidět důvod zrušení výběru.'] },
  { v: '0.5.1', items: ['Změna zkratek, volba monitoru a Diagnostika.', 'Spolehlivější přiřazení snímku k monitoru.'] },
  { v: '0.5.0', items: ['Editor pro QA: šipky, tvary, text, číslované značky, rozmazání, ořez.', 'Zoom a posun obrázku v buňce.'] },
  { v: '0.4.0', items: ['Více nástěnek v záložkách, přesun obrázků mezi nimi, Ctrl+1 až 9.'] },
  { v: '0.3.0', items: ['Šipky mezi obrázky s popiskem a barvou.'] },
  { v: '0.2.1', items: ['Oprava výřezu na vedlejším monitoru.'] },
  { v: '0.2.0', items: ['Výřez části obrazovky, nové ikony, uložení a otevření složky.'] },
  { v: '0.1.0', items: ['První verze: snímek zkratkou, nástěnka s mřížkou, zamykání, mazání, přesun.'] }
];

const CHANGELOG_EN = [
  { v: '0.21.0', items: [
    'After an image is removed from the board (to the bin or moved to another tab) the following images move up into the free slot, so no gaps are left. Locked images stay where they are. This can be turned off in Settings → Board.' ] },
  { v: '0.20.0', items: [
    'Editor: new Insert image button – another image (from the board, a file or the clipboard) can be inserted into a screenshot. Right, left, below or above, the canvas grows and both images sit side by side directly in the resulting screenshot, so a comparison is clear to others too. The Into the image option inserts an image you can move and resize with the Select tool.' ] },
  { v: '0.19.0', items: [
    'The report (PDF, Markdown and copied text) now takes arrow links between images into account: linked images are grouped together, marked with a shared group and colour, and each shows what it follows from and leads to (including the arrow label). This can be turned off with a checkbox in the report window.' ] },
  { v: '0.18.0', items: [
    'Settings → Appearance: new Default tool in the editor option – the chosen tool (e.g. arrow, rectangle, text) is active as soon as a screenshot is opened, so everyone can pick the one they use most.' ] },
  { v: '0.17.0', items: [
    'The cursor in the screenshot is now shown in its real shape (arrow, hand, text cursor…), not just as an arrow. If the shape is unavailable a plain arrow is drawn, and if the cursor is hidden (e.g. in a game) nothing is drawn.' ] },
  { v: '0.16.0', items: [
    'The mouse cursor is now shown in the screenshot at the position it had when the keyboard shortcut was pressed (full monitor and region). This can be turned off in Settings → Capturing.' ] },
  { v: '0.15.0', items: [
    'A screenshot taken with a keyboard shortcut (full monitor and region) is now also copied to the clipboard, ready to paste (Ctrl+V) into another app. This can be turned off in Settings → Capturing.' ] },
  { v: '0.14.0', items: [
    'Editor: new Canvas button – adds a border around the image (top, bottom, left, right) in white or another colour, e.g. space for notes that would otherwise cover the image. The border can be changed or removed at any time and drawn objects stay in place.',
    'Settings → Appearance: new Icon size in the editor option (Automatic by window height, Small, Medium, Large).' ] },
  { v: '0.13.0', items: [
    'Editor: a new Select tool – drawn objects (text, frames, ellipses, arrows, numbers, highlights, blur, ruler, pipette marks) can be selected, moved by dragging, resized with handles, recoloured, enlarged or reduced and deleted (Delete); text is edited with a double-click, the arrow keys move the object.',
    'The gamepad icon was removed from the top bar.',
    'The icons and buttons in the editor side panel are about half the size.' ] },
  { v: '0.12.2', items: [
    'Fixed: after a monitor was disconnected (or on a computer with fewer monitors) the app window could open off-screen. The app now checks that the window is visible and, if needed, moves it to a connected monitor by itself – at start-up and while running.' ] },
  { v: '0.12.1', items: [
    'New application icon (window, taskbar, installer, shortcuts) and an installation package for Windows (installer and portable version).' ] },
  { v: '0.12.0', items: [
    'Data and synchronization: screenshots and the board can be stored in a shared folder (e.g. in OneDrive) and used on two computers; shortcuts, the monitor, the window position and the save folders stay separate on each computer.',
    'Safe saving of the board (through a temporary file, plus a backup), loading changes from the other computer when you return to the window, and a notice about conflict copies.',
    'Files that OneDrive has not downloaded yet are shown as a placeholder text and the image loads as soon as it is available.',
    'New guide Sharing boards between two computers in Tips and guides.' ] },
  { v: '0.11.0', items: [
    'Tags are now managed in Settings (Tags section): adding, renaming (applied to all images), colour and deleting.',
    'On an image (the i icon) there is only a menu of tags – a tag is added or removed by clicking it; tags have their own colour on the images.' ] },
  { v: '0.10.0', items: [
    'Board: only the number of columns is set, rows are added automatically according to the number of images (a free row always remains) and the board scrolls; with an automatic cell height two rows fill the window.',
    'The mouse wheel on an image can now also zoom out: with “Fill the cell” the image can be zoomed out so that it is shown whole.' ] },
  { v: '0.9.1', items: [
    'The icons for adding an image from a file and from the clipboard are now directly in the empty cells of the board and add the image to the cell you click.',
    'Board settings: a new option for the size of one cell (width and height in pixels). With a fixed size the images are not shrunk and the board scrolls instead; the mouse wheel then scrolls the board and an image is zoomed with Ctrl.',
    'The language switch is now only in Settings (removed from the top bar).' ] },
  { v: '0.9.0', items: [
    'Gallery field: a folder icon (add an image from a file) and a paste icon (add from the clipboard), at the right end of the tab bar.',
    'The guide in Tips and guides was rewritten in a formal style; Czech and English names in the browser are written as CZ (EN) and the Czech command name was corrected to “…s celou velikostí”.',
    'Language switch CZ / EN (in the header and in Settings) and a complete English version of the app, including help and release notes.' ] },
  { v: '0.8.3', items: ['Settings: new section “Tips and guides” – how to take a screenshot of a whole web page with the browser developer tools, how to add it to ScreenBoard, and troubleshooting.'] },
  { v: '0.8.2', items: ['Paste an image from the clipboard: Ctrl+V in the gallery adds the image to the first free cell of the active board.'] },
  { v: '0.8.1', items: ['Editor: Save and Cancel are icons with a tooltip; Undo and Redo are before Size.', 'Copying an image to the clipboard: in the editor including edits before saving, in the gallery with a button on every image.'] },
  { v: '0.8.0', items: ['Editor: tools are a vertical strip of icons on the left (like in Photoshop) without labels – the name appears on hover.', 'Editor: colour selection under the tools – a large current-colour box (click for a custom colour) and a palette of quick colours.', 'Editor: confirming and cancelling a crop are icons with a tooltip.', 'More icons: highlighter, confirm, close window, add board, export PDF and Markdown, theme (sun / moon / follow system).'] },
  { v: '0.7.1', items: ['New icons (Lucide) throughout the app: top bar, image buttons, editor tools, lock and delete of an arrow.', 'Settings are clearer: a menu of sections on the left, only one section on the right, with a description of every option.', 'The theme is chosen with a switch; saving folders are clear cards (name, folder, colour).'] },
  { v: '0.7.0', items: ['The app is named ScreenBoard (formerly PrintScreen). Existing screenshots and boards are taken over on first start.', 'New colour scheme: warm grey, white cards, subtle borders, board tabs with an underline; the light theme is the default.', 'Settings: Controls (a clear table) and Version are collapsible; the version line states that AI helped with development (Claude Sonnet 5.5).', 'Two coloured save buttons on every image – each saves a copy to a different folder; folders, names and button colours are set in Settings.', 'Crop in the editor: the selection is confirmed first, then only the selected area is shown; “Cancel crop” restores the whole image.', 'Editor: “Thickness” is now “Size” with a number field you can type into.', 'Texts written into the image (text, ruler, pipette) use the chosen colour, so a contrasting one can always be chosen.'] },
  { v: '0.6.1', items: ['Double-clicking an image opens the editing mode (QA); enlarging to the whole window is now the ⤢ button.', 'Pipette: the “Colour into image” checkbox writes a + mark and the colour code text into the image.', 'Arrows between images are shown only in the gallery (not in the editor or in an enlarged image).', 'Fixed: cache errors on startup on Windows (access denied); the app runs in a single instance.'] },
  { v: '0.6.0', items: ['Light theme (and a choice of dark / light / follow system) in Settings.', 'Settings became a separate window (gear icon) and contain release notes.', 'Trash: deleted and overwritten images go to the trash and can be restored or deleted permanently.', 'Arrows: locking, straight or elbow shape, arrows between the same images no longer overlap.', 'Comparing two images: overlay, slider and highlighted differences (⇄ button).', 'Editor: pipette (colour picking) and ruler (measuring in pixels).', 'Report from selected images to PDF or Markdown, or copy the text.', 'Title, note and tags on images (ⓘ) and search across all boards.'] },
  { v: '0.5.2', items: ['Fixed: region capture no longer freezes when dragging the mouse.', 'The event log shows why a selection was cancelled.'] },
  { v: '0.5.1', items: ['Changing shortcuts, choosing the monitor and Diagnostics.', 'More reliable assignment of a screenshot to a monitor.'] },
  { v: '0.5.0', items: ['QA editor: arrows, shapes, text, numbered marks, blur, crop.', 'Zoom and pan of an image in a cell.'] },
  { v: '0.4.0', items: ['Multiple boards in tabs, moving images between them, Ctrl+1 to 9.'] },
  { v: '0.3.0', items: ['Arrows between images with a label and colour.'] },
  { v: '0.2.1', items: ['Fix of region capture on a secondary monitor.'] },
  { v: '0.2.0', items: ['Capturing part of the screen, new icons, saving and opening the folder.'] },
  { v: '0.1.0', items: ['First version: capture with a shortcut, a board with a grid, locking, deleting, moving.'] }
];
