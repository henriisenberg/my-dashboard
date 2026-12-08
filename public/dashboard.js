function escapeHtml(str) {
  if (str == null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
function safeUrl(url) {
  const s = String(url || '');
  if (!/^https?:\/\//i.test(s)) return '#';
  return escapeHtml(s);
}
function decodeEntities(str) {
  if (!str) return '';
  const el = document.createElement('textarea');
  el.innerHTML = String(str);
  return el.value;
}

const PROXY = 'https://proxy.cors.dev/';
const defaultSettings = {
  outlets: ['fox', 'cnn', 'reuters'],
  categories: ['politics', 'tech', 'business'],
  sportsLeagues: ['nfl', 'nba', 'mlb', 'nhl', 'mls', 'ncaaf', 'ncaab'],
  sportNewsLeagues: ['nfl', 'nba', 'mlb', 'nhl', 'mls', 'ncaaf', 'ncaab'],
  favoriteTeams: [],
  restLeagues: [],
  weatherLocation: 'Los Angeles',
  ambientAppKey: '',
  ambientApiKey: '',
  localNewsLocation: '',
  intlCountry: 'US',
  clocks: [
    { label: 'Los Angeles', tz: 'America/Los_Angeles', lat: 34.05, lon: -118.24 },
    { label: 'New York', tz: 'America/New_York', lat: 40.71, lon: -74.01 },
    { label: 'London', tz: 'Europe/London', lat: 51.51, lon: -0.13 },
    { label: 'Tokyo', tz: 'Asia/Tokyo', lat: 35.68, lon: 139.69 }
  ],
  stocks: ['AAPL','MSFT','GOOGL','AMZN','META','NVDA','TSLA','ANT','SPY','QQQ','DIA','^GSPC','^DJI','^IXIC','SPCX'],
  rotationSeconds: 10,
  clockRotationSeconds: 15,
  maxNewsAgeHours: 24,
  motiveSources: ['jewish', 'christian', 'muslim', 'hindu', 'buddhist', 'sikh', 'secular'],
  widgets: {
    news: { visible: true, size: '2x1' },
    local: { visible: true, size: '1x1' },
    intl: { visible: true, size: '1x1' },
    sports: { visible: true, size: '1x1' },
    sportnews: { visible: true, size: '1x1' },
    weather: { visible: true, size: '1x1' },
    ambient: { visible: true, size: '2x1' },
    stocks: { visible: true, size: '1x1' },
    markets: { visible: true, size: '1x2' },
    clocks: { visible: true, size: '1x1' },
    tech: { visible: true, size: '1x1' },
    headlines: { visible: true, size: '2x1' },
    motive: { visible: true, size: '1x1' }
  },
  canvas: { mode: 'fixed', columns: 6, rows: 3 }
};

const WIDGET_IDS = {
  news: ['news-panel', 'News'],
  local: ['local-news-panel', 'Local News'],
  intl: ['intl-news-panel', 'International'],
  sports: ['sports-panel', 'Sports'],
  sportnews: ['sportnews-panel', 'Sports News'],
  weather: ['weather-panel', 'Weather'],
  ambient: ['ambient-panel', 'Home Station'],
  stocks: ['stocks-panel', 'Stocks'],
  markets: ['markets-panel', 'Business'],
  clocks: ['clocks-panel', 'World Clocks'],
  tech: ['tech-panel', 'Tech Wire'],
  headlines: ['headlines-panel', 'Headlines'],
  motive: ['motive-panel', 'Motivation']
};

const REFRESH_DEFAULTS = {
  news: 600, local: 600, intl: 600, headlines: 600, sportnews: 600,
  sports: 60, weather: 300, ambient: 60, stocks: 60, markets: 600, tech: 300, clocks: 15, motive: 600
};

function ensureWidgets() {
  settings.canvas = { ...defaultSettings.canvas, ...(settings.canvas || {}) };
  settings.widgets = settings.widgets || {};
  for (const key of Object.keys(defaultSettings.widgets)) {
    settings.widgets[key] = { ...defaultSettings.widgets[key], ...(settings.widgets[key] || {}) };
    if (!settings.widgets[key].refreshSeconds) settings.widgets[key].refreshSeconds = REFRESH_DEFAULTS[key] || 60;
    if (!settings.widgets[key].zoom) settings.widgets[key].zoom = 'auto';
  }
  const known = Object.keys(WIDGET_IDS);
  if (!Array.isArray(settings.widgetOrder)) settings.widgetOrder = known.slice();
  settings.widgetOrder = settings.widgetOrder.filter(k => known.includes(k));
  for (const key of known) {
    if (settings.widgetOrder.includes(key)) continue;
    const after = key === 'markets' ? settings.widgetOrder.indexOf('stocks')
      : key === 'sportnews' ? settings.widgetOrder.indexOf('sports')
      : key === 'ambient' ? settings.widgetOrder.indexOf('weather')
      : -1;
    if (after >= 0) settings.widgetOrder.splice(after + 1, 0, key);
    else settings.widgetOrder.push(key);
  }
}

function packWidgets(items, cols, rowLimit) {
  const occ = new Map();
  const cell = (x, y) => x + ',' + y;
  function free(x, y, w, h, limit) {
    if (x < 0 || y < 0 || x + w > cols || y < 0) return false;
    if (limit && y + h > limit) return false;
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) if (occ.has(cell(xx, yy))) return false;
    }
    return true;
  }
  function paint(item) {
    for (let yy = item.row; yy < item.row + item.r; yy++) {
      for (let xx = item.col; xx < item.col + item.c; xx++) occ.set(cell(xx, yy), item.key);
    }
  }
  function erase(item) {
    for (const [k, v] of occ) if (v === item.key) occ.delete(k);
  }
  function place(item, w, h, limit) {
    const maxY = limit || 24;
    for (let y = 0; y < maxY; y++) {
      for (let x = 0; x < cols; x++) {
        if (!free(x, y, w, h, limit)) continue;
        item.col = x; item.row = y; item.c = w; item.r = h;
        paint(item);
        return true;
      }
    }
    return false;
  }
  const placed = [];
  for (const item of items) {
    const wantC = Math.min(Math.max(1, item.c), cols);
    const wantR = Math.max(1, item.r);
    const choices = [];
    const seen = new Set();
    for (let w = wantC; w >= 1; w--) {
      for (let h = wantR; h >= 1; h--) {
        const key = w + 'x' + h;
        if (seen.has(key)) continue;
        seen.add(key);
        choices.push([w, h]);
      }
    }
    choices.sort((a, b) => (b[0] * b[1]) - (a[0] * a[1]));
    let ok = false;
    for (const [w, h] of choices) {
      if (place(item, w, h, rowLimit)) { ok = true; break; }
    }
    if (!ok) ok = place(item, 1, 1, 0);
    if (ok) placed.push(item);
  }
  const usedRows = placed.reduce((m, p) => Math.max(m, p.row + p.r), 0);
  const boxRows = Math.max(rowLimit || usedRows, usedRows);
  for (let pass = 0; pass < cols * Math.max(1, boxRows); pass++) {
    let grew = false;
    const narrow = placed.slice().sort((a, b) => (a.c * a.r) - (b.c * b.r) || a.col - b.col);
    for (const item of narrow) {
      if (item.col + item.c >= cols) continue;
      if (!free(item.col + item.c, item.row, 1, item.r, boxRows)) continue;
      erase(item);
      item.c += 1;
      paint(item);
      grew = true;
      break;
    }
    if (grew) continue;
    const short = placed.slice().sort((a, b) => a.r - b.r || a.row - b.row);
    for (const item of short) {
      if (item.row + item.r >= boxRows) continue;
      if (!free(item.col, item.row + item.r, item.c, 1, boxRows)) continue;
      erase(item);
      item.r += 1;
      paint(item);
      grew = true;
      break;
    }
    if (!grew) break;
  }
  return placed;
}

function measuredColumns(board) {
  const raw = getComputedStyle(board).gridTemplateColumns;
  if (!raw || raw === 'none') return Math.max(1, settings.canvas.columns || 6);
  const tracks = raw.split(' ').filter(t => t && t !== 'none');
  return Math.max(1, tracks.length || 1);
}

function applyLayout() {
  ensureWidgets();
  const board = document.getElementById('dashboard');
  if (!board) return;
  const fixed = settings.canvas.mode === 'fixed';
  const cols = Math.max(1, Math.min(6, parseInt(settings.canvas.columns, 10) || 6));
  const rows = Math.max(1, Math.min(6, parseInt(settings.canvas.rows, 10) || 3));
  settings.canvas.columns = cols;
  settings.canvas.rows = rows;
  board.classList.toggle('mode-fixed', fixed);
  board.classList.toggle('mode-auto', !fixed);
  board.style.setProperty('--cols', cols);
  board.style.setProperty('--rows', rows);
  const available = fixed ? cols : measuredColumns(board);
  const items = [];
  for (const key of settings.widgetOrder) {
    const [id] = WIDGET_IDS[key] || [];
    const el = id && document.getElementById(id);
    if (!el) continue;
    const spec = settings.widgets[key];
    el.classList.toggle('hidden-widget', !spec.visible);
    if (!spec.visible) {
      el.style.gridColumn = '';
      el.style.gridRow = '';
      continue;
    }
    board.appendChild(el);
    const parts = String(spec.size || '1x1').split('x');
    let c = Math.max(1, parseInt(parts[0], 10) || 1);
    let r = Math.max(1, parseInt(parts[1], 10) || 1);
    if (c > available) c = available;
    if (fixed && r > rows) r = rows;
    items.push({ key, el, c, r, baseC: c, baseR: r, col: 0, row: 0 });
  }
  const placed = packWidgets(items, available, fixed ? rows : 0);
  const usedRows = placed.reduce((m, p) => Math.max(m, p.row + p.r), 1);
  board.style.setProperty('--rows', String(fixed ? Math.max(rows, usedRows) : usedRows));
  for (const item of placed) {
    item.el.style.gridColumn = `${item.col + 1} / span ${item.c}`;
    item.el.style.gridRow = `${item.row + 1} / span ${item.r}`;
  }
}

const outletFeeds = {
  fox: {
    politics: 'https://moxie.foxnews.com/google-publisher/politics.xml',
    tech: 'https://moxie.foxnews.com/google-publisher/tech.xml',
    business: 'https://moxie.foxnews.com/google-publisher/latest.xml',
    latest: 'https://moxie.foxnews.com/google-publisher/latest.xml'
  },
  cnn: {
    politics: 'https://openrss.org/feed/www.cnn.com/politics',
    tech: 'https://openrss.org/feed/www.cnn.com/business/tech',
    business: 'https://openrss.org/feed/www.cnn.com/business',
    latest: 'https://openrss.org/feed/www.cnn.com'
  },
  reuters: {
    politics: 'https://openrss.org/feed/www.reuters.com/world',
    tech: 'https://openrss.org/feed/www.reuters.com/technology',
    business: 'https://openrss.org/feed/www.reuters.com/business',
    latest: 'https://openrss.org/feed/www.reuters.com'
  }
};

const BUSINESS_FEEDS = [
  ['cnbc', 'CNBC', 'https://www.cnbc.com/id/10000664/device/rss/rss.html'],
  ['reuters', 'Reuters', 'https://openrss.org/feed/www.reuters.com/business'],
  ['cnn', 'CNN', 'https://openrss.org/feed/www.cnn.com/business'],
  ['bbc', 'BBC', 'https://feeds.bbci.co.uk/news/business/rss.xml']
];

const leagueMap = {
  nfl: { sport: 'football', league: 'nfl', name: 'NFL' },
  nba: { sport: 'basketball', league: 'nba', name: 'NBA' },
  mlb: { sport: 'baseball', league: 'mlb', name: 'MLB' },
  ncaaf: { sport: 'football', league: 'college-football', name: 'NCAAF' },
  ncaab: { sport: 'basketball', league: 'mens-college-basketball', name: 'NCAAB' },
  nhl: { sport: 'hockey', league: 'nhl', name: 'NHL' },
  mls: { sport: 'soccer', league: 'usa.1', name: 'MLS' }
};

const TEAMS = {
  nfl: [['ARI','Cardinals'],['ATL','Falcons'],['BAL','Ravens'],['BUF','Bills'],['CAR','Panthers'],['CHI','Bears'],['CIN','Bengals'],['CLE','Browns'],['DAL','Cowboys'],['DEN','Broncos'],['DET','Lions'],['GB','Packers'],['HOU','Texans'],['IND','Colts'],['JAX','Jaguars'],['KC','Chiefs'],['LV','Raiders'],['LAC','Chargers'],['LAR','Rams'],['MIA','Dolphins'],['MIN','Vikings'],['NE','Patriots'],['NO','Saints'],['NYG','Giants'],['NYJ','Jets'],['PHI','Eagles'],['PIT','Steelers'],['SF','49ers'],['SEA','Seahawks'],['TB','Buccaneers'],['TEN','Titans'],['WAS','Commanders']],
  nba: [['ATL','Hawks'],['BOS','Celtics'],['BKN','Nets'],['CHA','Hornets'],['CHI','Bulls'],['CLE','Cavaliers'],['DAL','Mavericks'],['DEN','Nuggets'],['DET','Pistons'],['GSW','Warriors'],['HOU','Rockets'],['IND','Pacers'],['LAC','Clippers'],['LAL','Lakers'],['MEM','Grizzlies'],['MIA','Heat'],['MIL','Bucks'],['MIN','Timberwolves'],['NOP','Pelicans'],['NYK','Knicks'],['OKC','Thunder'],['ORL','Magic'],['PHI','76ers'],['PHX','Suns'],['POR','Trail Blazers'],['SAC','Kings'],['SAS','Spurs'],['TOR','Raptors'],['UTA','Jazz'],['WAS','Wizards']],
  mlb: [['ARI','Diamondbacks'],['ATL','Braves'],['BAL','Orioles'],['BOS','Red Sox'],['CHC','Cubs'],['CWS','White Sox'],['CIN','Reds'],['CLE','Guardians'],['COL','Rockies'],['DET','Tigers'],['HOU','Astros'],['KC','Royals'],['LAA','Angels'],['LAD','Dodgers'],['MIA','Marlins'],['MIL','Brewers'],['MIN','Twins'],['NYM','Mets'],['NYY','Yankees'],['ATH','Athletics'],['PHI','Phillies'],['PIT','Pirates'],['SD','Padres'],['SF','Giants'],['SEA','Mariners'],['STL','Cardinals'],['TB','Rays'],['TEX','Rangers'],['TOR','Blue Jays'],['WSH','Nationals']],
  ncaaf: [["ACU","Abilene Chrstn"],["ADSU","Adams St"],["ADR","Adrian"],["AF","Air Force"],["AKR","Akron"],["ALA","Alabama"],["AAMU","Alabama A&M"],["ALST","Alabama St"],["ABSU","Albany St"],["ALBI","Albion"],["ALBR","Albright"],["ALCN","Alcorn St"],["ALFR","Alfred"],["AFST","Alfred St"],["ALLG","Allegheny"],["ALNU","Allen"],["ALMA","Alma"],["ALVR","Alvernia"],["AIC","American Int'l"],["AMH","Amherst"],["ANIN","Anderson (IN)"],["ANSC","Anderson (SC)"],["ANDR","Andrew"],["AGSU","Angelo St"],["APP","App State"],["APPRE","Apprentice"],["UAPB","AR-Pine Bluff"],["ARIZ","Arizona"],["ASU","Arizona St"],["ARBA","Ark Baptist"],["ARK","Arkansas"],["ARST","Arkansas St"],["ARTE","Arkansas Tech"],["ARMY","Army"],["ASH","Ashland"],["ASP","Assumption"],["AUB","Auburn"],["AUGS","Augsburg"],["AUGC","Augustana (IL)"],["AUSD","Augustana (SD)"],["AUR","Aurora"],["AUS","Austin"],["APSU","Austin Peay"],["AVE M","Ave Maria"],["AVER","Averett"],["AVILA","Avila"],["AZCH","AZ Christian"],["APU","Azusa Pacific"],["BAK","Baker"],["BW","Baldwin Wall"],["BALL","Ball State"],["BART","Barton"],["BATE","Bates"],["BAY","Baylor"],["BELH","Belhaven"],["BELO","Beloit"],["BST","Bemidji St"],["BEN","Benedict"],["BNIL","Benedictine IL"],["BENT","Bentley"],["BERR","Berry"],["BYKS","Bethany (KS)"],["BCWV","Bethany (WV)"],["BUMN","Bethel (MN)"],["BTTN","Bethel (TN)"],["BCU","Bethune"],["BHSU","Black Hills St"],["BBU","Bloomsburg"],["BLU","Bluefield"],["BLUS","Bluefield St"],["BLF","Bluffton"],["BENC","Bndctn Col"],["BOIS","Boise St"],["BC","Boston College"],["BOW","Bowdoin"],["BOWE","Bowie St"],["BGSU","Bowling Green"],["BRE","Brevard"],["BRI","Bridgewater"],["BRIS","Bridgewater St"],["BBM","Britsh Col"],["BRO","Brockport"],["BRWN","Brown"],["BRY","Bryant"],["BUCK","Bucknell"],["BVU","Buena Vista"],["BUF","Buffalo"],["BSU","Buffalo St"],["BTLR","Butler"],["BYU","BYU"],["CARK","C Arkansas"],["CCSU","C Connecticut"],["CDF","C Methodst"],["CMU","C Michigan"],["UCM","C Missouri"],["FAI","C of Faith"],["UCO","C Oklahoma"],["CWAU","C Washington"],["CAPA","Cal (PA)"],["CLU","Cal Lutheran"],["CP","Cal Poly"],["CAL","California"],["CALU","Calvin"],["CAM","Campbell"],["CBVU","Campbellsville"],["CAPU","Capital"],["CAR","Carleton"],["CGMU","Carn Mellon"],["CRU","Carroll (WI)"],["CN","Carson Newman"],["CCW","Carthage"],["CWRU","Case Western"],["CAT","Catawba"],["CATH","Catholic"],["CTLA","Centenary (LA)"],["CNTC","Central Col"],["CNSU","Central St"],["CCO","Centre"],["CHAD","Chadron St"],["CHAP","Chapman"],["CHSO","Charleston So"],["UCWV","Charleston WV"],["CLT","Charlotte"],["UTC","Chattanooga"],["CHI","Chicago"],["CHST","Chicago St"],["CWAN","Chowan"],["CNU","Chris Newport"],["CIN","Cincinnati"],["CMS","Claremont-M-S"],["CLRN","Clarion"],["CKGA","Clark (GA)"],["CLEM","Clemson"],["CUMBTN","Cmbrlnd TN"],["CONCMI","Cncrdia MI"],["CONCONE","Cncrdia NE"],["USCG","Coast Guard"],["CCU","Coastal"],["COE","Coe"],["CLBY","Colby"],["COLE","Cole"],["COLG","Colgate"],["COI","Coll. of Idaho"],["TCNJ","College of NJ"],["COLO","Colorado"],["COMU","Colorado Mesa"],["CMIN","Colorado Mines"],["CSU","Colorado St"],["COLU","Columbia"],["CONC","Concord"],["CCMN","Concordia (MN)"],["CUW","Concordia (WI)"],["CUC","Concordia Chi"],["CSP","Concordia St P"],["COR","Cornell"],["CNIA","Cornell (IA)"],["CRWN","Crown"],["CSUP","CSU Pueblo"],["CULVE","Culvr-Stck"],["CMBS","Cumberlands"],["CC","Curry"],["DAKOT","Dakota St"],["DWU","Dakota Wes"],["DART","Dartmouth"],["DVPT","Davenport"],["DAV","Davidson"],["DAY","Dayton"],["DEAN","Dean"],["DEF","Defiance"],["DVU","Del Val"],["DEL","Delaware"],["DSU","Delaware St"],["DLST","Delta St"],["DSN","Denison"],["DPU","DePauw"],["DKSN","Dickinson"],["DIC","Dicknsn St"],["DRKE","Drake"],["DBQ","Dubuque"],["DUKE","Duke"],["DUQ","Duquesne"],["EIU","E Illinois"],["EKU","E Kentucky"],["EMU","E Michigan"],["EORE","E Oregon"],["ESU","E Stroudsburg"],["ETBU","E TX Baptist"],["EWU","E Washington"],["ECU","East Carolina"],["ECNU","East Central"],["ETAM","East Texas A&M"],["EU","Eastern"],["ENMU","Eastern NM"],["EDBR","Edinboro"],["EDW","Edward Waters"],["ECSU","Elizabeth City"],["ELMH","Elmhurst"],["ELON","Elon"],["EHC","Emory & Henry"],["EMSU","Emporia St"],["ENDC","Endicott"],["ERSK","Erskine"],["ETSU","ETSU"],["ERKA","Eureka"],["EVA","Evangel"],["FMSU","Fairmont St"],["COLLE","Faith NC"],["FAU","FAU"],["FAULKNER","Faulkner"],["FAYU","Fay'ville St"],["FDUF","FDU Florham"],["FRST","Ferris St"],["FC","Ferrum"],["UF","Findlay"],["FBSU","Fitchburg St"],["FIU","FIU"],["FMU","FL Memorial"],["FLA","Florida"],["FAMU","Florida A&M"],["FSU","Florida St"],["FOR","Fordham"],["FHSU","Fort Hays"],["FLWC","Fort Lewis"],["FVSU","Fort Valley St"],["FRSU","Framingham St"],["FRKL","Franklin"],["FMC","Franklin Marsh"],["FRES","Fresno St"],["FRIE","Friends"],["FP","Frnklin Pierce"],["FSTU","Frostburg St"],["FUR","Furman"],["GASO","GA Southern"],["GLDT","Gallaudet"],["GANN","Gannon"],["GWEB","Gardner-Webb"],["GEN","Geneva"],["GFU","George Fox"],["GMU","George Mason"],["GTWN","Georgetown"],["GTKY","Georgetown KY"],["UGA","Georgia"],["GAST","Georgia St"],["GT","Georgia Tech"],["GTYB","Gettysburg"],["GVLS","Glenville St"],["GRC","Graceland"],["GRAM","Grambling"],["GVSU","Grand Val St"],["GRANDVIEW","Grand View"],["GRNB","Greensboro"],["GRNV","Greenville"],["GRNL","Grinnell"],["GRO","Grove City"],["GLFD","Guilford"],["GAC","Gustavus"],["HAM","Hamilton"],["HMLN","Hamline"],["HSC","Hampden Sydney"],["HAMP","Hampton"],["HNVR","Hanover"],["HSU","Hardin Simmons"],["HARD","Harding"],["HRTW","Hartwick"],["HARV","Harvard"],["HASKELL","Haskell"],["HAW","Hawai'i"],["HDBG","Heidelberg"],["HSTU","Henderson St"],["HDX","Hendrix"],["HLBT","Hilbert"],["HLDL","Hillsdale"],["HIRM","Hiram"],["HBRT","Hobart"],["HOL","Holland College"],["HC","Holy Cross"],["HOPE","Hope"],["HCU","Hou Christian"],["HOU","Houston"],["HOW","Howard"],["HWPU","Howard Payne"],["HVCC","Hudson"],["HNTC","Huntingdon"],["HUSS","Husson"],["IDHO","Idaho"],["IDST","Idaho St"],["ILWU","IL Wesleyan"],["ILL","Illinois"],["ILLC","Illinois Col"],["ILST","Illinois St"],["UIW","Incarnate Word"],["IU","Indiana"],["INST","Indiana St"],["INDY","Indianapolis"],["INWESL","INDWESLYAN"],["IOWA","Iowa"],["ISU","Iowa State"],["ITH","Ithaca"],["IUP","IU Penn"],["JKST","Jackson St"],["JMU","James Madison"],["UJ","Jamestown"],["JXST","Jax State"],["JCU","John Carroll"],["JHU","Johns Hopkins"],["JCSU","Johnson C Smth"],["JUDSO","JUDSON"],["JUN","Juniata"],["KALC","Kalamazoo"],["KU","Kansas"],["KSU","Kansas St"],["KYCHR","KCU"],["KEAN","Kean"],["KEISER","Keiser Univers"],["KENN","Kennesaw St"],["KENT","Kent State"],["UK","Kentucky"],["KYSU","Kentucky St"],["KNY","Kenyon"],["KYSN","Keystone"],["KNGS","King's"],["KNOX","Knox"],["KANSA","KS Weslyan"],["KUTZ","Kutztown"],["KWC","KY Wesleyan"],["LCHR","LA Christian"],["ULV","La Verne"],["LAF","Lafayette"],["LGC","LaGrange"],["LKER","Lake Erie"],["LFC","Lake Forest"],["LKLD","Lakeland"],["LAM","Lamar"],["LANE","Lane College"],["LNGT","Langston"],["LAW","Lawrence"],["LVC","Lebanon Valley"],["LEH","Lehigh"],["LENR","Lenoir Rhyne"],["LC","Lewis & Clark"],["LIB","Liberty"],["LNCA","Lincoln (CA)"],["LNMO","Lincoln (MO)"],["LNPA","Lincoln (PA)"],["LINB","Lind Bellv"],["LIN","Lindenwood"],["LWU","Lindsey Wilson"],["LINF","Linfield"],["LIV","Livingstone"],["LHU","Lock Haven"],["LIU","Long Island"],["LOR","Loras"],["UL","Louisiana"],["LT","Louisiana Tech"],["LOU","Louisville"],["LSU","LSU"],["LUTH","Luther"],["LYCO","Lycoming"],["LYON","Lyon"],["MAC","Macalester"],["MDNN","Madonna"],["ME","Maine"],["UMMA","Maine Maritime"],["MNCH","Manchester"],["MB","Manitoba"],["MNFD","Mansfield"],["MUIN","Marian (IN)"],["MRTT","Marietta"],["MRST","Marist"],["MHU","Mars Hill"],["MRSH","Marshall"],["MLC","Martin Luther"],["MHB","Mary Hardin"],["MD","Maryland"],["MCTN","Maryville (TN)"],["MMT","Mass Maritime"],["MYSU","Mayville St"],["MCD","McDaniel"],["MCK","McKendree"],["MCM","McMurry"],["MCN","McNeese"],["MEM","Memphis"],["MER","Mercer"],["MMA","Merch Marine"],["MERC","Mercyhurst"],["MRMK","Merrimack"],["MU","Methodist"],["MIA","Miami"],["M-OH","Miami OH"],["MICH","Michigan"],["MSU","Michigan St"],["MTU","Michigan Tech"],["MIDB","Middlebury"],["MIDL","Midland"],["MWSU","Midwestern St"],["MILE","Miles"],["MILL","Millersville"],["MILK","Millikin"],["MLSP","Millsaps"],["UMD","Minn Duluth"],["MSUM","Minn Moorhead"],["MNMO","Minn Morris"],["MINN","Minnesota"],["MNST","Minnesota St"],["MINS","Minot St"],["MISE","Misericordia"],["MVSU","Miss Valley St"],["MSST","Mississippi St"],["MIZ","Missouri"],["MOBU","Missouri Bapt"],["MS&T","Missouri S&T"],["MSSU","Missouri So St"],["MOST","Missouri St"],["MIT","MIT"],["MOWE","MO Western"],["MONM","Monmouth"],["MNIL","Monmouth (IL)"],["MONR","Monroe (NY)"],["MONT","Montana"],["MTST","Montana St"],["MCST","Montclair"],["MITE","Monterrey Tech"],["MOR","Moravian"],["MORE","Morehead St"],["MRHO","Morehouse"],["MORG","Morgan St"],["MNGS","Morningside"],["MSJ","Mt St Joseph"],["UMU","Mt Union"],["UMW","MT Western"],["MTSU","MTSU"],["MUHL","Muhlenberg"],["MUR","Murray St"],["MSK","Muskingum"],["NAMU","N American"],["NAU","N Arizona"],["NCC","N Central (IL)"],["UNCO","N Colorado"],["NDSU","N Dakota St"],["NGU","N Greenville"],["NIU","N Illinois"],["NMI","N Michigan"],["UNW","N'Western (MN)"],["NWOK","N'Western (OK)"],["NWST","N'Western St"],["NAVY","Navy"],["NCAT","NC A&T"],["NCCU","NC Central"],["NCSU","NC State"],["NCW","NC Wesleyan"],["NEBK","NE Kearney"],["NESU","NE State"],["NWU","NE Wesleyan"],["NEB","Nebraska"],["NEL","Nelson"],["NEV","Nevada"],["UNE","New England"],["UNH","New Hampshire"],["NHVN","New Haven"],["UNM","New Mexico"],["NMSU","New Mexico St"],["NBRY","Newberry"],["NICH","Nicholls"],["NICC","Nichols"],["NMHU","NM Highlands"],["NORF","Norfolk St"],["UNA","North Alabama"],["UNC","North Carolina"],["UND","North Dakota"],["NPU","North Park"],["UNT","North Texas"],["UNI","Northern Iowa"],["NSU","Northern St"],["NU","Northwestern"],["NWD","Northwood"],["NWCH","Norwich"],["ND","Notre Dame"],["MWMO","NW Missouri St"],["OBE","Oberlin"],["OHIO","Ohio"],["OHDU","Ohio Dominican"],["OHNU","Ohio Northern"],["OSU","Ohio State"],["OWU","Ohio Wesleyan"],["OKBU","OK Baptist"],["OPSU","OK Panhandle"],["OU","Oklahoma"],["OKST","Oklahoma St"],["ODU","Old Dominion"],["MISS","Ole Miss"],["UOO","Olivet"],["ORE","Oregon"],["ORST","Oregon St"],["OTTB","Otterbein"],["OBU","Ouachita Bapt"],["PCLT","Pac Lutheran"],["PACE","Pace"],["PCOR","Pacific (OR)"],["PENN","Penn"],["PSU","Penn State"],["PIKEV","Pikeville"],["PITT","Pitt"],["PTSU","Pittsburg St"],["PLYM","Plymouth St"],["POINT","Point"],["POPI","Pomona Pitzer"],["PRST","Portland St"],["POST","Post"],["PV","Prairie View"],["PRES","Presbyterian"],["PRIN","Princeton"],["PUG","Puget Sound"],["PUR","Purdue"],["QUI","Quincy"],["RMC","Randolph Macon"],["REDL","Redlands"],["RHDT","Reinhardt"],["RPI","Rensselaer"],["URI","Rhode Island"],["RHDS","Rhodes"],["RICE","Rice"],["RICH","Richmond"],["RIP","Ripon"],["RMU","Robert Morris"],["URNY","Rochester (NY)"],["RFU","Rockford"],["RSVT","Roosevelt"],["RHIT","Rose Hulman"],["ROW","Rowan"],["RUTG","Rutgers"],["SAR","S Arkansas"],["SCTS","S Conn St"],["SDST","S Dakota St"],["SIU","S Illinois"],["SNU","S Nazarene"],["SOR","S Oregon"],["SOVA","S Virginia"],["SAC","Sacramento St"],["SHU","Sacred Heart"],["SVSU","Saginaw Valley"],["SANS","Saint Anselm"],["SFPA","Saint Francis"],["SVC","Saint Vincent"],["STX","Saint Xavier"],["SAL","Salisbury"],["SALV","Salve Regina"],["SHSU","Sam Houston"],["SAM","Samford"],["USD","San Diego"],["SDSU","San Diego St"],["SJSU","San Jos\u00e9 St"],["SAV","Savannah St"],["SCST","SC State"],["SDMT","SD Mines"],["SELA","SE Louisiana"],["SEMO","SE Missouri"],["SEOK","SE Oklahoma St"],["SEHI","Seton Hill"],["SEWA","Sewanee"],["SFA","SF Austin"],["SHAW","Shaw"],["SHEN","Shenandoah"],["SHEP","Shepherd"],["SHIP","Shippensburg"],["SHOU","Shorter"],["SHTU","Siena Heights"],["SUCA","Simpson (CA)"],["SCIA","Simpson (IA)"],["SFU","Sioux Falls"],["SRU","Slippery Rock"],["SMU","SMU"],["USA","South Alabama"],["SC","South Carolina"],["SDAK","South Dakota"],["USF","South Florida"],["SEU","Southeastern"],["SOU","Southern"],["USM","Southern Miss"],["SUU","Southern Utah"],["SWU","Southwestern"],["SPR","Springfield"],["STAM","St Ambrose"],["STAU","St Andrews"],["SFIL","St Francis IL"],["SFIN","St Francis IN"],["STJF","St John Fisher"],["STJM","St Johns (MN)"],["USL","St Lawrence"],["STNC","St Norbert"],["OLAF","St Olaf"],["CSS","St Scholastica"],["STMN","St Thomas"],["STAN","Stanford"],["STLG","Sterling"],["STET","Stetson"],["STVS","Stevenson"],["STO","Stonehill"],["STBK","Stony Brook"],["SRST","Sul Ross St"],["NYCL","SUNY Cortland"],["NYER","SUNY Erie"],["NYMT","SUNY Maritime"],["NYMS","SUNY Morrisvle"],["SUSQ","Susquehanna"],["SWBU","SW Baptist"],["SWKS","SW Col (KS)"],["SWMS","SW Minn St"],["SOSU","SW Oklahoma St"],["SYR","Syracuse"],["TAMK","TAMU-Kingsvlle"],["TAR","Tarleton St"],["TLRU","Taylor"],["TCU","TCU"],["TEM","Temple"],["TENN","Tennessee"],["TNST","Tennessee St"],["TNTC","Tennessee Tech"],["TEX","Texas"],["TA&M","Texas A&M"],["TXCL","Texas College"],["TXLU","Texas Lutheran"],["TXSO","Texas Southern"],["TXST","Texas St"],["TTU","Texas Tech"],["CIT","The Citadel"],["THI","Thiel"],["THO","Thomas"],["TMOR","Thomas More"],["TIFF","Tiffin"],["TOL","Toledo"],["TOW","Towson"],["TRNE","Trine"],["TCCT","Trinity (CT)"],["TUTX","Trinity (TX)"],["TBIB","Trinity Bible"],["TROY","Troy"],["TRST","Truman St"],["TUFT","Tufts"],["TULN","Tulane"],["TLSA","Tulsa"],["TUSC","Tusculum"],["TUSK","Tuskegee"],["UFFL","U of Faith"],["UNAM","U of Mexico"],["UAM","UA Monticello"],["UAB","UAB"],["UALB","UAlbany"],["UCD","UC Davis"],["UCF","UCF"],["UCLA","UCLA"],["CONN","UConn"],["ULM","UL Monroe"],["MARY","UMary"],["MASS","UMass"],["MDAR","UMass Dartmth"],["UNCP","UNC Pembroke"],["UNNY","Union"],["UNLV","UNLV"],["UIU","Upper Iowa"],["URSN","Ursinus"],["USC","USC"],["UTM","UT Martin"],["UTPB","UT Prmian Basn"],["UTAH","Utah"],["USU","Utah State"],["UTU","Utah Tech"],["UTEP","UTEP"],["UTIC","Utica"],["UTSA","UTSA"],["UVAW","UVA Wise"],["UWEC","UW-Eau Claire"],["UWL","UW-La Crosse"],["UWO","UW-Oshkosh"],["UWP","UW-Platteville"],["UWRF","UW-River Falls"],["UWSP","UW-Stevens Pt"],["UWST","UW-Stout"],["UWW","UW-Whitewater"],["VUL","VA Lynchburg"],["VALD","Valdosta St"],["VCSU","Valley City St"],["VAL","Valparaiso"],["VAN","Vanderbilt"],["VILL","Villanova"],["UVA","Virginia"],["VSU","Virginia St"],["VT","Virginia Tech"],["VUU","Virginia Union"],["VMI","VMI"],["VTSC","VTSU Castleton"],["WCU","W Carolina"],["WCOL","W Colorado"],["WIU","W Illinois"],["WMU","W Michigan"],["WNE","W New England"],["WVSU","W Virginia St"],["WAB","Wabash"],["WAG","Wagner"],["WAKE","Wake Forest"],["WLDF","Waldorf"],["WLSH","Walsh"],["WRNR","Warner"],["WTBG","Wartburg"],["W&J","Wash & Jeff"],["W&L","Wash and Lee"],["WUMO","Wash St Louis"],["WSBN","Washburn"],["WASH","Washington"],["WSU","Washington St"],["WSMI","Wayne St (MI)"],["WSNE","Wayne St (NE)"],["WAYN","Waynesburg"],["WINT","Webber Int'l"],["WEB","Weber St"],["WSCT","Wesleyan (CT)"],["UWA","West Alabama"],["WCHT","West Chester"],["UWF","West Florida"],["WGA","West Georgia"],["WLU","West Liberty"],["WORU","West Oregon"],["WTAM","West Texas A&M"],["WVU","West Virginia"],["WCSU","WestConn"],["WKU","Western KY"],["WNMU","Western NM"],["WFST","Westfield St"],["WGCU","Westgate Chrst"],["WCMO","Westminster MO"],["WCPA","Westminster PA"],["WCIL","Wheaton (IL)"],["WHLG","Wheeling"],["WHTR","Whittier"],["WHIW","Whitworth"],["WIDE","Widener"],["WILK","Wilkes"],["WLMT","Willamette"],["W&M","William & Mary"],["WJC","William Jewell"],["WPEN","William Penn"],["WLWD","William Woods"],["WLM","Williams"],["WMSN","Williamson"],["WCOH","Wilmington OH"],["WINU","Wingate"],["WNST","Winona St"],["WSSU","Winston-Salem"],["WLC","Wisc Lutheran"],["WIS","Wisconsin"],["WITT","Wittenberg"],["WPU","Wm Paterson"],["WOF","Wofford"],["WOO","Wooster"],["WORC","Worcester St"],["WPI","WPI"],["WVWC","WV Wesleyan"],["WVUT","WVU Tech"],["WYBU","Wylnd Baptist"],["WYO","Wyoming"],["YALE","Yale"],["YSU","Youngstown St"]],
  ncaab: [["ACU","Abilene Chrstn"],["AF","Air Force"],["AKR","Akron"],["ALA","Alabama"],["AAMU","Alabama A&M"],["ALST","Alabama St"],["ALCN","Alcorn St"],["AMER","American"],["APP","App State"],["UAPB","AR-Pine Bluff"],["ARIZ","Arizona"],["ASU","Arizona St"],["ARK","Arkansas"],["ARST","Arkansas St"],["ARMY","Army"],["AUB","Auburn"],["APSU","Austin Peay"],["CSUB","Bakersfield"],["BALL","Ball State"],["BAY","Baylor"],["BELL","Bellarmine"],["BEL","Belmont"],["BCU","Bethune"],["BING","Binghamton"],["BOIS","Boise St"],["BC","Boston College"],["BU","Boston U"],["BGSU","Bowling Green"],["BRAD","Bradley"],["BRWN","Brown"],["BRY","Bryant"],["BUCK","Bucknell"],["BUF","Buffalo"],["BTLR","Butler"],["BYU","BYU"],["CARK","C Arkansas"],["CCSU","C Connecticut"],["CMU","C Michigan"],["CBU","CA Baptist"],["CP","Cal Poly"],["CAL","California"],["CAM","Campbell"],["CAN","Canisius"],["COFC","Charleston"],["CHSO","Charleston So"],["CLT","Charlotte"],["UTC","Chattanooga"],["CHST","Chicago St"],["CIN","Cincinnati"],["CLEM","Clemson"],["CLE","Cleveland St"],["CCU","Coastal"],["COLG","Colgate"],["COLO","Colorado"],["CSU","Colorado St"],["COLU","Columbia"],["COPP","Coppin St"],["COR","Cornell"],["CREI","Creighton"],["CSUN","CSU Northridge"],["DART","Dartmouth"],["DAV","Davidson"],["DAY","Dayton"],["DEL","Delaware"],["DSU","Delaware St"],["DEN","Denver"],["DEP","DePaul"],["DETM","Detroit Mercy"],["DRKE","Drake"],["DREX","Drexel"],["DUKE","Duke"],["DUQ","Duquesne"],["EIU","E Illinois"],["EKU","E Kentucky"],["EMU","E Michigan"],["EWU","E Washington"],["ECU","East Carolina"],["ETAM","East Texas A&M"],["ELON","Elon"],["ETSU","ETSU"],["EVAN","Evansville"],["FAIR","Fairfield"],["FAU","FAU"],["FDU","FDU"],["FGCU","FGCU"],["FIU","FIU"],["FLA","Florida"],["FAMU","Florida A&M"],["FSU","Florida St"],["FOR","Fordham"],["FRES","Fresno St"],["CSUF","Fullerton"],["FUR","Furman"],["GW","G Washington"],["GASO","GA Southern"],["GWEB","Gardner-Webb"],["GMU","George Mason"],["GTWN","Georgetown"],["UGA","Georgia"],["GAST","Georgia St"],["GT","Georgia Tech"],["GONZ","Gonzaga"],["GRAM","Grambling"],["GCU","Grand Canyon"],["GB","Green Bay"],["HAMP","Hampton"],["HARV","Harvard"],["HAW","Hawai'i"],["HPU","High Point"],["HOF","Hofstra"],["HC","Holy Cross"],["HCU","Hou Christian"],["HOU","Houston"],["HOW","Howard"],["IDHO","Idaho"],["IDST","Idaho St"],["ILL","Illinois"],["ILST","Illinois St"],["UIW","Incarnate Word"],["IU","Indiana"],["INST","Indiana St"],["IONA","Iona"],["IOWA","Iowa"],["ISU","Iowa State"],["IUIN","IU Indy"],["JKST","Jackson St"],["JAX","Jacksonville"],["JMU","James Madison"],["JXST","Jax State"],["KU","Kansas"],["KC","Kansas City"],["KSU","Kansas St"],["KENN","Kennesaw St"],["KENT","Kent State"],["UK","Kentucky"],["LAS","La Salle"],["LAF","Lafayette"],["LAM","Lamar"],["LEM","Le Moyne"],["LEH","Lehigh"],["LIB","Liberty"],["LIN","Lindenwood"],["LIP","Lipscomb"],["LR","Little Rock"],["LMU","LMU"],["LBSU","Long Beach St"],["LIU","Long Island"],["LONG","Longwood"],["UL","Louisiana"],["LT","Louisiana Tech"],["LOU","Louisville"],["LUC","Loyola Chicago"],["L-MD","Loyola MD"],["LSU","LSU"],["NOLA","LSU N Orleans"],["ME","Maine"],["MAN","Manhattan"],["MRST","Marist"],["MARQ","Marquette"],["MRSH","Marshall"],["MD","Maryland"],["MCN","McNeese"],["UMES","MD Eastern"],["MEM","Memphis"],["MER","Mercer"],["MERC","Mercyhurst"],["MRMK","Merrimack"],["MIA","Miami"],["M-OH","Miami OH"],["MICH","Michigan"],["MSU","Michigan St"],["MILW","Milwaukee"],["MINN","Minnesota"],["MVSU","Miss Valley St"],["MSST","Mississippi St"],["MIZ","Missouri"],["MOST","Missouri St"],["MONM","Monmouth"],["MONT","Montana"],["MTST","Montana St"],["MORE","Morehead St"],["MORG","Morgan St"],["MSM","Mount St Marys"],["MTSU","MTSU"],["MUR","Murray St"],["NAU","N Arizona"],["UNCO","N Colorado"],["NDSU","N Dakota St"],["NIU","N Illinois"],["NKU","N Kentucky"],["NWST","N'Western St"],["NAVY","Navy"],["NCAT","NC A&T"],["NCCU","NC Central"],["NCSU","NC State"],["NEB","Nebraska"],["NEV","Nevada"],["UNH","New Hampshire"],["NHVN","New Haven"],["UNM","New Mexico"],["NMSU","New Mexico St"],["NIA","Niagara"],["NICH","Nicholls"],["NJIT","NJIT"],["NORF","Norfolk St"],["UNA","North Alabama"],["UNC","North Carolina"],["UND","North Dakota"],["UNF","North Florida"],["UNT","North Texas"],["NE","Northeastern"],["UNI","Northern Iowa"],["NU","Northwestern"],["ND","Notre Dame"],["OAK","Oakland"],["OHIO","Ohio"],["OSU","Ohio State"],["OU","Oklahoma"],["OKST","Oklahoma St"],["ODU","Old Dominion"],["MISS","Ole Miss"],["OMA","Omaha"],["ORU","Oral Roberts"],["ORE","Oregon"],["ORST","Oregon St"],["PAC","Pacific"],["PENN","Penn"],["PSU","Penn State"],["PEPP","Pepperdine"],["PITT","Pitt"],["PORT","Portland"],["PRST","Portland St"],["PV","Prairie View"],["PRES","Presbyterian"],["PRIN","Princeton"],["PROV","Providence"],["PUR","Purdue"],["PFW","Purdue FW"],["QUC","Queens"],["QUIN","Quinnipiac"],["RAD","Radford"],["URI","Rhode Island"],["RICE","Rice"],["RICH","Richmond"],["RID","Rider"],["RMU","Robert Morris"],["RUTG","Rutgers"],["SDST","S Dakota St"],["SIU","S Illinois"],["USI","S Indiana"],["SAC","Sacramento St"],["SHU","Sacred Heart"],["JOES","Saint Joseph's"],["SLU","Saint Louis"],["SMC","Saint Mary's"],["SPU","Saint Peter's"],["SHSU","Sam Houston"],["SAM","Samford"],["USD","San Diego"],["SDSU","San Diego St"],["SF","San Francisco"],["SJSU","San Jos\u00e9 St"],["UCSB","Santa Barbara"],["SCU","Santa Clara"],["SCST","SC State"],["UPST","SC Upstate"],["SELA","SE Louisiana"],["SEMO","SE Missouri"],["SEA","Seattle U"],["HALL","Seton Hall"],["SFA","SF Austin"],["SIE","Siena"],["SIUE","SIUE"],["SMU","SMU"],["USA","South Alabama"],["SC","South Carolina"],["SDAK","South Dakota"],["USF","South Florida"],["SOU","Southern"],["USM","Southern Miss"],["SUU","Southern Utah"],["SBU","St Bonaventure"],["SJU","St John's"],["STMN","St Thomas"],["STAN","Stanford"],["STET","Stetson"],["STO","Stonehill"],["STBK","Stony Brook"],["SYR","Syracuse"],["TAR","Tarleton St"],["TCU","TCU"],["TEM","Temple"],["TENN","Tennessee"],["TNST","Tennessee St"],["TNTC","Tennessee Tech"],["TEX","Texas"],["TA&M","Texas A&M"],["AMCC","Texas A&M-CC"],["TXSO","Texas Southern"],["TXST","Texas St"],["TTU","Texas Tech"],["CIT","The Citadel"],["TOL","Toledo"],["TOW","Towson"],["TROY","Troy"],["TULN","Tulane"],["TLSA","Tulsa"],["UAB","UAB"],["UALB","UAlbany"],["UCD","UC Davis"],["UCI","UC Irvine"],["UCR","UC Riverside"],["UCSD","UC San Diego"],["UCF","UCF"],["UCLA","UCLA"],["CONN","UConn"],["UIC","UIC"],["ULM","UL Monroe"],["MASS","UMass"],["UML","UMass Lowell"],["UMBC","UMBC"],["UNCA","UNC Asheville"],["UNCG","UNC Greensboro"],["UNCW","UNC Wilmington"],["UNLV","UNLV"],["USC","USC"],["UTA","UT Arlington"],["UTM","UT Martin"],["RGV","UT Rio Grande"],["UTAH","Utah"],["USU","Utah State"],["UTU","Utah Tech"],["UVU","Utah Valley"],["UTEP","UTEP"],["UTSA","UTSA"],["VAL","Valparaiso"],["VAN","Vanderbilt"],["VCU","VCU"],["UVM","Vermont"],["VILL","Villanova"],["UVA","Virginia"],["VT","Virginia Tech"],["VMI","VMI"],["WCU","W Carolina"],["WIU","W Illinois"],["WMU","W Michigan"],["WAG","Wagner"],["WAKE","Wake Forest"],["WASH","Washington"],["WSU","Washington St"],["WEB","Weber St"],["UWF","West Florida"],["WGA","West Georgia"],["WVU","West Virginia"],["WKU","Western KY"],["WICH","Wichita St"],["W&M","William & Mary"],["WIN","Winthrop"],["WIS","Wisconsin"],["WOF","Wofford"],["WRST","Wright St"],["WYO","Wyoming"],["XAV","Xavier"],["YALE","Yale"],["YSU","Youngstown St"]],
  nhl: [["COL","Avalanche"],["CHI","Blackhawks"],["CBJ","Blue Jackets"],["STL","Blues"],["BOS","Bruins"],["MTL","Canadiens"],["VAN","Canucks"],["WSH","Capitals"],["NJ","Devils"],["ANA","Ducks"],["CGY","Flames"],["PHI","Flyers"],["VGK","Golden Knights"],["CAR","Hurricanes"],["NYI","Islanders"],["WPG","Jets"],["LA","Kings"],["SEA","Kraken"],["TB","Lightning"],["UTAH","Mammoth"],["TOR","Maple Leafs"],["EDM","Oilers"],["FLA","Panthers"],["PIT","Penguins"],["NSH","Predators"],["NYR","Rangers"],["DET","Red Wings"],["BUF","Sabres"],["OTT","Senators"],["SJ","Sharks"],["DAL","Stars"],["MIN","Wild"]],
  mls: [["ATL","Atlanta"],["ATX","Austin"],["MTL","CF Montr\u00e9al"],["CLT","Charlotte"],["CHI","Chicago"],["CIN","Cincinnati"],["COL","Colorado"],["CLB","Columbus"],["DC","D.C. United"],["DAL","Dallas"],["HOU","Houston"],["SKC","Kansas City"],["LA","LA Galaxy"],["LAFC","LAFC"],["MIA","Miami"],["MIN","Minnesota"],["NSH","Nashville"],["NE","New England"],["NYC","NYCFC"],["ORL","Orlando"],["PHI","Philadelphia"],["POR","Portland"],["RBNY","Red Bull NY"],["RSL","Salt Lake"],["SD","San Diego"],["SJ","San Jose"],["SEA","Seattle"],["STL","St. Louis"],["TOR","Toronto"],["VAN","Vancouver"]]
};

const HOME_TEAMS = {
  'America/Los_Angeles': { nfl:['LAR','LAC'], nba:['LAL','LAC'], mlb:['LAD','LAA'], nhl:['LA'], mls:['LA','LAFC'], ncaaf:['USC','UCLA'], ncaab:['USC','UCLA'] },
  'America/Phoenix': { nfl:['ARI'], nba:['PHX'], mlb:['ARI'], ncaaf:['ASU'], ncaab:['ASU'] },
  'America/Denver': { nfl:['DEN'], nba:['DEN'], mlb:['COL'], nhl:['COL'], mls:['COL'], ncaaf:['COLO'], ncaab:['COLO'] },
  'America/Chicago': { nfl:['CHI'], nba:['CHI'], mlb:['CHC','CWS'], nhl:['CHI'], mls:['CHI'], ncaaf:['NU'], ncaab:['NU'] },
  'America/New_York': { nfl:['NYG','NYJ'], nba:['NYK','BKN'], mlb:['NYY','NYM'], nhl:['NYR','NYI','NJ'], mls:['NYC','RBNY'], ncaaf:['RUTG'], ncaab:['SJU'] },
  'America/Detroit': { nfl:['DET'], nba:['DET'], mlb:['DET'], nhl:['DET'], ncaaf:['MICH','MSU'], ncaab:['MICH','MSU'] },
  'America/Indiana/Indianapolis': { nfl:['IND'], nba:['IND'], ncaaf:['IU','PUR'], ncaab:['IU','PUR'] },
  'America/Toronto': { nba:['TOR'], mlb:['TOR'], nhl:['TOR'], mls:['TOR'] },
  'America/Vancouver': { nhl:['VAN'], mls:['VAN'] },
  'America/Edmonton': { nhl:['EDM'] },
  'America/Winnipeg': { nhl:['WPG'] },
  'America/Montreal': { nhl:['MTL'], mls:['MTL'] }
};

function defaultFavoriteTeams() {
  let tz = '';
  try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) {}
  const local = HOME_TEAMS[tz] || {};
  const favs = [];
  for (const lg of ['nfl', 'nba', 'mlb', 'nhl', 'mls', 'ncaaf', 'ncaab']) {
    const wanted = local[lg] && local[lg].length ? local[lg] : [TEAMS[lg][0][0]];
    for (const abbr of wanted) {
      const found = (TEAMS[lg] || []).find(t => t[0] === abbr);
      if (found) favs.push({ league: lg, abbr: found[0], name: found[1] });
    }
    if (!favs.some(f => f.league === lg) && TEAMS[lg] && TEAMS[lg][0]) {
      favs.push({ league: lg, abbr: TEAMS[lg][0][0], name: TEAMS[lg][0][1] });
    }
  }
  return favs;
}

