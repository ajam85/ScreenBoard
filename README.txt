ScreenBoard v0.21.0
Spusteni ze zdrojovych kodu: npm install, potom npm start
Sestaveni instalatoru:
  npm run dist          Windows (NSIS instalator + prenosna verze), vystup ve slozce dist
  npm run dist:linux    Linux (AppImage, deb)
  npm run dist:mac      macOS (jen na macOS)
Windows instalator se na Linuxu sestavuje pres Wine: xvfb-run -a npm run dist
Ctrl+Shift+S = cely monitor, Ctrl+Shift+A = jen oblast (vyrez); zkratky jdou zmenit v Nastaveni.
Data (snimky, nastenky, nastaveni, log.txt) jsou ve slozce userData/data (Windows: %APPDATA%/ScreenBoard/data).
Snimky a nastenku lze ulozit do sdilene slozky (OneDrive): Nastaveni, Data a synchronizace.
