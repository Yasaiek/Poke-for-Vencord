<p align="center"><img src="../img/icon.svg" width="104" alt=""></p>
<h1 align="center">Poke – zaczepki z TeamSpeaka na Discordzie</h1>
<p align="center">Wtyczka do Vencorda i Discorda Phoenix, która przywraca zaczepki z TeamSpeaka. Ktoś cię zaczepia, a ty dostajesz okienko na środku ekranu, okno Discorda się trzęsie i słyszysz „Hej, obudź się!”. 7 języków, 3 głosy.</p>
<p align="center"><a href="../../README.md" title="English"><img src="../flags/en.svg" width="24" alt="English"></a> <a href="README.pl.md" title="Polski"><img src="../flags/pl.svg" width="24" alt="Polski"></a></p>
<p align="center">
  <a href="https://github.com/Yasaiek/Poke-for-Vencord/releases/latest/download/Poke-Setup.exe"><b>⬇ Instalator dla Windows</b></a> &nbsp;·&nbsp;
  <a href="https://yasaiek.github.io/Poke-for-Vencord/download/Poke-plugin.zip">Wtyczka .zip</a> &nbsp;·&nbsp;
  <a href="https://yasaiek.github.io/Poke-for-Vencord/"><b>🌐 Strona</b></a> &nbsp;·&nbsp;
  <a href="../../CHANGELOG.md">Zmiany</a> &nbsp;·&nbsp;
  <a href="https://github.com/Yasaiek/Poke-for-Vencord/issues/new">Zgłoś błąd</a> &nbsp;·&nbsp;
  <a href="#support">☕ Wsparcie</a>
</p>