let teamPick = new Set();
let clockPick = [];
let leagueOn = new Set();
let leagueRest = new Set();
let teamTab = 'nfl';
let hydrating = false;
let saveTimer = null;
const LEAGUE_TABS = [['nfl','NFL'],['nba','NBA'],['mlb','MLB'],['nhl','NHL'],['mls','MLS'],['ncaaf','NCAAF'],['ncaab','NCAAB']];

let settings = { ...defaultSettings };
let newsItems = [];
let sportsItems = [];
let stockItems = [];
let weatherData = null;
let rotationTimers = {};

function loadSettings() {
  try {
    const saved = localStorage.getItem('newsDashboardSettings');
    if (saved) settings = { ...defaultSettings, ...JSON.parse(saved) };
  } catch (e) {}
  ensureWidgets();
  if ((settings.leagueCatalogVersion || 0) < 3) {
    settings.sportsLeagues = settings.sportsLeagues || [];
    settings.restLeagues = Array.isArray(settings.restLeagues) ? settings.restLeagues : ['nfl', 'nba', 'mlb', 'ncaaf', 'ncaab'];
    for (const lg of ['ncaaf', 'ncaab', 'nhl', 'mls']) {
      if (!settings.sportsLeagues.includes(lg)) settings.sportsLeagues.push(lg);
      if (!settings.restLeagues.includes(lg)) settings.restLeagues.push(lg);
    }
    settings.leagueCatalogVersion = 3;
    saveSettings();
  }
  if ((settings.stockListVersion || 0) < 1) {
    settings.stocks = Array.isArray(settings.stocks) ? settings.stocks : defaultSettings.stocks.slice();
    if (!settings.stocks.some(s => String(s).toUpperCase() === 'ANT')) settings.stocks.push('ANT');
    settings.stockListVersion = 1;
    saveSettings();
  }
  if ((settings.teamDefaultVersion || 0) < 1) {
    if (!Array.isArray(settings.favoriteTeams) || !settings.favoriteTeams.length) {
      settings.favoriteTeams = defaultFavoriteTeams();
      settings.restLeagues = [];
    }
    settings.teamDefaultVersion = 1;
    saveSettings();
  }
  if (!Array.isArray(settings.restLeagues)) settings.restLeagues = [];
  if (!Array.isArray(settings.motiveSources) || !settings.motiveSources.length) {
    settings.motiveSources = defaultSettings.motiveSources.slice();
  }
  if ((settings.canvasDefaultVersion || 0) < 2) {
    settings.canvas = { ...defaultSettings.canvas, ...(settings.canvas || {}), mode: 'fixed', columns: 6, rows: 3 };
    settings.canvasDefaultVersion = 2;
    saveSettings();
  }
  if (!Array.isArray(settings.businessFeeds) || !settings.businessFeeds.length) {
    settings.businessFeeds = BUSINESS_FEEDS.map(feed => feed[0]);
  }
}

