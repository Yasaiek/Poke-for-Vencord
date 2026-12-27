// @description TeamSpeak-style pokes: a popup and a “Hey, wake up!” voice. Works with Poke for Vencord. Right-click a person, or /poke.
// @version 1.9.0
// @author Yasaiek
// @platform desktop
// @permissions gateway discord native
// Built from plugin/sunbird/src – https://github.com/Yasaiek/Poke-for-Vencord
(() => {
  // plugin/pokes/i18n.ts
  var JEZYKI = ["pl", "en", "de", "es", "fr", "uk", "ja"];
  var NAZWY_JEZYKOW = {
    pl: "Polski",
    en: "English",
    de: "Deutsch",
    es: "Español",
    fr: "Français",
    uk: "Українська",
    ja: "日本語"
  };
  var STYLE = ["woman", "woman2", "man", "anime"];
  var pl = {
    // ustawienia
    s_odbieranie: "Odbieranie zaczepek",
    d_odbieranie: "Wyłącz, żeby nikt nie mógł cię zaczepić. Wysyłać nadal możesz.",
    s_kto: "Kto może mnie zaczepiać",
    d_kto: "Osoby z listy „zawsze dozwoleni” przechodzą zawsze, zablokowane nigdy.",
    o_wszyscy: "Wszyscy (także nieznajomi)",
    o_znajomiSerwery: "Znajomi + członkowie wybranych serwerów",
    o_znajomi: "Tylko znajomi",
    o_lista: "Tylko osoby z listy dozwolonych",
    s_serwery: "Serwery",
    d_serwery: "ID serwerów, których członkowie mogą cię zaczepiać (po przecinku). Puste = dowolny wspólny serwer. Szybciej: PPM na serwerze → Zaczepki.",
    s_dozwoleni: "Zawsze dozwoleni",
    d_dozwoleni: "ID osób, które zawsze mogą cię zaczepiać (po przecinku), nawet gdy reszta jest wyłączona.",
    s_zablokowani: "Zablokowani",
    d_zablokowani: "ID osób, od których nie chcesz zaczepek (po przecinku). Szybciej: PPM na osobie → Zaczep… → Blokuj.",
    s_odstepOdbierania: "Odstęp między zaczepkami od jednej osoby (s)",
    d_odstepOdbierania: "Częstsze zaczepki od tej samej osoby są ignorowane: zostają zwykłą wiadomością, bez okienka i dźwięku.",
    s_odstepWysylania: "Odstęp między moimi zaczepkami (s)",
    d_odstepWysylania: "Ile sekund musi minąć, zanim znowu zaczepisz tę samą osobę.",
    s_okno: "Wyskakujące okienko",
    d_okno: "Okienko na środku ekranu z treścią zaczepki.",
    s_trzesienie: "Trzęsienie okna",
    d_trzesienie: "Okno Discorda trzęsie się przy zaczepce.",
    s_powiadomienie: "Powiadomienie, gdy Discord jest w tle",
    d_powiadomienie: "Pokazuje powiadomienie i miga na pasku zadań, gdy nie patrzysz na Discorda.",
    s_dnd: "Status „Nie przeszkadzać”",
    d_dnd: "Co robić z zaczepkami, gdy masz czerwony status.",
    o_dndNormalnie: "Zaczepiaj normalnie",
    o_dndCicho: "Bez dźwięku",
    o_dndIgnoruj: "Ignoruj zaczepki",
    s_dzwiek: "Dźwięk",
    d_dzwiek: "Odtwarzaj głos przy zaczepce.",
    s_styl: "Styl głosu",
    d_styl: "Ten sam tekst „Hej, obudź się!”, inny głos.",
    s_glosnosc: "Głośność (%)",
    d_glosnosc: "Głośność dźwięku zaczepki.",
    s_dzwonekPrzed: "Dzwonek przed głosem",
    d_dzwonekPrzed: "Najpierw krótkie „ding-dong”, zaraz po nim głos (albo twój własny dzwonek, jeśli go podmieniłeś).",
    s_czytajTresc: "Czytaj treść na głos",
    d_czytajTresc: "Po dźwięku syntezator mowy przeczyta treść zaczepki (głos systemowy, w języku głosu).",
    s_wlasnyDzwiek: "Własny dźwięk (link)",
    d_wlasnyDzwiek: "Link do pliku .mp3/.ogg/.wav zamiast wbudowanego głosu. Puste = wbudowany głos.",
    s_podglad: "Podgląd dźwięku",
    b_podglad: "▶ Odtwórz",
    s_jezykInterfejsu: "Język wtyczki",
    d_jezykInterfejsu: "Menu, okienko wysyłania i te ustawienia. Po zmianie zamknij i otwórz ustawienia.",
    s_jezykPowiadomien: "Język okienka i powiadomień",
    d_jezykPowiadomien: "W tym języku zobaczysz odebraną zaczepkę.",
    s_jezykGlosu: "Język głosu",
    d_jezykGlosu: "W tym języku mówi głos (i czytana treść).",
    s_jezykWiadomosci: "Język wysyłanych zaczepek",
    d_jezykWiadomosci: "W tym języku zaczepkę zobaczą osoby, które nie mają wtyczki.",
    s_domyslnaTresc: "Domyślna treść",
    d_domyslnaTresc: "Wpisuje się sama w okienku wysyłania i trafia do szybkiej zaczepki.",
    o_auto: "Automatycznie (jak Discord)",
    st_woman: "Kobieta",
    st_man: "Mężczyzna",
    st_anime: "Anime dziewczyna (japoński)",
    st_woman2: "Kobieta 2",
    st_chime: "Tylko dzwonek (bez głosu)",
    st_random: "Losowy",
    s_odZnajomych: "Zaczepki od znajomych",
    d_odZnajomych: "Znajomi mogą cię zaczepiać.",
    s_odSerwerow: "Zaczepki od osób z serwerów",
    d_odSerwerow: "Osoby, z którymi masz wspólny serwer (albo tylko z serwerów z listy „Serwery”).",
    s_odNieznajomych: "Zaczepki od nieznajomych",
    d_odNieznajomych: "Każdy, kto nie jest twoim znajomym.",
    s_tylkoVoice: "Tylko z innego kanału voice",
    d_tylkoVoice: "Zaczepka przejdzie tylko, gdy oboje jesteście na voice na tym samym serwerze, ale na różnych kanałach, jak na TS. Osoby z listy „Zawsze dozwoleni” przechodzą zawsze.",
    s_autoAkt: "Automatyczne aktualizacje",
    d_autoAkt: "Po starcie Discorda wtyczka sprawdza GitHuba, sama pobiera nową wersję i buduje Vencorda. Potem wystarczy zrestartować Discorda.",
    s_repo: "Repozytorium na GitHubie",
    d_repo: "Skąd pobierać aktualizacje (właściciel/nazwa).",
    s_aktualizacje: "Aktualizacje",
    b_sprawdz: "Sprawdź teraz",
    u_brak: "Masz najnowszą wersję ({v}).",
    u_nowa: "Jest nowa wersja {v}, pobieram…",
    u_gotowe: "Zaktualizowano do {v}. Zrestartuj Discorda (kliknij tutaj).",
    u_blad: "Nie udało się zaktualizować: {e}",
    s_link: "Link z banerem dla osób bez wtyczki",
    d_link: "Na dole zaczepki jest link „Pobierz Poke”. Bez karty Discord pokaże pod nim baner.",
    s_adresLinku: "Adres linku (opcjonalnie)",
    d_adresLinku: "Własny adres, np. twój Cloudflare Worker. {l} = język, {n} = twoja nazwa. Puste = strona Poke na GitHubie.",
    msg_brak: "Nie masz Poke? Pobierz je",
    msg_tutaj: "tutaj",
    w_zalacz: "Obraz / GIF",
    w_mediaPodpowiedz: "Ctrl+V wkleja obrazek, możesz też przeciągnąć plik. U odbiorcy obrazki ładują się tylko z serwerów Discorda, więc żaden IP logger nie zadziała.",
    w_podglad: "Podgląd",
    w_zaDuzy: "{name} jest za duży (maks. 10 MB)",
    w_usun: "Usuń",
    s_wlasne: "Własne dźwięki",
    d_wlasne: "Podmień dowolny głos albo dzwonek na swój plik (mp3, ogg, wav, m4a, opus, maks. 3 MB). Plik zostaje tylko u ciebie i gra niezależnie od języka głosu.",
    b_wybierz: "Wybierz plik",
    b_przywroc: "Przywróć wbudowany",
    o_wbudowany: "wbudowany",
    e_plik: "To nie jest plik dźwiękowy albo ma więcej niż 3 MB.",
    s_zaproszenie: "Zapraszaj na mój kanał voice",
    d_zaproszenie: "Gdy jesteś na kanale voice na serwerze, zaczepka zaprasza tę osobę na twój kanał. Jeśli nie ma jej na serwerze, dostanie też zaproszenie na serwer. W okienku „Zaczep…” możesz to wyłączyć.",
    w_zapros: "Zaproś na mój kanał {kanal}",
    n_zaprasza: "{name} zaprasza cię na kanał {kanal}",
    n_dolacz: "Dołącz do kanału",
    n_nieTeraz: "Nie teraz",
    s_motyw: "Wygląd okienek",
    d_motyw: "Styl okienka zaczepki i okienka wysyłania. Podgląd jest niżej.",
    mt_poke: "Poke",
    mt_discord: "Discord",
    mt_cyber: "Cyber",
    mt_anime: "Anime",
    mt_terminal: "Terminal",
    mt_vapor: "Vaporwave",
    mt_minimal: "Minimalny",
    s_podgladMotywu: "Podgląd wyglądu",
    b_pokazPrzyklad: "Pokaż przykładową zaczepkę",
    p_przyklad: "wbijaj na kanał, gramy!",
    s_baner: "Baner dla osób bez Poke",
    d_baner: "Kto (o ile wiadomo) nie ma Poke, dostaje razem z zaczepką obrazek wyglądający jak okienko Poke: twój awatar, treść i link do pobrania z GitHuba. Osoby, które mają Poke, dostają sam tekst, od razu.",
    k_podtytul: "Zaczepka z Poke, jak na TeamSpeaku",
    k_cta: "Nie masz Poke? Pobierz za darmo",
    w_gify: "",
    w_brakGifow: "Nie masz ulubionych GIF-ów. Dodaj je gwiazdką w wyborze GIF-ów na czacie.",
    w_zaprosSerwer: "Nie ma go na {serwer}, więc dostanie też zaproszenie na serwer",
    w_bladZapr: "Nie możesz tworzyć zaproszeń na ten serwer, więc zaczepka idzie bez zaproszenia.",
    n_zaprosSerwer: "{name} zaprasza cię na swój kanał voice",
    w_gifSzukaj: "Szukaj na Tenorze",
    w_gifUlubione: "Ulubione",
    w_gifTrendy: "Na czasie",
    w_gifBrak: "Nic nie znaleziono",
    w_gifWstecz: "Wróć",
    w_podmien: "Podmień:",
    s_potwierdzaj: "Potwierdzaj odebranie (👀)",
    d_potwierdzaj: "Pod odebraną zaczepką pojawia się reakcja 👀, a nadawca widzi, że dotarła. Dzięki temu jego wtyczka wie, że masz Poke, i wysyła ci zaczepki bez karty-obrazka, czyli od razu.",
    w_odebral: "👀 Zaczepka dotarła do {name}",
    w_wysylam: "Wysyłam zaczepkę do {name}…",
    // menu
    m_menu: "Zaczepki",
    m_zaczep: "Zaczep…",
    m_szybka: "Szybka zaczepka",
    m_blokuj: "Blokuj zaczepki od tej osoby",
    m_zawsze: "Zawsze pozwalaj tej osobie",
    m_serwer: "Pozwalaj na zaczepki od członków tego serwera",
    // okienko wysyłania
    w_tytul: "Zaczep {name}",
    w_podtytul: "Jeśli ma wtyczkę Poke, dostanie okienko z dźwiękiem. Jeśli nie, zobaczy zwykłą wiadomość.",
    w_tresc: "Treść (opcjonalnie)",
    w_placeholder: "np. wbijaj na kanał!",
    w_wyslij: "Zaczep!",
    w_anuluj: "Anuluj",
    w_odczekaj: "Możesz zaczepić ponownie za {s} s",
    w_wyslano: "Zaczepka wysłana do {name}!",
    w_blad: "Nie udało się wysłać zaczepki",
    w_siebie: "Nie możesz zaczepić samego siebie 😅",
    // odebrana zaczepka
    n_tytul: "{name} cię zaczepia!",
    n_bezTresci: "(bez treści)",
    n_ok: "OK",
    n_oddaj: "Zaczep w odpowiedzi",
    n_otworz: "Otwórz rozmowę",
    // wysyłana wiadomość
    msg_tytul: "Zaczepka!",
    msg_stopka: "zaczepka z wtyczki"
  };
  var en = {
    s_odbieranie: "Receive pokes",
    d_odbieranie: "Turn off so nobody can poke you. You can still send pokes.",
    s_kto: "Who can poke me",
    d_kto: "People on the “always allowed” list always get through, blocked people never do.",
    o_wszyscy: "Everyone (strangers too)",
    o_znajomiSerwery: "Friends + members of chosen servers",
    o_znajomi: "Friends only",
    o_lista: "Only people on the allow list",
    s_serwery: "Servers",
    d_serwery: "IDs of servers whose members can poke you (comma separated). Empty = any mutual server. Faster: right-click a server → Pokes.",
    s_dozwoleni: "Always allowed",
    d_dozwoleni: "IDs of people who can always poke you (comma-separated), even when everything else is off.",
    s_zablokowani: "Blocked",
    d_zablokowani: "IDs of people you don't want pokes from (comma-separated). Quicker: right-click a person → Poke… → Block.",
    s_odstepOdbierania: "Delay between pokes from one person (s)",
    d_odstepOdbierania: "More frequent pokes from the same person are ignored: they stay a normal message, no popup or sound.",
    s_odstepWysylania: "Delay between my pokes (s)",
    d_odstepWysylania: "How many seconds must pass before you can poke the same person again.",
    s_okno: "Popup window",
    d_okno: "A window in the middle of the screen with the poke text.",
    s_trzesienie: "Window shake",
    d_trzesienie: "The Discord window shakes when you get poked.",
    s_powiadomienie: "Notification when Discord is in the background",
    d_powiadomienie: "Shows a notification and flashes the taskbar when you're not looking at Discord.",
    s_dnd: "“Do Not Disturb” status",
    d_dnd: "What to do with pokes when your status is red.",
    o_dndNormalnie: "Poke normally",
    o_dndCicho: "No sound",
    o_dndIgnoruj: "Ignore pokes",
    s_dzwiek: "Sound",
    d_dzwiek: "Play a voice when poked.",
    s_styl: "Voice style",
    d_styl: "The same “Hey, wake up!”, a different voice.",
    s_glosnosc: "Volume (%)",
    d_glosnosc: "Poke sound volume.",
    s_dzwonekPrzed: "Chime before the voice",
    d_dzwonekPrzed: "A short ding-dong first, then the voice (or your own chime, if you replaced it).",
    s_czytajTresc: "Read the text aloud",
    d_czytajTresc: "After the sound, text-to-speech reads the poke text (system voice, in the voice language).",
    s_wlasnyDzwiek: "Custom sound (link)",
    d_wlasnyDzwiek: "Link to an .mp3/.ogg/.wav file instead of the built-in voice. Empty = built-in voice.",
    s_podglad: "Sound preview",
    b_podglad: "▶ Play",
    s_jezykInterfejsu: "Plugin language",
    d_jezykInterfejsu: "Menus, the send window and these settings. Close and reopen settings after changing.",
    s_jezykPowiadomien: "Popup and notification language",
    d_jezykPowiadomien: "The language you see received pokes in.",
    s_jezykGlosu: "Voice language",
    d_jezykGlosu: "The language the voice speaks (and reads the text in).",
    s_jezykWiadomosci: "Language of sent pokes",
    d_jezykWiadomosci: "People without the plugin see your poke in this language.",
    s_domyslnaTresc: "Default text",
    d_domyslnaTresc: "Prefilled in the send window and used for quick pokes.",
    o_auto: "Automatic (same as Discord)",
    st_woman: "Woman",
    st_man: "Man",
    st_anime: "Anime girl (Japanese)",
    st_woman2: "Woman 2",
    st_chime: "Chime only (no voice)",
    st_random: "Random",
    s_odZnajomych: "Pokes from friends",
    d_odZnajomych: "Friends can poke you.",
    s_odSerwerow: "Pokes from server members",
    d_odSerwerow: "People you share a server with (or only the servers on the “Servers” list).",
    s_odNieznajomych: "Pokes from strangers",
    d_odNieznajomych: "Anyone who isn't your friend.",
    s_tylkoVoice: "Only from another voice channel",
    d_tylkoVoice: "A poke only gets through when you're both in voice on the same server, but in different channels, like on TS. People on the “Always allowed” list always get through.",
    s_autoAkt: "Automatic updates",
    d_autoAkt: "When Discord starts, the plugin checks GitHub, downloads the new version and builds Vencord. Then just restart Discord.",
    s_repo: "GitHub repository",
    d_repo: "Where to get updates from (owner/name).",
    s_aktualizacje: "Updates",
    b_sprawdz: "Check now",
    u_brak: "You have the latest version ({v}).",
    u_nowa: "New version {v} found, downloading…",
    u_gotowe: "Updated to {v}. Restart Discord (click here).",
    u_blad: "Update failed: {e}",
    s_link: "Banner link for people without the plugin",
    d_link: "The poke ends with a “Get Poke” link. Without the card, Discord shows a banner under it.",
    s_adresLinku: "Link address (optional)",
    d_adresLinku: "Your own address, e.g. your Cloudflare Worker. {l} = language, {n} = your name. Empty = the Poke page on GitHub.",
    msg_brak: "Don't have Poke? Get it",
    msg_tutaj: "here",
    w_zalacz: "Image / GIF",
    w_mediaPodpowiedz: "Ctrl+V pastes a picture, or drag a file in. On the other side pictures load only from Discord's servers, so no IP logger works.",
    w_podglad: "Preview",
    w_zaDuzy: "{name} is too big (max 10 MB)",
    w_usun: "Remove",
    s_wlasne: "Your own sounds",
    d_wlasne: "Replace any voice or the chime with your own file (mp3, ogg, wav, m4a, opus, max 3 MB). The file stays on your computer and plays whatever the voice language is.",
    b_wybierz: "Choose file",
    b_przywroc: "Restore built-in",
    o_wbudowany: "built-in",
    e_plik: "That isn't an audio file or it's over 3 MB.",
    s_zaproszenie: "Invite to my voice channel",
    d_zaproszenie: "When you're in a voice channel on a server, the poke invites the person to your channel. If they're not on that server, they get a server invite too. You can switch it off in the Poke… window.",
    w_zapros: "Invite to my channel {kanal}",
    n_zaprasza: "{name} invites you to {kanal}",
    n_dolacz: "Join channel",
    n_nieTeraz: "Not now",
    s_motyw: "Window style",
    d_motyw: "How the poke popup and the send window look. Preview below.",
    mt_poke: "Poke",
    mt_discord: "Discord",
    mt_cyber: "Cyber",
    mt_anime: "Anime",
    mt_terminal: "Terminal",
    mt_vapor: "Vaporwave",
    mt_minimal: "Minimal",
    s_podgladMotywu: "Style preview",
    b_pokazPrzyklad: "Show a sample poke",
    p_przyklad: "hop on voice, we're playing!",
    s_baner: "Banner for people without Poke",
    d_baner: "Anyone who (as far as we know) doesn't have Poke gets a picture with the poke that looks like the Poke popup: your avatar, the message and a GitHub download link. People who have Poke get just the text, instantly.",
    k_podtytul: "A Poke, just like on TeamSpeak",
    k_cta: "No Poke yet? Get it free",
    w_gify: "",
    w_brakGifow: "You have no favorite GIFs. Star some in the GIF picker in chat.",
    w_zaprosSerwer: "They're not on {serwer}, so they'll get a server invite too",
    w_bladZapr: "You can't create invites on this server, so the poke goes without an invite.",
    n_zaprosSerwer: "{name} invites you to their voice channel",
    w_gifSzukaj: "Search Tenor",
    w_gifUlubione: "Favorites",
    w_gifTrendy: "Trending",
    w_gifBrak: "Nothing found",
    w_gifWstecz: "Back",
    w_podmien: "Replace:",
    s_potwierdzaj: "Confirm received pokes (👀)",
    d_potwierdzaj: "A 👀 reaction appears under a poke you got, so the sender sees it arrived. Their plugin then knows you have Poke and sends you pokes without the picture card, so they arrive instantly.",
    w_odebral: "👀 {name} got your poke",
    w_wysylam: "Sending a poke to {name}…",
    m_menu: "Pokes",
    m_zaczep: "Poke…",
    m_szybka: "Quick poke",
    m_blokuj: "Block pokes from this person",
    m_zawsze: "Always allow this person",
    m_serwer: "Allow pokes from members of this server",
    w_tytul: "Poke {name}",
    w_podtytul: "With the Pokes plugin they get a popup with sound. Without it, they see a normal message.",
    w_tresc: "Text (optional)",
    w_placeholder: "e.g. hop in voice!",
    w_wyslij: "Poke!",
    w_anuluj: "Cancel",
    w_odczekaj: "You can poke again in {s} s",
    w_wyslano: "Poke sent to {name}!",
    w_blad: "Couldn't send the poke",
    w_siebie: "You can't poke yourself 😅",
    n_tytul: "{name} is poking you!",
    n_bezTresci: "(no text)",
    n_ok: "OK",
    n_oddaj: "Poke back",
    n_otworz: "Open chat",
    msg_tytul: "Poke!",
    msg_stopka: "poke from the plugin"
  };
  var de = {
    s_odbieranie: "Anstupser empfangen",
    d_odbieranie: "Ausschalten, damit dich niemand anstupsen kann. Senden kannst du weiterhin.",
    s_kto: "Wer darf mich anstupsen",
    d_kto: "Personen auf der Liste „immer erlaubt“ kommen immer durch, blockierte nie.",
    o_wszyscy: "Alle (auch Fremde)",
    o_znajomiSerwery: "Freunde + Mitglieder ausgewählter Server",
    o_znajomi: "Nur Freunde",
    o_lista: "Nur Personen auf der Erlaubt-Liste",
    s_serwery: "Server",
    d_serwery: "IDs von Servern, deren Mitglieder dich anstupsen dürfen (durch Komma getrennt). Leer = jeder gemeinsame Server. Schneller: Rechtsklick auf Server → Anstupser.",
    s_dozwoleni: "Immer erlaubt",
    d_dozwoleni: "IDs von Leuten, die dich immer anstupsen dürfen (mit Komma), auch wenn sonst alles aus ist.",
    s_zablokowani: "Blockiert",
    d_zablokowani: "IDs von Leuten, von denen du keine Anstupser willst (mit Komma). Schneller: Rechtsklick auf die Person → Anstupsen… → Blockieren.",
    s_odstepOdbierania: "Abstand zwischen Anstupsern einer Person (s)",
    d_odstepOdbierania: "Häufigere Anstupser derselben Person werden ignoriert: Sie bleiben eine normale Nachricht, ohne Fenster und Ton.",
    s_odstepWysylania: "Abstand zwischen meinen Anstupsern (s)",
    d_odstepWysylania: "Wie viele Sekunden vergehen müssen, bevor du dieselbe Person erneut anstupsen kannst.",
    s_okno: "Popup-Fenster",
    d_okno: "Ein Fenster in der Bildschirmmitte mit dem Text.",
    s_trzesienie: "Fenster wackeln",
    d_trzesienie: "Das Discord-Fenster wackelt beim Anstupsen.",
    s_powiadomienie: "Benachrichtigung, wenn Discord im Hintergrund ist",
    d_powiadomienie: "Zeigt eine Benachrichtigung und lässt die Taskleiste blinken, wenn du Discord nicht ansiehst.",
    s_dnd: "Status „Bitte nicht stören“",
    d_dnd: "Was mit Anstupsern passiert, wenn dein Status rot ist.",
    o_dndNormalnie: "Normal anstupsen",
    o_dndCicho: "Ohne Ton",
    o_dndIgnoruj: "Anstupser ignorieren",
    s_dzwiek: "Ton",
    d_dzwiek: "Beim Anstupsen eine Stimme abspielen.",
    s_styl: "Stimmstil",
    d_styl: "Wie „Hey, wach auf!“ klingen soll.",
    s_glosnosc: "Lautstärke (%)",
    d_glosnosc: "Lautstärke des Anstupser-Tons.",
    s_dzwonekPrzed: "Gong vor der Stimme",
    d_dzwonekPrzed: "Zuerst ein kurzes Ding-Dong, dann die Stimme (oder dein eigener Gong, falls ersetzt).",
    s_czytajTresc: "Text vorlesen",
    d_czytajTresc: "Nach dem Ton liest die Sprachausgabe den Text vor (Systemstimme, in der Stimmsprache).",
    s_wlasnyDzwiek: "Eigener Ton (Link)",
    d_wlasnyDzwiek: "Link zu einer .mp3/.ogg/.wav-Datei statt der eingebauten Stimme. Leer = eingebaute Stimme.",
    s_podglad: "Tonvorschau",
    b_podglad: "▶ Abspielen",
    s_jezykInterfejsu: "Sprache des Plugins",
    d_jezykInterfejsu: "Menüs, Sendefenster und diese Einstellungen. Nach dem Ändern Einstellungen schließen und neu öffnen.",
    s_jezykPowiadomien: "Sprache von Fenster und Benachrichtigungen",
    d_jezykPowiadomien: "In dieser Sprache siehst du empfangene Anstupser.",
    s_jezykGlosu: "Stimmsprache",
    d_jezykGlosu: "In dieser Sprache spricht die Stimme (und liest den Text vor).",
    s_jezykWiadomosci: "Sprache gesendeter Anstupser",
    d_jezykWiadomosci: "Personen ohne Plugin sehen deinen Anstupser in dieser Sprache.",
    s_domyslnaTresc: "Standardtext",
    d_domyslnaTresc: "Steht vorausgefüllt im Sendefenster und wird für schnelle Anstupser benutzt.",
    o_auto: "Automatisch (wie Discord)",
    st_woman: "Frau",
    st_man: "Mann",
    st_anime: "Anime-Mädchen (Japanisch)",
    st_woman2: "Frau 2",
    st_chime: "Nur Gong (ohne Stimme)",
    st_random: "Zufällig",
    s_odZnajomych: "Anstupser von Freunden",
    d_odZnajomych: "Freunde dürfen dich anstupsen.",
    s_odSerwerow: "Anstupser von Servermitgliedern",
    d_odSerwerow: "Personen, mit denen du einen Server teilst (oder nur die Server aus der Liste „Server“).",
    s_odNieznajomych: "Anstupser von Fremden",
    d_odNieznajomych: "Alle, die nicht deine Freunde sind.",
    s_tylkoVoice: "Nur aus einem anderen Sprachkanal",
    d_tylkoVoice: "Ein Anstupser kommt nur durch, wenn ihr beide auf demselben Server im Voice seid, aber in verschiedenen Kanälen, wie bei TS. Personen auf der Liste „Immer erlaubt“ kommen immer durch.",
    s_autoAkt: "Automatische Updates",
    d_autoAkt: "Beim Start von Discord prüft das Plugin GitHub, lädt die neue Version und baut Vencord. Danach Discord einfach neu starten.",
    s_repo: "GitHub-Repository",
    d_repo: "Woher Updates kommen (Besitzer/Name).",
    s_aktualizacje: "Updates",
    b_sprawdz: "Jetzt prüfen",
    u_brak: "Du hast die neueste Version ({v}).",
    u_nowa: "Neue Version {v} gefunden, lade herunter…",
    u_gotowe: "Auf {v} aktualisiert. Starte Discord neu (hier klicken).",
    u_blad: "Update fehlgeschlagen: {e}",
    s_link: "Banner-Link für Leute ohne Plugin",
    d_link: "Unten im Anstupser steht der Link „Poke holen“. Ohne Karte zeigt Discord darunter ein Banner.",
    s_adresLinku: "Link-Adresse (optional)",
    d_adresLinku: "Eigene Adresse, z. B. dein Cloudflare Worker. {l} = Sprache, {n} = dein Name. Leer = die Poke-Seite auf GitHub.",
    msg_brak: "Kein Poke? Hol es dir",
    msg_tutaj: "hier",
    w_zalacz: "Bild / GIF",
    w_mediaPodpowiedz: "Strg+V fügt ein Bild ein, oder zieh eine Datei hinein. Beim Empfänger laden Bilder nur von Discords Servern, kein IP-Logger funktioniert.",
    w_podglad: "Vorschau",
    w_zaDuzy: "{name} ist zu groß (max. 10 MB)",
    w_usun: "Entfernen",
    s_wlasne: "Eigene Sounds",
    d_wlasne: "Ersetze jede Stimme oder den Gong durch eine eigene Datei (mp3, ogg, wav, m4a, opus, max. 3 MB). Die Datei bleibt bei dir und spielt unabhängig von der Stimmsprache.",
    b_wybierz: "Datei wählen",
    b_przywroc: "Eingebauten wiederherstellen",
    o_wbudowany: "eingebaut",
    e_plik: "Das ist keine Audiodatei oder sie ist größer als 3 MB.",
    s_zaproszenie: "In meinen Sprachkanal einladen",
    d_zaproszenie: "Bist du in einem Sprachkanal auf einem Server, lädt der Anstupser die Person in deinen Kanal ein. Ist sie nicht auf dem Server, bekommt sie auch eine Servereinladung. Im Fenster „Anstupsen…“ abschaltbar.",
    w_zapros: "In meinen Kanal {kanal} einladen",
    n_zaprasza: "{name} lädt dich in {kanal} ein",
    n_dolacz: "Kanal beitreten",
    n_nieTeraz: "Nicht jetzt",
    s_motyw: "Fensterstil",
    d_motyw: "So sehen das Anstupser-Fenster und das Sendefenster aus. Vorschau unten.",
    mt_poke: "Poke",
    mt_discord: "Discord",
    mt_cyber: "Cyber",
    mt_anime: "Anime",
    mt_terminal: "Terminal",
    mt_vapor: "Vaporwave",
    mt_minimal: "Minimal",
    s_podgladMotywu: "Vorschau",
    b_pokazPrzyklad: "Beispiel-Anstupser zeigen",
    p_przyklad: "komm in den Sprachkanal, wir zocken!",
    s_baner: "Banner für Leute ohne Poke",
    d_baner: "Wer (soweit bekannt) kein Poke hat, bekommt zum Anstupser ein Bild, das wie das Poke-Fenster aussieht: dein Avatar, die Nachricht und ein Download-Link zu GitHub. Wer Poke hat, bekommt nur den Text, sofort.",
    k_podtytul: "Ein Anstupser mit Poke, wie auf TeamSpeak",
    k_cta: "Noch kein Poke? Kostenlos holen",
    w_gify: "",
    w_brakGifow: "Du hast keine Lieblings-GIFs. Markiere welche mit dem Stern in der GIF-Auswahl im Chat.",
    w_zaprosSerwer: "Nicht auf {serwer} – bekommt auch eine Servereinladung",
    w_bladZapr: "Du darfst auf diesem Server keine Einladungen erstellen, der Anstupser geht ohne Einladung raus.",
    n_zaprosSerwer: "{name} lädt dich in seinen Sprachkanal ein",
    w_gifSzukaj: "Tenor durchsuchen",
    w_gifUlubione: "Favoriten",
    w_gifTrendy: "Im Trend",
    w_gifBrak: "Nichts gefunden",
    w_gifWstecz: "Zurück",
    w_podmien: "Ersetzen:",
    s_potwierdzaj: "Empfang bestätigen (👀)",
    d_potwierdzaj: "Unter einem empfangenen Anstupser erscheint die Reaktion 👀, der Absender sieht, dass er ankam. Sein Plugin weiß dann, dass du Poke hast, und schickt dir Anstupser ohne Bildkarte, also sofort.",
    w_odebral: "👀 {name} hat deinen Anstupser bekommen",
    w_wysylam: "Anstupser an {name} wird gesendet…",
    m_menu: "Anstupser",
    m_zaczep: "Anstupsen…",
    m_szybka: "Schnell anstupsen",
    m_blokuj: "Anstupser dieser Person blockieren",
    m_zawsze: "Dieser Person immer erlauben",
    m_serwer: "Anstupser von Mitgliedern dieses Servers erlauben",
    w_tytul: "{name} anstupsen",
    w_podtytul: "Mit dem Plugin bekommt die Person ein Fenster mit Ton. Ohne sieht sie eine normale Nachricht.",
    w_tresc: "Text (optional)",
    w_placeholder: "z. B. komm in den Voice!",
    w_wyslij: "Anstupsen!",
    w_anuluj: "Abbrechen",
    w_odczekaj: "Erneut anstupsen in {s} s",
    w_wyslano: "Anstupser an {name} gesendet!",
    w_blad: "Anstupser konnte nicht gesendet werden",
    w_siebie: "Du kannst dich nicht selbst anstupsen 😅",
    n_tytul: "{name} stupst dich an!",
    n_bezTresci: "(kein Text)",
    n_ok: "OK",
    n_oddaj: "Zurückstupsen",
    n_otworz: "Chat öffnen",
    msg_tytul: "Anstupser!",
    msg_stopka: "Anstupser vom Plugin"
  };
  var es = {
    s_odbieranie: "Recibir toques",
    d_odbieranie: "Desactívalo para que nadie pueda darte un toque. Tú puedes seguir enviándolos.",
    s_kto: "Quién puede darme un toque",
    d_kto: "Las personas de la lista «siempre permitidos» pasan siempre; las bloqueadas, nunca.",
    o_wszyscy: "Todos (también desconocidos)",
    o_znajomiSerwery: "Amigos + miembros de servidores elegidos",
    o_znajomi: "Solo amigos",
    o_lista: "Solo personas de la lista de permitidos",
    s_serwery: "Servidores",
    d_serwery: "IDs de servidores cuyos miembros pueden darte toques (separados por comas). Vacío = cualquier servidor en común. Más rápido: clic derecho en el servidor → Toques.",
    s_dozwoleni: "Siempre permitidos",
    d_dozwoleni: "IDs de personas que siempre pueden darte un toque (separados por comas), aunque todo lo demás esté apagado.",
    s_zablokowani: "Bloqueados",
    d_zablokowani: "IDs de personas de las que no quieres toques (separados por comas). Más rápido: clic derecho en la persona → Dar un toque… → Bloquear.",
    s_odstepOdbierania: "Espera entre toques de una persona (s)",
    d_odstepOdbierania: "Los toques más frecuentes de la misma persona se ignoran: quedan como mensaje normal, sin ventana ni sonido.",
    s_odstepWysylania: "Espera entre mis toques (s)",
    d_odstepWysylania: "Cuántos segundos deben pasar antes de volver a dar un toque a la misma persona.",
    s_okno: "Ventana emergente",
    d_okno: "Una ventana en el centro de la pantalla con el texto del toque.",
    s_trzesienie: "Sacudir la ventana",
    d_trzesienie: "La ventana de Discord tiembla al recibir un toque.",
    s_powiadomienie: "Notificación cuando Discord está en segundo plano",
    d_powiadomienie: "Muestra una notificación y hace parpadear la barra de tareas si no estás mirando Discord.",
    s_dnd: "Estado «No molestar»",
    d_dnd: "Qué hacer con los toques cuando tu estado está en rojo.",
    o_dndNormalnie: "Toques normales",
    o_dndCicho: "Sin sonido",
    o_dndIgnoruj: "Ignorar toques",
    s_dzwiek: "Sonido",
    d_dzwiek: "Reproducir una voz al recibir un toque.",
    s_styl: "Estilo de voz",
    d_styl: "Cómo debe sonar «¡Oye, despierta!».",
    s_glosnosc: "Volumen (%)",
    d_glosnosc: "Volumen del sonido del toque.",
    s_dzwonekPrzed: "Timbre antes de la voz",
    d_dzwonekPrzed: "Primero un ding-dong corto y luego la voz (o tu propio timbre, si lo cambiaste).",
    s_czytajTresc: "Leer el texto en voz alta",
    d_czytajTresc: "Tras el sonido, la síntesis de voz lee el texto (voz del sistema, en el idioma de la voz).",
    s_wlasnyDzwiek: "Sonido propio (enlace)",
    d_wlasnyDzwiek: "Enlace a un archivo .mp3/.ogg/.wav en lugar de la voz incluida. Vacío = voz incluida.",
    s_podglad: "Vista previa del sonido",
    b_podglad: "▶ Reproducir",
    s_jezykInterfejsu: "Idioma del plugin",
    d_jezykInterfejsu: "Menús, ventana de envío y estos ajustes. Tras cambiarlo, cierra y vuelve a abrir los ajustes.",
    s_jezykPowiadomien: "Idioma de la ventana y notificaciones",
    d_jezykPowiadomien: "En este idioma verás los toques recibidos.",
    s_jezykGlosu: "Idioma de la voz",
    d_jezykGlosu: "En este idioma habla la voz (y lee el texto).",
    s_jezykWiadomosci: "Idioma de los toques enviados",
    d_jezykWiadomosci: "Quien no tenga el plugin verá tu toque en este idioma.",
    s_domyslnaTresc: "Texto predeterminado",
    d_domyslnaTresc: "Aparece en la ventana de envío y se usa en el toque rápido.",
    o_auto: "Automático (como Discord)",
    st_woman: "Mujer",
    st_man: "Hombre",
    st_anime: "Chica anime (japonés)",
    st_woman2: "Mujer 2",
    st_chime: "Solo timbre (sin voz)",
    st_random: "Aleatorio",
    s_odZnajomych: "Toques de amigos",
    d_odZnajomych: "Tus amigos pueden darte toques.",
    s_odSerwerow: "Toques de miembros de servidores",
    d_odSerwerow: "Personas con las que compartes servidor (o solo los servidores de la lista «Servidores»).",
    s_odNieznajomych: "Toques de desconocidos",
    d_odNieznajomych: "Cualquiera que no sea tu amigo.",
    s_tylkoVoice: "Solo desde otro canal de voz",
    d_tylkoVoice: "Un toque solo pasa si ambos estáis en voz en el mismo servidor, pero en canales distintos, como en TS. Las personas de «Siempre permitidos» pasan siempre.",
    s_autoAkt: "Actualizaciones automáticas",
    d_autoAkt: "Al iniciar Discord, el plugin revisa GitHub, descarga la nueva versión y compila Vencord. Luego solo reinicia Discord.",
    s_repo: "Repositorio de GitHub",
    d_repo: "De dónde descargar actualizaciones (propietario/nombre).",
    s_aktualizacje: "Actualizaciones",
    b_sprawdz: "Comprobar ahora",
    u_brak: "Tienes la última versión ({v}).",
    u_nowa: "Nueva versión {v}, descargando…",
    u_gotowe: "Actualizado a {v}. Reinicia Discord (haz clic aquí).",
    u_blad: "No se pudo actualizar: {e}",
    s_link: "Enlace con banner para quien no tenga el plugin",
    d_link: "Al final del toque va el enlace «Consigue Poke». Sin la tarjeta, Discord muestra un banner debajo.",
    s_adresLinku: "Dirección del enlace (opcional)",
    d_adresLinku: "Tu propia dirección, p. ej. tu Cloudflare Worker. {l} = idioma, {n} = tu nombre. Vacío = la página de Poke en GitHub.",
    msg_brak: "¿No tienes Poke? Descárgalo",
    msg_tutaj: "aquí",
    w_zalacz: "Imagen / GIF",
    w_mediaPodpowiedz: "Ctrl+V pega una imagen, o arrastra un archivo. Al otro lado las imágenes cargan solo desde los servidores de Discord, ningún IP logger funciona.",
    w_podglad: "Vista previa",
    w_zaDuzy: "{name} es demasiado grande (máx. 10 MB)",
    w_usun: "Quitar",
    s_wlasne: "Sonidos propios",
    d_wlasne: "Sustituye cualquier voz o el timbre por tu propio archivo (mp3, ogg, wav, m4a, opus, máx. 3 MB). El archivo se queda en tu equipo y suena sea cual sea el idioma de la voz.",
    b_wybierz: "Elegir archivo",
    b_przywroc: "Restaurar el incluido",
    o_wbudowany: "incluido",
    e_plik: "No es un archivo de audio o pesa más de 3 MB.",
    s_zaproszenie: "Invitar a mi canal de voz",
    d_zaproszenie: "Si estás en un canal de voz de un servidor, el toque invita a la persona a tu canal. Si no está en ese servidor, también recibe una invitación al servidor. Se puede desactivar en la ventana «Dar un toque…».",
    w_zapros: "Invitar a mi canal {kanal}",
    n_zaprasza: "{name} te invita a {kanal}",
    n_dolacz: "Unirse al canal",
    n_nieTeraz: "Ahora no",
    s_motyw: "Estilo de las ventanas",
    d_motyw: "Cómo se ven la ventana del toque y la de envío. Vista previa abajo.",
    mt_poke: "Poke",
    mt_discord: "Discord",
    mt_cyber: "Cyber",
    mt_anime: "Anime",
    mt_terminal: "Terminal",
    mt_vapor: "Vaporwave",
    mt_minimal: "Minimalista",
    s_podgladMotywu: "Vista previa",
    b_pokazPrzyklad: "Mostrar un toque de ejemplo",
    p_przyklad: "¡entra al canal, estamos jugando!",
    s_baner: "Banner para quien no tiene Poke",
    d_baner: "Quien (que sepamos) no tiene Poke recibe con el toque una imagen que parece la ventana de Poke: tu avatar, el mensaje y un enlace de descarga a GitHub. Quien tiene Poke recibe solo el texto, al instante.",
    k_podtytul: "Un toque de Poke, como en TeamSpeak",
    k_cta: "¿Sin Poke? Descárgalo gratis",
    w_gify: "",
    w_brakGifow: "No tienes GIFs favoritos. Márcalos con la estrella en el selector de GIFs del chat.",
    w_zaprosSerwer: "No está en {serwer}, así que también recibirá una invitación al servidor",
    w_bladZapr: "No puedes crear invitaciones en este servidor, el toque va sin invitación.",
    n_zaprosSerwer: "{name} te invita a su canal de voz",
    w_gifSzukaj: "Buscar en Tenor",
    w_gifUlubione: "Favoritos",
    w_gifTrendy: "Tendencias",
    w_gifBrak: "No se encontró nada",
    w_gifWstecz: "Volver",
    w_podmien: "Reemplazar:",
    s_potwierdzaj: "Confirmar recibidos (👀)",
    d_potwierdzaj: "Bajo el toque recibido aparece la reacción 👀 y quien lo envió ve que llegó. Su plugin sabe entonces que tienes Poke y te envía los toques sin la tarjeta, al instante.",
    w_odebral: "👀 {name} recibió tu toque",
    w_wysylam: "Enviando un toque a {name}…",
    m_menu: "Toques",
    m_zaczep: "Dar un toque…",
    m_szybka: "Toque rápido",
    m_blokuj: "Bloquear toques de esta persona",
    m_zawsze: "Permitir siempre a esta persona",
    m_serwer: "Permitir toques de miembros de este servidor",
    w_tytul: "Dar un toque a {name}",
    w_podtytul: "Con el plugin recibirá una ventana con sonido. Sin él, verá un mensaje normal.",
    w_tresc: "Texto (opcional)",
    w_placeholder: "p. ej. ¡entra al canal de voz!",
    w_wyslij: "¡Toque!",
    w_anuluj: "Cancelar",
    w_odczekaj: "Podrás dar otro toque en {s} s",
    w_wyslano: "¡Toque enviado a {name}!",
    w_blad: "No se pudo enviar el toque",
    w_siebie: "No puedes darte un toque a ti mismo 😅",
    n_tytul: "¡{name} te da un toque!",
    n_bezTresci: "(sin texto)",
    n_ok: "OK",
    n_oddaj: "Devolver el toque",
    n_otworz: "Abrir chat",
    msg_tytul: "¡Toque!",
    msg_stopka: "toque desde el plugin"
  };
  var fr = {
    s_odbieranie: "Recevoir les pokes",
    d_odbieranie: "Désactive pour que personne ne puisse te poker. Tu peux toujours en envoyer.",
    s_kto: "Qui peut me poker",
    d_kto: "Les personnes de la liste « toujours autorisés » passent toujours, les bloquées jamais.",
    o_wszyscy: "Tout le monde (inconnus aussi)",
    o_znajomiSerwery: "Amis + membres de serveurs choisis",
    o_znajomi: "Amis uniquement",
    o_lista: "Uniquement la liste des autorisés",
    s_serwery: "Serveurs",
    d_serwery: "ID des serveurs dont les membres peuvent te poker (séparés par des virgules). Vide = n'importe quel serveur commun. Plus rapide : clic droit sur un serveur → Pokes.",
    s_dozwoleni: "Toujours autorisés",
    d_dozwoleni: "ID des personnes qui peuvent toujours te poker (séparés par des virgules), même quand le reste est désactivé.",
    s_zablokowani: "Bloqués",
    d_zablokowani: "ID des personnes dont tu ne veux pas de pokes (séparés par des virgules). Plus rapide : clic droit sur la personne → Poker… → Bloquer.",
    s_odstepOdbierania: "Délai entre les pokes d'une personne (s)",
    d_odstepOdbierania: "Les pokes plus fréquents de la même personne sont ignorés : ils restent un message normal, sans fenêtre ni son.",
    s_odstepWysylania: "Délai entre mes pokes (s)",
    d_odstepWysylania: "Combien de secondes avant de pouvoir poker à nouveau la même personne.",
    s_okno: "Fenêtre surgissante",
    d_okno: "Une fenêtre au milieu de l'écran avec le texte du poke.",
    s_trzesienie: "Secouer la fenêtre",
    d_trzesienie: "La fenêtre de Discord tremble quand on te poke.",
    s_powiadomienie: "Notification quand Discord est en arrière-plan",
    d_powiadomienie: "Affiche une notification et fait clignoter la barre des tâches si tu ne regardes pas Discord.",
    s_dnd: "Statut « Ne pas déranger »",
    d_dnd: "Que faire des pokes quand ton statut est rouge.",
    o_dndNormalnie: "Poker normalement",
    o_dndCicho: "Sans son",
    o_dndIgnoruj: "Ignorer les pokes",
    s_dzwiek: "Son",
    d_dzwiek: "Jouer une voix lors d'un poke.",
    s_styl: "Style de voix",
    d_styl: "Comment doit sonner « Hé, réveille-toi ! ».",
    s_glosnosc: "Volume (%)",
    d_glosnosc: "Volume du son du poke.",
    s_dzwonekPrzed: "Carillon avant la voix",
    d_dzwonekPrzed: "D'abord un petit ding-dong, puis la voix (ou ton propre carillon, si tu l'as remplacé).",
    s_czytajTresc: "Lire le texte à voix haute",
    d_czytajTresc: "Après le son, la synthèse vocale lit le texte (voix système, dans la langue de la voix).",
    s_wlasnyDzwiek: "Son personnalisé (lien)",
    d_wlasnyDzwiek: "Lien vers un fichier .mp3/.ogg/.wav au lieu de la voix intégrée. Vide = voix intégrée.",
    s_podglad: "Aperçu du son",
    b_podglad: "▶ Écouter",
    s_jezykInterfejsu: "Langue du plugin",
    d_jezykInterfejsu: "Menus, fenêtre d'envoi et ces réglages. Après modification, ferme et rouvre les réglages.",
    s_jezykPowiadomien: "Langue de la fenêtre et des notifications",
    d_jezykPowiadomien: "La langue dans laquelle tu vois les pokes reçus.",
    s_jezykGlosu: "Langue de la voix",
    d_jezykGlosu: "La langue de la voix (et de la lecture du texte).",
    s_jezykWiadomosci: "Langue des pokes envoyés",
    d_jezykWiadomosci: "Les personnes sans le plugin verront ton poke dans cette langue.",
    s_domyslnaTresc: "Texte par défaut",
    d_domyslnaTresc: "Pré-rempli dans la fenêtre d'envoi et utilisé pour le poke rapide.",
    o_auto: "Automatique (comme Discord)",
    st_woman: "Femme",
    st_man: "Homme",
    st_anime: "Fille anime (japonais)",
    st_woman2: "Femme 2",
    st_chime: "Carillon seul (sans voix)",
    st_random: "Aléatoire",
    s_odZnajomych: "Pokes des amis",
    d_odZnajomych: "Tes amis peuvent te poker.",
    s_odSerwerow: "Pokes des membres de serveurs",
    d_odSerwerow: "Les personnes avec qui tu partages un serveur (ou seulement les serveurs de la liste « Serveurs »).",
    s_odNieznajomych: "Pokes des inconnus",
    d_odNieznajomych: "Toute personne qui n'est pas ton ami.",
    s_tylkoVoice: "Seulement depuis un autre salon vocal",
    d_tylkoVoice: "Un poke ne passe que si vous êtes tous les deux en vocal sur le même serveur, mais dans des salons différents, comme sur TS. La liste « Toujours autorisés » passe toujours.",
    s_autoAkt: "Mises à jour automatiques",
    d_autoAkt: "Au démarrage de Discord, le plugin vérifie GitHub, télécharge la nouvelle version et compile Vencord. Il suffit ensuite de redémarrer Discord.",
    s_repo: "Dépôt GitHub",
    d_repo: "D'où viennent les mises à jour (propriétaire/nom).",
    s_aktualizacje: "Mises à jour",
    b_sprawdz: "Vérifier maintenant",
    u_brak: "Tu as la dernière version ({v}).",
    u_nowa: "Nouvelle version {v}, téléchargement…",
    u_gotowe: "Mis à jour vers {v}. Redémarre Discord (clique ici).",
    u_blad: "Échec de la mise à jour : {e}",
    s_link: "Lien avec bannière pour ceux sans le plugin",
    d_link: "Le poke se termine par le lien « Obtenir Poke ». Sans la carte, Discord affiche une bannière dessous.",
    s_adresLinku: "Adresse du lien (facultatif)",
    d_adresLinku: "Ta propre adresse, ex. ton Cloudflare Worker. {l} = langue, {n} = ton nom. Vide = la page Poke sur GitHub.",
    msg_brak: "Pas de Poke ? Télécharge-le",
    msg_tutaj: "ici",
    w_zalacz: "Image / GIF",
    w_mediaPodpowiedz: "Ctrl+V colle une image, ou glisse un fichier. Chez le destinataire, les images ne viennent que des serveurs de Discord, aucun IP logger ne marche.",
    w_podglad: "Aperçu",
    w_zaDuzy: "{name} est trop gros (max. 10 Mo)",
    w_usun: "Retirer",
    s_wlasne: "Sons perso",
    d_wlasne: "Remplace n'importe quelle voix ou le carillon par ton propre fichier (mp3, ogg, wav, m4a, opus, max. 3 Mo). Le fichier reste chez toi et joue quelle que soit la langue de la voix.",
    b_wybierz: "Choisir un fichier",
    b_przywroc: "Remettre l'original",
    o_wbudowany: "intégré",
    e_plik: "Ce n'est pas un fichier audio ou il dépasse 3 Mo.",
    s_zaproszenie: "Inviter dans mon salon vocal",
    d_zaproszenie: "Si tu es dans un salon vocal sur un serveur, le poke invite la personne dans ton salon. Si elle n'est pas sur ce serveur, elle reçoit aussi une invitation au serveur. Désactivable dans la fenêtre « Poker… ».",
    w_zapros: "Inviter dans mon salon {kanal}",
    n_zaprasza: "{name} t'invite dans {kanal}",
    n_dolacz: "Rejoindre le salon",
    n_nieTeraz: "Pas maintenant",
    s_motyw: "Style des fenêtres",
    d_motyw: "L'apparence de la fenêtre du poke et de la fenêtre d'envoi. Aperçu ci-dessous.",
    mt_poke: "Poke",
    mt_discord: "Discord",
    mt_cyber: "Cyber",
    mt_anime: "Anime",
    mt_terminal: "Terminal",
    mt_vapor: "Vaporwave",
    mt_minimal: "Minimal",
    s_podgladMotywu: "Aperçu",
    b_pokazPrzyklad: "Afficher un poke d'exemple",
    p_przyklad: "viens en vocal, on joue !",
    s_baner: "Bannière pour ceux qui n'ont pas Poke",
    d_baner: "Ceux qui (à notre connaissance) n'ont pas Poke reçoivent avec le poke une image qui ressemble à la fenêtre Poke : ton avatar, le message et un lien de téléchargement vers GitHub. Ceux qui ont Poke reçoivent juste le texte, instantanément.",
    k_podtytul: "Un poke avec Poke, comme sur TeamSpeak",
    k_cta: "Pas de Poke ? Gratuit ici",
    w_gify: "",
    w_brakGifow: "Tu n'as pas de GIF favoris. Ajoute-en avec l'étoile dans le sélecteur de GIF du chat.",
    w_zaprosSerwer: "Pas sur {serwer} : recevra aussi une invitation au serveur",
    w_bladZapr: "Tu ne peux pas créer d'invitations sur ce serveur, le poke part sans invitation.",
    n_zaprosSerwer: "{name} t'invite dans son salon vocal",
    w_gifSzukaj: "Rechercher sur Tenor",
    w_gifUlubione: "Favoris",
    w_gifTrendy: "Tendances",
    w_gifBrak: "Aucun résultat",
    w_gifWstecz: "Retour",
    w_podmien: "Remplacer :",
    s_potwierdzaj: "Confirmer la réception (👀)",
    d_potwierdzaj: "Une réaction 👀 apparaît sous le poke reçu, l'expéditeur voit qu'il est arrivé. Son plugin sait alors que tu as Poke et t'envoie les pokes sans la carte image, instantanément.",
    w_odebral: "👀 {name} a reçu ton poke",
    w_wysylam: "Envoi d'un poke à {name}…",
    m_menu: "Pokes",
    m_zaczep: "Poker…",
    m_szybka: "Poke rapide",
    m_blokuj: "Bloquer les pokes de cette personne",
    m_zawsze: "Toujours autoriser cette personne",
    m_serwer: "Autoriser les pokes des membres de ce serveur",
    w_tytul: "Poker {name}",
    w_podtytul: "Avec le plugin, la personne reçoit une fenêtre avec du son. Sans, elle voit un message normal.",
    w_tresc: "Texte (facultatif)",
    w_placeholder: "ex. viens en vocal !",
    w_wyslij: "Poker !",
    w_anuluj: "Annuler",
    w_odczekaj: "Nouveau poke possible dans {s} s",
    w_wyslano: "Poke envoyé à {name} !",
    w_blad: "Impossible d'envoyer le poke",
    w_siebie: "Tu ne peux pas te poker toi-même 😅",
    n_tytul: "{name} te poke !",
    n_bezTresci: "(sans texte)",
    n_ok: "OK",
    n_oddaj: "Poker en retour",
    n_otworz: "Ouvrir la conversation",
    msg_tytul: "Poke !",
    msg_stopka: "poke envoyé par le plugin"
  };
  var uk = {
    s_odbieranie: "Отримувати тички",
    d_odbieranie: "Вимкни, щоб ніхто не міг тебе тицьнути. Надсилати все одно можна.",
    s_kto: "Хто може мене тицяти",
    d_kto: "Люди зі списку «завжди дозволені» проходять завжди, заблоковані — ніколи.",
    o_wszyscy: "Усі (і незнайомці)",
    o_znajomiSerwery: "Друзі + учасники вибраних серверів",
    o_znajomi: "Лише друзі",
    o_lista: "Лише люди зі списку дозволених",
    s_serwery: "Сервери",
    d_serwery: "ID серверів, учасники яких можуть тебе тицяти (через кому). Порожньо = будь-який спільний сервер. Швидше: ПКМ на сервері → Тички.",
    s_dozwoleni: "Завжди дозволені",
    d_dozwoleni: "ID людей, які завжди можуть тицяти тебе (через кому), навіть коли все інше вимкнено.",
    s_zablokowani: "Заблоковані",
    d_zablokowani: "ID людей, від яких ти не хочеш тичків (через кому). Швидше: ПКМ на людині → Тицьнути… → Блокувати.",
    s_odstepOdbierania: "Пауза між тичками від однієї людини (с)",
    d_odstepOdbierania: "Частіші тички від тієї ж людини ігноруються: лишаються звичайним повідомленням, без вікна і звуку.",
    s_odstepWysylania: "Пауза між моїми тичками (с)",
    d_odstepWysylania: "Скільки секунд має минути, перш ніж знову тицьнути ту саму людину.",
    s_okno: "Спливне вікно",
    d_okno: "Вікно посеред екрана з текстом тичка.",
    s_trzesienie: "Трясіння вікна",
    d_trzesienie: "Вікно Discord трясеться, коли тебе тицяють.",
    s_powiadomienie: "Сповіщення, коли Discord у фоні",
    d_powiadomienie: "Показує сповіщення і блимає на панелі завдань, коли ти не дивишся на Discord.",
    s_dnd: "Статус «Не турбувати»",
    d_dnd: "Що робити з тичками, коли твій статус червоний.",
    o_dndNormalnie: "Тицяти як завжди",
    o_dndCicho: "Без звуку",
    o_dndIgnoruj: "Ігнорувати тички",
    s_dzwiek: "Звук",
    d_dzwiek: "Програвати голос при тичку.",
    s_styl: "Стиль голосу",
    d_styl: "Як має звучати «Гей, прокинься!».",
    s_glosnosc: "Гучність (%)",
    d_glosnosc: "Гучність звуку тичка.",
    s_dzwonekPrzed: "Дзвіночок перед голосом",
    d_dzwonekPrzed: "Спершу коротке «дінь-дон», одразу після нього голос (або твій власний дзвіночок, якщо замінив).",
    s_czytajTresc: "Читати текст уголос",
    d_czytajTresc: "Після звуку синтезатор мовлення прочитає текст тичка (системний голос, мовою голосу).",
    s_wlasnyDzwiek: "Власний звук (посилання)",
    d_wlasnyDzwiek: "Посилання на файл .mp3/.ogg/.wav замість вбудованого голосу. Порожньо = вбудований голос.",
    s_podglad: "Попередній перегляд звуку",
    b_podglad: "▶ Програти",
    s_jezykInterfejsu: "Мова плагіна",
    d_jezykInterfejsu: "Меню, вікно надсилання і ці налаштування. Після зміни закрий і знову відкрий налаштування.",
    s_jezykPowiadomien: "Мова вікна і сповіщень",
    d_jezykPowiadomien: "Цією мовою ти бачитимеш отримані тички.",
    s_jezykGlosu: "Мова голосу",
    d_jezykGlosu: "Цією мовою говорить голос (і читає текст).",
    s_jezykWiadomosci: "Мова надісланих тичків",
    d_jezykWiadomosci: "Люди без плагіна побачать твій тичок цією мовою.",
    s_domyslnaTresc: "Текст за замовчуванням",
    d_domyslnaTresc: "Вписується у вікно надсилання і використовується для швидкого тичка.",
    o_auto: "Автоматично (як у Discord)",
    st_woman: "Жінка",
    st_man: "Чоловік",
    st_anime: "Аніме-дівчина (японська)",
    st_woman2: "Жінка 2",
    st_chime: "Лише дзвіночок (без голосу)",
    st_random: "Випадковий",
    s_odZnajomych: "Тички від друзів",
    d_odZnajomych: "Друзі можуть тебе тицяти.",
    s_odSerwerow: "Тички від учасників серверів",
    d_odSerwerow: "Люди, з якими в тебе спільний сервер (або лише сервери зі списку «Сервери»).",
    s_odNieznajomych: "Тички від незнайомців",
    d_odNieznajomych: "Будь-хто, хто не є твоїм другом.",
    s_tylkoVoice: "Лише з іншого голосового каналу",
    d_tylkoVoice: "Тичок пройде, лише коли ви обоє у войсі на одному сервері, але в різних каналах, як у TS. Люди зі списку «Завжди дозволені» проходять завжди.",
    s_autoAkt: "Автоматичні оновлення",
    d_autoAkt: "Після запуску Discord плагін перевіряє GitHub, завантажує нову версію і збирає Vencord. Потім просто перезапусти Discord.",
    s_repo: "Репозиторій на GitHub",
    d_repo: "Звідки брати оновлення (власник/назва).",
    s_aktualizacje: "Оновлення",
    b_sprawdz: "Перевірити зараз",
    u_brak: "У тебе найновіша версія ({v}).",
    u_nowa: "Є нова версія {v}, завантажую…",
    u_gotowe: "Оновлено до {v}. Перезапусти Discord (натисни тут).",
    u_blad: "Не вдалося оновити: {e}",
    s_link: "Посилання з банером для тих, у кого немає плагіна",
    d_link: "Унизу тичка є посилання «Завантажити Poke». Без картки Discord покаже під ним банер.",
    s_adresLinku: "Адреса посилання (необов'язково)",
    d_adresLinku: "Власна адреса, напр. твій Cloudflare Worker. {l} = мова, {n} = твоє ім'я. Порожньо = сторінка Poke на GitHub.",
    msg_brak: "Немає Poke? Завантаж його",
    msg_tutaj: "тут",
    w_zalacz: "Зображення / GIF",
    w_mediaPodpowiedz: "Ctrl+V вставляє зображення, або перетягни файл. В отримувача зображення вантажаться лише з серверів Discord, тож жоден IP-логер не спрацює.",
    w_podglad: "Попередній перегляд",
    w_zaDuzy: "{name} завеликий (макс. 10 МБ)",
    w_usun: "Прибрати",
    s_wlasne: "Власні звуки",
    d_wlasne: "Заміни будь-який голос або дзвіночок своїм файлом (mp3, ogg, wav, m4a, opus, макс. 3 МБ). Файл лишається в тебе і грає незалежно від мови голосу.",
    b_wybierz: "Вибрати файл",
    b_przywroc: "Повернути вбудований",
    o_wbudowany: "вбудований",
    e_plik: "Це не аудіофайл або він більший за 3 МБ.",
    s_zaproszenie: "Запрошувати в мій голосовий канал",
    d_zaproszenie: "Коли ти в голосовому каналі на сервері, тичок запрошує людину у твій канал. Якщо її немає на сервері, вона отримає й запрошення на сервер. Можна вимкнути у вікні «Тицьнути…».",
    w_zapros: "Запросити в мій канал {kanal}",
    n_zaprasza: "{name} запрошує тебе в {kanal}",
    n_dolacz: "Приєднатися",
    n_nieTeraz: "Не зараз",
    s_motyw: "Вигляд вікон",
    d_motyw: "Як виглядають вікно тичка і вікно надсилання. Попередній перегляд нижче.",
    mt_poke: "Poke",
    mt_discord: "Discord",
    mt_cyber: "Кібер",
    mt_anime: "Аніме",
    mt_terminal: "Термінал",
    mt_vapor: "Вейпорвейв",
    mt_minimal: "Мінімалістичний",
    s_podgladMotywu: "Попередній перегляд",
    b_pokazPrzyklad: "Показати приклад тичка",
    p_przyklad: "заходь у канал, граємо!",
    s_baner: "Банер для тих, хто без Poke",
    d_baner: "Хто (наскільки відомо) не має Poke, отримує разом із тичком зображення, схоже на вікно Poke: твій аватар, текст і посилання на завантаження з GitHub. Ті, хто має Poke, отримують лише текст, одразу.",
    k_podtytul: "Тичок із Poke, як у TeamSpeak",
    k_cta: "Немає Poke? Завантаж безкоштовно",
    w_gify: "",
    w_brakGifow: "У тебе немає улюблених GIF. Познач їх зірочкою у виборі GIF у чаті.",
    w_zaprosSerwer: "Його немає на {serwer}, тож отримає й запрошення на сервер",
    w_bladZapr: "Ти не можеш створювати запрошення на цьому сервері, тичок піде без запрошення.",
    n_zaprosSerwer: "{name} запрошує тебе у свій голосовий канал",
    w_gifSzukaj: "Пошук у Tenor",
    w_gifUlubione: "Улюблені",
    w_gifTrendy: "Популярне",
    w_gifBrak: "Нічого не знайдено",
    w_gifWstecz: "Назад",
    w_podmien: "Замінити:",
    s_potwierdzaj: "Підтверджувати отримання (👀)",
    d_potwierdzaj: "Під отриманим тичком з'являється реакція 👀, і відправник бачить, що він дійшов. Тоді його плагін знає, що в тебе є Poke, і надсилає тички без картки-зображення, одразу.",
    w_odebral: "👀 Тичок дійшов до {name}",
    w_wysylam: "Надсилаю тичок {name}…",
    m_menu: "Тички",
    m_zaczep: "Тицьнути…",
    m_szybka: "Швидкий тичок",
    m_blokuj: "Блокувати тички від цієї людини",
    m_zawsze: "Завжди дозволяти цій людині",
    m_serwer: "Дозволити тички від учасників цього сервера",
    w_tytul: "Тицьнути {name}",
    w_podtytul: "З плагіном людина отримає вікно зі звуком. Без нього побачить звичайне повідомлення.",
    w_tresc: "Текст (необов'язково)",
    w_placeholder: "напр. заходь у войс!",
    w_wyslij: "Тицьнути!",
    w_anuluj: "Скасувати",
    w_odczekaj: "Знову тицьнути можна через {s} с",
    w_wyslano: "Тичок надіслано: {name}!",
    w_blad: "Не вдалося надіслати тичок",
    w_siebie: "Не можна тицьнути самого себе 😅",
    n_tytul: "{name} тицяє тебе!",
    n_bezTresci: "(без тексту)",
    n_ok: "OK",
    n_oddaj: "Тицьнути у відповідь",
    n_otworz: "Відкрити чат",
    msg_tytul: "Тичок!",
    msg_stopka: "тичок із плагіна"
  };
  var ja = {
    s_odbieranie: "つんつんを受け取る",
    d_odbieranie: "オフにすると誰もあなたをつんつんできません。送信はできます。",
    s_kto: "つんつんできる人",
    d_kto: "「常に許可」の人は必ず通り、ブロックした人は通りません。",
    o_wszyscy: "全員（知らない人も）",
    o_znajomiSerwery: "フレンド＋選んだサーバーのメンバー",
    o_znajomi: "フレンドのみ",
    o_lista: "許可リストの人のみ",
    s_serwery: "サーバー",
    d_serwery: "メンバーがつんつんできるサーバーのID（カンマ区切り）。空欄＝共通のサーバーならどれでも。右クリック → つんつん でも設定できます。",
    s_dozwoleni: "常に許可",
    d_dozwoleni: "いつでもつんつんできる人の ID（カンマ区切り）。ほかがすべてオフでも届きます。",
    s_zablokowani: "ブロック",
    d_zablokowani: "つんつんを受け取りたくない人の ID（カンマ区切り）。早い方法：相手を右クリック → つんつんする… → ブロック。",
    s_odstepOdbierania: "同じ人からのつんつんの間隔（秒）",
    d_odstepOdbierania: "これより頻繁なつんつんは無視され、ウィンドウも音もない普通のメッセージになります。",
    s_odstepWysylania: "自分のつんつんの間隔（秒）",
    d_odstepWysylania: "同じ人をもう一度つんつんできるまでの秒数。",
    s_okno: "ポップアップ",
    d_okno: "画面の中央につんつんの内容を表示します。",
    s_trzesienie: "ウィンドウを揺らす",
    d_trzesienie: "つんつんされるとDiscordのウィンドウが揺れます。",
    s_powiadomienie: "バックグラウンド時の通知",
    d_powiadomienie: "Discordを見ていないとき、通知を出してタスクバーを点滅させます。",
    s_dnd: "「取り込み中」ステータス",
    d_dnd: "ステータスが赤のときのつんつんの扱い。",
    o_dndNormalnie: "通常どおり",
    o_dndCicho: "音なし",
    o_dndIgnoruj: "無視する",
    s_dzwiek: "サウンド",
    d_dzwiek: "つんつんされたら声を再生します。",
    s_styl: "声のスタイル",
    d_styl: "「ねえ、起きて！」の言い方。",
    s_glosnosc: "音量（%）",
    d_glosnosc: "つんつんの音量。",
    s_dzwonekPrzed: "声の前にチャイム",
    d_dzwonekPrzed: "まず短い「ピンポン」、そのあと声が流れます（チャイムを置き換えた場合は自分のもの）。",
    s_czytajTresc: "内容を読み上げる",
    d_czytajTresc: "音のあと、音声合成が内容を読み上げます（システム音声、声の言語で）。",
    s_wlasnyDzwiek: "カスタムサウンド（リンク）",
    d_wlasnyDzwiek: "内蔵の声の代わりに使う .mp3/.ogg/.wav のリンク。空欄＝内蔵の声。",
    s_podglad: "サウンドのプレビュー",
    b_podglad: "▶ 再生",
    s_jezykInterfejsu: "プラグインの言語",
    d_jezykInterfejsu: "メニュー、送信ウィンドウ、この設定。変更後は設定を開き直してください。",
    s_jezykPowiadomien: "ポップアップと通知の言語",
    d_jezykPowiadomien: "受け取ったつんつんの表示言語。",
    s_jezykGlosu: "声の言語",
    d_jezykGlosu: "声（と読み上げ）の言語。",
    s_jezykWiadomosci: "送るつんつんの言語",
    d_jezykWiadomosci: "プラグインがない人にはこの言語で表示されます。",
    s_domyslnaTresc: "デフォルトの内容",
    d_domyslnaTresc: "送信ウィンドウに最初から入力され、クイックつんつんに使われます。",
    o_auto: "自動（Discordと同じ）",
    st_woman: "女性",
    st_man: "男性",
    st_anime: "アニメ少女",
    st_woman2: "女性 2",
    st_chime: "チャイムのみ（声なし）",
    st_random: "ランダム",
    s_odZnajomych: "フレンドからのつんつん",
    d_odZnajomych: "フレンドがつんつんできます。",
    s_odSerwerow: "サーバーメンバーからのつんつん",
    d_odSerwerow: "共通のサーバーにいる人（または「サーバー」リストのサーバーのみ）。",
    s_odNieznajomych: "知らない人からのつんつん",
    d_odNieznajomych: "フレンド以外の全員。",
    s_tylkoVoice: "別のボイスチャンネルからのみ",
    d_tylkoVoice: "同じサーバーでふたりともボイスにいて、別々のチャンネルにいるときだけ届きます（TSのように）。「常に許可」リストの人は常に届きます。",
    s_autoAkt: "自動アップデート",
    d_autoAkt: "Discordの起動時にGitHubを確認し、新しいバージョンをダウンロードしてVencordをビルドします。あとはDiscordを再起動するだけ。",
    s_repo: "GitHubリポジトリ",
    d_repo: "アップデートの取得元（オーナー/名前）。",
    s_aktualizacje: "アップデート",
    b_sprawdz: "今すぐ確認",
    u_brak: "最新バージョンです（{v}）。",
    u_nowa: "新しいバージョン {v} をダウンロード中…",
    u_gotowe: "{v} に更新しました。Discordを再起動してください（ここをクリック）。",
    u_blad: "アップデートに失敗しました：{e}",
    s_link: "プラグインがない人向けのバナーリンク",
    d_link: "つんつんの最後に「Poke を入手」リンクが付きます。カードがないと Discord がその下にバナーを表示します。",
    s_adresLinku: "リンクのアドレス（任意）",
    d_adresLinku: "独自のアドレス（例：自分のCloudflare Worker）。{l} = 言語、{n} = あなたの名前。空欄 = GitHubのPokeページ。",
    msg_brak: "Poke がまだ？ダウンロードは",
    msg_tutaj: "こちら",
    w_zalacz: "画像 / GIF",
    w_mediaPodpowiedz: "Ctrl+V で画像を貼り付け、ファイルのドラッグもできます。受信側では画像は Discord のサーバーからのみ読み込まれるので、IP ロガーは効きません。",
    w_podglad: "プレビュー",
    w_zaDuzy: "{name} は大きすぎます（最大10 MB）",
    w_usun: "削除",
    s_wlasne: "自分のサウンド",
    d_wlasne: "好きな声やチャイムを自分のファイル（mp3、ogg、wav、m4a、opus、最大3 MB）に置き換えられます。ファイルはあなたのPCにだけ保存され、声の言語に関係なく再生されます。",
    b_wybierz: "ファイルを選択",
    b_przywroc: "内蔵に戻す",
    o_wbudowany: "内蔵",
    e_plik: "音声ファイルではないか、3 MBを超えています。",
    s_zaproszenie: "自分のボイスチャンネルに招待",
    d_zaproszenie: "サーバーのボイスチャンネルにいるとき、つんつんで相手をあなたのチャンネルに招待します。相手がそのサーバーにいなければサーバー招待も届きます。「つんつんする…」ウィンドウでオフにできます。",
    w_zapros: "自分のチャンネル {kanal} に招待",
    n_zaprasza: "{name} が {kanal} に招待しています",
    n_dolacz: "チャンネルに参加",
    n_nieTeraz: "今はしない",
    s_motyw: "ウィンドウのスタイル",
    d_motyw: "つんつんのポップアップと送信ウィンドウの見た目。下でプレビューできます。",
    mt_poke: "Poke",
    mt_discord: "Discord",
    mt_cyber: "サイバー",
    mt_anime: "アニメ",
    mt_terminal: "ターミナル",
    mt_vapor: "ヴェイパーウェイヴ",
    mt_minimal: "ミニマル",
    s_podgladMotywu: "プレビュー",
    b_pokazPrzyklad: "サンプルのつんつんを表示",
    p_przyklad: "ボイチャ来て、ゲームしてるよ！",
    s_baner: "Poke がない人向けのバナー",
    d_baner: "Poke を持っていない（と思われる）人には、つんつんに Poke のポップアップのような画像（アバター、メッセージ、GitHub のダウンロードリンク）が付きます。Poke を持っている人にはテキストだけがすぐ届きます。",
    k_podtytul: "Poke のつんつん、TeamSpeak みたいに",
    k_cta: "Poke を無料でダウンロード",
    w_gify: "",
    w_brakGifow: "お気に入りの GIF がありません。チャットの GIF 選択で星を付けてください。",
    w_zaprosSerwer: "{serwer} にいないので、サーバー招待も届きます",
    w_bladZapr: "このサーバーでは招待を作成できないため、招待なしで送ります。",
    n_zaprosSerwer: "{name} が自分のボイスチャンネルに招待しています",
    w_gifSzukaj: "Tenor で検索",
    w_gifUlubione: "お気に入り",
    w_gifTrendy: "トレンド",
    w_gifBrak: "見つかりませんでした",
    w_gifWstecz: "戻る",
    w_podmien: "置き換え:",
    s_potwierdzaj: "受け取りを知らせる (👀)",
    d_potwierdzaj: "届いたつんつんに 👀 リアクションが付き、送った人に届いたことが伝わります。相手のプラグインはあなたが Poke を持っていると分かり、画像カードなしですぐに送ります。",
    w_odebral: "👀 {name} につんつんが届きました",
    w_wysylam: "{name} につんつんを送信中…",
    m_menu: "つんつん",
    m_zaczep: "つんつんする…",
    m_szybka: "クイックつんつん",
    m_blokuj: "この人のつんつんをブロック",
    m_zawsze: "この人を常に許可",
    m_serwer: "このサーバーのメンバーからのつんつんを許可",
    w_tytul: "{name} をつんつん",
    w_podtytul: "プラグインがあれば音付きのポップアップが届きます。なければ普通のメッセージになります。",
    w_tresc: "内容（任意）",
    w_placeholder: "例：ボイチャ来て！",
    w_wyslij: "つんつん！",
    w_anuluj: "キャンセル",
    w_odczekaj: "あと {s} 秒でまたつんつんできます",
    w_wyslano: "{name} につんつんしました！",
    w_blad: "つんつんを送れませんでした",
    w_siebie: "自分はつんつんできません 😅",
    n_tytul: "{name} がつんつんしています！",
    n_bezTresci: "（内容なし）",
    n_ok: "OK",
    n_oddaj: "つんつんし返す",
    n_otworz: "チャットを開く",
    msg_tytul: "つんつん！",
    msg_stopka: "プラグインからのつんつん"
  };
  var SLOWNIKI = { pl, en, de, es, fr, uk, ja };
  function tl(jezyk, klucz, zmienne) {
    let s = SLOWNIKI[jezyk]?.[klucz] ?? pl[klucz];
    if (zmienne) for (const [k, v] of Object.entries(zmienne)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }

  // plugin/sunbird/src/texts.ts
  var EXTRA = {
    pl: {
      shake: "Okienko zaczepki trzęsie się, gdy się pojawia.",
      voiceT: "Zgoda na głos",
      voice: "Wtyczki Sunbirda nie umieją same odtwarzać dźwięku, więc Sunbird pyta, czy Poke może uruchomić własny kod. To mała biblioteka, która tylko odtwarza głos i otwiera rozmowę w tym Discordzie. Bez zgody działa wszystko poza głosem.",
      voiceNo: "Głos nie jest włączony. Gdy Sunbird zapyta o natywny kod Poke, wybierz „Allow Native Code”.",
      media: "Obrazek lub GIF zobaczysz w rozmowie.",
      gif: "Możesz też wkleić link do GIF-a z Tenora albo Giphy.",
      unblock: "Odblokuj zaczepki od tej osoby",
      blocked: "{name} nie może cię już zaczepiać",
      unblocked: "{name} znowu może cię zaczepiać",
      blockedD: "ID osób, od których nie chcesz zaczepek (po przecinku). Szybciej: PPM na osobie, która już cię zaczepiła → Blokuj zaczepki.",
      linkT: "Link dla osób bez Poke",
      linkD: "Kto nie ma Poke, dostaje pod zaczepką jedną linijkę z linkiem do pobrania.",
      langD: "Menu, okienko wysyłania i te ustawienia.",
      serverOn: "Członkowie tego serwera mogą cię zaczepiać",
      serverOff: "Członkowie tego serwera nie mogą cię już zaczepiać"
    },
    en: {
      shake: "The poke popup shakes when it appears.",
      voiceT: "Permission for the voice",
      voice: "Sunbird plugins can't play sound by themselves, so Sunbird asks whether Poke may run its own code. It's a small library that only plays the voice and opens the chat in this Discord. Without it everything except the voice works.",
      voiceNo: "The voice is off. When Sunbird asks about Poke's native code, pick “Allow Native Code”.",
      media: "The image or GIF is in the chat.",
      gif: "You can also paste a link to a Tenor or Giphy GIF.",
      unblock: "Unblock pokes from this person",
      blocked: "{name} can't poke you anymore",
      unblocked: "{name} can poke you again",
      blockedD: "IDs of people you don't want pokes from (comma-separated). Quicker: right-click someone who has poked you → Block pokes.",
      linkT: "Link for people without Poke",
      linkD: "People without Poke get one line with a download link under the poke.",
      langD: "Menus, the send window and these settings.",
      serverOn: "Members of this server can poke you",
      serverOff: "Members of this server can't poke you anymore"
    },
    de: {
      shake: "Das Anstups-Fenster wackelt, wenn es erscheint.",
      voiceT: "Erlaubnis für die Stimme",
      voice: "Sunbird-Plugins können selbst keinen Ton abspielen, deshalb fragt Sunbird, ob Poke eigenen Code ausführen darf. Das ist eine kleine Bibliothek, die nur die Stimme abspielt und den Chat in diesem Discord öffnet. Ohne sie funktioniert alles außer der Stimme.",
      voiceNo: "Die Stimme ist aus. Wenn Sunbird nach dem nativen Code von Poke fragt, wähle „Allow Native Code“.",
      media: "Das Bild oder GIF siehst du im Chat.",
      gif: "Du kannst auch einen Link zu einem GIF von Tenor oder Giphy einfügen.",
      unblock: "Anstupser dieser Person wieder erlauben",
      blocked: "{name} kann dich nicht mehr anstupsen",
      unblocked: "{name} kann dich wieder anstupsen",
      blockedD: "IDs von Personen, von denen du keine Anstupser willst (durch Komma getrennt). Schneller: Rechtsklick auf jemanden, der dich schon angestupst hat → Anstupser blockieren.",
      linkT: "Link für Leute ohne Poke",
      linkD: "Wer Poke nicht hat, bekommt unter dem Anstupser eine Zeile mit dem Download-Link.",
      langD: "Menüs, das Sendefenster und diese Einstellungen.",
      serverOn: "Mitglieder dieses Servers können dich anstupsen",
      serverOff: "Mitglieder dieses Servers können dich nicht mehr anstupsen"
    },
    es: {
      shake: "La ventana del toque tiembla al aparecer.",
      voiceT: "Permiso para la voz",
      voice: "Los plugins de Sunbird no pueden reproducir sonido por sí solos, así que Sunbird pregunta si Poke puede ejecutar su propio código. Es una pequeña biblioteca que solo reproduce la voz y abre el chat en este Discord. Sin ella funciona todo menos la voz.",
      voiceNo: "La voz está desactivada. Cuando Sunbird pregunte por el código nativo de Poke, elige «Allow Native Code».",
      media: "La imagen o el GIF está en el chat.",
      gif: "También puedes pegar un enlace a un GIF de Tenor o Giphy.",
      unblock: "Volver a permitir los toques de esta persona",
      blocked: "{name} ya no puede darte toques",
      unblocked: "{name} puede volver a darte toques",
      blockedD: "ID de personas de las que no quieres toques (separados por comas). Más rápido: clic derecho en alguien que ya te dio un toque → Bloquear toques.",
      linkT: "Enlace para quien no tiene Poke",
      linkD: "Quien no tiene Poke recibe debajo del toque una línea con el enlace de descarga.",
      langD: "Menús, la ventana de envío y estos ajustes.",
      serverOn: "Los miembros de este servidor pueden darte toques",
      serverOff: "Los miembros de este servidor ya no pueden darte toques"
    },
    fr: {
      shake: "La fenêtre du poke tremble quand elle apparaît.",
      voiceT: "Autorisation pour la voix",
      voice: "Les plugins Sunbird ne peuvent pas jouer de son eux-mêmes, alors Sunbird demande si Poke peut exécuter son propre code. C'est une petite bibliothèque qui ne fait que jouer la voix et ouvrir la discussion dans ce Discord. Sans elle, tout marche sauf la voix.",
      voiceNo: "La voix est désactivée. Quand Sunbird demande pour le code natif de Poke, choisis « Allow Native Code ».",
      media: "L'image ou le GIF est dans la discussion.",
      gif: "Tu peux aussi coller un lien vers un GIF Tenor ou Giphy.",
      unblock: "Débloquer les pokes de cette personne",
      blocked: "{name} ne peut plus te poker",
      unblocked: "{name} peut de nouveau te poker",
      blockedD: "ID des personnes dont tu ne veux pas de pokes (séparés par des virgules). Plus rapide : clic droit sur quelqu'un qui t'a déjà poké → Bloquer les pokes.",
      linkT: "Lien pour ceux qui n'ont pas Poke",
      linkD: "Ceux qui n'ont pas Poke reçoivent sous le poke une ligne avec le lien de téléchargement.",
      langD: "Les menus, la fenêtre d'envoi et ces réglages.",
      serverOn: "Les membres de ce serveur peuvent te poker",
      serverOff: "Les membres de ce serveur ne peuvent plus te poker"
    },
    uk: {
      shake: "Віконце тичка трясеться, коли з'являється.",
      voiceT: "Дозвіл на голос",
      voice: "Плагіни Sunbird самі не вміють відтворювати звук, тому Sunbird питає, чи може Poke запустити власний код. Це маленька бібліотека, яка лише відтворює голос і відкриває чат у цьому Discord. Без неї працює все, крім голосу.",
      voiceNo: "Голос вимкнено. Коли Sunbird запитає про нативний код Poke, вибери «Allow Native Code».",
      media: "Картинка або GIF — у чаті.",
      gif: "Можна також вставити посилання на GIF із Tenor або Giphy.",
      unblock: "Розблокувати тички від цієї людини",
      blocked: "{name} більше не може тебе тицяти",
      unblocked: "{name} знову може тебе тицяти",
      blockedD: "ID людей, від яких ти не хочеш тичків (через кому). Швидше: ПКМ на людині, яка тебе вже тицяла → Блокувати тички.",
      linkT: "Посилання для тих, хто не має Poke",
      linkD: "Хто не має Poke, отримує під тичком один рядок із посиланням на завантаження.",
      langD: "Меню, вікно надсилання й ці налаштування.",
      serverOn: "Учасники цього сервера можуть тебе тицяти",
      serverOff: "Учасники цього сервера більше не можуть тебе тицяти"
    },
    ja: {
      shake: "つんつんのポップアップが出るときに揺れます。",
      voiceT: "ボイスの許可",
      voice: "Sunbirdのプラグインは自分で音を鳴らせないため、Pokeが独自のコードを実行してよいかSunbirdが確認します。ボイスの再生と、このDiscordでチャットを開くことだけをする小さなライブラリです。許可しなくても、ボイス以外はすべて使えます。",
      voiceNo: "ボイスはオフです。SunbirdがPokeのネイティブコードについて確認したら「Allow Native Code」を選んでください。",
      media: "画像やGIFはチャットで見られます。",
      gif: "TenorやGiphyのGIFのリンクを貼ることもできます。",
      unblock: "この人からのつんつんのブロックを解除",
      blocked: "{name}さんはもうつんつんできません",
      unblocked: "{name}さんはまたつんつんできます",
      blockedD: "つんつんされたくない人のID(カンマ区切り)。かんたんな方法: つんつんしてきた人を右クリック → ブロック。",
      linkT: "Pokeを持っていない人へのリンク",
      linkD: "Pokeを持っていない人には、つんつんの下にダウンロードリンクが1行付きます。",
      langD: "メニュー、送信ウィンドウ、この設定。",
      serverOn: "このサーバーのメンバーがつんつんできるようになりました",
      serverOff: "このサーバーのメンバーはもうつんつんできません"
    }
  };

  // plugin/sunbird/src/poke.ts
  var LINK = "https://yasaiek.github.io/Poke-for-Vencord/z/{l}.html";
  var EYES = "👀";
  var log = phoenix.log;
  var store = phoenix.storage;
  var ui = phoenix.ui;
  var err = (e) => String(e && e.message || e);
  var sleep = (ms) => phoenix.sleep(ms);
  var alive = true;
  var discordLang = isLang(store.get("lang")) ? store.get("lang") : "en";
  function isLang(l) {
    return JEZYKI.includes(l);
  }
  var lang = (picked) => isLang(picked) ? picked : discordLang;
  var T = (k, v) => tl(lang(S && S.jezykInterfejsu), k, v);
  var N = (k, v) => tl(lang(S.jezykPowiadomien), k, v);
  var X = (k, name = "", l) => EXTRA[l ?? lang(S && S.jezykInterfejsu)][k].replace("{name}", name);
  var S;
  function define() {
    const languages = [{ label: T("o_auto"), value: "auto" }, ...JEZYKI.map((j) => ({ label: NAZWY_JEZYKOW[j], value: j }))];
    const on2 = (title, description, def = true, onChange) => ({ type: "switch", title, description, default: def, ...onChange ? { onChange } : {} });
    const pick = (title, description, options, def, onChange) => ({ type: "select", title, description, options, default: def, ...onChange ? { onChange } : {} });
    const slide = (title, description, def, max, step) => ({ type: "slider", title, description, default: def, min: 0, max, step });
    const text = (title, description, onChange) => ({ type: "text", title, description, default: "", ...onChange ? { onChange } : {} });
    S = phoenix.settings.define({
      odbieranie: on2(T("s_odbieranie"), T("d_odbieranie")),
      odZnajomych: on2(T("s_odZnajomych"), T("d_odZnajomych")),
      odSerwerow: on2(T("s_odSerwerow"), T("d_odSerwerow"), false, (v) => {
        if (v) S.odNieznajomych = false;
      }),
      odNieznajomych: on2(T("s_odNieznajomych"), T("d_odNieznajomych"), false, (v) => {
        if (v) S.odSerwerow = false;
      }),
      tylkoInnyKanalVoice: on2(T("s_tylkoVoice"), T("d_tylkoVoice"), false),
      // what was ticked in a menu (kept apart, a plugin cannot write a text setting) gives way to a list typed anew
      serwery: text(T("s_serwery"), T("d_serwery"), () => store.set("servers", {})),
      dozwoleni: text(T("s_dozwoleni"), T("d_dozwoleni")),
      zablokowani: text(T("s_zablokowani"), X("blockedD"), () => store.set("blocked", {})),
      odstepOdbierania: slide(T("s_odstepOdbierania"), T("d_odstepOdbierania"), 10, 300, 5),
      odstepWysylania: slide(T("s_odstepWysylania"), T("d_odstepWysylania"), 15, 300, 5),
      okno: on2(T("s_okno"), T("d_okno")),
      trzesienie: on2(T("s_trzesienie"), X("shake")),
      potwierdzaj: on2(T("s_potwierdzaj"), T("d_potwierdzaj")),
      dnd: pick(T("s_dnd"), T("d_dnd"), [
        { label: T("o_dndNormalnie"), value: "normalnie" },
        { label: T("o_dndCicho"), value: "cicho" },
        { label: T("o_dndIgnoruj"), value: "ignoruj" }
      ], "cicho"),
      dzwiek: on2(T("s_dzwiek"), T("d_dzwiek"), true, (v) => {
        if (!v) stopVoice();
      }),
      zgoda: { type: "notice", title: X("voiceT"), description: X("voice") },
      styl: pick(T("s_styl"), T("d_styl"), [
        ...STYLE.map((s) => ({ label: T(`st_${s}`), value: s })),
        { label: T("st_chime"), value: "chime" },
        { label: T("st_random"), value: "random" }
      ], "woman"),
      jezykGlosu: pick(T("s_jezykGlosu"), T("d_jezykGlosu"), languages, "auto"),
      glosnosc: slide(T("s_glosnosc"), T("d_glosnosc"), 70, 100, 5),
      dzwonekPrzed: on2(T("s_dzwonekPrzed"), T("d_dzwonekPrzed"), false),
      podglad: { type: "button", title: T("b_podglad"), description: T("s_podglad"), onPress: () => {
        if (!voice()) ui.toast(X("voiceNo"));
      } },
      przyklad: { type: "button", title: T("b_pokazPrzyklad"), onPress: () => {
        void sample();
      } },
      jezykInterfejsu: pick(T("s_jezykInterfejsu"), X("langD"), languages, "auto", () => {
        sleep(50).then(() => {
          if (alive) {
            define();
            menus();
          }
        });
      }),
      jezykPowiadomien: pick(T("s_jezykPowiadomien"), T("d_jezykPowiadomien"), languages, "auto"),
      jezykWiadomosci: pick(T("s_jezykWiadomosci"), T("d_jezykWiadomosci"), languages, "auto"),
      domyslnaTresc: text(T("s_domyslnaTresc"), T("d_domyslnaTresc")),
      zapraszajNaKanal: on2(T("s_zaproszenie"), T("d_zaproszenie")),
      linkZaproszenia: on2(X("linkT"), X("linkD"))
    });
  }
  var ids = (s) => String(s ?? "").split(/[\s,;]+/).filter((x) => /^\d{15,21}$/.test(x));
  var ticks = (key) => store.get(key) ?? {};
  var has = (key, id) => ticks(key)[id] ?? ids(key === "servers" ? S.serwery : S.zablokowani).includes(id);
  function tick(key, id) {
    const now = !has(key, id);
    store.set(key, { ...ticks(key), [id]: now });
    return now;
  }
  var servers = () => [.../* @__PURE__ */ new Set([...ids(S.serwery), ...Object.keys(ticks("servers"))])].filter((id) => has("servers", id));
  var me = null;
  var myId = () => phoenix.here && phoenix.here()?.userId || me && me.id || "";
  async function loadMe() {
    for (let i = 0; alive && i < 60; i++) {
      try {
        me = await phoenix.discord.me();
      } catch {
      }
      if (me) break;
      await sleep(2e3);
    }
    const l = String(me?.locale ?? "").slice(0, 2).toLowerCase();
    if (isLang(l) && l !== discordLang) {
      discordLang = l;
      store.set("lang", l);
      define();
      menus();
    }
  }
  var key20 = (id) => id.padStart(20, "0");
  async function rows(query, ...args) {
    try {
      return await phoenix.stores.sql(query, ...args) ?? [];
    } catch (e) {
      log.warn("cache:", err(e));
      return [];
    }
  }
  var json = (r) => {
    try {
      return JSON.parse(r.v);
    } catch {
      return null;
    }
  };
  async function api(method, path, body) {
    const d = phoenix.discord;
    const r = method === "GET" ? await d.get(path) : method === "PUT" ? await d.put(path) : await d.post(path, body);
    if (!r.ok) throw Object.assign(new Error(`${method} ${path.split("?")[0].replace(/\d{15,}/g, "…")}: ${r.status}`), { status: r.status });
    try {
      return r.json();
    } catch {
      return null;
    }
  }
  var names = /* @__PURE__ */ new Map();
  async function user(id) {
    const known2 = names.get(id) ?? json((await rows("SELECT CAST(v AS TEXT) AS v FROM users WHERE k = ?", key20(id)))[0] ?? {}) ?? await api("GET", `/users/${id}`).catch(() => null) ?? { id, username: id };
    names.set(id, known2);
    return known2;
  }
  var nameOf = (u) => u.global_name || u.username || u.id;
  var avatar = (u) => u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=128` : `https://cdn.discordapp.com/embed/avatars/${Number((BigInt(u.id) >> 22n) % 6n)}.png`;
  async function relation(id) {
    const r = await rows("SELECT CAST(v AS TEXT) AS v FROM relationships WHERE k = ?", key20(id));
    return Number(json(r[0] ?? {})?.type ?? 0);
  }
  async function channel(id) {
    const r = (await rows("SELECT k, CAST(v AS TEXT) AS v FROM channels WHERE substr(k, 22) = ?", key20(id)))[0];
    const c = r && json(r);
    if (!c) return null;
    const guild = String(r.k).slice(0, 20).replace(/^0+/, "");
    const g = guild ? (await rows("SELECT json_extract(CAST(v AS TEXT), '$.properties.name') AS name FROM guilds WHERE k = ?", key20(guild)))[0] : null;
    return { id, name: "#" + (c.name ?? id), guild, guildName: g?.name ?? "", type: Number(c.type) };
  }
  async function mutual(id) {
    try {
      return ((await api("GET", `/users/${id}/profile?with_mutual_guilds=true&with_mutual_friends=false`))?.mutual_guilds ?? []).map((g) => String(g.id));
    } catch {
      return [];
    }
  }
  var inCache = async (id, guilds) => {
    const found = (await rows("SELECT DISTINCT substr(k, 1, 20) AS g FROM members WHERE substr(k, 22) = ?", key20(id))).map((r) => String(r.g).replace(/^0+/, ""));
    return found.some((g) => !guilds.length || guilds.includes(g));
  };
  var onServer = async (id, guilds) => await inCache(id, guilds) || (await mutual(id)).some((g) => !guilds.length || guilds.includes(g));
  async function status() {
    const hex = String((await rows("SELECT hex(v) AS v FROM user_settings_proto WHERE k = 'settings.preloaded'"))[0]?.v ?? "");
    let b = Uint8Array.from(hex.match(/../g) ?? [], (x) => parseInt(x, 16));
    for (const want of [11, 1, 1]) {
      let i = 0, found = null;
      const int = () => {
        let n = 0, m = 1;
        for (; i < b.length; ) {
          const c = b[i++];
          n += (c & 127) * m;
          if (c < 128) break;
          m *= 128;
        }
        return n;
      };
      while (i < b.length && !found) {
        const tag = int(), wire = tag % 8;
        if (wire === 2) {
          const n = int();
          if (Math.floor(tag / 8) === want) found = b.slice(i, i + n);
          i += n;
        } else if (wire === 0) int();
        else if (wire === 1) i += 8;
        else if (wire === 5) i += 4;
        else return "";
      }
      if (!found) return "";
      b = found;
    }
    return String.fromCharCode(...b);
  }
  var calls = /* @__PURE__ */ new Map();
  function readVoice(x, guild = "") {
    if (Array.isArray(x)) return x.forEach((y) => readVoice(y, guild));
    if (!x || typeof x !== "object") return;
    const g = String(x.guild_id ?? (x.user_id ? guild : x.id ?? guild));
    if (x.user_id) {
      if (x.channel_id) calls.set(String(x.user_id), { channel: String(x.channel_id), guild: x.guild_id === null ? "" : g });
      else calls.delete(String(x.user_id));
    }
    if (x.voice_states) readVoice(x.voice_states, g);
    if (x.guilds) readVoice(x.guilds);
  }
  var MARK = "⁣⁢⁣";
  var DIGITS = ["​", "‌", "‍", "⁠"];
  var SALT = "Poke-for-Vencord|zaczepka|1";
  var SIGNATURE = /[\u200b\u200c\u200d\u2060]{48}$/;
  var norm = (t) => t.replace(/[\s\u200b-\u200f\u2060-\u2064\ufeff]/g, "");
  function utf8(s) {
    const out = [];
    for (const ch of s) {
      let c = ch.codePointAt(0);
      if (c >= 55296 && c <= 57343) c = 65533;
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
      else if (c < 65536) out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
      else out.push(240 | c >> 18, 128 | c >> 12 & 63, 128 | c >> 6 & 63, 128 | c & 63);
    }
    return out;
  }
  var root = (n, p) => {
    const r = n ** (1 / p);
    return (r - Math.floor(r)) * 4294967296 | 0;
  };
  var PRIMES = (() => {
    const p = [];
    for (let n = 2; p.length < 64; n++) if (p.every((q) => n % q)) p.push(n);
    return p;
  })();
  var K = PRIMES.map((p) => root(p, 3));
  var H0 = PRIMES.slice(0, 8).map((p) => root(p, 2));
  function sha256(bytes) {
    const m = [...bytes, 128];
    while (m.length % 64 !== 56) m.push(0);
    const bits = bytes.length * 8;
    for (let i = 7; i >= 0; i--) m.push(Math.floor(bits / 256 ** i) & 255);
    const h = [...H0], w = new Array(64), rot = (x, n) => x >>> n | x << 32 - n;
    for (let o = 0; o < m.length; o += 64) {
      for (let i = 0; i < 64; i++) {
        if (i < 16) {
          w[i] = m[o + i * 4] << 24 | m[o + i * 4 + 1] << 16 | m[o + i * 4 + 2] << 8 | m[o + i * 4 + 3];
          continue;
        }
        const a2 = w[i - 15], b2 = w[i - 2];
        w[i] = w[i - 16] + (rot(a2, 7) ^ rot(a2, 18) ^ a2 >>> 3) + w[i - 7] + (rot(b2, 17) ^ rot(b2, 19) ^ b2 >>> 10) | 0;
      }
      let [a, b, c, d, e, f, g, z] = h;
      for (let i = 0; i < 64; i++) {
        const t1 = z + (rot(e, 6) ^ rot(e, 11) ^ rot(e, 25)) + (e & f ^ ~e & g) + K[i] + w[i] | 0;
        const t2 = (rot(a, 2) ^ rot(a, 13) ^ rot(a, 22)) + (a & b ^ a & c ^ b & c) | 0;
        z = g;
        g = f;
        f = e;
        e = d + t1 | 0;
        d = c;
        c = b;
        b = a;
        a = t1 + t2 | 0;
      }
      [a, b, c, d, e, f, g, z].forEach((x, i) => {
        h[i] = h[i] + x | 0;
      });
    }
    return h.flatMap((x) => [x >>> 24, x >>> 16 & 255, x >>> 8 & 255, x & 255]);
  }
  function digest(author, to, minute, content) {
    const h = sha256(utf8(`${SALT}|${author}|${to}|${minute}|${norm(content)}`));
    let out = "";
    for (let i = 0; i < 8; i++) for (let k = 6; k >= 0; k -= 2) out += DIGITS[h[i] >> k & 3];
    return out;
  }
  function sign(content, author, to) {
    const minute = Math.floor(Date.now() / 6e4);
    let time = "";
    for (let i = 15; i >= 0; i--) time += DIGITS[Math.floor(minute / 4 ** i) % 4];
    return time + digest(author, to, minute, content);
  }
  function signed(content, author, to, when) {
    const p = content.match(SIGNATURE)?.[0];
    if (!p) return false;
    const minute = [...p.slice(0, 16)].reduce((n, c) => n * 4 + DIGITS.indexOf(c), 0);
    if (Math.abs(minute - when / 6e4) > 15) return false;
    return p.slice(16) === digest(author, to, minute, content.slice(0, -48));
  }
  function read(content) {
    if (typeof content !== "string") return null;
    const lines = content.split("\n"), last = lines[lines.length - 1];
    if (!lines[0].startsWith("👉") || !last.startsWith("-# 🔔") || !last.includes(MARK)) return null;
    const middle = lines.slice(1, -1), room = middle.find((l) => l.startsWith("-# 🔊 <#")) ?? "";
    return {
      text: middle.filter((l) => l.startsWith(">")).map((l) => l.replace(/^> ?/, "")).join("\n").trim(),
      channel: room.match(/<#(\d{15,21})>/)?.[1],
      code: room.match(/discord\.gg\/([\w-]{2,32})/)?.[1]
    };
  }
  var GIF = /https:\/\/(?:(?:www\.|media\.)?tenor\.com|(?:www\.|media\d*\.)?giphy\.com|i\.giphy\.com)\/[^\s<>]+/g;
  function write(typed, to, invite2) {
    const l = lang(S.jezykWiadomosci), lines = [`👉 **${tl(l, "msg_tytul")}**`];
    const gifs = (typed.match(GIF) ?? []).slice(0, 4);
    const clean = typed.replace(GIF, "").trim().slice(0, 500);
    if (clean) lines.push(...clean.split("\n").map((x) => "> " + x));
    lines.push(...gifs);
    if (invite2) lines.push(`-# 🔊 <#${invite2.channel}>` + (invite2.code && /^[\w-]{2,32}$/.test(invite2.code) ? ` · https://discord.gg/${invite2.code}` : ""));
    if (S.linkZaproszenia && !hasPoke(to)) lines.push(`-# 📥 ${tl(l, "msg_brak")} [${tl(l, "msg_tutaj")}](<${LINK.replace("{l}", l)}>)`);
    lines.push(`-# 🔔 ${tl(l, "msg_stopka")} · Poke ${MARK}`);
    const content = lines.join("\n");
    return content + sign(content, myId(), to);
  }
  var known = store.get("hasPoke") ?? {};
  var hasPoke = (id) => id in known;
  function markPoke(id) {
    if (hasPoke(id)) return;
    known[id] = Date.now();
    store.set("hasPoke", known);
  }
  var library = null;
  var loaded = null;
  function loadVoice() {
    if (library || !phoenix.native || phoenix.platform !== "windows") return;
    library = phoenix.native.load("https://github.com/Yasaiek/Poke-for-Vencord/releases/download/v1.9.0/poke-voice.dll", "1559cd603868fd87df966dd02984eba8c0330a3f114660c71b7ad641c512cdac").then((id) => loaded = id, (e) => {
      log.warn("voice:", err(e));
      library = null;
      return null;
    });
  }
  function native(name, arg = "") {
    if (loaded === null) return false;
    try {
      return phoenix.native.call(loaded, name, arg) === "ok";
    } catch (e) {
      log.warn(name + ":", err(e));
      return false;
    }
  }
  function voice() {
    let style = S.styl;
    if (style === "random") style = STYLE[Math.floor(Math.random() * STYLE.length)];
    const clip = style === "chime" ? "chime" : style === "anime" ? "ja_anime" : `${lang(S.jezykGlosu)}_${style}`;
    return native("poke_play", `${clip},${Math.round(S.glosnosc)},${S.dzwonekPrzed ? 1 : 0}`);
  }
  var stopVoice = () => {
    native("poke_stop");
  };
  function go(path) {
    if (native("poke_open", "discord://-/" + path)) return;
    try {
      ui.openUrl("discord://-/" + path);
    } catch (e) {
      log.warn("open:", err(e));
    }
  }
  var lastFrom = /* @__PURE__ */ new Map();
  var lastTo = /* @__PURE__ */ new Map();
  var seen = /* @__PURE__ */ new Set();
  async function allowed(id) {
    const rel = await relation(id);
    if (has("blocked", id) || rel === 2) return false;
    if (ids(S.dozwoleni).includes(id)) return true;
    if (S.tylkoInnyKanalVoice) {
      const mine2 = calls.get(myId()), theirs = calls.get(id);
      if (!mine2?.guild || !theirs || mine2.guild !== theirs.guild || mine2.channel === theirs.channel) return false;
    }
    if (rel === 1) {
      if (S.odZnajomych) return true;
    } else if (S.odNieznajomych) return true;
    return !!S.odSerwerow && onServer(id, servers());
  }
  async function receive(m) {
    if (!S.odbieranie || !m || m.guild_id) return;
    const poke = read(m.content), from = m.author, my = myId();
    if (!poke || !from || !my || from.id === my || from.bot || seen.has(m.id)) return;
    seen.add(m.id);
    if (seen.size > 200) seen.delete(seen.values().next().value);
    if (!signed(m.content, from.id, my, Date.parse(m.timestamp) || Date.now())) return log.info("a message that looks like a poke has no valid signature, left alone");
    markPoke(from.id);
    names.set(from.id, from);
    if ((m.channel_type ?? (await channel(m.channel_id))?.type ?? 1) !== 1) return;
    if (Date.now() - (lastFrom.get(from.id) ?? 0) < S.odstepOdbierania * 1e3 || !await allowed(from.id)) return;
    lastFrom.set(from.id, Date.now());
    const dnd = S.dnd !== "normalnie" && await status() === "dnd";
    if (dnd && S.dnd === "ignoruj") return;
    if (S.potwierdzaj) api("PUT", `/channels/${m.channel_id}/messages/${m.id}/reactions/${encodeURIComponent(EYES)}/@me`).catch((e) => log.warn("confirm:", err(e)));
    if (S.dzwiek && !dnd) voice();
    await show(from, poke, m);
  }
  var mine = /* @__PURE__ */ new Map();
  function reaction(message, who, emoji) {
    if (emoji?.name !== EYES || !who || mine.get(String(message)) !== String(who)) return;
    mine.delete(String(message));
    markPoke(String(who));
    user(String(who)).then((u) => ui.toast(T("w_odebral", { name: nameOf(u) })));
  }
  var media = (m) => (m.attachments ?? []).some((a) => !/^poke-card\.(png|jpg)$/.test(a.filename ?? "")) || (m.content ?? "").split("\n").some((l) => /^https:\/\/\S+$/.test(l));
  var open = /* @__PURE__ */ new Map();
  var WIDTH = 380;
  function shut(key) {
    const p = open.get(key);
    open.delete(key);
    try {
      p?.close();
    } catch {
    }
  }
  function panel(key, o) {
    shut(key);
    const size = ui.windowSize?.(), step = open.size % 5 * 26;
    const x = size ? Math.max(12, Math.round((size.width - WIDTH) / 2) + step) : 300 + step, y = size ? Math.max(60, Math.round(size.height * 0.28) + step) : 180 + step;
    try {
      const p = ui.showFloatingPanel({ width: WIDTH, minimizable: false, ...o, x, y, onClose: () => {
        if (open.get(key) === p) open.delete(key);
      } });
      open.set(key, p);
      return { p, x, y };
    } catch (e) {
      log.warn("popup:", err(e));
      return null;
    }
  }
  async function shake({ p, x, y }) {
    for (let i = 0; i < 18 && alive; i++) {
      const far = 13 * (1 - i / 18);
      if (!p.move(Math.round(x + (i % 2 ? far : -far)), Math.round(y + (i % 4 < 2 ? far / 3 : -far / 3)))) return;
      await sleep(32);
    }
    p.move(x, y);
  }
  async function show(from, poke, m) {
    const name = nameOf(from), key = "from" + from.id, title = N("n_tytul", { name });
    const chat = () => {
      shut(key);
      go(`channels/@me/${m.channel_id}`);
    };
    const room = poke.channel ? await channel(poke.channel) : null, l = lang(S.jezykPowiadomien);
    if (!alive) return;
    const join = room?.guild ? () => {
      shut(key);
      go(`channels/${room.guild}/${room.id}`);
    } : poke.code ? () => {
      shut(key);
      go(`invite/${poke.code}`);
    } : null;
    const body = poke.text || (media(m) ? "" : N("n_bezTresci"));
    const sections = [];
    if (body) sections.push({ type: "text", text: body });
    if (media(m)) sections.push({ type: "text", text: "📎 " + X("media", "", l) });
    if (join) sections.push({ type: "text", title: "🔊 " + (room?.guild ? N("n_zaprasza", { name, kanal: room.name }) : N("n_zaprosSerwer", { name })), text: room?.guild ? room.guildName : "discord.gg/" + poke.code });
    sections.push({
      type: "buttons",
      align: "right",
      buttons: join ? [{ label: N("n_otworz"), onPress: chat }, { label: N("n_nieTeraz"), onPress: () => shut(key) }, { label: N("n_dolacz"), primary: true, onPress: join }] : [{ label: N("n_otworz"), onPress: chat }, { label: N("n_oddaj"), onPress: () => {
        shut(key);
        void compose(from.id);
      } }, { label: N("n_ok"), primary: true, onPress: () => shut(key) }]
    });
    const at = new Date(Date.parse(m.timestamp) || Date.now()), time = `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
    const shown = S.okno && ui.showFloatingPanel ? panel(key, { title: "👉 " + title, sections, header: [{ type: "text", text: time }] }) : null;
    if (shown) {
      if (S.trzesienie) void shake(shown);
    } else ui.notify({ title, body: body || "📎", image: avatar(from), durationMs: 12e3, onPress: chat });
  }
  async function sample() {
    const my = me ?? { id: "1" };
    if (S.dzwiek) voice();
    await show({ id: my.id, username: "jpdidi" }, { text: T("p_przyklad") }, { channel_id: my.id });
  }
  var left = (id) => Math.max(0, Math.ceil(((lastTo.get(id) ?? 0) + S.odstepWysylania * 1e3 - Date.now()) / 1e3));
  async function dm(id) {
    const r = await rows("SELECT json_extract(CAST(v AS TEXT), '$.id') AS id FROM channels WHERE k LIKE '00000000000000000000:%' AND json_extract(CAST(v AS TEXT), '$.type') = 1 AND json_extract(CAST(v AS TEXT), '$.recipient_ids[0]') = ?", id);
    return r[0]?.id ? String(r[0].id) : String((await api("POST", "/users/@me/channels", { recipients: [id] })).id);
  }
  async function invite(id) {
    const at = calls.get(myId());
    if (!at?.guild) return null;
    if (await onServer(id, [at.guild])) return { channel: at.channel };
    try {
      const code = (await api("POST", `/channels/${at.channel}/invites`, { max_age: 86400, max_uses: 0, temporary: false }))?.code;
      return code ? { channel: at.channel, code } : null;
    } catch (e) {
      log.warn("invite:", err(e));
      ui.toast(T("w_bladZapr"));
      return null;
    }
  }
  async function send(id, typed, withInvite = S.zapraszajNaKanal) {
    if (!myId()) {
      ui.toast(T("w_blad"));
      return false;
    }
    if (id === myId()) {
      ui.toast(T("w_siebie"));
      return false;
    }
    const wait = left(id);
    if (wait > 0) {
      ui.toast(T("w_odczekaj", { s: wait }));
      return false;
    }
    lastTo.set(id, Date.now());
    try {
      const name = nameOf(await user(id));
      const room = withInvite ? await invite(id) : null, chat = await dm(id);
      const sent = await api("POST", `/channels/${chat}/messages`, { content: write(typed, id, room), tts: false });
      if (sent?.id) mine.set(String(sent.id), id);
      if (mine.size > 200) mine.delete(mine.keys().next().value);
      ui.toast(T("w_wyslano", { name }));
      return true;
    } catch (e) {
      lastTo.delete(id);
      log.error("send:", err(e));
      ui.toast(T("w_blad"));
      return false;
    }
  }
  async function compose(id) {
    if (id === myId()) return ui.toast(T("w_siebie"));
    const name = nameOf(await user(id)), at = calls.get(myId()), room = at?.guild ? await channel(at.channel) : null;
    const there = room ? await onServer(id, [room.guild]) : false, key = "to" + id;
    if (!alive) return;
    let typed = String(S.domyslnaTresc ?? ""), withInvite = !!S.zapraszajNaKanal;
    const sections = () => [
      { type: "text", text: T("w_podtytul") },
      { type: "field", title: T("w_tresc"), description: X("gif"), value: typed, multiline: true, onInput: (t) => {
        typed = t;
      } },
      ...room ? [{ type: "switch", title: "🔊 " + T("w_zapros", { kanal: room.name }), description: there ? room.guildName : T("w_zaprosSerwer", { serwer: room.guildName }), value: withInvite, onToggle: (v) => {
        withInvite = v;
        open.get(key)?.update({ sections: sections() });
      } }] : [],
      { type: "buttons", align: "right", buttons: [{ label: T("w_anuluj"), onPress: () => shut(key) }, { label: "👉 " + T("w_wyslij"), primary: true, onPress: () => {
        const wait = left(id);
        if (wait > 0) return ui.toast(T("w_odczekaj", { s: wait }));
        shut(key);
        void send(id, typed, withInvite);
      } }] }
    ];
    if (!ui.showFloatingPanel || !panel(key, { title: "👉 " + T("w_tytul", { name }), sections: sections() })) void send(id, typed);
  }
  var rowsOn = [];
  function menus() {
    rowsOn.forEach((off) => {
      try {
        off();
      } catch {
      }
    });
    rowsOn = [];
    if (!ui.addMenuAction) return;
    const add = (o) => {
      try {
        rowsOn.push(ui.addMenuAction(o));
      } catch (e) {
        log.warn("menu:", err(e));
      }
    };
    const who = (c) => String(c.userId ?? c.id), other = (c) => who(c) !== myId();
    const block = (c) => {
      const now = tick("blocked", who(c));
      user(who(c)).then((u) => ui.toast(X(now ? "blocked" : "unblocked", nameOf(u))));
    };
    add({ target: "user", label: "👉 " + T("m_zaczep"), visible: other, onPress: (c) => {
      void compose(who(c));
    } });
    add({ target: "user", label: "⚡ " + T("m_szybka"), visible: other, onPress: (c) => {
      void send(who(c), String(S.domyslnaTresc ?? ""));
    } });
    add({ target: "user", label: T("m_blokuj"), danger: true, visible: (c) => other(c) && hasPoke(who(c)) && !has("blocked", who(c)), onPress: block });
    add({ target: "user", label: X("unblock"), visible: (c) => has("blocked", who(c)), onPress: block });
    const server = (c) => String(c.guildId ?? c.id);
    const allow = (c) => ui.toast(X(tick("servers", server(c)) ? "serverOn" : "serverOff"));
    add({ target: "guild", label: "👉 " + T("m_serwer"), visible: (c) => S.odSerwerow && !has("servers", server(c)), onPress: allow });
    add({ target: "guild", label: "✓ " + T("m_serwer"), visible: (c) => S.odSerwerow && has("servers", server(c)), onPress: allow });
  }
  define();
  menus();
  try {
    phoenix.commands.register({
      name: "poke",
      description: "Poke someone like on TeamSpeak",
      options: [
        { name: "user", description: "Who to poke", type: "user", required: true },
        { name: "text", description: "Message (optional)", type: "text", maxLength: 500 }
      ],
      execute: (_, ctx) => {
        void send(String(ctx.options.user), String(ctx.options.text ?? S.domyslnaTresc ?? ""));
      }
    });
  } catch (e) {
    log.warn("/poke:", err(e));
  }
  var on = (event, run) => {
    const sig = phoenix.gateway[event];
    if (!sig) return log.info("this Discord has no", event);
    phoenix.on(sig, (p) => {
      try {
        run(p);
      } catch (e) {
        log.warn(event + ":", err(e));
      }
    });
  };
  on("messageCreate", (m) => {
    receive(m).catch((e) => log.error("receive:", err(e)));
  });
  on("messageReactionAdd", (r) => reaction(r.message_id, r.user_id, r.emoji));
  on("messageReactionAddMany", (r) => (r.reactions ?? []).forEach((x) => (x.users ?? []).forEach((u) => reaction(r.message_id, u, x.emoji))));
  on("readySupplemental", readVoice);
  on("guildCreate", readVoice);
  on("voiceStateUpdate", readVoice);
  on("voiceStateUpdateBatch", readVoice);
  on("passiveUpdateV2", (p) => {
    readVoice(p.updated_voice_states ?? [], String(p.guild_id ?? ""));
    (p.removed_voice_states ?? []).forEach((u) => calls.delete(String(u?.user_id ?? u)));
  });
  phoenix.onAccountSwitch?.(() => {
    me = null;
    calls.delete(myId());
    void loadMe();
  });
  phoenix.onUnload(() => {
    alive = false;
    [...open.keys()].forEach(shut);
    stopVoice();
  });
  loadVoice();
  void loadMe();
  log.info("Poke", "1.9.0");
})();