> [!TIP]
> **🔥 Discord Phoenix** – Poke działa już w Phoenixie, czyli nowym Discordzie napisanym w Ruście, przez [Sunbirda](https://sunbird.tools/). Osoby z Vencordem i z Phoenixem mogą się nawzajem zaczepiać. [Jak dodać](#phoenix)

> [!NOTE]
> Poke dla Vencorda to **userplugin do [Vencorda](https://vencord.dev) budowanego ze źródeł**. Instalator ustawia wszystko sam i rusza tylko swój folder – twoje inne userpluginy zostają dokładnie takie, jakie są.

<p align="center"><img src="../img/panel.png" alt="Odebrana zaczepka" width="880"></p>
<table align="center"><tr>
<td align="center" valign="top"><img src="../img/voices.png" alt="Głosy" width="430"></td>
<td align="center" valign="top"><img src="../img/settings.png" alt="Kto może cię zaczepiać" width="430"></td>
</tr></table>

## Co robi

- **Zaczepki jak na TeamSpeaku** – PPM na osobie → Zaczep… albo Szybka zaczepka, albo komenda `/poke`. Druga osoba dostaje okienko z twoim tekstem, głos i trzęsienie okna.
- **Tekst, obrazki i GIF-y** – formatowanie Discorda z podglądem; obrazek wklejasz Ctrl+V, przeciągasz plik albo wklejasz link do GIF-a z Tenora/Giphy. Pliki idą jako zwykłe załączniki Discorda.
- **Bez IP loggerów** – okienko ładuje obrazki i GIF-y wyłącznie z serwerów Discorda. Nic z innego adresu nie wczytuje się samo.
- **Zaproszenie dla reszty** – kto nie ma Poke, dostaje baner w twoim stylu (awatar, treść i link do pobrania z GitHuba) i link „Pobierz je tutaj”. Kto ma Poke, dostaje sam tekst. Baner można wyłączyć w ustawieniach.
- **Jeden tekst, trzy głosy** – Kobieta, Kobieta 2 i Mężczyzna, do tego sam dzwonek albo losowy głos.
- **Własne dźwięki** – podmienisz każdy głos i dzwonek na swój plik (mp3, ogg, wav, m4a, opus, do 3 MB) prosto w ustawieniach wtyczki. Plik zostaje tylko u ciebie.
- **7 języków, każdy osobno** – polski, angielski, niemiecki, hiszpański, francuski, ukraiński i japoński, osobno dla menu, okienka, głosu i wysyłanych zaczepek.
- **Ty decydujesz, kto może cię zaczepiać** – przełączniki: od znajomych, od osób z serwerów, od nieznajomych, do tego lista zawsze dozwolonych i zablokowanych (blokowanie także pod PPM → Zaczep…).
- **Tylko z innego kanału voice** – opcjonalnie: zaczepka przejdzie tylko, gdy jesteście oboje na voice na tym samym serwerze, ale na różnych kanałach, dokładnie jak na TS.
- **Bez spamu** – odstęp między twoimi zaczepkami, a zbyt częste zaczepki od jednej osoby zostają zwykłą wiadomością. Przy „Nie przeszkadzać” można je wyciszyć albo ignorować.
- **Działa też bez wtyczki** – zaczepka to zwykła wiadomość prywatna z niewidocznym znacznikiem, więc kto nie ma Poke, po prostu zobaczy twój tekst.
- **Aktualizuje się sama** – po starcie Discorda wtyczka sprawdza to repozytorium, pobiera nową wersję do swojego folderu i buduje Vencorda. Ty tylko restartujesz Discorda.

## Instrukcja

1. **Pobierz instalator** – ściągnij [Poke-Setup.exe](https://github.com/Yasaiek/Poke-for-Vencord/releases/latest/download/Poke-Setup.exe) i uruchom go. Otworzy się małe okno: wybierz folder Vencorda (albo pozwól pobrać nowego) i kliknij Zainstaluj.
2. **Instalator znajdzie Vencorda** – szuka Vencorda ze źródeł w typowych miejscach (Dokumenty, Pulpit, Pobrane…). Jeśli go tam nie ma, wklej ścieżkę albo wciśnij Enter, a zainstaluje Vencorda ze źródeł.
3. **Instaluje tylko Poke** – wtyczka trafia do `Vencord/src/userplugins/pokes`. Nic nie jest usuwane: twoje inne userpluginy i ich pliki zostają, a instalator je wypisuje, żebyś to widział.
4. **Build i restart** – instalator odpala `pnpm build` i pyta, czy zrestartować Discorda.
5. **Włącz wtyczkę** – Discord → Ustawienia → Vencord → Wtyczki → sprawdź, czy **Poke** jest włączona (domyślnie jest). Ustawienia są pod zębatką wtyczki.
6. **Zaczep kogoś** – PPM na osobie → Zaczep… (albo Szybka zaczepka, która od razu wysyła domyślną treść). Enter wysyła, Shift+Enter robi nową linię.

### Instalacja ręczna

1. Potrzebujesz Vencorda zbudowanego ze źródeł (git, Node.js i pnpm):
   ```
   git clone https://github.com/Vendicated/Vencord
   cd Vencord
   pnpm install --frozen-lockfile
   pnpm build
   pnpm inject
   ```
2. Pobierz [Poke-plugin.zip](https://yasaiek.github.io/Poke-for-Vencord/download/Poke-plugin.zip) i wypakuj folder `pokes` do `Vencord/src/userplugins/`.
3. Uruchom `BUILD-AND-RESTART.cmd` z tego folderu (albo `pnpm build` w folderze Vencorda) i zrestartuj Discorda.
4. Włącz **Poke** w Ustawienia → Vencord → Wtyczki.

<h2 id="phoenix">🔥 Discord Phoenix (Sunbird)</h2>

1. Zainstaluj [Sunbirda](https://sunbird.tools/) i uruchom przez niego Discorda.
2. W ustawieniach Sunbirda otwórz katalog wtyczek (**Plugin Catalog**), kliknij **+** (Add Repository) i wklej `Yasaiek/Poke-for-Vencord`.
3. Zainstaluj **poke**. Nowe wersje przychodzą przez Sunbirda.
4. Sunbird zapyta, czy Poke może uruchomić natywny kod. Wybierz **Allow Native Code**, jeśli chcesz słyszeć głos.

**Po co natywny kod?** Wtyczki Sunbirda nie umieją odtwarzać dźwięku, więc Poke ma małą bibliotekę ([kod](../../plugin/sunbird/voice/src/lib.rs)). Odtwarza wbudowane głosy i otwiera rozmowę w tym samym Discordzie, nic więcej: nie łączy się z siecią i nie rusza plików. Bez niej działa wszystko poza głosem.

**Vencord ↔ Phoenix.** Obie wersje wysyłają taką samą wiadomość z takim samym podpisem, więc zaczepki działają w obie strony: okienko, głos, zaproszenie na kanał i potwierdzenie 👀.

**Czego Phoenix jeszcze nie pozwala.** Okienko rysuje Sunbird, bez 7 stylów Poke. Nie wyślesz własnego obrazka ani banera dla osób bez Poke (link z Tenora albo Giphy działa), a obrazki z zaczepek zobaczysz w rozmowie. Trzęsie się samo okienko, nie całe okno Discorda. Nie ma własnych dźwięków ani czytania treści na głos.

## Pytania

**Czy druga osoba musi mieć wtyczkę?**  
Żeby dostać okienko i głos – tak. Bez niej dostanie zwykłą wiadomość z twoim tekstem, więc nic nie przepada.

**Czy ktoś może mnie zaspamować zaczepkami?**  
Raczej nie. Domyślnie zaczepiać mogą tylko znajomi, a zaczepki od jednej osoby częstsze niż ustawiony odstęp zostają zwykłą wiadomością, bez okienka i dźwięku. Możesz też blokować konkretne osoby.

**Czy działa na kanałach serwera?**  
Nie. Zaczepki działają tylko w prywatnych wiadomościach 1 na 1, więc nikt nie zaczepi całego kanału ani grupy.

**Skąd są głosy?**  
Nagrane syntezą mowy [ElevenLabs](https://elevenlabs.io) – ta sama kwestia w każdym języku, wbudowane we wtyczkę, więc nic nie pobiera się w trakcie. Głosy: elevenlabs.io. Wyjątek to Kobieta 2, zrobiona lokalnie w Chatterbox (po ukraińsku w Kokoro).

**Czy to dozwolone?**  
Modyfikacje klienta, w tym Vencord, są niezgodne z warunkami korzystania z Discorda. Wtyczka wysyła zwykłe wiadomości tylko wtedy, gdy klikniesz, ale używasz jej na własną odpowiedzialność.

**Windows ostrzega przed instalatorem.**  
`Poke-Setup.exe` nie ma podpisu cyfrowego, więc SmartScreen może zapytać – kliknij *Więcej informacji → Uruchom mimo to*. Jest budowany z folderu [`installer/`](../../installer) (Go, bez zależności), możesz go zbudować sam poleceniem `go build`.

## Dla programistów

Wtyczka leży w [`plugin/pokes`](../../plugin/pokes); [`plugin/manifest.json`](../../plugin/manifest.json) czyta autoaktualizacja i instalator.

- **Phoenix** – [`plugin/sunbird`](../../plugin/sunbird): `src/` to wtyczka, `voice/` to biblioteka od dźwięku (Rust). `py tools/build_sunbird.py` buduje `poke.js` i `external.json`, a `node plugin/sunbird/test.mjs` sprawdza je z prawdziwym kodem wiadomości z wersji na Vencorda.
- **Głosy** – `tools/generate_voices_elevenlabs.py` (zwykły Python i klucz API ElevenLabs z uprawnieniami Text to Speech + Voices) robi wszystkie klipy, zostawia kopię starych w `tools/old_voices` i przepisuje `voices.ts`. Starsze lokalne generatory (`generate_voices.py` z Chatterboxem, `generate_voices_kokoro.py`) dalej są.
- **Wydanie** – podbij `WERSJA` w `index.tsx`, odpal `py tools/package_release.py` i `py tools/build_sunbird.py`, a potem zrób commit. Wydanie na GitHubie ma `Poke-Setup.exe`, `Poke-plugin.zip`, `poke.js`, `external.json` i `poke-voice.dll`. Każdy z włączonymi aktualizacjami dostanie nową wersję przy następnym starcie Discorda.

<h2 id="support">☕ Wesprzyj autora</h2>

Wtyczka jest darmowa i robiona przez jedną osobę po godzinach. Jeśli choć raz cię rozbawiła, kawa pomaga to ciągnąć dalej. Dzięki! ♥

<p align="center">
  <a href="https://buycoffee.to/yasai"><img src="https://buycoffee.to/btn/buycoffeeto-btn-primary.svg" alt="buycoffee.to" height="40"></a>&nbsp;
  <a href="https://ko-fi.com/E1E411UW1V"><img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" alt="Ko-fi" height="40"></a>&nbsp;
  <a href="https://buymeacoffee.com/qvhowcvxc3"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me a Coffee" height="40"></a>
</p>

## Zastrzeżenie

Poke nie jest powiązana z Discordem, TeamSpeakiem, Vencordem ani Sunbirdem. Modyfikacje klienta są niezgodne z zasadami Discorda – używasz na własną odpowiedzialność.