function saveSettings() {
  try {
    localStorage.setItem('newsDashboardSettings', JSON.stringify(settings));
  } catch (e) {
    console.warn('Could not save settings (sandboxed environment):', e.message);
  }
}

function updateClock() {
  const now = new Date();
  document.getElementById('clock').textContent = now.toLocaleString(undefined, {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'
  });
  if (typeof paintStockSession === 'function') paintStockSession();
  if (typeof renderClocks === 'function') {
    if (document.querySelector('#clocks-content .clock-card')) tickClocks();
    else renderClocks();
  }
}

function rssImage(item) {
  const nodes = item.getElementsByTagName('*');
  const bad = /pixel|spacer|placeholder|1x1|tracking|logo|icon|favicon|blank\./i;
  for (const el of nodes) {
    const name = (el.localName || el.nodeName || '').toLowerCase();
    if (!/content|thumbnail|enclosure/.test(name)) continue;
    const url = el.getAttribute('url') || el.getAttribute('href') || '';
    if (/^https?:/i.test(url) && !/\.(mp3|mp4|m4a)(\?|$)/i.test(url) && !bad.test(url)) return url;
  }
  const blob = [...nodes].map(el => el.textContent || '').join('\n');
  const match = blob.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match && !bad.test(match[1]) ? match[1] : '';
}

function bindThumbs(root) {
  root.querySelectorAll('img.news-thumb, img.headline-img').forEach(img => {
    const refit = () => root._refit && root._refit();
    const drop = () => {
      const link = img.closest('a.headline-img-link');
      (link || img).remove();
      refit();
    };
    const keep = () => {
      if (img.naturalWidth < 48 || img.naturalHeight < 48) drop();
      else img.classList.remove('thumb-wait');
    };
    img.classList.add('thumb-wait');
    if (img.complete) {
      if (img.naturalWidth) keep();
      else drop();
    } else {
      img.addEventListener('load', keep, { once: true });
      img.addEventListener('error', drop, { once: true });
    }
  });
}

async function fetchRSS(url) {
  // Skip known-bad Google News RSS feeds
  if (url.includes('news.google.com')) {
    return [];
  }

  const proxies = [PROXY, 'https://corsproxy.io/?'];
  for (const proxy of proxies) {
    try {
      const target = proxy.endsWith('?') ? proxy + encodeURIComponent(url) : proxy + url;
      const res = await fetch(target, { credentials: 'omit' });
      if (!res.ok) {
        if (res.status === 503) continue;
        throw new Error(res.status);
      }
      const text = await res.text();
      const parser = new DOMParser();
      const xml = parser.parseFromString(text, 'text/xml');
      const items = [...xml.querySelectorAll('item')].slice(0, 24).map(item => {
        const image = rssImage(item);
        const desc = item.querySelector('description')?.textContent || '';
        const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch (e) { return url; } })();
        const named = [
          ['foxnews', 'Fox'], ['cnn.', 'CNN'], ['reuters', 'Reuters'], ['bbc.', 'BBC'],
          ['latimes', 'LA Times'], ['nytimes', 'NY Times'], ['axios', 'Axios'], ['npr.org', 'NPR'],
          ['timesofisrael', 'Times of Israel'], ['dw.com', 'DW'], ['france24', 'France 24'],
          ['cbc.ca', 'CBC'], ['abc.net.au', 'ABC'], ['nhk.or.jp', 'NHK'], ['indiatimes', 'Times of India'],
          ['chicagotribune', 'Chicago Tribune'], ['sfchronicle', 'SF Chronicle'], ['seattletimes', 'Seattle Times'],
          ['bostonglobe', 'Boston Globe'], ['miamiherald', 'Miami Herald'], ['houstonchronicle', 'Houston Chronicle'],
          ['washingtonpost', 'Washington Post'], ['cnbc.com', 'CNBC']
        ];
        const feedSource = named.find(([key]) => host.includes(key));
        const rssSource = (item.querySelector('source')?.textContent || '').replace(/<[^>]*>/g, '').trim();
        const source = rssSource || (feedSource ? feedSource[1] : host.split('.')[0]);
        return {
          title: decodeEntities(item.querySelector('title')?.textContent || ''),
          link: item.querySelector('link')?.textContent || '',
          pubDate: item.querySelector('pubDate')?.textContent || '',
          image,
          summary: decodeEntities(desc.replace(/<[^>]*>/g, '').slice(0, 180).trim()),
          source: decodeEntities(source)
        };
      });
      if (items.length) return items;
    } catch (e) {}
  }
  return [];
}

async function loadNews(quiet) {
  const content = document.getElementById('news-content');
  if (!quiet) content.innerHTML = '<div class="loading">Loading news…</div>';
  const feeds = [];
  settings.outlets.forEach(outlet => {
    settings.categories.forEach(cat => {
      const feed = outletFeeds[outlet]?.[cat] || outletFeeds[outlet]?.latest;
      if (feed && !feeds.includes(feed)) feeds.push(feed);
    });
  });
  const results = await Promise.all(feeds.map(fetchRSS));
  newsItems = results.flat().filter(i => i.title).slice(0, 60);
  // Filter by max age
  const maxAgeMs = (settings.maxNewsAgeHours || 24) * 60 * 60 * 1000;
  const now = Date.now();
  newsItems = newsItems.filter(i => {
    if (!i.pubDate) return true;
    const t = new Date(i.pubDate).getTime();
    return !isNaN(t) && (now - t) < maxAgeMs;
  });
  // simple dedupe by title
  const seen = new Set();
  newsItems = newsItems.filter(i => {
    if (seen.has(i.title)) return false;
    seen.add(i.title);
    return true;
  });
  renderNews();
}

const fitNudge = { news: 0, local: 0, intl: 0, sports: 0, sportnews: 0, stocks: 0, markets: 0, tech: 0, clocks: 0 };
const fitBoost = { news: 0, local: 0, intl: 0, sports: 0, sportnews: 0, stocks: 0, markets: 0, tech: 0, clocks: 0 };
const fitCeiling = { news: 0, local: 0, intl: 0, sports: 0, sportnews: 0, stocks: 0, markets: 0, tech: 0, clocks: 0 };

function nextPageStart(start, total, visible) {
  const size = Math.max(1, visible);
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.floor((start || 0) / size) % pages;
  return ((current + 1) % pages) * size;
}

function rotationMs(key, count) {
  const byArticle = ['news', 'local', 'intl', 'sportnews', 'sports', 'tech', 'headlines'];
  if (byArticle.includes(key)) return Math.max(1, count || 1) * 15000;
  const byRefresh = ['markets'];
  if (byRefresh.includes(key)) {
    const sec = parseInt(settings.widgets?.[key]?.refreshSeconds, 10);
    if (sec >= 5) return sec * 1000;
  }
  return (settings.rotationSeconds || 10) * 1000;
}

function dotsHtml(total, visible, start, key, shown) {
  if (total <= visible) return '';
  const pages = Math.max(1, Math.ceil(total / visible));
  const current = Math.floor(start / visible) % pages;
  const onScreen = shown == null ? Math.min(visible, Math.max(0, total - start)) : shown;
  const ms = rotationMs(key, onScreen);
  const dots = Array.from({ length: pages }, (_, i) => {
    const at = i * visible;
    const on = i === current;
    return `<button type="button" class="dot${on ? ' on' : ''}" data-rot="${key}" data-start="${at}" onclick="jumpRotation('${key}', ${at})"${on ? ` style="--rot-ms:${ms}ms;animation-duration:${ms}ms" aria-current="true"` : ''} aria-label="Page ${i + 1}"></button>`;
  }).join('');
  return `<div class="rot-dots">${dots}</div>`;
}

function jumpRotation(key, start) {
  const at = Number(start) || 0;
  clearInterval(rotationTimers[key]);
  clearTimeout(rotationTimers[key + 'Wait']);
  const go = {
    news: () => { window.newsStart = at; renderNews(); },
    local: () => { window.localStart = at; renderLocalNews(); },
    intl: () => { window.intlStart = at; renderIntlNews(); },
    sports: () => { window.sportsStart = at; renderSports(); },
    sportnews: () => { window.sportnewsStart = at; renderSportNews(); },
    stocks: () => { window.stocksStart = at; renderStocks(); },
    clocks: () => { window.clocksStart = at; renderClocks(); },
    tech: () => { window.techStart = at; renderTech(); },
    headlines: () => { window.headlineStart = at; renderHeadlines(); },
    markets: () => { window.marketsStart = at; renderMarkets(); }
  };
  if (go[key]) go[key]();
}

function zoomForCount(key) {
  const saved = settings.widgets?.[key]?.zoom;
  if (saved && saved !== 'auto') return Math.min(1, Math.max(0.5, (parseInt(saved, 10) || 100) / 100));
  return (window.panelZoom && window.panelZoom[key]) || 1;
}

function howMany(el, itemH, key) {
  const h = el.clientHeight;
  if (h < 40) return 0;
  const factor = zoomForCount(key);
  const scaled = Math.max(28, itemH * factor);
  const usable = Math.max(scaled, h - 26);
  let n = Math.max(1, Math.floor(usable / scaled));
  n = n - (fitNudge[key] || 0) + (fitBoost[key] || 0);
  if (fitCeiling[key]) n = Math.min(n, fitCeiling[key] - 1);
  return Math.max(1, n);
}

function applyWidgetZoom(el, key, render) {
  if (!el || !el.childNodes.length) return;
  let wrap = el.querySelector(':scope > .zoom-fit');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.className = 'zoom-fit';
    while (el.firstChild) wrap.appendChild(el.firstChild);
    el.appendChild(wrap);
  }
  const apply = (z) => {
    const zoom = Math.max(0.5, Math.min(1, z || 1));
    wrap.style.transform = `scale(${zoom})`;
    wrap.style.width = (100 / zoom) + '%';
    wrap.style.height = (100 / zoom) + '%';
    return zoom;
  };
  const manual = settings.widgets?.[key]?.zoom;
  if (manual && manual !== 'auto') {
    apply((parseInt(manual, 10) || 100) / 100);
    return;
  }
  apply(1);
  const contentH = wrap.scrollHeight;
  const viewH = el.clientHeight;
  const need = contentH > 8 ? viewH / contentH : 1;
  if (need >= 0.98) return;
  const z = apply(need);
  if (render && !el._zoomPass && z < 0.98) {
    el._zoomPass = true;
    window.panelZoom = window.panelZoom || {};
    window.panelZoom[key] = z;
    render();
    el._zoomPass = false;
    return true;
  }
  return false;
}

function tightenIfOverflow(el, key, render) {
  if (applyWidgetZoom(el, key, render)) return;
  const scroller = el.querySelector('.items-scroller');
  if (!scroller) return;
  let cards = [...scroller.children].filter(node => node.classList && node.classList.contains('item'));
  if (!cards.length) cards = [...scroller.querySelectorAll('.clock-card')];
  if (cards.length < 2) return;
  const box = el.getBoundingClientRect();
  const dots = el.querySelector('.rot-dots');
  const dotsTop = dots ? dots.getBoundingClientRect().top : box.bottom;
  const limit = Math.min(box.bottom, dotsTop) - 2;
  let cut = 0;
  for (let i = 0; i < cards.length; i++) {
    if (cards[i].getBoundingClientRect().bottom > limit) {
      cut = cards.length - i;
      break;
    }
  }
  if (!cut && scroller.scrollHeight > scroller.clientHeight + 4) cut = 1;
  if (cut > 0 && (fitNudge[key] || 0) < 24) {
    fitNudge[key] = (fitNudge[key] || 0) + cut;
    render();
  }
}

function settleList(el, key, render, total) {
  if (settleList.depth > 24) return;
  if (applyWidgetZoom(el, key, render)) return;
  const scroller = el.querySelector('.items-scroller');
  if (!scroller) return;
  const cards = [...scroller.children].filter(node => node.classList && node.classList.contains('item'));
  if (!cards.length) return;
  const box = el.getBoundingClientRect();
  const dots = el.querySelector('.rot-dots');
  const limit = Math.min(box.bottom, dots ? dots.getBoundingClientRect().top : box.bottom) - 4;
  let overflow = 0;
  for (let i = 0; i < cards.length; i++) {
    if (cards[i].getBoundingClientRect().bottom > limit + 1) {
      overflow = cards.length - i;
      break;
    }
  }
  if (!overflow && scroller.scrollHeight > scroller.clientHeight + 6) overflow = 1;
  if (overflow > 0 && (fitNudge[key] || 0) < 30) {
    const nextCeiling = cards.length;
    if (fitCeiling[key] === nextCeiling && cards.length <= 1) return;
    fitCeiling[key] = nextCeiling;
    fitNudge[key] = (fitNudge[key] || 0) + overflow;
    settleList.depth++;
    try { render(); } finally { settleList.depth--; }
    return;
  }
  const last = cards[cards.length - 1].getBoundingClientRect();
  const gap = limit - last.bottom;
  const cardH = last.height || 64;
  const next = cards.length + 1;
  if (gap > Math.max(48, cardH * 0.82) && next <= total && next !== fitCeiling[key] && (fitBoost[key] || 0) < 20) {
    fitBoost[key] = (fitBoost[key] || 0) + 1;
    settleList.depth++;
    try { render(); } finally { settleList.depth--; }
  }
}
settleList.depth = 0;

function renderNews() {
  const el = document.getElementById('news-content');
  if (!newsItems.length) {
    el.innerHTML = '<div class="error">No news available. Check settings or try later.</div>';
    return;
  }
  const itemH = 96;
  const visible = howMany(el, itemH, 'news');
  if (!visible) { requestAnimationFrame(renderNews); return; }
  const start = Math.floor((window.newsStart || 0) / visible) * visible;
  window.newsStart = start;
  const slice = newsItems.slice(start, start + visible);
  const outletLogos = {
    Fox: 'https://www.google.com/s2/favicons?domain=foxnews.com&sz=32',
    CNN: 'https://www.google.com/s2/favicons?domain=cnn.com&sz=32',
    Reuters: 'https://www.google.com/s2/favicons?domain=reuters.com&sz=32'
  };
  el.innerHTML = `
    <div class="items-scroller slide-container" style="transition: transform 0.45s ease, opacity 0.3s ease;">
      ${slice.map(item => `
        <div class="item news-item">
          ${item.image ? `<img class="news-thumb" src="${safeUrl(item.image)}" alt="" onerror="this.style.display='none'">` : ''}
          <div class="news-headline"><img src="${outletLogos[item.source] || ''}" alt="" onerror="this.style.display='none'"><a href="${safeUrl(item.link)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a></div>
          ${item.summary ? `<div class="meta summary" style="margin-top:0.2rem;opacity:0.85;">${escapeHtml(item.summary)}${item.summary.length >= 180 ? '…' : ''}</div>` : ''}
          <div class="meta">${escapeHtml(item.source)} · ${item.pubDate ? new Date(item.pubDate).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) : ''}</div>
        </div>
      `).join('')}
    </div>
    ${dotsHtml(newsItems.length, visible, start, 'news')}
  `;
  el._refit = () => settleList(el, 'news', renderNews, newsItems.length);
  bindThumbs(el);
  settleList(el, 'news', renderNews, newsItems.length);
  clearInterval(rotationTimers.news);
  clearTimeout(rotationTimers.newsWait);
  if (newsItems.length > visible) {
    rotationTimers.news = setInterval(() => {
      const container = el.querySelector('.slide-container');
      if (container) {
        container.style.transform = 'translateX(-8px)';
        container.style.opacity = '0.4';
      }
      rotationTimers.newsWait = setTimeout(() => {
        window.newsStart = nextPageStart(window.newsStart || 0, newsItems.length, visible);
        renderNews();
      }, 220);
    }, rotationMs('news', slice.length));
  }
}

