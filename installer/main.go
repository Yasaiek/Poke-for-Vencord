package main

// Poke for Vencord – the installer.
//
// A small program: a local web server on 127.0.0.1 plus a compact app window of Edge/Chrome that shows
// ui/index.html. It does one job – put the Poke plugin into a Vencord source folder, build Vencord and hook
// it into Discord – and quits when its window is closed. Other plugins in src/userplugins are never touched.

import (
	"crypto/rand"
	"embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"sync/atomic"
	"time"
)

// version: set by tools/build_installer.py with -ldflags (the plugin's WERSJA).
var version = "dev"

const repo = "Yasaiek/Poke-for-Vencord"
const site = "https://yasaiek.github.io/Poke-for-Vencord/"

//go:embed ui
var uiFS embed.FS

type server struct {
	key      string
	lastPing atomic.Int64
	setup    *setupState
}

func randHex(n int) string {
	b := make([]byte, n/2)
	rand.Read(b)
	return hex.EncodeToString(b)
}

func main() {
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		fmt.Fprintln(os.Stderr, "cannot open a local port:", err)
		os.Exit(1)
	}
	s := &server{key: randHex(32), setup: &setupState{}}
	s.lastPing.Store(time.Now().Unix())
	url := fmt.Sprintf("http://127.0.0.1:%d/?k=%s", ln.Addr().(*net.TCPAddr).Port, s.key)
	go http.Serve(ln, s.routes())

	if os.Getenv("POKE_NO_WINDOW") != "" { // development: open the address yourself
		fmt.Println(url)
		select {}
	}
	// The installer lives as long as its page: the page pings every few seconds and says goodbye when it is
	// closed. The browser's process is not a good sign of that – Edge often hands the window to another
	// process and the one we started exits at once (the installer then quit before the page loaded).
	s.lastPing.Store(time.Now().Unix() + 90) // time for the browser to start
	fmt.Println(url) // for tests (the exe has no console, so normally nobody sees it)
	openWindow(url)
	for {
		time.Sleep(2 * time.Second)
		if time.Since(time.Unix(s.lastPing.Load(), 0)) > 25*time.Second && !s.setup.busy() {
			os.Exit(0)
		}
	}
}

func (s *server) routes() http.Handler {
	mux := http.NewServeMux()
	sub, _ := fs.Sub(uiFS, "ui")
	files := http.FileServer(http.FS(sub))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		files.ServeHTTP(w, r)
	})
	api := func(path string, h func(r *http.Request) (any, error)) {
		mux.HandleFunc(path, func(w http.ResponseWriter, r *http.Request) {
			// every call carries the key from the window's address: no other page can drive the installer
			if r.Header.Get("X-Key") != s.key || r.Header.Get("Origin") != "" && !strings.HasPrefix(r.Header.Get("Origin"), "http://127.0.0.1:") {
				http.Error(w, "forbidden", 403)
				return
			}
			s.lastPing.Store(time.Now().Unix())
			out, err := h(r)
			w.Header().Set("Content-Type", "application/json")
			if err != nil {
				w.WriteHeader(500)
				json.NewEncoder(w).Encode(map[string]string{"error": err.Error()})
				return
			}
			json.NewEncoder(w).Encode(out)
		})
	}
	body := func(r *http.Request, v any) error {
		return json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(v)
	}

	api("/api/info", func(r *http.Request) (any, error) {
		return map[string]any{
			"version": version, "plugin": pluginVersion(), "lang": matchLang(systemLocale()),
			"os": runtime.GOOS, "folders": findVencords(),
		}, nil
	})
	api("/api/ping", func(r *http.Request) (any, error) { return true, nil })
	// the window is closing (sendBeacon can't send headers, so the key comes in the address):
	// quit in a few seconds unless the page pings again (it was only reloaded)
	mux.HandleFunc("/api/bye", func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Query().Get("k") != s.key {
			http.Error(w, "forbidden", 403)
			return
		}
		s.lastPing.Store(time.Now().Unix() - 21)
		w.WriteHeader(204)
	})
	api("/api/pick", func(r *http.Request) (any, error) {
		home, _ := os.UserHomeDir()
		p := pickFolder("Vencord", filepath.Join(home, "Documents"))
		if p == "" {
			return map[string]any{"path": ""}, nil
		}
		return inspectFolder(p), nil
	})
	api("/api/run", func(r *http.Request) (any, error) {
		var req struct {
			Action string `json:"action"` // install | repair | uninstall
			Dir    string `json:"dir"`    // "" = download a fresh Vencord
		}
		if err := body(r, &req); err != nil {
			return nil, err
		}
		if !s.setup.start(req.Action, req.Dir) {
			return nil, fmt.Errorf("busy")
		}
		return true, nil
	})
	api("/api/state", func(r *http.Request) (any, error) { return s.setup.view(), nil })
	api("/api/open", func(r *http.Request) (any, error) {
		var req struct {
			What string `json:"what"`
		}
		body(r, &req)
		switch req.What {
		case "repo":
			openPath("https://github.com/" + repo)
		case "site":
			openPath(site)
		case "releases":
			openPath("https://github.com/" + repo + "/releases")
		}
		return true, nil
	})
	return mux
}

// ---- the window ----

func findBrowser() string {
	if p := os.Getenv("POKE_BROWSER"); p != "" {
		return p
	}
	if runtime.GOOS != "windows" {
		for _, n := range []string{"microsoft-edge", "google-chrome", "chromium"} {
			if p, err := exec.LookPath(n); err == nil {
				return p
			}
		}
		return ""
	}
	for _, rel := range []string{`Microsoft\Edge\Application\msedge.exe`, `Google\Chrome\Application\chrome.exe`, `BraveSoftware\Brave-Browser\Application\brave.exe`} {
		for _, root := range []string{os.Getenv("ProgramFiles(x86)"), os.Getenv("ProgramFiles"), os.Getenv("LocalAppData")} {
			if root == "" {
				continue
			}
			if st, err := os.Stat(filepath.Join(root, rel)); err == nil && !st.IsDir() {
				return filepath.Join(root, rel)
			}
		}
	}
	return ""
}

// openWindow shows the installer as a small chromeless app window with its own short-lived profile.
// It returns the window's process, or nil when the page went to the default browser instead.
func openWindow(url string) *os.Process {
	exe := findBrowser()
	if exe != "" {
		prof := filepath.Join(os.TempDir(), "poke-setup-"+randHex(8))
		cmd := exec.Command(exe, "--app="+url, "--user-data-dir="+prof, "--window-size=460,680",
			"--no-first-run", "--no-default-browser-check", "--disable-sync", "--disable-extensions",
			"--disable-background-networking", "--install-autogenerated-theme=255,106,61")
		if err := cmd.Start(); err == nil {
			go func() {
				cmd.Wait()
				os.RemoveAll(prof)
			}()
			return cmd.Process
		}
	}
	openPath(url)
	return nil
}
