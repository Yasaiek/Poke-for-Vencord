package main

import (
	"archive/zip"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"time"
)

// What the installer does, step by step (each step is shown live in the window):
//   node     a portable Node.js in the installer's own folder (nothing is installed system-wide)
//   vencord  the Vencord source folder: the one picked, or a fresh download
//   backup   a copy of what is about to change: the old Poke folder and Vencord's dist
//   plugin   Poke into src/userplugins/pokes – nothing else in userplugins is touched
//   build    pnpm install + pnpm build
//   inject   Vencord hooked into Discord (only when Discord does not load this folder already)
//   enable   Poke switched on in Vencord's settings
//   restart  Discord started again

//go:embed all:plugin
var pluginFS embed.FS

const pluginFolder = "pokes"
const oldFolder = "zaczepki" // the plugin's folder before 1.4.0

var rePluginVer = regexp.MustCompile(`WERSJA = "([0-9.]+)"`)
var reOurs = regexp.MustCompile(`name:\s*"(Poke|Zaczepki)"`)

func pluginVersion() string {
	raw, _ := pluginFS.ReadFile("plugin/pokes/index.tsx")
	if m := rePluginVer.FindSubmatch(raw); m != nil {
		return string(m[1])
	}
	return ""
}

// dataDir: the installer's own folder (portable Node.js, pnpm, backups).
func dataDir() string {
	base := os.Getenv("LOCALAPPDATA")
	if base == "" {
		base, _ = os.UserCacheDir()
	}
	return filepath.Join(base, "Yasaiek", "Poke")
}

func toolsDir() string { return filepath.Join(dataDir(), "tools") }

// vencordData: %APPDATA%\Vencord – Vencord's settings. The installer never deletes it.
func vencordData() string {
	base, _ := os.UserConfigDir()
	return filepath.Join(base, "Vencord")
}

// installInfo: tells the plugin's updater which Node.js and pnpm to build with.
func installInfo() string { return filepath.Join(vencordData(), "Poke", "install.json") }

// ---- Vencord folders on this computer ----

type vencordFolder struct {
	Path      string `json:"path"`
	Valid     bool   `json:"valid"`     // a Vencord source folder (package.json + src/plugins)
	Loaded    bool   `json:"loaded"`    // Discord loads Vencord from here right now
	Installed string `json:"installed"` // version of Poke already in it, if any
	Others    int    `json:"others"`    // other folders in src/userplugins
}

func isVencordSource(d string) bool {
	return exists(filepath.Join(d, "package.json")) && exists(filepath.Join(d, "src", "plugins"))
}

func sameDir(a, b string) bool {
	ca, cb := filepath.Clean(a), filepath.Clean(b)
	if r, err := filepath.EvalSymlinks(ca); err == nil {
		ca = r
	}
	if r, err := filepath.EvalSymlinks(cb); err == nil {
		cb = r
	}
	return strings.EqualFold(ca, cb)
}

func inspectFolder(p string) vencordFolder {
	f := vencordFolder{Path: filepath.Clean(p), Valid: isVencordSource(p)}
	if l := loadedVencord(); l != "" && sameDir(l, p) {
		f.Loaded = true
	}
	up := filepath.Join(p, "src", "userplugins")
	ents, _ := os.ReadDir(up)
	for _, e := range ents {
		if !e.IsDir() {
			continue
		}
		if e.Name() == pluginFolder || e.Name() == oldFolder {
			if b, err := os.ReadFile(filepath.Join(up, e.Name(), "index.tsx")); err == nil && reOurs.Match(b) {
				if m := rePluginVer.FindSubmatch(b); m != nil && (f.Installed == "" || newer(string(m[1]), f.Installed)) {
					f.Installed = string(m[1])
				} else if f.Installed == "" {
					f.Installed = "?"
				}
				continue
			}
		}
		f.Others++
	}
	return f
}

var reRequire = regexp.MustCompile(`"((?:[^"\\]|\\.)*?patcher\.js)"`)