let localNewsItems = [];
let intlNewsItems = [];

async function loadLocalNews(quiet) {
  const content = document.getElementById('local-news-content');
  if (!quiet) content.innerHTML = '<div class="loading">Loading local news…</div>';
  const loc = (settings.localNewsLocation || settings.weatherLocation || 'Los Angeles').toLowerCase();
  const cityFeeds = [
    [['los angeles', 'la'], 'https://www.latimes.com/local/rss2.0.xml'],
    [['new york', 'nyc', 'brooklyn'], 'https://rss.nytimes.com/services/xml/rss/nyt/NYRegion.xml'],
    [['chicago'], 'https://www.chicagotribune.com/arcio/rss/category/news/'],
    [['san francisco', 'sf', 'bay area'], 'https://www.sfchronicle.com/rss/feed/Local-News-429.php'],
    [['seattle'], 'https://www.seattletimes.com/seattle-news/feed/'],
    [['boston'], 'https://www.bostonglobe.com/rss/metro'],
    [['miami'], 'https://www.miamiherald.com/news/local/index.rss'],
    [['houston'], 'https://www.houstonchronicle.com/rss/feed/News-270.php'],
    [['washington', 'dc'], 'https://feeds.washingtonpost.com/rss/local']
  ];
  let items = [];
  for (const [keys, feed] of cityFeeds) {
    if (keys.some(key => loc.includes(key))) {
      items = await fetchRSS(feed);
      if (items.length) break;
    }
  }
  if (!items.length) items = await fetchRSS('https://feeds.bbci.co.uk/news/world/us_and_canada/rss.xml');
  localNewsItems = items.slice(0, 30);
  const maxAgeMs = (settings.maxNewsAgeHours || 24) * 60 * 60 * 1000;
  const now = Date.now();
  localNewsItems = localNewsItems.filter(i => {
    if (!i.pubDate) return true;
    const t = new Date(i.pubDate).getTime();
    return !isNaN(t) && (now - t) < maxAgeMs;
  });
  renderLocalNews();
}

function renderLocalNews() {
  const el = document.getElementById('local-news-content');
  if (!localNewsItems.length) {
    el.innerHTML = '<div class="error">No local news available.</div>';
    return;
  }
  const itemH = 68;
  const visible = howMany(el, itemH, 'local');
  if (!visible) { requestAnimationFrame(renderLocalNews); return; }
  const start = Math.floor((window.localStart || 0) / visible) * visible;
  window.localStart = start >= localNewsItems.length ? 0 : start;
  const slice = localNewsItems.slice(window.localStart, window.localStart + visible);
  el.innerHTML = `<div class="items-scroller">${slice.map(item => `
    <div class="item news-item">
      ${item.image ? `<img class="news-thumb" src="${safeUrl(item.image)}" alt="" onerror="this.style.display='none'">` : ''}
      <div class="news-headline"><a href="${safeUrl(item.link)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a></div>
        ${item.summary ? `<div class="meta summary">${escapeHtml(item.summary)}</div>` : ''}
        <div class="meta">${[item.source, item.pubDate ? new Date(item.pubDate).toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'}) : ''].filter(Boolean).join(' · ')}</div>
    </div>
  `).join('')}</div>${dotsHtml(localNewsItems.length, visible, start, 'local')}`;
  el._refit = () => settleList(el, 'local', renderLocalNews, localNewsItems.length);
  bindThumbs(el);
  settleList(el, 'local', renderLocalNews, localNewsItems.length);
  clearInterval(rotationTimers.local);
  if (localNewsItems.length > visible) {
    rotationTimers.local = setInterval(() => {
      window.localStart = nextPageStart(window.localStart || 0, localNewsItems.length, visible);
      renderLocalNews();
    }, rotationMs('local', slice.length));
  }
}

async function loadIntlNews(quiet) {
  const content = document.getElementById('intl-news-content');
  if (!quiet) content.innerHTML = '<div class="loading">Loading international news…</div>';
  const country = (settings.intlCountry || 'US').toUpperCase();
  if (country === 'ALL') {
    // Aggregate a few major international sources
    const urls = [
      'https://feeds.bbci.co.uk/news/world/rss.xml',
      'https://www.timesofisrael.com/feed/',
      'https://rss.dw.com/rdf/rss-en-all'
    ];
    const results = await Promise.all(urls.map(fetchRSS));
    intlNewsItems = results.flat().filter(i => i.title).slice(0, 30);
  } else {
    const countryFeeds = {
      US: 'https://feeds.npr.org/1001/rss.xml',
      GB: 'https://feeds.bbci.co.uk/news/rss.xml',
      CA: 'https://www.cbc.ca/cmlink/rss-topstories',
      AU: 'https://www.abc.net.au/news/feed/51120/rss.xml',
      DE: 'https://rss.dw.com/rdf/rss-en-all',
      FR: 'https://www.france24.com/en/rss',
      IL: 'https://www.timesofisrael.com/feed/',
      JP: 'https://www3.nhk.or.jp/rss/news/cat0.xml',
      IN: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms',
      BR: 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml',
      MX: 'https://feeds.bbci.co.uk/news/world/latin_america/rss.xml'
    };
    let url = countryFeeds[country] || 'https://feeds.bbci.co.uk/news/world/rss.xml';
    intlNewsItems = await fetchRSS(url);
  }
  const maxAgeMs = (settings.maxNewsAgeHours || 24) * 60 * 60 * 1000;
  const now = Date.now();
  intlNewsItems = intlNewsItems.filter(i => {
    if (!i.pubDate) return true;
    const t = new Date(i.pubDate).getTime();
    return !isNaN(t) && (now - t) < maxAgeMs;
  }).slice(0, 30);
  renderIntlNews();
}

function renderIntlNews() {
  const el = document.getElementById('intl-news-content');
  if (!intlNewsItems.length) {
    el.innerHTML = '<div class="error">No international news available.</div>';
    return;
  }
  const countryLabel = settings.intlCountry === 'all' ? 'All Countries' : (document.querySelector(`#intl-country option[value="${settings.intlCountry}"]`)?.textContent || settings.intlCountry);
  const itemH = 74;
  const visible = howMany(el, itemH, 'intl');
  if (!visible) { requestAnimationFrame(renderIntlNews); return; }
  const start = Math.floor((window.intlStart || 0) / visible) * visible;
  window.intlStart = start >= intlNewsItems.length ? 0 : start;
  const slice = intlNewsItems.slice(window.intlStart, window.intlStart + visible);
  el.innerHTML = `<div class="items-scroller"><div class="meta" style="margin-bottom:0.4rem;font-weight:600;">${countryLabel}</div>${slice.map(item => `
    <div class="item news-item">
      ${item.image ? `<img class="news-thumb" src="${safeUrl(item.image)}" alt="" onerror="this.style.display='none'">` : ''}
      <div class="news-headline"><a href="${safeUrl(item.link)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a></div>
        ${item.summary ? `<div class="meta summary">${escapeHtml(item.summary)}</div>` : ''}
        <div class="meta">${[item.source, item.pubDate ? new Date(item.pubDate).toLocaleString([], {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'}) : ''].filter(Boolean).join(' · ')}</div>
    </div>
  `).join('')}</div>${dotsHtml(intlNewsItems.length, visible, start, 'intl')}`;
  el._refit = () => settleList(el, 'intl', renderIntlNews, intlNewsItems.length);
  bindThumbs(el);
  settleList(el, 'intl', renderIntlNews, intlNewsItems.length);
  clearInterval(rotationTimers.intl);
  if (intlNewsItems.length > visible) {
    rotationTimers.intl = setInterval(() => {
      window.intlStart = nextPageStart(window.intlStart || 0, intlNewsItems.length, visible);
      renderIntlNews();
    }, rotationMs('intl', slice.length));
  }
}

let sportNewsItems = [];

async function loadSportNews(quiet) {
  const content = document.getElementById('sportnews-content');
  if (!content) return;
  if (!quiet) content.innerHTML = '<div class="loading">Loading sports news…</div>';
  const leagues = (settings.sportNewsLeagues && settings.sportNewsLeagues.length)
    ? settings.sportNewsLeagues
    : Object.keys(leagueMap);
  const results = await Promise.all(leagues.map(async lg => {
    const info = leagueMap[lg];
    if (!info) return [];
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${info.sport}/${info.league}/news?limit=8`);
      if (!res.ok) return [];
      const data = await res.json();
      return (data.articles || []).map(article => {
        const image = (article.images || []).find(img => img.url) || {};
        return {
          title: decodeEntities(article.headline || ''),
          summary: decodeEntities((article.description || '').replace(/<[^>]*>/g, '').trim()),
          link: article.links?.web?.href || '',
          image: image.url || '',
          source: `ESPN · ${info.name}`,
          pubDate: article.published || article.lastModified || ''
        };
      });
    } catch (e) {
      return [];
    }
  }));
  const maxAgeMs = (settings.maxNewsAgeHours || 24) * 60 * 60 * 1000;
  const now = Date.now();
  const seen = new Set();
  sportNewsItems = results.flat().filter(item => {
    if (!item.title || seen.has(item.title)) return false;
    seen.add(item.title);
    if (!item.pubDate) return true;
    const t = new Date(item.pubDate).getTime();
    return !Number.isNaN(t) && now - t < maxAgeMs;
  }).sort((a, b) => new Date(b.pubDate || 0) - new Date(a.pubDate || 0));
  if (!quiet) window.sportnewsStart = 0;
  renderSportNews();
}

function renderSportNews() {
  const el = document.getElementById('sportnews-content');
  if (!el) return;
  if (!sportNewsItems.length) {
    el.innerHTML = '<div class="error">No sports news. Choose feeds in Settings.</div>';
    return;
  }
  const itemH = 96;
  const visible = howMany(el, itemH, 'sportnews');
  if (!visible) { requestAnimationFrame(renderSportNews); return; }
  const start = Math.floor((window.sportnewsStart || 0) / visible) * visible;
  window.sportnewsStart = start >= sportNewsItems.length ? 0 : start;
  const slice = sportNewsItems.slice(window.sportnewsStart, window.sportnewsStart + visible);
  el.innerHTML = `<div class="items-scroller">${slice.map(item => `
    <div class="item news-item">
      ${item.image ? `<img class="news-thumb" src="${safeUrl(item.image)}" alt="" onerror="this.style.display='none'">` : ''}
      <div class="news-headline"><img src="https://www.google.com/s2/favicons?domain=espn.com&sz=32" alt="" onerror="this.style.display='none'"><a href="${safeUrl(item.link)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a></div>
      ${item.summary ? `<div class="meta summary" style="margin-top:0.2rem;opacity:0.85;">${escapeHtml(item.summary)}</div>` : ''}
      <div class="meta">${escapeHtml(item.source)}${item.pubDate ? ' · ' + new Date(item.pubDate).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</div>
    </div>
  `).join('')}</div>${dotsHtml(sportNewsItems.length, visible, window.sportnewsStart, 'sportnews')}`;
  el._refit = () => settleList(el, 'sportnews', renderSportNews, sportNewsItems.length);
  bindThumbs(el);
  settleList(el, 'sportnews', renderSportNews, sportNewsItems.length);
  clearInterval(rotationTimers.sportnews);
  clearTimeout(rotationTimers.sportnewsWait);
  if (sportNewsItems.length > visible) {
    rotationTimers.sportnews = setInterval(() => {
      window.sportnewsStart = nextPageStart(window.sportnewsStart || 0, sportNewsItems.length, visible);
      renderSportNews();
    }, rotationMs('sportnews', slice.length));
  }
}

let ambientData = null;

function windCardinal(deg) {
  const n = Number(deg);
  if (!Number.isFinite(n)) return '';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round(((n % 360) + 360) % 360 / 22.5) % 16];
}

function ambientNum(value, digits) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return n.toFixed(digits);
}

function ambientCredential(value) {
  const key = String(value || '').trim();
  return /^[A-Za-z0-9]{16,128}$/.test(key) ? key : '';
}

async function loadAmbient(quiet) {
  const content = document.getElementById('ambient-content');
  if (!content) return;
  if (!quiet) content.innerHTML = '<div class="loading">Loading station…</div>';
  const app = ambientCredential(settings.ambientAppKey);
  const api = ambientCredential(settings.ambientApiKey);
  const typed = String(settings.ambientAppKey || '').trim() || String(settings.ambientApiKey || '').trim();
  if (typed && (!app || !api)) {
    content.innerHTML = '<div class="error">Enter both Ambient Weather keys, or clear them to use the default station.</div>';
    return;
  }
  const bases = window.ambientBases || [
    '/api/ambient',
    'https://my-dashboard.henri-isenberg.workers.dev/api/ambient'
  ];
  const headers = {};
  if (app && api) {
    headers['x-ambient-app-key'] = app;
    headers['x-ambient-api-key'] = api;
  }
  let data = null;
  for (const base of bases) {
    try {
      const res = await fetch(base, { credentials: 'omit', headers });
      if (!res.ok) continue;
      data = await res.json();
      if (data && data.tempf != null) {
        window.ambientBases = [base];
        break;
      }
      data = null;
    } catch (e) {}
  }
  if (!data) {
    content.innerHTML = '<div class="error">Home station is unavailable.</div>';
    return;
  }
  ambientData = data;
  renderAmbient();
}

function renderAmbient() {
  const el = document.getElementById('ambient-content');
  if (!el || !ambientData) return;
  const d = ambientData;
  const nameEl = document.querySelector('#ambient-panel .ambient-station');
  if (nameEl) nameEl.textContent = d.name || 'Home Station';
  const wind = windCardinal(d.winddir);
  const updated = d.date ? new Date(d.date) : (d.dateutc ? new Date(d.dateutc) : null);
  const when = updated && !Number.isNaN(updated.getTime())
    ? updated.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : '';
  const tile = (label, value, hero) => `<div class="ambient-tile${hero ? ' hero' : ''}"><div class="k">${label}</div><div class="v">${value}</div></div>`;
  el.innerHTML = `<div class="ambient-grid">
    ${tile('Outdoor', `${ambientNum(d.tempf, 1)}°F`, true)}
    ${tile('Feels like', `${ambientNum(d.feelsLike, 0)}°F`)}
    ${tile('Humidity', `${ambientNum(d.humidity, 0)}%`)}
    ${tile('Dew point', `${ambientNum(d.dewPoint, 0)}°F`)}
    ${tile('Wind', `${ambientNum(d.windspeedmph, 1)} mph`)}
    ${tile('Gust', `${ambientNum(d.windgustmph, 1)} mph`)}
    ${tile('Direction', wind ? `${wind} ${Math.round(Number(d.winddir))}°` : '—')}
    ${tile('Rain today', `${ambientNum(d.dailyrainin, 2)} in`)}
    ${tile('Rain rate', `${ambientNum(d.hourlyrainin, 2)} in/hr`)}
    ${tile('Pressure', `${ambientNum(d.baromrelin, 2)} in`)}
    ${tile('UV', ambientNum(d.uv, 0))}
    ${tile('Solar', `${ambientNum(d.solarradiation, 0)} W/m²`)}
    ${tile('Indoor', `${ambientNum(d.tempinf, 1)}°F`)}
    ${tile('Indoor humidity', `${ambientNum(d.humidityin, 0)}%`)}
  </div>${when ? `<div class="ambient-updated">Updated ${when}</div>` : ''}`;
  applyWidgetZoom(el, 'ambient');
}

async function loadSports(quiet) {
  const content = document.getElementById('sports-content');
  if (!quiet) content.innerHTML = '<div class="loading">Loading scores…</div>';
  await ensureSportsTimeZone();
  const promises = settings.sportsLeagues.map(async lg => {
    const info = leagueMap[lg];
    if (!info) return [];
    try {
      const url = `https://site.api.espn.com/apis/site/v2/sports/${info.sport}/${info.league}/scoreboard`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      return (data.events || []).map(ev => mapSportsEvent(lg, info, ev));
    } catch (e) {
      console.warn('Sports fetch failed', lg, e);
      return [];
    }
  });
  const results = await Promise.all(promises);
  let games = results.flat();
  const extras = await Promise.all((settings.favoriteTeams || []).map(fav => favoriteWindowGames(fav)));
  extras.flat().filter(Boolean).forEach(g => {
    const key = game => `${game.leagueKey}|${game.away}|${game.home}|${(game.date || '').slice(0, 10)}`;
    const dup = games.some(x => key(x) === key(g));
    if (!dup) games.push(g);
  });
  sportsItems = orderSports(games.filter(g => gameInWindow(g)));
  await fillMissingRecords(sportsItems);
  if (!quiet) window.sportsStart = 0;
  renderSports();
  armSportsLiveRefresh();
}

function teamLogo(team) {
  return team?.logo || team?.logos?.[0]?.href || '';
}

function scoreText(score, upcoming) {
  if (score == null || score === '') return upcoming ? '' : '-';
  if (typeof score === 'object') {
    if (score.displayValue != null && score.displayValue !== '') return String(score.displayValue);
    if (score.value != null) return String(score.value);
    return upcoming ? '' : '-';
  }
  return String(score);
}

function recordText(side) {
  const recs = side?.records || [];
  const total = recs.find(r => r.type === 'total' || r.name === 'overall') || recs[0];
  return total?.summary || '';
}

function gameInWindow(game, now = Date.now()) {
  if (!game) return false;
  if (typeof now !== 'number' || now < 1e11) now = Date.now();
  const t = Date.parse(game.date);
  const recentMs = 36 * 60 * 60 * 1000;
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  if (game.isLive || game.state === 'in') return true;
  if (Number.isNaN(t)) return false;
  const upcoming = game.scheduledNext || game.isUpcoming || game.state === 'pre' || t > now;
  if (upcoming) return t >= now - 60 * 60 * 1000 && t - now <= weekMs;
  return t <= now && now - t <= recentMs;
}

let sportsTimeZone = '';
let sportsTzFromDevice = false;
let sportsTzKey = '';

function sportsWhen(dateStr) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const opts = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  };
  if (sportsTimeZone) opts.timeZone = sportsTimeZone;
  return d.toLocaleString([], opts);
}

function finalDateLabel(dateStr) {
  return sportsWhen(dateStr) || 'Final';
}

function scheduleLabel(dateStr) {
  return sportsWhen(dateStr) || 'Scheduled';
}

function readDevicePosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 5000,
      maximumAge: 30 * 60 * 1000
    });
  });
}

async function tzFromCoords(lat, lon) {
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&timezone=auto&forecast_days=1&current=temperature_2m`);
  if (!res.ok) return '';
  const data = await res.json();
  return data.timezone || '';
}

async function tzFromWeatherLocation() {
  const name = (settings.weatherLocation || 'Los Angeles').trim();
  const loc = name.toLowerCase();
  if (!name || loc === 'la' || loc.includes('los angeles')) return 'America/Los_Angeles';
  try {
    const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1`);
    if (geoRes.ok) {
      const geo = await geoRes.json();
      const hit = geo.results && geo.results[0];
      if (hit && hit.timezone) return hit.timezone;
      if (hit) return tzFromCoords(hit.latitude, hit.longitude);
    }
  } catch (e) {}
  return (weatherData && weatherData.timezone) || '';
}

async function deviceTimeZone() {
  if (!navigator.geolocation) return '';
  try {
    if (navigator.permissions && navigator.permissions.query) {
      const perm = await navigator.permissions.query({ name: 'geolocation' });
      if (perm.state === 'denied') return '';
    }
  } catch (e) {}
  try {
    const pos = await readDevicePosition();
    return await tzFromCoords(pos.coords.latitude, pos.coords.longitude);
  } catch (e) {
    return '';
  }
}

async function ensureSportsTimeZone() {
  const key = sportsTzFromDevice ? 'device' : `weather:${settings.weatherLocation || ''}`;
  if (sportsTimeZone && sportsTzKey === key) return sportsTimeZone;
  const device = await deviceTimeZone();
  if (device) {
    sportsTimeZone = device;
    sportsTzFromDevice = true;
    sportsTzKey = 'device';
    return sportsTimeZone;
  }
  sportsTimeZone = await tzFromWeatherLocation();
  sportsTzFromDevice = false;
  sportsTzKey = `weather:${settings.weatherLocation || ''}`;
  return sportsTimeZone;
}

function mapSportsEvent(lg, info, ev) {
  const comp = ev.competitions?.[0] || {};
  const comps = comp.competitors || [];
  const home = comps.find(c => c.homeAway === 'home') || comps[1] || {};
  const away = comps.find(c => c.homeAway === 'away') || comps[0] || {};
  const statusType = ev.status?.type || comp.status?.type || {};
  const date = ev.date || comp.date || '';
  const parsed = Date.parse(date);
  const isLive = statusType.state === 'in';
  const isUpcoming = statusType.state === 'pre' || (!statusType.state && !Number.isNaN(parsed) && parsed > Date.now());
  const period = ev.status?.period || comp.status?.period || '';
  const clock = ev.status?.displayClock || comp.status?.displayClock || '';
  const detail = statusType.shortDetail || statusType.detail || statusType.description || '';
  const awayAbbr = away?.team?.abbreviation || '';
  const homeAbbr = home?.team?.abbreviation || '';
  const awayName = away?.team?.displayName || away?.team?.shortDisplayName || '';
  const homeName = home?.team?.displayName || home?.team?.shortDisplayName || '';
  return {
    league: info.name,
    leagueKey: lg,
    away: awayAbbr || away?.team?.shortDisplayName || 'Away',
    home: homeAbbr || home?.team?.shortDisplayName || 'Home',
    awayName,
    homeName,
    awayScore: scoreText(away?.score, isUpcoming),
    homeScore: scoreText(home?.score, isUpcoming),
    awayRecord: recordText(away),
    homeRecord: recordText(home),
    awayLogo: teamLogo(away?.team),
    homeLogo: teamLogo(home?.team),
    awayId: away?.team?.id || '',
    homeId: home?.team?.id || '',
    status: detail,
    isLive,
    isUpcoming,
    state: statusType.state || '',
    period,
    clock,
    date,
    favorite: isFavoriteTeam(lg, awayAbbr, homeAbbr, awayName, homeName),
    statusDetail: isLive ? (detail || (clock ? `Q${period} ${clock}` : 'Live')) : (isUpcoming ? scheduleLabel(date) : finalDateLabel(date))
  };
}

function gameHasFavorite(game, fav) {
  if (!fav || game.leagueKey !== fav.league) return false;
  const abbr = normAbbr(fav.league, fav.abbr);
  const away = normAbbr(game.leagueKey, game.away);
  const home = normAbbr(game.leagueKey, game.home);
  if (abbr && (abbr === away || abbr === home)) return true;
  const name = (fav.name || '').toLowerCase();
  if (!name) return false;
  return (game.awayName || '').toLowerCase().includes(name) || (game.homeName || '').toLowerCase().includes(name);
}

async function favoriteWindowGames(fav) {
  const info = leagueMap[fav.league];
  if (!info || !fav.abbr) return [];
  try {
    const url = `https://site.api.espn.com/apis/site/v2/sports/${info.sport}/${info.league}/teams/${encodeURIComponent(fav.abbr.toLowerCase())}/schedule`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    const teamRecord = data.team?.recordSummary || '';
    const abbr = normAbbr(fav.league, fav.abbr);
    const now = Date.now();
    const mapped = (data.events || []).map(ev => mapSportsEvent(fav.league, info, ev));
    const recent = mapped.filter(g => {
      const t = Date.parse(g.date);
      if (Number.isNaN(t) || t > now || g.state === 'pre') return false;
      if (g.isLive || g.state === 'in') return true;
      if (g.isUpcoming) return false;
      return now - t <= 36 * 60 * 60 * 1000;
    }).sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
    const finalGame = recent.find(g => !g.isLive && g.state !== 'in');
    const liveGame = recent.find(g => g.isLive || g.state === 'in');
    const latest = [];
    if (finalGame) latest.push(finalGame);
    if (liveGame && liveGame !== finalGame) latest.push(liveGame);
    const next = mapped
      .filter(g => {
        const t = Date.parse(g.date);
        return !g.isLive && !Number.isNaN(t) && t > now && t - now <= 7 * 24 * 60 * 60 * 1000;
      })
      .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0];
    const rows = latest.slice();
    latest.forEach(g => { g.recentResult = !g.isLive; });
    if (next && !latest.some(g => (g.date || '').slice(0, 10) === (next.date || '').slice(0, 10) && g.away === next.away && g.home === next.home)) {
      next.scheduledNext = true;
      next.isUpcoming = true;
      next.statusDetail = scheduleLabel(next.date);
      rows.push(next);
    }
    return rows.map(g => {
      g.favorite = true;
      if (teamRecord && abbr === normAbbr(g.leagueKey, g.away) && !g.awayRecord) g.awayRecord = teamRecord;
      if (teamRecord && abbr === normAbbr(g.leagueKey, g.home) && !g.homeRecord) g.homeRecord = teamRecord;
      if (!g.isLive && !g.isUpcoming) g.statusDetail = finalDateLabel(g.date);
      return g;
    });
  } catch (e) {
    console.warn('Favorite games failed', fav.abbr, e);
    return [];
  }
}

function espnDateKey(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(date);
  const get = type => parts.find(part => part.type === type)?.value || '';
  return `${get('year')}${get('month')}${get('day')}`;
}

async function fillMissingRecords(games) {
  const groups = new Map();
  games.forEach(game => {
    if ((game.awayRecord && game.homeRecord) || !game.date) return;
    const day = espnDateKey(game.date);
    if (!day) return;
    const key = `${game.leagueKey}:${day}`;
    if (!groups.has(key)) groups.set(key, { leagueKey: game.leagueKey, day, games: [] });
    groups.get(key).games.push(game);
  });
  await Promise.all([...groups.values()].map(async group => {
    const info = leagueMap[group.leagueKey];
    if (!info) return;
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${info.sport}/${info.league}/scoreboard?dates=${group.day}`);
      if (!res.ok) return;
      const data = await res.json();
      const byTeams = new Map();
      (data.events || []).forEach(ev => {
        const mapped = mapSportsEvent(group.leagueKey, info, ev);
        byTeams.set(`${normAbbr(group.leagueKey, mapped.away)}|${normAbbr(group.leagueKey, mapped.home)}`, mapped);
      });
      group.games.forEach(game => {
        const hit = byTeams.get(`${normAbbr(game.leagueKey, game.away)}|${normAbbr(game.leagueKey, game.home)}`);
        if (!hit) return;
        if (!game.awayRecord) game.awayRecord = hit.awayRecord;
        if (!game.homeRecord) game.homeRecord = hit.homeRecord;
      });
    } catch (e) {
      console.warn('Record lookup failed', group.leagueKey, group.day, e);
    }
  }));
}

function armSportsLiveRefresh() {
  if (window.sportsLiveTimer) return;
  window.sportsLiveTimer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (settings.widgets.sports && settings.widgets.sports.visible === false) return;
    if (!sportsItems.some(g => g.isLive)) return;
    loadSports(true);
  }, 30000);
}

function normAbbr(league, abbr) {
  const a = (abbr || '').toUpperCase();
  const alias = {
    nfl: { WSH: 'WAS', LA: 'LAR', JAC: 'JAX' },
    nba: { GS: 'GSW', NY: 'NYK', SA: 'SAS', NO: 'NOP', UTAH: 'UTA', PHO: 'PHX', BK: 'BKN', WSH: 'WAS' },
    mlb: { OAK: 'ATH', AZ: 'ARI', CHW: 'CWS', SFG: 'SF', TBR: 'TB', KCR: 'KC', SDP: 'SD', WAS: 'WSH', WSN: 'WSH' }
  };
  return (alias[league] && alias[league][a]) || a;
}

function isFavoriteTeam(league, away, home, awayName, homeName) {
  const favs = settings.favoriteTeams || [];
  if (!favs.length) return false;
  const a = normAbbr(league, away);
  const h = normAbbr(league, home);
  const names = [awayName, homeName].map(n => (n || '').toLowerCase());
  return favs.some(t => {
    if (t.league !== league) return false;
    if (t.abbr === a || t.abbr === h) return true;
    const name = (t.name || '').toLowerCase();
    if (name.length < 4) return false;
    return names.some(n => n === name || n.startsWith(name + ' ') || n.endsWith(' ' + name));
  });
}

function orderSports(games) {
  const used = new Set();
  const ordered = [];
  (settings.favoriteTeams || []).forEach((fav, index) => {
    const mine = games.filter(g => !used.has(g) && gameHasFavorite(g, fav));
    if (!mine.length) return;
    const live = mine.filter(g => g.isLive).sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0));
    const recent = mine.filter(g => !g.isLive && !g.isUpcoming && !g.scheduledNext)
      .sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0));
    const next = mine.filter(g => !g.isLive && (g.scheduledNext || g.isUpcoming))
      .sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0));
    const block = [];
    if (live[0]) block.push(live[0]);
    if (recent[0] && !block.some(g => g.date === recent[0].date && g.away === recent[0].away && g.home === recent[0].home)) block.push(recent[0]);
    if (next[0] && !block.some(g => g.date === next[0].date && g.away === next[0].away && g.home === next[0].home)) block.push(next[0]);
    block.forEach(g => {
      g.favorite = true;
      g.blockId = `${fav.league}:${fav.abbr}:${index}`;
      used.add(g);
      ordered.push(g);
    });
  });
  const restOn = g => (settings.restLeagues || []).includes(g.leagueKey) && (settings.sportsLeagues || []).includes(g.leagueKey);
  games.filter(g => !used.has(g) && restOn(g)).forEach((g, i) => {
    g.blockId = `rest:${g.leagueKey}:${g.date}:${g.away}:${g.home}:${i}`;
    ordered.push(g);
  });
  return ordered;
}

function sportsPages(visible) {
  const blocks = [];
  sportsItems.forEach(game => {
    const id = game.blockId || `${game.leagueKey}:${game.date}:${game.away}:${game.home}`;
    const last = blocks[blocks.length - 1];
    if (last && last.id === id) last.rows.push(game);
    else blocks.push({ id, rows: [game], live: !!game.isLive });
  });
  const live = sportsItems.filter(g => g.isLive);
  const pinCount = visible >= 3 ? Math.min(live.length, visible - 2) : 0;
  const pinned = live.slice(0, pinCount);
  const rotating = [];
  blocks.forEach(block => {
    const rows = block.rows.filter(g => !pinned.includes(g));
    if (rows.length) rotating.push(rows);
  });
  if (!rotating.length) {
    const pages = [];
    for (let i = 0; i < live.length; i += visible) pages.push(live.slice(i, i + visible));
    return pages.length ? pages : [[]];
  }
  const slots = Math.max(1, visible - pinned.length);
  const pages = [];
  let page = [];
  rotating.forEach(rows => {
    let chunk = rows.slice();
    while (chunk.length) {
      const room = slots - page.length;
      if (room <= 0) {
        pages.push(pinned.concat(page));
        page = [];
        continue;
      }
      if (chunk.length > room && page.length) {
        pages.push(pinned.concat(page));
        page = [];
        continue;
      }
      const take = chunk.splice(0, room);
      page.push(...take);
      if (page.length === slots) {
        pages.push(pinned.concat(page));
        page = [];
      }
    }
  });
  if (page.length) pages.push(pinned.concat(page));
  return pages;
}

function sportsCards() {
  const cards = [];
  const now = Date.now();
  const weekMs = 7 * 24 * 60 * 60 * 1000;
  const recentMs = 36 * 60 * 60 * 1000;
  (settings.favoriteTeams || []).forEach(fav => {
    const mine = sportsItems.filter(g => gameHasFavorite(g, fav));
    const live = mine.find(g => g.isLive);
    const recent = mine.filter(g => {
      if (g.isLive || g.isUpcoming || g.scheduledNext || g.state === 'pre') return false;
      const t = Date.parse(g.date);
      return !Number.isNaN(t) && t <= now && now - t <= recentMs;
    }).sort((a, b) => (Date.parse(b.date) || 0) - (Date.parse(a.date) || 0))[0];
    const next = mine.filter(g => {
      if (g.isLive) return false;
      const t = Date.parse(g.date);
      return !Number.isNaN(t) && t > now && t - now <= weekMs;
    }).sort((a, b) => (Date.parse(a.date) || 0) - (Date.parse(b.date) || 0))[0];
    const games = [];
    if (recent && recent !== live) games.push(recent);
    if (live) games.push(live);
    if (next && next !== live && next !== recent) games.push(next);
    if (games.length) cards.push({ fav, games });
  });
  const owned = new Set(cards.flatMap(card => card.games));
  sportsItems.filter(g => !owned.has(g) && gameInWindow(g)).forEach(g => cards.push({ fav: null, games: [g] }));
  cards.sort((a, b) => {
    const rank = card => card.games.some(g => !g.isLive && !g.isUpcoming && !g.scheduledNext && g.state !== 'pre') ? 0 : (card.games.some(g => g.isLive) ? 1 : 2);
    return rank(a) - rank(b);
  });
  return cards;
}

function renderSports() {
  const el = document.getElementById('sports-content');
  const cards = sportsCards();
  if (!cards.length) {
    el.innerHTML = `<div class="error">${(settings.favoriteTeams || []).length ? 'No games for your favorite teams right now.' : 'No games available right now.'}</div>`;
    return;
  }
  const itemH = 84;
  const visible = howMany(el, itemH, 'sports');
  if (!visible) { requestAnimationFrame(renderSports); return; }
  const rows = [];
  cards.forEach(card => card.games.forEach(game => rows.push({ game, fav: card.fav, live: !!game.isLive })));
  const liveRows = rows.filter(row => row.live);
  const restRows = rows.filter(row => !row.live);
  const pinCount = rows.length > liveRows.length || liveRows.length > 1
    ? Math.min(3, liveRows.length, Math.max(0, visible - 1))
    : 0;
  const pinned = liveRows.slice(0, pinCount);
  const rotating = restRows.concat(liveRows.slice(pinCount));
  const slots = Math.max(1, visible - pinned.length);
  const pages = [];
  if (rotating.length) {
    for (let i = 0; i < rotating.length; i += slots) pages.push(rotating.slice(i, i + slots));
  } else pages.push([]);
  const page = (window.sportsStart || 0) % pages.length;
  const shown = pinned.concat(pages[page]);
  const side = (abbr, score, record, logo, favorite, flip, showScore) => `
    <div class="sport-side${flip ? ' sport-home' : ''}">
      ${logo ? `<img src="${logo}" alt="" onerror="this.style.display='none'">` : ''}
      <div>
        <div class="sport-name">${favorite ? '★ ' : ''}${abbr}${showScore && score !== '' ? ` <strong>${score}</strong>` : ''}</div>
        ${record ? `<div class="sport-rec">${record}</div>` : ''}
      </div>
    </div>`;
  const line = g => {
    const showScore = !g.isUpcoming || g.isLive;
    return `<div class="sport-line${g.isLive ? ' sport-live' : ''}${g.favorite ? ' sport-fav' : ''}">
      ${side(g.away, g.awayScore, g.awayRecord, g.awayLogo, isFavoriteTeam(g.leagueKey, g.away, '', g.awayName, ''), false, showScore)}
      <span class="sport-mid">–</span>
      ${side(g.home, g.homeScore, g.homeRecord, g.homeLogo, isFavoriteTeam(g.leagueKey, '', g.home, '', g.homeName), true, showScore)}
      <div class="meta sport-status${g.isLive ? ' live' : ''}">
        ${g.isLive ? '🔴 LIVE · ' : (g.isUpcoming ? 'NEXT · ' : 'FINAL · ')}${escapeHtml(g.league)}<br>${escapeHtml(g.statusDetail || g.status)}
      </div>
    </div>`;
  };
  let lastFav = '';
  el.innerHTML = `<div class="items-scroller">${shown.map(row => {
    const favKey = row.fav ? `${row.fav.league}:${row.fav.abbr}` : '';
    const showHeader = !!(favKey && favKey !== lastFav);
    lastFav = favKey;
    return `<div class="item sport-card${row.live ? ' sport-pinned' : ''}">${showHeader ? `<div class="sport-team">${row.fav.name} · ${row.fav.league.toUpperCase()}</div>` : ''}${line(row.game)}</div>`;
  }).join('')}</div>${dotsHtml(pages.length, 1, page, 'sports', shown.length)}`;
  tightenIfOverflow(el, 'sports', renderSports);
  clearInterval(rotationTimers.sports);
  clearTimeout(rotationTimers.sportsWait);
  if (pages.length > 1) {
    rotationTimers.sports = setInterval(() => {
      const el = document.getElementById('sports-content');
      el.classList.add('fading');
      rotationTimers.sportsWait = setTimeout(() => {
        window.sportsStart = ((window.sportsStart || 0) + 1) % pages.length;
        renderSports();
        el.classList.remove('fading');
      }, 200);
    }, rotationMs('sports', shown.length));
  }
}

async function loadWeather(quiet) {
  const content = document.getElementById('weather-content');
  if (!quiet) content.innerHTML = '<div class="loading">Loading weather…</div>';
  try {
    let latitude = 34.0522, longitude = -118.2437, name = 'Los Angeles', country = 'US';
    const loc = (settings.weatherLocation || '').toLowerCase();
    // Fast path for default LA
    if (loc.includes('los angeles') || loc === 'la' || loc === '') {
      // use hardcoded
    } else {
      // Try geocode with short timeout
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000);
        const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(settings.weatherLocation)}&count=1`, { signal: controller.signal });
        clearTimeout(timeoutId);
        if (geoRes.ok) {
          const geo = await geoRes.json();
          if (geo.results?.length) {
            ({ latitude, longitude, name, country } = geo.results[0]);
          }
        }
      } catch (e) {
        console.warn('Geocode failed, using LA fallback');
      }
    }
    const controller2 = new AbortController();
    const timeoutId2 = setTimeout(() => controller2.abort(), 12000);
    let wRes;
    try {
      wRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,moon_phase&timezone=auto&forecast_days=7&forecast_hours=18&temperature_unit=fahrenheit&wind_speed_unit=mph`, { signal: controller2.signal });
    } catch (e) {
      clearTimeout(timeoutId2);
      const retry = new AbortController();
      const retryTimer = setTimeout(() => retry.abort(), 12000);
      try {
        wRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m&hourly=temperature_2m,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,moon_phase&timezone=auto&forecast_days=7&forecast_hours=18&temperature_unit=fahrenheit&wind_speed_unit=mph`, { signal: retry.signal });
      } finally {
        clearTimeout(retryTimer);
      }
    }
    clearTimeout(timeoutId2);
    if (!wRes.ok) throw new Error(wRes.status === 429 ? 'rate limit' : 'Weather API error ' + wRes.status);
    const w = await wRes.json();
    const [aqi, alerts] = await Promise.all([
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${latitude}&longitude=${longitude}&current=us_aqi`).then(r => r.ok ? r.json() : null).catch(() => null),
      fetch(`https://api.weather.gov/alerts/active?point=${latitude.toFixed(4)},${longitude.toFixed(4)}`, { headers: { Accept: 'application/geo+json' } }).then(r => r.ok ? r.json() : null).catch(() => null)
    ]);
    weatherData = {
      ...w,
      location: `${name}, ${country}`,
      aqi: aqi?.current?.us_aqi,
      alerts: (alerts?.features || []).slice(0, 3).map(f => ({
        event: f.properties?.event || 'Alert',
        severity: f.properties?.severity || '',
        headline: f.properties?.headline || f.properties?.event || ''
      }))
    };
    renderWeather();
  } catch (e) {
    console.warn('Weather load error:', e);
    weatherData = sampleWeather(`${name}, ${country}`, e.message || 'timeout');
    renderWeather();
  }
}

function sampleWeather(location, reason) {
  const time = [];
  const max = [];
  const min = [];
  const code = [];
  const sunrise = [];
  const sunset = [];
  const now = new Date();
  for (let i = 0; i < 5; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    time.push(iso);
    max.push(75 - i);
    min.push(58 - i);
    code.push(i % 2 ? 2 : 1);
    sunrise.push(`${iso}T06:28`);
    sunset.push(`${iso}T16:52`);
  }
  return {
    current: { temperature_2m: 72, relative_humidity_2m: 50, weather_code: 1, wind_speed_10m: 5 },
    hourly: { time: [], temperature_2m: [], weather_code: [] },
    daily: { time, temperature_2m_max: max, temperature_2m_min: min, weather_code: code, sunrise, sunset, moon_phase: [0.5] },
    location,
    timezone: undefined,
    aqi: null,
    alerts: [],
    fallback: reason || true
  };
}

function isoMinutes(iso) {
  const match = String(iso || '').match(/T(\d{1,2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function zoneMinutes(tz) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz || undefined,
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23'
    }).formatToParts(new Date());
    const get = type => Number(parts.find(p => p.type === type)?.value || 0);
    return get('hour') * 60 + get('minute');
  } catch (e) {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  }
}