// loadedVencord: the folder Discord's Vencord is loaded from. The Vencord installer puts a tiny app.asar
// into Discord that requires <folder>\dist\patcher.js.
func loadedVencord() string {
	local := os.Getenv("LOCALAPPDATA")
	if local == "" {
		return ""
	}
	for _, flavour := range []string{"Discord", "DiscordPTB", "DiscordCanary"} {
		apps, _ := filepath.Glob(filepath.Join(local, flavour, "app-*"))
		sort.Sort(sort.Reverse(sort.StringSlice(apps)))
		for _, a := range apps {
			for _, n := range []string{"app.asar", filepath.Join("app", "index.js")} {
				b, err := os.ReadFile(filepath.Join(a, "resources", n))
				if err != nil || len(b) > 1<<20 { // the real Discord app.asar is big: not patched
					continue
				}
				if m := reRequire.FindSubmatch(b); m != nil {
					d := filepath.Dir(strings.ReplaceAll(string(m[1]), `\\`, `\`))
					if strings.EqualFold(filepath.Base(d), "dist") {
						d = filepath.Dir(d)
					}
					return d
				}
			}
		}
	}
	return ""
}

func findVencords() []vencordFolder {
	home, _ := os.UserHomeDir()
	var cands []string
	if l := loadedVencord(); l != "" {
		cands = append(cands, l)
	}
	var info struct {
		VencordDir string `json:"vencordDir"`
	}
	if readJSON(installInfo(), &info) == nil && info.VencordDir != "" {
		cands = append(cands, info.VencordDir)
	}
	for _, base := range []string{filepath.Join(home, "Documents"), home, filepath.Join(home, "Desktop"), filepath.Join(home, "Downloads")} {
		m, _ := filepath.Glob(filepath.Join(base, "Vencord*"))
		cands = append(cands, m...)
	}
	out := []vencordFolder{}
	for _, c := range cands {
		dup := false
		for _, o := range out {
			if sameDir(o.Path, c) {
				dup = true
			}
		}
		if dup || !isVencordSource(c) {
			continue
		}
		out = append(out, inspectFolder(c))
	}
	return out
}

// ---- state shown in the window ----

type setupStep struct {
	Key   string `json:"key"`
	State string `json:"state"` // wait | run | ok | skip | fail
}

type setupState struct {
	mu      sync.Mutex
	Running bool
	Done    bool
	Err     string
	Action  string
	Dir     string
	Steps   []setupStep
	Lines   []string
}

func (s *setupState) busy() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.Running
}

func (s *setupState) view() map[string]any {
	s.mu.Lock()
	defer s.mu.Unlock()
	lines := s.Lines
	if len(lines) > 300 {
		lines = lines[len(lines)-300:]
	}
	return map[string]any{"running": s.Running, "done": s.Done, "err": s.Err, "action": s.Action, "dir": s.Dir,
		"steps": append([]setupStep(nil), s.Steps...), "lines": append([]string(nil), lines...)}
}

func (s *setupState) line(format string, a ...any) {
	s.mu.Lock()
	s.Lines = append(s.Lines, strings.TrimSpace(fmt.Sprintf(format, a...)))
	if len(s.Lines) > 2000 {
		s.Lines = s.Lines[len(s.Lines)-2000:]
	}
	s.mu.Unlock()
}

func (s *setupState) mark(key, state string) {
	s.mu.Lock()
	for i := range s.Steps {
		if s.Steps[i].Key == key {
			s.Steps[i].State = state
		}
	}
	s.mu.Unlock()
}

func (s *setupState) start(action, dir string) bool {
	var keys []string
	switch action {
	case "install", "repair":
		keys = []string{"node", "vencord", "backup", "plugin", "build", "inject", "enable", "restart"}
	case "uninstall":
		keys = []string{"node", "backup", "remove", "build", "disable", "restart"}
	default:
		return false
	}
	s.mu.Lock()
	if s.Running {
		s.mu.Unlock()
		return false
	}
	s.Running, s.Done, s.Err, s.Lines, s.Action, s.Dir = true, false, "", nil, action, dir
	s.Steps = nil
	for _, k := range keys {
		s.Steps = append(s.Steps, setupStep{Key: k, State: "wait"})
	}
	s.mu.Unlock()
	go func() {
		var err error
		if action == "uninstall" {
			err = s.runUninstall(dir)
		} else {
			err = s.runInstall(action, dir)
		}
		s.mu.Lock()
		s.Running, s.Done = false, err == nil
		if err != nil {
			s.Err = err.Error()
			for i := range s.Steps {
				if s.Steps[i].State == "run" {
					s.Steps[i].State = "fail"
				}
			}
		}
		s.mu.Unlock()
		if err != nil {
			s.line("✖ %v", err)
		} else {
			s.line("✔ OK")
		}
	}()
	return true
}

func (s *setupState) step(key string, fn func() error) error {
	s.mark(key, "run")
	if err := fn(); err != nil {
		return err
	}
	s.mark(key, "ok")
	return nil
}

func (s *setupState) runInstall(action, dir string) error {
	if runtime.GOOS != "windows" && os.Getenv("POKE_TEST") == "" {
		return errors.New("Windows only")
	}
	var node, pnpm string
	if err := s.step("node", func() (err error) { node, err = s.ensureNode(); return }); err != nil {
		return err
	}
	if err := s.step("vencord", func() (err error) {
		if dir != "" {
			if !isVencordSource(dir) {
				return fmt.Errorf("%s: not a Vencord source folder (package.json + src/plugins)", dir)
			}
			s.line("Vencord: %s", dir)
			return nil
		}
		dir, err = s.fetchVencord()
		s.mu.Lock()
		s.Dir = dir
		s.mu.Unlock()
		return err
	}); err != nil {
		return err
	}
	if err := s.step("backup", func() error { return s.backup(dir) }); err != nil {
		return err
	}
	if err := s.step("plugin", func() error { return s.writePlugin(dir) }); err != nil {
		return err
	}
	if err := s.step("build", func() (err error) { pnpm, err = s.buildVencord(node, dir); return }); err != nil {
		return err
	}
	if os.Getenv("POKE_TEST_NO_DISCORD") != "" { // tests: leave the real Discord and settings alone
		for _, k := range []string{"inject", "enable", "restart"} {
			s.mark(k, "skip")
		}
		return nil
	}
	writeInstallInfo(dir, node, pnpm)
	s.line("Discord: closing…")
	killDiscord()
	if l := loadedVencord(); l != "" && sameDir(l, dir) && action != "repair" {
		s.line("Discord already loads Vencord from this folder")
		s.mark("inject", "skip")
	} else if err := s.step("inject", func() error { return s.injectVencord(dir) }); err != nil {
		return err
	}
	if err := s.step("enable", func() error { return setPluginEnabled(true) }); err != nil {
		return err
	}
	return s.step("restart", startDiscord)
}

func (s *setupState) runUninstall(dir string) error {
	if dir == "" || !isVencordSource(dir) {
		return errors.New("no Vencord source folder")
	}
	var node string
	if err := s.step("node", func() (err error) { node, err = s.ensureNode(); return }); err != nil {
		return err
	}
	if err := s.step("backup", func() error { return s.backup(dir) }); err != nil {
		return err
	}
	if err := s.step("remove", func() error {
		for _, name := range []string{pluginFolder, oldFolder} {
			p := filepath.Join(dir, "src", "userplugins", name)
			if b, err := os.ReadFile(filepath.Join(p, "index.tsx")); err == nil && reOurs.Match(b) {
				s.line("removing %s", p)
				if err := os.RemoveAll(p); err != nil {
					return err
				}
			}
		}
		return nil
	}); err != nil {
		return err
	}
	if err := s.step("build", func() error { _, err := s.buildVencord(node, dir); return err }); err != nil {
		return err
	}
	os.Remove(installInfo())
	s.line("Discord: closing…")
	killDiscord()
	if err := s.step("disable", func() error { return setPluginEnabled(false) }); err != nil {
		return err
	}
	return s.step("restart", startDiscord)
}

// ---- node ----

func (s *setupState) ensureNode() (string, error) {
	nodeExe := "node.exe"
	if runtime.GOOS != "windows" {
		nodeExe = "node"
	}
	// already there: ours, or the one Orbek or DMLogger downloaded
	parent := filepath.Dir(dataDir())
	for _, base := range []string{filepath.Join(toolsDir(), "node"), filepath.Join(parent, "DMLogger", "tools", "node"), filepath.Join(parent, "Orbek", "tools", "node")} {
		if p := findIn(base, nodeExe); p != "" {
			s.line("Node.js: %s", p)
			return p, nil
		}
	}
	if runtime.GOOS != "windows" {
		if p, err := exec.LookPath("node"); err == nil {
			return p, nil
		}
	}
	s.line("Node.js: looking up the current LTS…")
	res, err := httpGet("https://nodejs.org/dist/index.json")
	if err != nil {
		return "", err
	}
	var list []struct {
		Version string   `json:"version"`
		Files   []string `json:"files"`
		LTS     any      `json:"lts"`
	}
	err = json.NewDecoder(io.LimitReader(res.Body, 8<<20)).Decode(&list)
	res.Body.Close()
	if err != nil {
		return "", err
	}
	ver := ""
	for _, v := range list { // newest first
		if lts, _ := v.LTS.(string); lts != "" && verNums(v.Version)[0] >= 22 && contains(v.Files, "win-x64-zip") {
			ver = v.Version
			break
		}
	}
	if ver == "" {
		return "", errors.New("no Node.js LTS found")
	}
	name := "node-" + ver + "-win-x64"
	zipPath := filepath.Join(toolsDir(), name+".zip")
	s.line("Node.js %s: downloading…", ver)
	if err := download("https://nodejs.org/dist/"+ver+"/"+name+".zip", zipPath); err != nil {
		return "", err
	}
	s.line("Node.js %s: unpacking…", ver)
	base := filepath.Join(toolsDir(), "node")
	os.RemoveAll(base)
	if err := unzip(zipPath, base); err != nil {
		return "", err
	}
	os.Remove(zipPath)
	if p := findIn(base, nodeExe); p != "" {
		return p, nil
	}
	return "", errors.New("node.exe missing in the download")
}

// ---- vencord source ----

const vencordCommitFile = ".vencord-commit"

func (s *setupState) fetchVencord() (string, error) {
	home, _ := os.UserHomeDir()
	dst := filepath.Join(home, "Documents", "Vencord")
	for i := 2; exists(dst); i++ {
		dst = filepath.Join(home, "Documents", fmt.Sprintf("Vencord-%d", i))
	}
	zipPath := filepath.Join(toolsDir(), "vencord.zip")
	s.line("Vencord: downloading the source from github.com/Vendicated/Vencord…")
	if err := download("https://codeload.github.com/Vendicated/Vencord/zip/refs/heads/main", zipPath); err != nil {
		return "", err
	}
	tmp := dst + ".tmp"
	os.RemoveAll(tmp)
	if err := unzip(zipPath, tmp); err != nil {
		return "", err
	}
	commit := zipComment(zipPath)
	os.Remove(zipPath)
	root := tmp
	if ents, _ := os.ReadDir(tmp); len(ents) == 1 && ents[0].IsDir() {
		root = filepath.Join(tmp, ents[0].Name())
	}
	if err := os.Rename(root, dst); err != nil {
		return "", err
	}
	os.RemoveAll(tmp)
	if isCommit(commit) {
		os.WriteFile(filepath.Join(dst, vencordCommitFile), []byte(commit), 0o644)
	}
	s.line("Vencord: %s", dst)
	return dst, nil
}

func zipComment(p string) string {
	r, err := zip.OpenReader(p)
	if err != nil {
		return ""
	}
	defer r.Close()
	return strings.TrimSpace(r.Comment)
}

func isCommit(c string) bool {
	if len(c) != 40 {
		return false
	}
	for _, ch := range c {
		if !strings.ContainsRune("0123456789abcdef", ch) {
			return false
		}
	}
	return true
}

// vencordGitEnv: Vencord's build asks git for the commit and stops when the folder is a zip download
// (no .git) or git is missing. VENCORD_HASH and VENCORD_REMOTE stand in for git then.
func vencordGitEnv(vdir string) map[string]string {
	if exists(filepath.Join(vdir, ".git")) {
		if _, err := exec.LookPath("git"); err == nil {
			return nil
		}
	}
	hash := "unknown"
	for _, n := range []string{vencordCommitFile, ".orbek-vencord-commit"} {
		if b, err := os.ReadFile(filepath.Join(vdir, n)); err == nil {
			if c := strings.TrimSpace(string(b)); isCommit(c) {
				hash = c[:7]
				break
			}
		}
	}
	return map[string]string{"VENCORD_HASH": hash, "VENCORD_REMOTE": "Vendicated/Vencord"}
}

// ---- backup ----

func (s *setupState) backup(vdir string) error {
	dst := filepath.Join(dataDir(), "backup", time.Now().Format("2006-01-02_15-04-05"))
	n := 0
	for _, name := range []string{pluginFolder, oldFolder} {
		if p := filepath.Join(vdir, "src", "userplugins", name); exists(p) {
			if err := copyTree(p, filepath.Join(dst, name)); err != nil {
				return err
			}
			n++
		}
	}
	if p := filepath.Join(vdir, "dist"); exists(p) {
		if err := copyTree(p, filepath.Join(dst, "dist")); err != nil {
			return err
		}
		n++
	}
	if n == 0 {
		s.line("backup: nothing to save yet")
		return nil
	}
	os.WriteFile(filepath.Join(dst, "from.txt"), []byte(vdir+"\r\n"), 0o644)
	s.line("backup → %s", dst)
	ents, _ := os.ReadDir(filepath.Dir(dst)) // keep the last five
	var names []string
	for _, e := range ents {
		if e.IsDir() {
			names = append(names, e.Name())
		}
	}
	sort.Strings(names)
	for len(names) > 5 {
		os.RemoveAll(filepath.Join(filepath.Dir(dst), names[0]))
		names = names[1:]
	}
	return nil
}

// ---- plugin ----

func (s *setupState) writePlugin(vdir string) error {
	up := filepath.Join(vdir, "src", "userplugins")
	dst := filepath.Join(up, pluginFolder)
	// the folder from before 1.4.0: Vencord would build the plugin twice (it is in the backup)
	if p := filepath.Join(up, oldFolder); exists(p) {
		if b, err := os.ReadFile(filepath.Join(p, "index.tsx")); err == nil && reOurs.Match(b) {
			s.line("removing the old folder %s", p)
			os.RemoveAll(p)
		}
	}
	n := 0
	err := fs.WalkDir(pluginFS, "plugin/pokes", func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel := strings.TrimPrefix(strings.TrimPrefix(p, "plugin/pokes"), "/")
		t := filepath.Join(dst, filepath.FromSlash(rel))
		if d.IsDir() {
			return os.MkdirAll(t, 0o755)
		}
		raw, err := pluginFS.ReadFile(p)
		if err != nil {
			return err
		}
		n++
		return os.WriteFile(t, raw, 0o644)
	})
	if err != nil {
		return err
	}
	s.line("Poke %s → %s (%d files)", pluginVersion(), dst, n)
	s.line("other folders in userplugins are left as they are")
	return nil
}

// ---- build ----

type lineWriter struct {
	s   *setupState
	buf []byte
}

func (w *lineWriter) Write(p []byte) (int, error) {
	w.buf = append(w.buf, p...)
	for {
		i := strings.IndexAny(string(w.buf), "\r\n")
		if i < 0 {
			break
		}
		if l := strings.TrimSpace(stripANSI(string(w.buf[:i]))); l != "" {
			w.s.line("%s", l)
		}
		w.buf = w.buf[i+1:]
	}
	return len(p), nil
}

func stripANSI(s string) string {
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		if s[i] == 0x1b {
			for i++; i < len(s) && !((s[i] >= 'A' && s[i] <= 'Z') || (s[i] >= 'a' && s[i] <= 'z')); i++ {
			}
			continue
		}
		b.WriteByte(s[i])
	}
	return b.String()
}

func (s *setupState) buildVencord(node, vdir string) (string, error) {
	ver := "latest"
	var pkg struct {
		PM string `json:"packageManager"`
	}
	if readJSON(filepath.Join(vdir, "package.json"), &pkg) == nil && strings.HasPrefix(pkg.PM, "pnpm@") {
		ver = strings.SplitN(strings.TrimPrefix(pkg.PM, "pnpm@"), "+", 2)[0]
	}
	nodeDir := filepath.Dir(node)
	env := append(os.Environ(), "PATH="+nodeDir+string(os.PathListSeparator)+os.Getenv("PATH"), "CI=1", "npm_config_update_notifier=false")
	if g := vencordGitEnv(vdir); len(g) > 0 {
		s.line("Vencord: building without git")
		for k, v := range g {
			env = append(env, k+"="+v)
		}
	}
	run := func(dir string, args ...string) error {
		cmd := exec.Command(node, args...)
		cmd.Dir, cmd.Env = dir, env
		w := &lineWriter{s: s}
		cmd.Stdout, cmd.Stderr = w, w
		hideWindow(cmd)
		return cmd.Run()
	}
	parent := filepath.Dir(dataDir())
	pnpmDir := filepath.Join(toolsDir(), "pnpm-"+ver)
	pnpm := pnpmEntry(pnpmDir)
	for _, other := range []string{"DMLogger", "Orbek"} { // they may have it already
		if pnpm == "" {
			pnpm = pnpmEntry(filepath.Join(parent, other, "tools", "pnpm-"+ver))
		}
	}
	if pnpm == "" {
		npm := findIn(nodeDir, "npm-cli.js")
		if npm == "" {
			npm = findIn(filepath.Join(filepath.Dir(nodeDir), "lib"), "npm-cli.js")
		}
		if npm == "" {
			return "", errors.New("npm missing next to node")
		}
		s.line("pnpm %s: installing…", ver)
		os.RemoveAll(pnpmDir)
		os.MkdirAll(pnpmDir, 0o755)
		if err := run(pnpmDir, npm, "install", "--no-audit", "--no-fund", "--ignore-scripts", "--prefix", pnpmDir, "pnpm@"+ver); err != nil {
			return "", fmt.Errorf("pnpm: %w", err)
		}
		if pnpm = pnpmEntry(pnpmDir); pnpm == "" {
			return "", errors.New("pnpm: no entry point found after installing")
		}
	}
	s.line("pnpm install…")
	if err := run(vdir, pnpm, "install", "--frozen-lockfile"); err != nil {
		if err := run(vdir, pnpm, "install"); err != nil {
			return "", fmt.Errorf("pnpm install: %w", err)
		}
	}
	s.line("pnpm build…")
	if err := run(vdir, pnpm, "build"); err != nil {
		return "", fmt.Errorf("pnpm build: %w", err)
	}
	return pnpm, nil
}

func pnpmEntry(dir string) string {
	base := filepath.Join(dir, "node_modules", "pnpm", "bin")
	for _, n := range []string{"pnpm.cjs", "pnpm.mjs", "pnpm.js"} {
		if exists(filepath.Join(base, n)) {
			return filepath.Join(base, n)
		}
	}
	return ""
}

func writeInstallInfo(vdir, node, pnpm string) {
	os.MkdirAll(filepath.Dir(installInfo()), 0o755)
	writeJSON(installInfo(), map[string]any{
		"vencordDir": vdir, "node": node, "pnpm": pnpm, "env": vencordGitEnv(vdir), "installer": version,
	})
}

// ---- into Discord ----

func (s *setupState) injectVencord(vdir string) error {
	if runtime.GOOS != "windows" {
		return nil
	}
	cli := filepath.Join(vdir, "dist", "Installer", "VencordInstallerCli.exe")
	s.line("Vencord Installer: downloading…")
	if err := download("https://github.com/Vencord/Installer/releases/latest/download/VencordInstallerCli.exe", cli); err != nil {
		return err
	}
	try := func(args ...string) error {
		cmd := exec.Command(cli, args...)
		cmd.Dir = vdir
		cmd.Env = append(os.Environ(), "VENCORD_USER_DATA_DIR="+vdir, "VENCORD_DEV_INSTALL=1")
		w := &lineWriter{s: s}
		cmd.Stdout, cmd.Stderr = w, w
		hideWindow(cmd)
		return cmd.Run()
	}
	if err := try("--install", "--branch", "auto"); err != nil {
		s.line("retrying without --branch…")
		return try("--install")
	}
	return nil
}

func setPluginEnabled(on bool) error {
	p := filepath.Join(vencordData(), "settings", "settings.json")
	m := map[string]any{}
	if raw, err := os.ReadFile(p); err == nil {
		if err := json.Unmarshal(raw, &m); err != nil {
			return fmt.Errorf("Vencord settings: %w", err)
		}
	}
	plugins, _ := m["plugins"].(map[string]any)
	if plugins == nil {
		plugins = map[string]any{}
	}
	pl, _ := plugins["Poke"].(map[string]any)
	if pl == nil {
		pl = map[string]any{}
	}
	pl["enabled"] = on
	plugins["Poke"] = pl
	m["plugins"] = plugins
	raw, err := json.MarshalIndent(m, "", "    ")
	if err != nil {
		return err
	}
	os.MkdirAll(filepath.Dir(p), 0o755)
	return os.WriteFile(p, raw, 0o644)
}

func killDiscord() {
	if runtime.GOOS != "windows" {
		return
	}
	for _, n := range []string{"Discord.exe", "DiscordPTB.exe", "DiscordCanary.exe"} {
		cmd := exec.Command("taskkill", "/F", "/IM", n)
		hideWindow(cmd)
		cmd.Run()
	}
	time.Sleep(2 * time.Second)
}

func startDiscord() error {
	if runtime.GOOS != "windows" {
		return nil
	}
	upd := filepath.Join(os.Getenv("LOCALAPPDATA"), "Discord", "Update.exe")
	if !exists(upd) {
		return nil // not the usual place: the user starts it
	}
	return exec.Command(upd, "--processStart", "Discord.exe").Start()
}

// ---- helpers ----

func httpGet(u string) (*http.Response, error) {
	req, _ := http.NewRequest("GET", u, nil)
	req.Header.Set("User-Agent", "Poke-Setup/"+version)
	res, err := (&http.Client{Timeout: 15 * time.Minute}).Do(req)
	if err != nil {
		return nil, err
	}
	if res.StatusCode != 200 {
		res.Body.Close()
		return nil, fmt.Errorf("%s: HTTP %d", u, res.StatusCode)
	}
	return res, nil
}

func download(u, dst string) error {
	res, err := httpGet(u)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	os.MkdirAll(filepath.Dir(dst), 0o755)
	f, err := os.Create(dst + ".part")
	if err != nil {
		return err
	}
	_, err = io.Copy(f, io.LimitReader(res.Body, 1<<30))
	f.Close()
	if err != nil {
		os.Remove(dst + ".part")
		return err
	}
	os.Remove(dst)
	return os.Rename(dst+".part", dst)
}

func unzip(src, dst string) error {
	r, err := zip.OpenReader(src)
	if err != nil {
		return err
	}
	defer r.Close()
	root := filepath.Clean(dst) + string(os.PathSeparator)
	for _, f := range r.File {
		p := filepath.Join(dst, filepath.FromSlash(f.Name))
		if !strings.HasPrefix(p, root) {
			continue
		}
		if f.FileInfo().IsDir() {
			os.MkdirAll(p, 0o755)
			continue
		}
		os.MkdirAll(filepath.Dir(p), 0o755)
		in, err := f.Open()
		if err != nil {
			return err
		}
		out, err := os.OpenFile(p, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, f.Mode()|0o600)
		if err != nil {
			in.Close()
			return err
		}
		_, err = io.Copy(out, in)
		in.Close()
		out.Close()
		if err != nil {
			return err
		}
	}
	return nil
}

func copyTree(src, dst string) error {
	return filepath.WalkDir(src, func(p string, d os.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, _ := filepath.Rel(src, p)
		t := filepath.Join(dst, rel)
		if d.IsDir() {
			return os.MkdirAll(t, 0o755)
		}
		return copyFile(p, t)
	})
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()
	os.MkdirAll(filepath.Dir(dst), 0o755)
	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	_, err = io.Copy(out, in)
	if cerr := out.Close(); err == nil {
		err = cerr
	}
	return err
}

func findIn(dir, name string) string {
	found := ""
	filepath.WalkDir(dir, func(p string, d os.DirEntry, err error) error {
		if err != nil || found != "" {
			return filepath.SkipDir
		}
		if rel, _ := filepath.Rel(dir, p); strings.Count(rel, string(os.PathSeparator)) > 4 {
			return filepath.SkipDir
		}
		if !d.IsDir() && strings.EqualFold(d.Name(), name) {
			found = p
		}
		return nil
	})
	return found
}

func contains(l []string, s string) bool {
	for _, x := range l {
		if x == s {
			return true
		}
	}
	return false
}

func exists(p string) bool {
	_, err := os.Stat(p)
	return err == nil
}

func readJSON(p string, v any) error {
	b, err := os.ReadFile(p)
	if err != nil {
		return err
	}
	return json.Unmarshal(b, v)
}

func writeJSON(p string, v any) error {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(p, b, 0o644)
}

func verNums(v string) [3]int {
	var out [3]int
	for i, p := range strings.SplitN(strings.TrimPrefix(strings.TrimSpace(v), "v"), ".", 3) {
		n := 0
		for _, r := range p {
			if r < '0' || r > '9' {
				break
			}
			n = n*10 + int(r-'0')
		}
		out[i] = n
	}
	return out
}

func newer(a, b string) bool {
	x, y := verNums(a), verNums(b)
	for i := 0; i < 3; i++ {
		if x[i] != y[i] {
			return x[i] > y[i]
		}
	}
	return false
}

// ---- language ----

var langCodes = []string{"pl", "en", "de", "es", "fr", "uk", "ja"}

func matchLang(tag string) string {
	t := strings.ToLower(strings.ReplaceAll(tag, "_", "-"))
	if i := strings.IndexAny(t, ".-@"); i >= 0 {
		t = t[:i]
	}
	for _, c := range langCodes {
		if c == t {
			return c
		}
	}
	return "en"
}