function localDateKey(tz) {
  try {
    return new Intl.DateTimeFormat('en-CA', { timeZone: tz || undefined, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  } catch (e) {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
  }
}

function weekdayLabel(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short' });
}

function weatherCodeToText(code) {
  const map = { 0:'Clear',1:'Mainly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Fog',51:'Drizzle',53:'Drizzle',55:'Drizzle',61:'Rain',63:'Rain',65:'Heavy rain',71:'Snow',73:'Snow',75:'Heavy snow',80:'Showers',81:'Showers',82:'Heavy showers',95:'Thunderstorm',96:'Thunderstorm',99:'Thunderstorm' };
  return map[code] || 'Unknown';
}

function weatherCodeToIcon(code) {
  if (code === 0) return '☀️';
  if (code <= 3) return '⛅';
  if (code <= 48) return '🌫️';
  const cloud = `<g fill="#f8fafc"><circle cx="12.5" cy="14.5" r="5"/><circle cx="18.6" cy="13.4" r="6.1"/><circle cx="23.4" cy="16.6" r="4.1"/><rect x="9.2" y="14.2" width="15.2" height="5.6" rx="2.2"/></g>`;
  const drops = (lines) => `<g fill="none" stroke="#e0f2fe" stroke-width="2.15" stroke-linecap="round">${lines}</g>`;
  const svg = (body) => `<svg class="wx-svg" viewBox="0 0 32 32" aria-hidden="true">${body}</svg>`;
  if (code <= 57) return svg(cloud + drops('<path d="M12 22.4l-1.3 3.2"/><path d="M18.5 22.4l-1.3 3.2"/>'));
  if (code <= 67 || (code >= 80 && code <= 82)) {
    const heavy = code === 65 || code === 82;
    const marks = heavy
      ? '<path d="M10 22.2l-1.7 4.6"/><path d="M15 22.2l-1.7 4.6"/><path d="M20 22.2l-1.7 4.6"/><path d="M25 22.2l-1.7 4.6"/>'
      : '<path d="M11 22.2l-1.6 4.4"/><path d="M16.5 22.2l-1.6 4.4"/><path d="M22 22.2l-1.6 4.4"/>';
    return svg(cloud + drops(marks));
  }
  if (code <= 77) return '❄️';
  return svg(cloud + drops('<path d="M10 23l-1.4 3.6"/><path d="M22.5 23l-1.4 3.6"/>') + '<path fill="#fde68a" d="M17.2 13.2l-3.4 6.1h2.6l-.8 5.4 4.6-7.2h-2.7z"/>');
}

function moonInfo(date, apiPhase) {
  let frac = Number(apiPhase);
  if (!Number.isFinite(frac)) {
    const known = Date.UTC(2000, 0, 6, 18, 14);
    const days = (date.getTime() - known) / 86400000;
    const age = ((days % 29.530588853) + 29.530588853) % 29.530588853;
    frac = age / 29.530588853;
  }
  frac = ((frac % 1) + 1) % 1;
  const bands = [
    [0.03, 'New Moon', '🌑'],
    [0.22, 'Waxing Crescent', '🌒'],
    [0.28, 'First Quarter', '🌓'],
    [0.47, 'Waxing Gibbous', '🌔'],
    [0.53, 'Full Moon', '🌕'],
    [0.72, 'Waning Gibbous', '🌖'],
    [0.78, 'Last Quarter', '🌗'],
    [0.97, 'Waning Crescent', '🌘'],
    [1.01, 'New Moon', '🌑']
  ];
  const hit = bands.find(b => frac < b[0]) || bands[0];
  const illum = Math.round((1 - Math.cos(2 * Math.PI * frac)) / 2 * 100);
  return { name: hit[1], icon: hit[2], illum, frac };
}

function moonDiskSVG(frac, uid) {
  const id = uid || 'wx';
  const phase = ((frac % 1) + 1) % 1;
  const cx = 36, cy = 36, R = 28;
  const ratio = Math.cos(phase * 2 * Math.PI);
  const e = Math.max(0.4, Math.abs(ratio) * R);
  const waxing = phase < 0.5;
  const outerSweep = waxing ? 1 : 0;
  const termSweep = waxing ? (ratio > 0 ? 0 : 1) : (ratio > 0 ? 1 : 0);
  const lit = `M ${cx} ${cy - R} A ${R} ${R} 0 0 ${outerSweep} ${cx} ${cy + R} A ${e.toFixed(2)} ${R} 0 0 ${termSweep} ${cx} ${cy - R} Z`;
  return `<svg class="moon-disk" viewBox="0 0 72 72" aria-hidden="true">
    <defs>
      <radialGradient id="moonbody-${id}" cx="36%" cy="32%" r="70%">
        <stop offset="0" stop-color="#fffdf8"/>
        <stop offset="0.55" stop-color="#e6e0d2"/>
        <stop offset="1" stop-color="#b9b3a6"/>
      </radialGradient>
      <clipPath id="moonlit-${id}"><path d="${lit}"/></clipPath>
      <filter id="moonglow-${id}"><feGaussianBlur stdDeviation="1.6"/></filter>
    </defs>
    <circle cx="36" cy="36" r="30" fill="rgba(248,250,252,0.08)" filter="url(#moonglow-${id})"/>
    <circle cx="36" cy="36" r="28" fill="#0b1220"/>
    <g clip-path="url(#moonlit-${id})">
      <circle cx="36" cy="36" r="28" fill="url(#moonbody-${id})"/>
      <circle cx="26" cy="28" r="5" fill="rgba(90,84,74,0.28)"/>
      <circle cx="40" cy="42" r="3.5" fill="rgba(90,84,74,0.22)"/>
      <circle cx="44" cy="26" r="2.2" fill="rgba(90,84,74,0.2)"/>
      <circle cx="30" cy="44" r="2" fill="rgba(90,84,74,0.18)"/>
    </g>
    <circle cx="36" cy="36" r="28" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="1"/>
  </svg>`;
}

function renderWeather() {
  if (!weatherData) return;
  const el = document.getElementById('weather-content');
  const c = weatherData.current;
  const h = weatherData.hourly;
  const d = weatherData.daily;
  const unit = '°F';

  // Next 5 hours (starting from current hour)
  const now = new Date();
  const hourlySlice = [];
  for (let i = 0; i < (h.time || []).length && hourlySlice.length < 5; i++) {
    const t = new Date(h.time[i]);
    if (t >= now - 30 * 60 * 1000) {
      hourlySlice.push({
        time: t.toLocaleTimeString([], {hour:'numeric'}),
        temp: Math.round(h.temperature_2m[i]),
        icon: weatherCodeToIcon(h.weather_code[i])
      });
    }
  }
  if (!hourlySlice.length) {
    const base = Math.round(c.temperature_2m);
    const icon = weatherCodeToIcon(c.weather_code);
    for (let i = 0; i < 5; i++) {
      const t = new Date(now.getTime() + i * 3600000);
      hourlySlice.push({ time: t.toLocaleTimeString([], { hour: 'numeric' }), temp: base, icon });
    }
  }
  const aqi = weatherData.aqi;
  const aqiLabel = aqi == null ? '—' : Math.round(aqi);
  const aqiColor = aqi == null ? '#94a3b8' : aqi <= 50 ? '#10b981' : aqi <= 100 ? '#eab308' : aqi <= 150 ? '#f97316' : '#ef4444';
  const alerts = weatherData.alerts || [];
  const todayKey = localDateKey(weatherData.timezone);
  const todayIndex = Math.max(0, (d.time || []).findIndex(day => day >= todayKey));
  const forecastDays = (d.time || []).map((day, i) => ({ day, i })).filter(row => row.day >= todayKey).slice(0, 5);
  const moon = moonInfo(now, d.moon_phase && d.moon_phase[todayIndex]);

  el.innerHTML = `
    <div class="wx-layout">
    <div class="wx-main">
    <div style="text-align:center; margin-bottom:0.35rem;">
      <div class="weather-main">${Math.round(c.temperature_2m)}${unit} ${weatherCodeToIcon(c.weather_code)}</div>
      <div style="font-size:0.95rem; opacity:0.9;">${weatherCodeToText(c.weather_code)} · ${weatherData.location}${weatherData.fallback ? ` (sample${typeof weatherData.fallback === 'string' ? ': ' + weatherData.fallback : ''})` : ''}</div>
      <div class="meta">Humidity ${c.relative_humidity_2m}%</div>
    </div>
    <div class="wx-block" style="font-size:0.8rem; font-weight:600; margin:0.35rem 0 0.25rem;">Next Hours</div>
    <div class="wx-hours">
      ${hourlySlice.map(hr => `
        <div class="wx-card" style="text-align:center; background:rgba(255,255,255,0.08); border-radius:8px;">
          <div style="font-size:0.72rem; opacity:0.8;">${hr.time}</div>
          <div class="wx-icon" style="font-size:1rem; line-height:1.1;">${hr.icon}</div>
          <div style="font-weight:600; font-size:0.85rem;">${hr.temp}°</div>
        </div>
      `).join('')}
    </div>
    <div class="wx-block" style="font-size:0.8rem; font-weight:600; margin:0.45rem 0 0.25rem;">5-Day Forecast</div>
    <div class="wx-days">
      ${(forecastDays.length ? forecastDays : (d.time || []).slice(0, 5).map((day, i) => ({ day, i }))).map(({ day, i }) => `
        <div class="wx-card" style="text-align:center; background:rgba(255,255,255,0.08); border-radius:8px;">
          <div style="font-size:0.72rem;">${weekdayLabel(day)}</div>
          <div class="wx-icon" style="font-size:1rem; line-height:1.1;">${weatherCodeToIcon(d.weather_code[i])}</div>
          <div style="font-size:0.85rem; font-weight:600;">${Math.round(d.temperature_2m_max[i])}°</div>
          <div style="font-size:0.7rem; opacity:0.7;">${Math.round(d.temperature_2m_min[i])}°</div>
        </div>
      `).join('')}
    </div>
    <div style="display:flex; gap:0.3rem; width:100%; margin-top:0.4rem;">
      <div style="flex:1; text-align:center; background:rgba(255,255,255,0.08); border-radius:8px; padding:0.25rem 0.3rem;">
        <div style="font-size:0.72rem; opacity:0.8;">Air quality</div>
        <strong style="color:${aqiColor}">${aqiLabel}</strong>
      </div>
      <div style="flex:1; text-align:center; background:rgba(255,255,255,0.08); border-radius:8px; padding:0.25rem 0.3rem;">
        <div style="font-size:0.72rem; opacity:0.8;">Wind</div>
        <strong>${Math.round(c.wind_speed_10m)} mph</strong>
      </div>
    </div>
    </div>
    <div class="wx-side">
    ${alerts.length ? `<div class="wx-alerts"><div class="wx-block" style="font-size:0.8rem; font-weight:600; margin:0 0 0.2rem;">Alerts</div>${alerts.map(a => `<div class="item" style="font-size:0.8rem;"><strong>${a.event}</strong>${a.severity ? ` · ${a.severity}` : ''}<div class="meta">${a.headline}</div></div>`).join('')}</div>` : ''}
    <div class="wx-foot">
    ${(() => {
      const rise = isoMinutes(d.sunrise && d.sunrise[todayIndex]);
      const set = isoMinutes(d.sunset && d.sunset[todayIndex]);
      if (rise == null || set == null) return '';
      const sunUi = sunArc({ local: zoneMinutes(weatherData.timezone), rise, set }, 'wx');
      return `<div class="wx-sun ${sunUi.night ? 'night' : 'day'}"><div class="sun-stage">${sunUi.svg}${sunUi.marker}</div>${sunUi.times}</div>`;
    })()}
    <div class="moon-row">
      ${moonDiskSVG(moon.frac)}
      <div>
        <div style="font-weight:700;">${moon.name}</div>
        <div class="meta">${moon.illum}% illuminated</div>
      </div>
    </div>
    </div>
    </div>
    </div>
  `;
  applyWidgetZoom(el, 'weather');
}

async function fetchQuote(sym) {
  const yahoo = `${PROXY}https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=1d&interval=5m&includePrePost=true`;
  const backup = `https://my-dashboard.henri-isenberg.workers.dev/api/quote?symbol=${encodeURIComponent(sym)}`;
  let last = 'failed';
  for (const target of [yahoo, backup]) {
    try {
      const res = await fetch(target, { credentials: 'omit' });
      if (!res.ok) { last = String(res.status); continue; }
      const data = await res.json();
      const result = data.chart?.result?.[0];
      if (!result?.meta || result.meta.regularMarketPrice == null) { last = 'empty'; continue; }
      return result;
    } catch (e) {
      last = e.message || 'network';
    }
  }
  throw new Error(last);
}

async function loadStocks(quiet) {
  const content = document.getElementById('stocks-content');
  if (!quiet) content.innerHTML = '<div class="loading">Loading stocks…</div>';
  const symbols = settings.stocks.filter(Boolean);
  let logged = false;
  const results = await Promise.all(symbols.map(async sym => {
    try {
      const result = await fetchQuote(sym);
      const meta = result.meta;
      const session = marketSession();
      const prev = meta.chartPreviousClose || meta.previousClose || meta.regularMarketPrice;
      let price = meta.regularMarketPrice;
      if (session === 'Pre' && meta.preMarketPrice != null) price = meta.preMarketPrice;
      else if ((session === 'After' || session === 'Paused' || session === 'Overnight') && meta.postMarketPrice != null) price = meta.postMarketPrice;
      else if (session === 'Overnight' && meta.preMarketPrice != null) price = meta.preMarketPrice;
      const change = price - prev;
      const pct = prev ? (change / prev * 100) : 0;
      const quote = result.indicators?.quote?.[0] || {};
      const stamps = result.timestamp || [];
      const rawClose = quote.close || [];
      const rawOpen = quote.open || [];
      const bars = [];
      for (let i = 0; i < rawClose.length; i++) {
        if (rawClose[i] == null) continue;
        bars.push({ t: stamps[i], close: rawClose[i], open: rawOpen[i] });
      }
      const regular = meta.currentTradingPeriod && meta.currentTradingPeriod.regular;
      let open = null;
      if (regular && bars.length) {
        const first = bars.find(b => b.t >= regular.start && (regular.end == null || b.t < regular.end));
        if (first) open = first.open != null ? first.open : first.close;
      }
      if (open == null) open = prev;
      return { symbol: sym, price, change, pct, name: meta.shortName || sym, closes: bars.map(b => b.close), open, session };
    } catch (e) {
      if (!logged) {
        console.warn('Stock quote failed', sym, e.message || e);
        logged = true;
      }
      return { symbol: sym, error: true };
    }
  }));
  stockItems = results.filter(Boolean);
  renderStocks();
  clearTimeout(window.stockRetryTimer);
  if (stockItems.some(s => s.error)) {
    window.stockRetryTimer = setTimeout(() => {
      if (document.visibilityState !== 'visible') return;
      if (settings.widgets.stocks && settings.widgets.stocks.visible === false) return;
      loadStocks(true);
    }, 5 * 60 * 1000);
  }
}

function stockSpark(closes, openPrice) {
  const vals = closes.filter(c => c != null);
  if (vals.length < 2) return '';
  const open = Number.isFinite(openPrice) ? openPrice : vals[0];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = max - min || 1;
  const xy = (i, c) => [(i / (vals.length - 1)) * 100, 46 - ((c - min) / range) * 40];
  const above = c => c >= open;
  const green = [];
  const red = [];
  let run = [xy(0, vals[0])];
  let runAbove = above(vals[0]);
  for (let i = 1; i < vals.length; i++) {
    const prev = vals[i - 1];
    const cur = vals[i];
    const curAbove = above(cur);
    if (curAbove === runAbove) {
      run.push(xy(i, cur));
      continue;
    }
    const delta = cur - prev;
    const t = delta ? (open - prev) / delta : 1;
    const x = ((i - 1) + t) / (vals.length - 1) * 100;
    const y = 46 - ((open - min) / range) * 40;
    run.push([x, y]);
    (runAbove ? green : red).push(run);
    run = [[x, y], xy(i, cur)];
    runAbove = curAbove;
  }
  (runAbove ? green : red).push(run);
  const lines = (runs, color) => runs.map(points => `<polyline fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" points="${points.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"/>`).join('');
  return `<svg class="spark" viewBox="0 0 100 52" preserveAspectRatio="none">${lines(red, '#ef4444')}${lines(green, '#10b981')}</svg>`;
}

function renderStocks() {
  const el = document.getElementById('stocks-content');
  if (!stockItems.length) {
    el.innerHTML = '<div class="error">No stock data.</div>';
    return;
  }
  const itemH = 68;
  const visible = howMany(el, itemH, 'stocks');
  if (!visible) { requestAnimationFrame(renderStocks); return; }
  const start = Math.floor((window.stocksStart || 0) / visible) * visible;
  window.stocksStart = start >= stockItems.length ? 0 : start;
  const slice = stockItems.slice(window.stocksStart, window.stocksStart + visible);
  el.innerHTML = `<div class="items-scroller">${slice.map(s => {
    if (s.error) return `<div class="item error">${s.symbol}: unavailable</div>`;
    const session = marketSession();
    const cls = s.change >= 0 ? 'change-up' : 'change-down';
    const sign = s.change >= 0 ? '+' : '';
    let spark = '';
    if (s.closes && s.closes.length > 2) spark = stockSpark(s.closes, s.open);
    return `<div class="item stock-row">
      <div class="stock-label"><strong>${s.symbol}</strong> $${s.price.toFixed(2)}
      <span class="${cls}"> ${sign}${s.change.toFixed(2)} (${sign}${s.pct.toFixed(2)}%)</span>
      <span class="stock-session session-${session.toLowerCase()}">${session}</span></div>
      ${spark}
    </div>`;
  }).join('')}</div>${dotsHtml(stockItems.length, visible, start, 'stocks')}`;
  tightenIfOverflow(el, 'stocks', renderStocks);
  clearInterval(rotationTimers.stocks);
  clearTimeout(rotationTimers.stocksWait);
  if (stockItems.length > visible) {
    rotationTimers.stocks = setInterval(() => {
      const el = document.getElementById('stocks-content');
      el.classList.add('fading');
      rotationTimers.stocksWait = setTimeout(() => {
        window.stocksStart = nextPageStart(window.stocksStart || 0, stockItems.length, visible);
        renderStocks();
        el.classList.remove('fading');
      }, 200);
    }, settings.rotationSeconds * 1000);
  }
}

function setupSettingsUI() {
  const outlets = ['fox','cnn','reuters'];
  document.getElementById('outlets-group').innerHTML = outlets.map(o => 
    `<label><input type="checkbox" value="${o}" ${settings.outlets.includes(o)?'checked':''}> ${o.toUpperCase()}</label>`
  ).join('');
  const cats = ['politics','tech','business'];
  document.getElementById('categories-group').innerHTML = cats.map(c => 
    `<label><input type="checkbox" value="${c}" ${settings.categories.includes(c)?'checked':''}> ${c.charAt(0).toUpperCase()+c.slice(1)}</label>`
  ).join('');
  teamPick = new Set((settings.favoriteTeams || []).map(t => `${t.league}:${t.abbr}`));
  leagueOn = new Set(settings.sportsLeagues || []);
  leagueRest = new Set(settings.restLeagues || []);
  document.getElementById('team-search').value = '';
  renderLeagueTabs();
  renderTeamPicker();
  document.getElementById('weather-location').value = settings.weatherLocation;
  const appKey = document.getElementById('ambient-app-key');
  const apiKey = document.getElementById('ambient-api-key');
  if (appKey) appKey.value = settings.ambientAppKey || '';
  if (apiKey) apiKey.value = settings.ambientApiKey || '';
  clockPick = ((settings.clocks && settings.clocks.length) ? settings.clocks : defaultSettings.clocks).map(c => `${c.label}|${c.tz}`);
  document.getElementById('clock-search').value = '';
  renderClockPicker();
  document.getElementById('local-news-location').value = settings.localNewsLocation || settings.weatherLocation;
  document.getElementById('intl-country').value = settings.intlCountry || 'US';
  document.getElementById('stocks-list').value = settings.stocks.join(', ');
  const motiveOn = settings.motiveSources || defaultSettings.motiveSources;
  document.getElementById('motive-group').innerHTML = MOTIVE_SOURCES.map(([id, label]) =>
    `<label><input type="checkbox" value="${id}" ${motiveOn.includes(id) ? 'checked' : ''}> ${label}</label>`
  ).join('');
  const sportFeeds = settings.sportNewsLeagues || defaultSettings.sportNewsLeagues;
  document.getElementById('sportnews-feeds').innerHTML = LEAGUE_TABS.map(([id, label]) =>
    `<label><input type="checkbox" value="${id}" ${sportFeeds.includes(id) ? 'checked' : ''}> ${label}</label>`
  ).join('');
  const businessOn = settings.businessFeeds || BUSINESS_FEEDS.map(feed => feed[0]);
  document.getElementById('business-feeds').innerHTML = BUSINESS_FEEDS.map(([id, label]) =>
    `<label><input type="checkbox" value="${id}" ${businessOn.includes(id) ? 'checked' : ''}> ${label}</label>`
  ).join('');
  document.getElementById('rotation-seconds').value = settings.rotationSeconds;
  document.getElementById('clock-rotation').value = settings.clockRotationSeconds || 15;
  const age = document.getElementById('max-age');
  if (age) age.value = settings.maxNewsAgeHours || 24;
  ensureWidgets();
  document.getElementById('canvas-mode').value = settings.canvas.mode === 'fixed' ? 'fixed' : 'auto';
  document.getElementById('canvas-cols').value = settings.canvas.columns;
  document.getElementById('canvas-rows').value = settings.canvas.rows;
  document.getElementById('widget-settings').innerHTML = settings.widgetOrder.map(key => {
    const label = (WIDGET_IDS[key] || [, key])[1];
    const w = settings.widgets[key];
    const opt = (size, text) => `<option value="${size}" ${w.size === size ? 'selected' : ''}>${text}</option>`;
    const refresh = String(w.refreshSeconds || REFRESH_DEFAULTS[key] || 60);
    const ropt = (sec, text) => `<option value="${sec}" ${refresh === String(sec) ? 'selected' : ''}>${text}</option>`;
    const zoom = String(w.zoom || 'auto');
    const zopt = (val, text) => `<option value="${val}" ${zoom === String(val) ? 'selected' : ''}>${text}</option>`;
    return `<div class="widget-row" data-key="${key}">
      <span class="drag-handle" draggable="true" title="Drag to reorder" aria-label="Drag ${label}">⋮⋮</span>
      <label><input type="checkbox" data-widget="${key}" ${w.visible ? 'checked' : ''}> ${label}</label>
      <span>
        <select data-widget-refresh="${key}" title="How often this widget reloads">
          ${ropt(15,'15s')}${ropt(30,'30s')}${ropt(60,'1m')}${ropt(120,'2m')}${ropt(300,'5m')}${ropt(600,'10m')}${ropt(1800,'30m')}${ropt(3600,'1h')}
        </select>
        <select data-widget-size="${key}">
          ${opt('1x1', '1×1')}${opt('2x1', '2×1')}${opt('3x1', '3×1')}${opt('1x2', '1×2')}${opt('2x2', '2×2')}${opt('3x2', '3×2')}${opt('1x3', '1×3')}${opt('2x3', '2×3')}${opt('3x3', '3×3')}
        </select>
        <select data-widget-zoom="${key}" title="Zoom. Auto shrinks to fit. 100% is the largest.">
          ${zopt('auto', 'Auto')}${zopt(100, '100%')}${zopt(90, '90%')}${zopt(80, '80%')}${zopt(70, '70%')}${zopt(60, '60%')}${zopt(50, '50%')}
        </select>
      </span>
    </div>`;
  }).join('');
}

function renderClockPicker() {
  const q = (document.getElementById('clock-search').value || '').trim().toLowerCase();
  const selected = new Set(clockPick);
  const rows = CITIES.filter(([label, tz]) => !q || label.toLowerCase().includes(q) || tz.toLowerCase().includes(q));
  document.getElementById('clock-list').innerHTML = rows.map(([label, tz]) => {
    const id = `${label}|${tz}`;
    return `<label><input type="checkbox" value="${id}" ${selected.has(id) ? 'checked' : ''}> ${label} <span style="opacity:0.65">${tz.replace('_',' ')}</span></label>`;
  }).join('') || '<div class="hint">No cities match.</div>';
}

function renderLeagueTabs() {
  document.getElementById('league-tabs').innerHTML = LEAGUE_TABS.map(([id, label]) =>
    `<button type="button" class="tab${id === teamTab ? ' on' : ''}" data-league="${id}">${label}</button>`
  ).join('');
}

function renderTeamPicker() {
  const q = (document.getElementById('team-search').value || '').trim().toLowerCase();
  const lg = teamTab;
  const label = (LEAGUE_TABS.find(([id]) => id === lg) || [lg, lg])[1];
  const show = document.getElementById('show-league');
  show.checked = leagueOn.has(lg);
  document.getElementById('show-league-label').lastChild.textContent = ` Show ${label} games`;
  const restBox = document.getElementById('rest-league');
  restBox.checked = leagueRest.has(lg);
  document.getElementById('rest-league-label').lastChild.textContent = ` Show the rest of ${label}`;
  const teams = TEAMS[lg] || [];
  const filtered = teams.filter(([abbr, name]) => !q || abbr.toLowerCase().includes(q) || name.toLowerCase().includes(q));
  const parts = [`<div class="team-league">${filtered.length} of ${teams.length} teams</div>`];
  filtered.forEach(([abbr, name]) => {
    const id = `${lg}:${abbr}`;
    parts.push(`<label><input type="checkbox" value="${id}" ${teamPick.has(id) ? 'checked' : ''}> ${name} <span style="opacity:0.65">(${abbr})</span></label>`);
  });
  document.getElementById('team-list').innerHTML = parts.join('') || '<div class="hint">No teams match.</div>';
}

async function ensureCollegeTeams() {
  const specs = [
    ['ncaaf', 'football/college-football'],
    ['ncaab', 'basketball/mens-college-basketball']
  ];
  let changed = false;
  await Promise.all(specs.map(async ([key, path]) => {
    if (TEAMS[key] && TEAMS[key].length > 30) return;
    try {
      const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/teams?limit=900`);
      if (!res.ok) return;
      const data = await res.json();
      const list = data.sports?.[0]?.leagues?.[0]?.teams || [];
      TEAMS[key] = list.map(row => {
        const team = row.team || row;
        const abbr = team.abbreviation || '';
        const name = team.shortDisplayName || team.displayName || abbr;
        return [abbr, name];
      }).filter(t => t[0]).sort((a, b) => a[1].localeCompare(b[1]));
      changed = true;
    } catch (e) {
      console.warn('Team list failed', key, e);
    }
  }));
  if (changed && document.getElementById('settings-modal') && !document.getElementById('settings-modal').classList.contains('hidden')) {
    renderTeamPicker();
  }
}

function syncCanvasFields() {
  const mode = document.getElementById('canvas-mode');
  const fields = document.getElementById('canvas-fixed-fields');
  if (mode && fields) fields.style.display = mode.value === 'fixed' ? '' : 'none';
}

function openSettings() {
  hydrating = true;
  setupSettingsUI();
  hydrating = false;
  document.getElementById('settings-modal').classList.remove('hidden');
}

function closeSettings() {
  document.getElementById('settings-modal').classList.add('hidden');
}

function persistSettings() {
  if (hydrating) return;
  clearTimeout(saveTimer);
  applySettings();
}

function queueSave(e) {
  if (hydrating) return;
  if (e && e.target && (e.target.id === 'team-search' || e.target.id === 'clock-search')) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(persistSettings, 350);
}

function applySettings() {
  settings.outlets = [...document.querySelectorAll('#outlets-group input:checked')].map(i => i.value);
  settings.categories = [...document.querySelectorAll('#categories-group input:checked')].map(i => i.value);
  settings.sportsLeagues = [...leagueOn];
  const sportFeedBoxes = [...document.querySelectorAll('#sportnews-feeds input')];
  if (sportFeedBoxes.length) settings.sportNewsLeagues = sportFeedBoxes.filter(i => i.checked).map(i => i.value);
  const businessBoxes = [...document.querySelectorAll('#business-feeds input')];
  if (businessBoxes.length) settings.businessFeeds = businessBoxes.filter(i => i.checked).map(i => i.value);
  settings.favoriteTeams = [...teamPick].map(id => {
    const [league, abbr] = id.split(':');
    const found = (TEAMS[league] || []).find(t => t[0] === abbr);
    return { league, abbr, name: found ? found[1] : abbr };
  });
  settings.restLeagues = [...leagueRest];
  settings.weatherLocation = document.getElementById('weather-location').value.trim() || 'Los Angeles';
  const appKey = document.getElementById('ambient-app-key');
  const apiKey = document.getElementById('ambient-api-key');
  settings.ambientAppKey = appKey ? appKey.value.trim() : (settings.ambientAppKey || '');
  settings.ambientApiKey = apiKey ? apiKey.value.trim() : (settings.ambientApiKey || '');
  settings.clocks = clockPick.map(id => {
    const [label, tz] = id.split('|');
    const found = CITIES.find(c => c[0] === label && c[1] === tz);
    return found ? { label, tz, lat: found[2], lon: found[3] } : { label, tz };
  }).filter(c => c.label && c.tz);
  if (!settings.clocks.length) settings.clocks = defaultSettings.clocks;
  settings.localNewsLocation = document.getElementById('local-news-location').value.trim() || settings.weatherLocation;
  settings.intlCountry = document.getElementById('intl-country').value || 'US';
  settings.stocks = document.getElementById('stocks-list').value.split(',').map(s => s.trim().toUpperCase()).filter(Boolean);
  const motiveBoxes = [...document.querySelectorAll('#motive-group input')];
  if (motiveBoxes.length) {
    settings.motiveSources = motiveBoxes.filter(i => i.checked).map(i => i.value);
    if (!settings.motiveSources.length) settings.motiveSources = ['secular'];
  }
  settings.rotationSeconds = Math.max(5, parseInt(document.getElementById('rotation-seconds').value) || 10);
  settings.clockRotationSeconds = Math.max(5, parseInt(document.getElementById('clock-rotation').value) || 15);
  settings.maxNewsAgeHours = Math.max(1, parseInt(document.getElementById('max-age').value) || 24);
  settings.canvas.mode = document.getElementById('canvas-mode').value === 'fixed' ? 'fixed' : 'auto';
  settings.canvas.columns = Math.max(1, Math.min(6, parseInt(document.getElementById('canvas-cols').value, 10) || 6));
  settings.canvas.rows = Math.max(1, Math.min(6, parseInt(document.getElementById('canvas-rows').value, 10) || 3));
  document.querySelectorAll('#widget-settings input[data-widget]').forEach(input => {
    const key = input.dataset.widget;
    if (!settings.widgets[key]) settings.widgets[key] = { visible: true, size: '1x1' };
    settings.widgets[key].visible = input.checked;
  });
  document.querySelectorAll('#widget-settings select[data-widget-size]').forEach(sel => {
    settings.widgets[sel.dataset.widgetSize].size = sel.value;
  });
  document.querySelectorAll('#widget-settings select[data-widget-refresh]').forEach(sel => {
    const key = sel.dataset.widgetRefresh;
    settings.widgets[key].refreshSeconds = Math.max(15, parseInt(sel.value, 10) || 60);
  });
  document.querySelectorAll('#widget-settings select[data-widget-zoom]').forEach(sel => {
    const key = sel.dataset.widgetZoom;
    settings.widgets[key].zoom = sel.value === 'auto' ? 'auto' : Math.min(100, Math.max(50, parseInt(sel.value, 10) || 100));
  });
  const order = [...document.querySelectorAll('#widget-settings .widget-row')].map(row => row.dataset.key).filter(Boolean);
  if (order.length) settings.widgetOrder = order;
  if (!settings.outlets.length) settings.outlets = ['fox'];
  if (!settings.categories.length) settings.categories = ['politics'];
  if (!settings.sportsLeagues.length) settings.sportsLeagues = ['nfl'];
  if (!settings.stocks.length) settings.stocks = ['AAPL','SPY'];
  saveSettings();
  applyLayout();
  scheduleRefreshes();
  refreshAll();
}

function renderClocks() {
  const el = document.getElementById('clocks-content');
  if (!el) return;
  const clocks = (settings.clocks && settings.clocks.length) ? settings.clocks : defaultSettings.clocks;
  if (!clocks.length) { el.innerHTML = ''; return; }
  const fullFit = howMany(el, 186, 'clocks');
  if (!fullFit) { requestAnimationFrame(renderClocks); return; }
  const compactFit = howMany(el, 158, 'clocks');
  const compact = fullFit < clocks.length && compactFit > fullFit;
  const visible = Math.min(clocks.length, compact ? compactFit : fullFit);
  const start = Math.floor((window.clocksStart || 0) / visible) * visible;
  window.clocksStart = start;
  const slice = [];
  for (let i = 0; i < visible; i++) slice.push(clocks[(start + i) % clocks.length]);
  el.innerHTML = `<div class="items-scroller"><div class="clock-grid${compact ? ' compact' : ''}">${slice.map(c => clockFace(c, compact)).join('')}</div></div>${dotsHtml(clocks.length, visible, start, 'clocks')}`;
  tightenIfOverflow(el, 'clocks', renderClocks);
  const sec = Math.max(5, parseInt(settings.clockRotationSeconds, 10) || 15);
  if (window.clocksVisible !== visible || window.clocksRotateSec !== sec) {
    window.clocksVisible = visible;
    window.clocksRotateSec = sec;
    clearInterval(rotationTimers.clocks);
    if (clocks.length > visible) {
      rotationTimers.clocks = setInterval(() => {
        window.clocksStart = nextPageStart(window.clocksStart || 0, clocks.length, visible);
        renderClocks();
      }, sec * 1000);
    }
  }
}

function tickClocks() {
  document.querySelectorAll('#clocks-content .clock-card').forEach(card => {
    const tz = card.dataset.tz;
    const lat = card.dataset.lat === '' ? null : Number(card.dataset.lat);
    const lon = Number(card.dataset.lon);
    let parts;
    let digital;
    try {
      parts = zoneParts(tz, new Date());
      digital = new Date().toLocaleTimeString('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' });
    } catch (e) {
      return;
    }
    const time = card.querySelector('.clock-time');
    if (time) time.textContent = digital;
    const analog = card.querySelector('.analog');
    if (analog) analog.outerHTML = analogSVG(parts.h, parts.m, parts.s, card.classList.contains('day'));
    if (lat == null || Number.isNaN(lat)) return;
    const sun = solarMinutes(lat, lon, tz);
    if (!sun || sun.rise == null || sun.set == null) return;
    const sunUi = sunArc(sun, String(tz || card.dataset.label || 'c').replace(/\W/g, ''));
    const stage = card.querySelector('.sun-stage');
    if (stage) stage.innerHTML = `${sunUi.svg || ''}${sunUi.marker || ''}`;
  });
}

const CITIES = [
  ['New York','America/New_York',40.71,-74.01],['Los Angeles','America/Los_Angeles',34.05,-118.24],['Chicago','America/Chicago',41.88,-87.63],
  ['Houston','America/Chicago',29.76,-95.37],['Phoenix','America/Phoenix',33.45,-112.07],['Philadelphia','America/New_York',39.95,-75.17],
  ['San Antonio','America/Chicago',29.42,-98.49],['San Diego','America/Los_Angeles',32.72,-117.16],['Dallas','America/Chicago',32.78,-96.8],
  ['Austin','America/Chicago',30.27,-97.74],['San Francisco','America/Los_Angeles',37.77,-122.42],['Seattle','America/Los_Angeles',47.61,-122.33],
  ['Denver','America/Denver',39.74,-104.99],['Boston','America/New_York',42.36,-71.06],['Washington','America/New_York',38.91,-77.04],
  ['Miami','America/New_York',25.76,-80.19],['Atlanta','America/New_York',33.75,-84.39],['Detroit','America/Detroit',42.33,-83.05],
  ['Minneapolis','America/Chicago',44.98,-93.27],['Las Vegas','America/Los_Angeles',36.17,-115.14],['Portland','America/Los_Angeles',45.52,-122.68],
  ['Honolulu','Pacific/Honolulu',21.31,-157.86],['Anchorage','America/Anchorage',61.22,-149.9],
  ['Toronto','America/Toronto',43.65,-79.38],['Vancouver','America/Vancouver',49.28,-123.12],['Montreal','America/Toronto',45.5,-73.57],
  ['Mexico City','America/Mexico_City',19.43,-99.13],['São Paulo','America/Sao_Paulo',-23.55,-46.63],['Buenos Aires','America/Argentina/Buenos_Aires',-34.6,-58.38],
  ['Lima','America/Lima',-12.05,-77.04],['Bogotá','America/Bogota',4.71,-74.07],['Santiago','America/Santiago',-33.45,-70.67],
  ['London','Europe/London',51.51,-0.13],['Dublin','Europe/Dublin',53.35,-6.26],['Lisbon','Europe/Lisbon',38.72,-9.14],
  ['Madrid','Europe/Madrid',40.42,-3.7],['Paris','Europe/Paris',48.86,2.35],['Brussels','Europe/Brussels',50.85,4.35],
  ['Amsterdam','Europe/Amsterdam',52.37,4.9],['Berlin','Europe/Berlin',52.52,13.41],['Rome','Europe/Rome',41.9,12.5],
  ['Zurich','Europe/Zurich',47.38,8.54],['Vienna','Europe/Vienna',48.21,16.37],['Warsaw','Europe/Warsaw',52.23,21.01],
  ['Stockholm','Europe/Stockholm',59.33,18.07],['Oslo','Europe/Oslo',59.91,10.75],['Copenhagen','Europe/Copenhagen',55.68,12.57],
  ['Helsinki','Europe/Helsinki',60.17,24.94],['Athens','Europe/Athens',37.98,23.73],['Istanbul','Europe/Istanbul',41.01,28.98],
  ['Moscow','Europe/Moscow',55.76,37.62],['Kyiv','Europe/Kyiv',50.45,30.52],
  ['Cairo','Africa/Cairo',30.04,31.24],['Lagos','Africa/Lagos',6.52,3.38],['Johannesburg','Africa/Johannesburg',-26.2,28.05],
  ['Nairobi','Africa/Nairobi',-1.29,36.82],['Dubai','Asia/Dubai',25.2,55.27],['Tel Aviv','Asia/Jerusalem',32.09,34.78],
  ['Riyadh','Asia/Riyadh',24.71,46.68],['Mumbai','Asia/Kolkata',19.08,72.88],['Delhi','Asia/Kolkata',28.61,77.21],
  ['Bangkok','Asia/Bangkok',13.76,100.5],['Singapore','Asia/Singapore',1.35,103.82],['Hong Kong','Asia/Hong_Kong',22.32,114.17],
  ['Taipei','Asia/Taipei',25.03,121.57],['Shanghai','Asia/Shanghai',31.23,121.47],['Beijing','Asia/Shanghai',39.9,116.41],
  ['Seoul','Asia/Seoul',37.57,126.98],['Tokyo','Asia/Tokyo',35.68,139.69],['Manila','Asia/Manila',14.6,120.98],
  ['Jakarta','Asia/Jakarta',-6.21,106.85],['Sydney','Australia/Sydney',-33.87,151.21],['Melbourne','Australia/Melbourne',-37.81,144.96],
  ['Perth','Australia/Perth',-31.95,115.86],['Auckland','Pacific/Auckland',-36.85,174.76]
];

function cityCoords(c) {
  if (c && c.lat != null && c.lon != null) return c;
  const hit = CITIES.find(x => x[0] === c.label && x[1] === c.tz) || CITIES.find(x => x[1] === c.tz);
  return hit ? { label: c.label || hit[0], tz: hit[1], lat: hit[2], lon: hit[3] } : c;
}

function zoneParts(tz, date) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short', hourCycle: 'h23'
  }).formatToParts(date).map(p => [p.type, p.value]));
  return { h: +parts.hour, m: +parts.minute, s: +parts.second, day: parts.weekday };
}

function analogSVG(h, m, s, day) {
  const rad = (deg) => (deg - 90) * Math.PI / 180;
  const face = day ? '#f8fafc' : '#0f172a';
  const rim = day ? '#cbd5e1' : '#334155';
  const mark = day ? '#334155' : '#94a3b8';
  const handColor = day ? '#0f172a' : '#e2e8f0';
  const hub = day ? '#0f172a' : '#f8fafc';
  const hand = (deg, len, width, color) => {
    const a = rad(deg);
    return `<line x1="50" y1="50" x2="${(50 + Math.cos(a) * len).toFixed(1)}" y2="${(50 + Math.sin(a) * len).toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
  };
  return `<svg class="analog" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="46" fill="${face}" stroke="${rim}" stroke-width="3"/>
    ${Array.from({length:12}, (_,i) => {
      const a = rad(i * 30);
      const inner = i % 3 === 0 ? 34 : 38;
      return `<line x1="${(50+Math.cos(a)*inner).toFixed(1)}" y1="${(50+Math.sin(a)*inner).toFixed(1)}" x2="${(50+Math.cos(a)*44).toFixed(1)}" y2="${(50+Math.sin(a)*44).toFixed(1)}" stroke="${mark}" stroke-width="${i%3===0?2:1}"/>`;
    }).join('')}
    ${hand(((h % 12) + m / 60) * 30, 24, 3.2, handColor)}
    ${hand(m * 6 + s * 0.1, 32, 2, handColor)}
    ${hand(s * 6, 36, 1, '#f87171')}
    <circle cx="50" cy="50" r="2.4" fill="${hub}"/>
  </svg>`;
}

function solarMinutes(lat, lon, tz) {
  const now = new Date();
  const parts = zoneParts(tz, now);
  const utc = zoneParts('UTC', now);
  const local = parts.h * 60 + parts.m + parts.s / 60;
  let offset = (parts.h * 60 + parts.m) - (utc.h * 60 + utc.m);
  if (offset > 720) offset -= 1440;
  if (offset < -720) offset += 1440;
  const day = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year:'numeric', month:'2-digit', day:'2-digit' }).formatToParts(now).map(p => [p.type, p.value]));
  const y = +day.year, m = +day.month, d = +day.day;
  const doy = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  const lngHour = lon / 15;
  const calc = (isRise) => {
    const t = doy + ((isRise ? 6 : 18) - lngHour) / 24;
    const M = (0.9856 * t) - 3.289;
    let L = M + (1.916 * Math.sin(M * Math.PI / 180)) + (0.020 * Math.sin(2 * M * Math.PI / 180)) + 282.634;
    L = ((L % 360) + 360) % 360;
    let RA = Math.atan(0.91764 * Math.tan(L * Math.PI / 180)) * 180 / Math.PI;
    RA = ((RA % 360) + 360) % 360;
    RA = (RA + (Math.floor(L / 90) * 90 - Math.floor(RA / 90) * 90)) / 15;
    const sinDec = 0.39782 * Math.sin(L * Math.PI / 180);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(90.833 * Math.PI / 180) - sinDec * Math.sin(lat * Math.PI / 180)) / (cosDec * Math.cos(lat * Math.PI / 180));
    if (cosH > 1 || cosH < -1) return null;
    let H = (isRise ? 360 - Math.acos(cosH) * 180 / Math.PI : Math.acos(cosH) * 180 / Math.PI) / 15;
    let UT = (H + RA - (0.06571 * t) - 6.622 - lngHour) % 24;
    if (UT < 0) UT += 24;
    let localH = UT + offset / 60;
    if (localH < 0) localH += 24;
    if (localH >= 24) localH -= 24;
    return localH * 60;
  };
  let rise = calc(true);
  let set = calc(false);
  if (rise != null && set != null && set < rise) set += 1440;
  return { local, rise, set };
}

function fmtMin(mins) {
  if (mins == null || Number.isNaN(mins)) return '—';
  const m = ((Math.round(mins) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const mm = String(m % 60).padStart(2, '0');
  const h12 = h24 % 12 || 12;
  return `${h12}:${mm} ${h24 < 12 ? 'AM' : 'PM'}`;
}

function sunArc(sun, id) {
  const left = 12, right = 288, base = 168, amp = 112;
  const rise = sun.rise;
  const set = sun.set > 1440 ? sun.set - 1440 : sun.set;
  const daySpan = Math.max(1, set - rise);
  const nightSpan = Math.max(1, 1440 - daySpan);
  const local = ((sun.local % 1440) + 1440) % 1440;
  const night = local < rise || local > set;
  let t;
  if (!night) t = (local - rise) / daySpan;
  else if (local > set) t = (local - set) / nightSpan;
  else t = (local + 1440 - set) / nightSpan;
  t = Math.max(0, Math.min(1, t));
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const u = i / 36;
    pts.push([left + u * (right - left), base - Math.sin(u * Math.PI) * amp]);
  }
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const sx = left + t * (right - left);
  const sy = base - Math.sin(t * Math.PI) * amp;
  const skyTop = night ? '#121a2b' : '#1d4e89';
  const skyBot = night ? '#0b1020' : '#12345f';
  const phaseId = String(id || 'arc').replace(/\W/g, '');
  const marker = night
    ? `<div class="sun-marker phase" style="left:${(sx / 300 * 100).toFixed(2)}%;top:${(sy / 180 * 100).toFixed(2)}%">${moonDiskSVG(moonInfo(new Date()).frac, 'arc' + phaseId)}</div>`
    : `<div class="sun-marker" style="left:${(sx / 300 * 100).toFixed(2)}%;top:${(sy / 180 * 100).toFixed(2)}%"></div>`;
  const leftName = night ? 'Sunset' : 'Sunrise';
  const rightName = night ? 'Sunrise' : 'Sunset';
  const leftWhen = fmtMin(night ? set : rise);
  const rightWhen = fmtMin(night ? rise : set);
  const svg = `<svg class="sun-arc" viewBox="0 0 300 180" preserveAspectRatio="none" role="img" aria-label="${leftName} ${leftWhen}, ${rightName} ${rightWhen}">
    <defs>
      <linearGradient id="sky${id}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${skyTop}"/>
        <stop offset="1" stop-color="${skyBot}"/>
      </linearGradient>
    </defs>
    <rect width="300" height="180" fill="url(#sky${id})"/>
    <path d="${d}" fill="none" stroke="${night ? 'rgba(226,232,240,0.85)' : 'rgba(248,250,252,0.95)'}" stroke-width="2.2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  </svg>`;
  const times = `<div class="sun-times"><span><em>${leftName}</em>${leftWhen}</span><span style="text-align:right"><em>${rightName}</em>${rightWhen}</span></div>`;
  return { svg, times, marker, night };
}

function clockFace(raw, compact) {
  const c = cityCoords(raw);
  let parts = { h: 0, m: 0, s: 0, day: '' };
  let digital = '—';
  let dateLine = '';
  try {
    parts = zoneParts(c.tz, new Date());
    digital = new Date().toLocaleTimeString('en-US', { timeZone: c.tz, hour: 'numeric', minute: '2-digit' });
    dateLine = new Date().toLocaleDateString('en-US', { timeZone: c.tz, weekday: 'short', month: 'short', day: 'numeric' });
  } catch (e) {}
  const sun = (c.lat != null) ? solarMinutes(c.lat, c.lon, c.tz) : null;
  const gid = String(c.tz || c.label || 'c').replace(/\W/g, '');
  const sunUi = (sun && sun.rise != null && sun.set != null) ? sunArc(sun, gid) : { svg: '', times: '', marker: '', night: false };
  const tone = sunUi.svg ? (sunUi.night ? 'night' : 'day') : '';
  return `<div class="clock-card ${tone}" data-tz="${c.tz}" data-lat="${c.lat ?? ''}" data-lon="${c.lon ?? ''}" data-label="${c.label}"><div class="sun-stage">${sunUi.svg || ''}${sunUi.marker || ''}</div><div class="clock-head"><div class="clock-meta"><div class="clock-city">${c.label}</div><div class="meta clock-date">${dateLine}</div></div>${analogSVG(parts.h, parts.m, parts.s, tone === 'day')}</div><div class="clock-time">${digital}</div>${sunUi.times || ''}</div>`;
}

let techItems = [];
async function loadTech(quiet) {
  const content = document.getElementById('tech-content');
  if (!content) return;
  if (!quiet) content.innerHTML = '<div class="loading">Loading tech…</div>';
  try {
    const res = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
    if (!res.ok) throw new Error(res.status);
    const ids = (await res.json()).slice(0, 12);
    const stories = await Promise.all(ids.map(id => fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`).then(r => r.json()).catch(() => null)));
    techItems = stories.filter(s => s && s.title);
  } catch (e) {
    techItems = [];
    content.innerHTML = '<div class="error">Tech wire unavailable.</div>';
    return;
  }
  if (!quiet) window.techStart = 0;
  renderTech();
}

function techSource(story) {
  if (!story.url) return 'Hacker News';
  try { return new URL(story.url).hostname.replace(/^www\./, ''); }
  catch (e) { return 'Hacker News'; }
}

function renderTech() {
  const el = document.getElementById('tech-content');
  if (!el) return;
  if (!techItems.length) {
    el.innerHTML = '<div class="error">No tech stories.</div>';
    return;
  }
  const itemH = 72;
  const visible = howMany(el, itemH, 'tech');
  if (!visible) { requestAnimationFrame(renderTech); return; }
  const start = window.techStart || 0;
  const slice = techItems.slice(start, start + visible);
  el.innerHTML = `<div class="items-scroller">${slice.map(s => `
    <div class="item">
      <a href="${safeUrl(s.url || 'https://news.ycombinator.com/item?id=' + s.id)}" target="_blank" rel="noopener">${escapeHtml(s.title)}</a>
      <div class="meta">${techSource(s)} · ${s.score || 0} points · ${s.descendants || 0} comments · ${s.time ? new Date(s.time * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}</div>
    </div>
  `).join('')}</div>${dotsHtml(techItems.length, visible, start, 'tech')}`;
  tightenIfOverflow(el, 'tech', renderTech);
  clearInterval(rotationTimers.tech);
  if (techItems.length > visible) {
    rotationTimers.tech = setInterval(() => {
      window.techStart = ((window.techStart || 0) + 1) % techItems.length;
      renderTech();
    }, rotationMs('tech', slice.length));
  }
}

let headlineItems = [];
async function loadHeadlines(quiet) {
  const content = document.getElementById('headlines-content');
  if (!content) return;
  if (!quiet) content.innerHTML = '<div class="loading">Loading headlines…</div>';
  const urls = [
    'https://moxie.foxnews.com/google-publisher/latest.xml',
    'https://feeds.bbci.co.uk/news/rss.xml',
    'https://www.latimes.com/local/rss2.0.xml'
  ];
  const results = await Promise.all(urls.map(fetchRSS));
  const all = results.flat().filter(i => i.title);
  const pictured = all.filter(i => i.image);
  headlineItems = (pictured.length ? pictured : all).slice(0, 10);
  if (!quiet) window.headlineStart = 0;
  renderHeadlines();
}

function renderHeadlines() {
  const el = document.getElementById('headlines-content');
  if (!el) return;
  if (!headlineItems.length) {
    el.innerHTML = '<div class="error">No headline photos right now.</div>';
    return;
  }
  const index = (window.headlineStart || 0) % headlineItems.length;
  const item = headlineItems[index];
  el.innerHTML = `<div class="headline-slide">
    ${item.image ? `<a class="headline-img-link" href="${safeUrl(item.link)}" target="_blank" rel="noopener"><img class="headline-img" src="${safeUrl(item.image)}" alt="" onerror="this.parentNode.style.display='none'"></a>` : ''}
    <div class="headline-copy">
      <a class="headline-title" href="${safeUrl(item.link)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a>
      ${item.summary && item.summary !== item.title ? `<div class="headline-summary">${escapeHtml(item.summary)}</div>` : ''}
      <div class="meta">${[item.source, item.pubDate ? new Date(item.pubDate).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''].filter(Boolean).join(' · ')}</div>
    </div>
  </div>${dotsHtml(headlineItems.length, 1, index, 'headlines')}`;
  bindThumbs(el);
  applyWidgetZoom(el, 'headlines');
  clearInterval(rotationTimers.headlines);
  if (headlineItems.length > 1) {
    rotationTimers.headlines = setInterval(() => {
      window.headlineStart = ((window.headlineStart || 0) + 1) % headlineItems.length;
      renderHeadlines();
    }, rotationMs('headlines', 1));
  }
}

let marketItems = [];

function marketDates(count) {
  const dates = [];
  const start = new Date();
  for (let i = 0; dates.length < count && i < 24; i++) {
    const day = new Date(start.getTime() + i * 86400000);
    const weekday = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(day);
    if (weekday === 'Sat' || weekday === 'Sun') continue;
    dates.push(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(day));
  }
  return dates;
}

function parseCap(value) {
  const n = Number(String(value || '').replace(/[$,]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function sessionLabel(time) {
  if (time === 'time-pre-market') return 'before open';
  if (time === 'time-after-hours') return 'after close';
  return 'time TBD';
}

async function fetchEarningsDay(date) {
  const bases = window.earningsBases || [
    '/api/earnings?date=',
    'https://my-dashboard.henri-isenberg.workers.dev/api/earnings?date='
  ];
  for (const base of bases) {
    try {
      const res = await fetch(base + date, { credentials: 'omit' });
      if (!res.ok) continue;
      const data = await res.json();
      window.earningsBases = [base];
      return ((data.data && data.data.rows) || []).map(row => ({ ...row, date }));
    } catch (e) {}
  }
  return [];
}

function dayLabel(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d) return iso || '';
  return new Date(y, m - 1, d).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

async function loadMarkets(quiet) {
  const content = document.getElementById('markets-content');
  if (!content) return;
  if (!quiet) content.innerHTML = '<div class="loading">Loading business news…</div>';
  const mine = new Set((settings.stocks || []).map(s => String(s).toUpperCase()).filter(s => s && !s.startsWith('^')));
  const large = 10000000000;
  const [newsLists, calendars] = await Promise.all([
    Promise.all((settings.businessFeeds || BUSINESS_FEEDS.map(feed => feed[0])).map(id => {
      const feed = BUSINESS_FEEDS.find(item => item[0] === id);
      return feed ? fetchRSS(feed[2]) : [];
    })),
    Promise.all(marketDates(8).map(date => fetchEarningsDay(date)))
  ]);
  const seenNews = new Set();
  const news = newsLists.flat().filter(item => {
    if (!item.title || seenNews.has(item.title)) return false;
    seenNews.add(item.title);
    return true;
  });
  const seen = new Set();
  const earnings = calendars.flat().filter(row => {
    const symbol = String(row.symbol || '').toUpperCase();
    if (!symbol || seen.has(symbol)) return false;
    const owned = mine.has(symbol);
    if (!owned && parseCap(row.marketCap) < large) return false;
    seen.add(symbol);
    row.symbol = symbol;
    row.owned = owned;
    return true;
  }).sort((a, b) => Number(b.owned) - Number(a.owned) || String(a.date).localeCompare(String(b.date)));
  marketItems = [
    ...earnings.slice(0, 16).map(row => ({ kind: 'earn', ...row })),
    ...news.filter(item => item.title).slice(0, 12).map(item => ({ kind: 'news', ...item }))
  ];
  if (!quiet) window.marketsStart = 0;
  renderMarkets();
}

function renderMarkets() {
  const el = document.getElementById('markets-content');
  if (!el) return;
  if (!marketItems.length) {
    el.innerHTML = '<div class="error">No business news right now.</div>';
    return;
  }
  const itemH = 96;
  const visible = howMany(el, itemH, 'markets');
  if (!visible) { requestAnimationFrame(renderMarkets); return; }
  const start = Math.floor((window.marketsStart || 0) / visible) * visible;
  window.marketsStart = start >= marketItems.length ? 0 : start;
  const slice = marketItems.slice(window.marketsStart, window.marketsStart + visible);
  let shownEarn = false;
  let shownNews = false;
  el.innerHTML = `<div class="items-scroller">${slice.map(item => {
    let kick = '';
    if (item.kind === 'earn' && !shownEarn) { kick = '<div class="meta" style="font-weight:700;">Earnings</div>'; shownEarn = true; }
    if (item.kind === 'news' && !shownNews) { kick = '<div class="meta" style="font-weight:700;margin-top:0.35rem;">Business</div>'; shownNews = true; }
    if (item.kind === 'earn') {
      const est = item.epsForecast && item.epsForecast !== 'N/A' ? ` · est ${item.epsForecast}` : '';
      return `${kick}<div class="item earn-row"><div>${item.owned ? '<span class="earn-badge"></span>' : ''}<strong>${item.symbol}</strong> ${dayLabel(item.date)} · ${sessionLabel(item.time)}${est}<div class="meta">${item.name || ''}</div></div></div>`;
    }
    return `${kick}<div class="item news-item"><div class="news-headline"><a href="${safeUrl(item.link)}" target="_blank" rel="noopener">${escapeHtml(item.title)}</a></div>${item.summary ? `<div class="meta">${escapeHtml(item.summary.slice(0, 110))}${item.summary.length >= 110 ? '…' : ''}</div>` : ''}<div class="meta">${[item.source, item.pubDate ? new Date(item.pubDate).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''].filter(Boolean).join(' · ')}</div></div>`;
  }).join('')}</div>${marketItems.some(item => item.owned) ? '<div class="earn-legend"><span class="earn-badge"></span>On Your List</div>' : ''}${dotsHtml(marketItems.length, visible, window.marketsStart, 'markets')}`;
  el._refit = () => tightenIfOverflow(el, 'markets', renderMarkets);
  tightenIfOverflow(el, 'markets', renderMarkets);
  clearInterval(rotationTimers.markets);
  if (marketItems.length > visible) {
    rotationTimers.markets = setInterval(() => {
      window.marketsStart = nextPageStart(window.marketsStart || 0, marketItems.length, visible);
      renderMarkets();
    }, rotationMs('markets'));
  }
}

const MOTIVE_SOURCES = [
  ['jewish', 'Jewish'],
  ['christian', 'Christian'],
  ['muslim', 'Muslim'],
  ['hindu', 'Hindu'],
  ['buddhist', 'Buddhist'],
  ['sikh', 'Sikh'],
  ['secular', 'Secular']
];

const MOTIVES = [
  { source: 'jewish', text: 'This is the day the Lord has made. Let us rejoice and be glad in it.', from: 'Psalm 118:24' },
  { source: 'jewish', text: 'Be strong and of good courage.', from: 'Joshua 1:9' },
  { source: 'jewish', text: 'Trust in the Lord with all your heart.', from: 'Proverbs 3:5' },
  { source: 'jewish', text: 'A joyful heart is good medicine.', from: 'Proverbs 17:22' },
  { source: 'jewish', text: 'It is not on you to finish the work, but you are not free to abandon it.', from: 'Pirkei Avot 2:16' },
  { source: 'jewish', text: 'Who is rich? The one who rejoices in what they have.', from: 'Pirkei Avot 4:1' },
  { source: 'jewish', text: 'Justice, justice shall you pursue.', from: 'Deuteronomy 16:20' },
  { source: 'jewish', text: 'The world stands on truth, on justice, and on peace.', from: 'Pirkei Avot 1:18' },
  { source: 'christian', text: 'I can do all things through Christ who strengthens me.', from: 'Philippians 4:13' },
  { source: 'christian', text: 'Let your light shine.', from: 'Matthew 5:16' },
  { source: 'christian', text: 'Do not be afraid. Only believe.', from: 'Mark 5:36' },
  { source: 'christian', text: 'Blessed are the peacemakers.', from: 'Matthew 5:9' },
  { source: 'christian', text: 'Faith is the substance of things hoped for.', from: 'Hebrews 11:1' },
  { source: 'christian', text: 'Love is patient, and love is kind.', from: '1 Corinthians 13:4' },
  { source: 'christian', text: 'Ask, and it shall be given you. Seek, and you shall find.', from: 'Matthew 7:7' },
  { source: 'christian', text: 'In the world you will have trouble. Take heart.', from: 'John 16:33' },
  { source: 'muslim', text: 'With hardship comes ease.', from: 'Quran 94:6' },
  { source: 'muslim', text: 'God does not burden a soul beyond what it can bear.', from: 'Quran 2:286' },
  { source: 'muslim', text: 'Remember Me, and I will remember you.', from: 'Quran 2:152' },
  { source: 'muslim', text: 'God is with those who are patient.', from: 'Quran 2:153' },
  { source: 'muslim', text: 'Speak a good word, or remain silent.', from: 'Traditional saying' },
  { source: 'muslim', text: 'The best of people are the most helpful to others.', from: 'Traditional saying' },
  { source: 'muslim', text: 'Kindness is a mark of faith.', from: 'Traditional saying' },
  { source: 'muslim', text: 'Begin in the name of God, the merciful, the compassionate.', from: 'Quran 1:1' },
  { source: 'hindu', text: 'You have a right to the work, not to its fruits.', from: 'Bhagavad Gita 2:47' },
  { source: 'hindu', text: 'The soul is not born, and it does not die.', from: 'Bhagavad Gita 2:20' },
  { source: 'hindu', text: 'Lift yourself by your own mind.', from: 'Bhagavad Gita 6:5' },
  { source: 'hindu', text: 'A person is made of their faith.', from: 'Bhagavad Gita 17:3' },
  { source: 'hindu', text: 'Set your heart on the work, and let go of the result.', from: 'Bhagavad Gita 2:48' },
  { source: 'hindu', text: 'No step on this path is ever wasted.', from: 'Bhagavad Gita 2:40' },
  { source: 'hindu', text: 'Steady the mind, and peace follows.', from: 'Bhagavad Gita 6:26' },
  { source: 'hindu', text: 'Whatever you do, offer it freely.', from: 'Bhagavad Gita 9:27' },
  { source: 'buddhist', text: 'Hatred never ends hatred. Only love ends it.', from: 'Dhammapada 5' },
  { source: 'buddhist', text: 'Drop by drop, the water pot is filled.', from: 'Dhammapada 122' },
  { source: 'buddhist', text: 'We become what we keep thinking.', from: 'Dhammapada 1' },
  { source: 'buddhist', text: 'Greater than conquering others is conquering yourself.', from: 'Dhammapada 103' },
  { source: 'buddhist', text: 'Overcome anger with kindness, and evil with good.', from: 'Dhammapada 223' },
  { source: 'buddhist', text: 'Better than a thousand empty words is one word that brings peace.', from: 'Dhammapada 100' },
  { source: 'buddhist', text: 'As a flower hurts no one, let your life be gentle.', from: 'Dhammapada' },
  { source: 'buddhist', text: 'Health is the greatest gift. Contentment is the greatest wealth.', from: 'Dhammapada 204' },
  { source: 'sikh', text: 'See the light of God in every face.', from: 'Guru Granth Sahib' },
  { source: 'sikh', text: 'Recognize the whole human race as one.', from: 'Guru Gobind Singh' },
  { source: 'sikh', text: 'Service makes the heart clean.', from: 'Guru Granth Sahib' },
  { source: 'sikh', text: 'Even in the dark, keep walking toward the light.', from: 'Guru Nanak' },
  { source: 'sikh', text: 'Speak the truth, and live the truth.', from: 'Guru Nanak' },
  { source: 'sikh', text: 'Those who love God learn to love everyone.', from: 'Guru Granth Sahib' },
  { source: 'sikh', text: 'Work honestly, share what you have, and remember God.', from: 'Guru Nanak' },
  { source: 'secular', text: 'You have power over your mind, not over outside events. Realize this, and you will find strength.', from: 'Marcus Aurelius' },
  { source: 'secular', text: 'What stands in the way becomes the way.', from: 'Marcus Aurelius' },
  { source: 'secular', text: 'Well done is better than well said.', from: 'Benjamin Franklin' },
  { source: 'secular', text: 'Diligence is the mother of good luck.', from: 'Benjamin Franklin' },
  { source: 'secular', text: 'Begin, be bold, and venture to be wise.', from: 'Horace' },
  { source: 'secular', text: 'Take the next small step. That is enough for today.', from: 'Secular' },
  { source: 'secular', text: 'You can begin again this very hour.', from: 'Secular' },
  { source: 'secular', text: 'Courage is moving while you are still unsure.', from: 'Secular' },
  { source: 'secular', text: 'One honest effort beats a perfect plan.', from: 'Secular' },
  { source: 'secular', text: 'Progress is quieter than doubt. Keep going.', from: 'Secular' },
  { source: 'secular', text: 'Rest is part of the work, not a failure of it.', from: 'Secular' },
  { source: 'secular', text: 'Kindness you give away comes back as strength.', from: 'Secular' }
];

let motiveItems = [];

function motivePool() {
  const on = new Set((settings.motiveSources && settings.motiveSources.length) ? settings.motiveSources : defaultSettings.motiveSources);
  const pool = MOTIVES.filter(item => on.has(item.source));
  return pool.length ? pool : MOTIVES.filter(item => item.source === 'secular');
}

function shuffleMotive(list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const swap = copy[i];
    copy[i] = copy[j];
    copy[j] = swap;
  }
  return copy;
}

function loadMotive() {
  motiveItems = shuffleMotive(motivePool());
  window.motiveStart = Math.floor(Math.random() * motiveItems.length);
  renderMotive();
}

function renderMotive() {
  const el = document.getElementById('motive-content');
  if (!el) return;
  if (!motiveItems.length) {
    el.innerHTML = '<div class="error">Choose a motivation source in Settings.</div>';
    return;
  }
  const item = motiveItems[(window.motiveStart || 0) % motiveItems.length];
  const label = (MOTIVE_SOURCES.find(row => row[0] === item.source) || ['', item.source])[1];
  const ms = rotationMs('motive');
  el.innerHTML = `<div class="motive-card">
    <div class="motive-kicker">${label}</div>
    <div class="motive-text">${item.text}</div>
    <div class="motive-source">${escapeHtml(item.from)}</div>
    <button type="button" class="motive-ring" style="--rot-ms:${ms}ms;animation-duration:${ms}ms" aria-label="Next message"></button>
  </div>`;
  applyWidgetZoom(el, 'motive');
  clearInterval(rotationTimers.motive);
  clearTimeout(rotationTimers.motiveWait);
  if (motiveItems.length > 1) {
    rotationTimers.motive = setInterval(() => {
      el.classList.add('fading');
      rotationTimers.motiveWait = setTimeout(() => {
        window.motiveStart = ((window.motiveStart || 0) + 1) % motiveItems.length;
        renderMotive();
        el.classList.remove('fading');
      }, 220);
    }, ms);
  }
}

async function refreshAll(opts) {
  updateClock();
  const failedStocks = stockItems.some(s => s.error);
  const quietStocks = marketSession() === 'Closed' || marketSession() === 'Paused';
  const skipStocks = opts && opts.skipClosedStocks && stockItems.length && !failedStocks && quietStocks;
  await Promise.all([
    loadNews(), loadLocalNews(), loadIntlNews(), loadHeadlines(), loadTech(), loadMarkets(), loadSports(), loadSportNews(), loadWeather(), loadAmbient(), loadMotive(),
    skipStocks ? Promise.resolve() : loadStocks()
  ]);
}

document.addEventListener('click', e => {
  const ring = e.target.closest && e.target.closest('.motive-ring');
  if (ring) {
    e.preventDefault();
    if (motiveItems.length) {
      window.motiveStart = ((window.motiveStart || 0) + 1) % motiveItems.length;
      renderMotive();
    }
    return;
  }
  const dot = e.target.closest && e.target.closest('.rot-dots .dot');
  if (!dot) return;
  e.preventDefault();
  jumpRotation(dot.dataset.rot, dot.dataset.start);
});
document.getElementById('settings-btn').addEventListener('click', openSettings);
function syncFullscreenButton() {
  const btn = document.getElementById('fullscreen-btn');
  const on = !!(document.fullscreenElement || document.webkitFullscreenElement);
  btn.textContent = on ? '⛶ Exit full screen' : '⛶ Full screen';
  btn.title = on ? 'Exit full screen' : 'Full screen';
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
}
document.getElementById('fullscreen-btn').addEventListener('click', async () => {
  const root = document.documentElement;
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    } else if (root.requestFullscreen) await root.requestFullscreen();
    else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
  } catch (e) {}
  syncFullscreenButton();
});
document.addEventListener('fullscreenchange', syncFullscreenButton);
document.addEventListener('webkitfullscreenchange', syncFullscreenButton);
let dragRow = null;
function clearDropMarks() {
  document.querySelectorAll('#widget-settings .drop-before, #widget-settings .drop-after').forEach(el => {
    el.classList.remove('drop-before', 'drop-after');
  });
}
document.getElementById('widget-settings').addEventListener('dragstart', e => {
  const row = e.target.closest('.widget-row');
  if (!row || !e.target.closest('.drag-handle')) { e.preventDefault(); return; }
  dragRow = row;
  row.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', row.dataset.key || '');
});
document.getElementById('widget-settings').addEventListener('dragover', e => {
  if (!dragRow) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  const row = e.target.closest('.widget-row');
  clearDropMarks();
  if (!row || row === dragRow) return;
  const after = e.clientY > row.getBoundingClientRect().top + row.offsetHeight / 2;
  row.classList.add(after ? 'drop-after' : 'drop-before');
});
document.getElementById('widget-settings').addEventListener('drop', e => {
  e.preventDefault();
  const marked = document.querySelector('#widget-settings .drop-before, #widget-settings .drop-after');
  if (dragRow && marked && marked !== dragRow) {
    const after = marked.classList.contains('drop-after');
    marked.parentNode.insertBefore(dragRow, after ? marked.nextElementSibling : marked);
  }
  clearDropMarks();
});
document.getElementById('widget-settings').addEventListener('dragend', () => {
  clearDropMarks();
  if (!dragRow) return;
  dragRow.classList.remove('dragging');
  dragRow = null;
  queueSave();
});
document.getElementById('cancel-settings').addEventListener('click', () => { persistSettings(); closeSettings(); });
document.getElementById('save-settings').addEventListener('click', () => { persistSettings(); closeSettings(); });
document.getElementById('canvas-mode').addEventListener('change', syncCanvasFields);
document.querySelector('.settings-tabs').addEventListener('click', e => {
  const btn = e.target.closest('.tab');
  if (!btn || !btn.dataset.tab) return;
  document.querySelectorAll('.modal-content > .settings-tabs .tab').forEach(b => b.classList.toggle('on', b === btn));
  ['layout', 'feeds', 'markets', 'clocks', 'teams'].forEach(name => {
    const pane = document.getElementById('tab-' + name);
    if (pane) pane.classList.toggle('hidden', btn.dataset.tab !== name);
  });
});
document.getElementById('league-tabs').addEventListener('click', e => {
  const btn = e.target.closest('[data-league]');
  if (!btn) return;
  teamTab = btn.dataset.league;
  document.getElementById('team-search').value = '';
  renderLeagueTabs();
  renderTeamPicker();
});
document.getElementById('team-search').addEventListener('input', () => renderTeamPicker());
document.getElementById('clock-search').addEventListener('input', () => renderClockPicker());
document.getElementById('clock-list').addEventListener('change', e => {
  const input = e.target;
  if (!input.matches('input[type="checkbox"]')) return;
  if (input.checked) {
    if (!clockPick.includes(input.value)) clockPick.push(input.value);
  } else clockPick = clockPick.filter(id => id !== input.value);
  queueSave(e);
});
document.getElementById('show-league').addEventListener('change', e => {
  if (e.target.checked) leagueOn.add(teamTab);
  else leagueOn.delete(teamTab);
  queueSave(e);
});
document.getElementById('rest-league').addEventListener('change', e => {
  if (e.target.checked) leagueRest.add(teamTab);
  else leagueRest.delete(teamTab);
  queueSave(e);
});
document.getElementById('team-list').addEventListener('change', e => {
  const input = e.target;
  if (!input.matches('input[type="checkbox"]')) return;
  if (input.checked) {
    teamPick.add(input.value);
    leagueOn.add(teamTab);
    document.getElementById('show-league').checked = true;
  } else teamPick.delete(input.value);
  queueSave(e);
});
document.getElementById('settings-modal').addEventListener('input', queueSave);
document.getElementById('settings-modal').addEventListener('change', queueSave);
document.getElementById('settings-modal').addEventListener('click', e => {
  if (e.target.id === 'settings-modal') {
    persistSettings();
    closeSettings();
  }
});

// Init
loadSettings();
applyLayout();
updateClock();
setInterval(updateClock, 30000);
if (document.visibilityState === 'visible') refreshAll();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') refreshAll({ skipClosedStocks: true });
});
scheduleRefreshes();
setInterval(tickClocks, 1000);

function marketSession(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23'
  }).formatToParts(date || new Date());
  const get = type => parts.find(p => p.type === type)?.value || '';
  const day = get('weekday');
  const mins = Number(get('hour')) * 60 + Number(get('minute'));
  if (day === 'Sat') return 'Closed';
  if (day === 'Sun') return mins >= 21 * 60 ? 'Overnight' : 'Closed';
  if (day === 'Fri' && mins >= 20 * 60) return 'Closed';
  if (mins >= 20 * 60 && mins < 21 * 60) return 'Paused';
  if (mins >= 21 * 60 || mins < 4 * 60) return 'Overnight';
  if (mins < 9 * 60 + 30) return 'Pre';
  if (mins < 16 * 60) return 'Open';
  return 'After';
}

function paintStockSession() {
  const session = marketSession();
  document.querySelectorAll('#stocks-content .stock-session').forEach(el => {
    el.textContent = session;
    el.className = `stock-session session-${session.toLowerCase()}`;
  });
}

function scheduleRefreshes() {
  if (!window.widgetRefreshTimers) window.widgetRefreshTimers = {};
  Object.values(window.widgetRefreshTimers).forEach(clearInterval);
  const loaders = {
    news: loadNews, local: loadLocalNews, intl: loadIntlNews, headlines: loadHeadlines,
    sports: loadSports, weather: loadWeather, ambient: loadAmbient, stocks: loadStocks, markets: loadMarkets, tech: loadTech, motive: loadMotive, sportnews: loadSportNews
  };
  Object.entries(loaders).forEach(([key, fn]) => {
    const sec = Math.max(15, parseInt(settings.widgets[key]?.refreshSeconds, 10) || REFRESH_DEFAULTS[key] || 60);
    window.widgetRefreshTimers[key] = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (settings.widgets[key] && settings.widgets[key].visible === false) return;
      if (key === 'stocks') {
        paintStockSession();
        if (stockItems.some(s => s.error)) return;
        const session = marketSession();
        if (session === 'Closed' || session === 'Paused') return;
        if (session !== 'Open') {
          const wait = Math.max(sec, 300) * 1000;
          if (window.stockSlowAt && Date.now() - window.stockSlowAt < wait) return;
          window.stockSlowAt = Date.now();
        }
      }
      fn(true);
    }, sec * 1000);
  });
}

function refitPanels() {
  window.panelZoom = {};
  applyLayout();
  Object.keys(fitNudge).forEach(k => { fitNudge[k] = 0; fitBoost[k] = 0; fitCeiling[k] = 0; });
  renderNews();
  renderLocalNews();
  renderIntlNews();
  renderSports();
  renderSportNews();
  renderStocks();
  renderMarkets();
  renderWeather();
  renderAmbient();
  renderTech();
  renderHeadlines();
  renderMotive();
  renderClocks();
}
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(refitPanels, 120);
});
if (window.ResizeObserver) {
  new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(refitPanels, 120);
  }).observe(document.getElementById('dashboard'));
}
requestAnimationFrame(() => requestAnimationFrame(refitPanels));
