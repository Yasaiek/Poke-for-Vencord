//go:build !windows

package main

import (
	"os"
	"os/exec"
)

// Other systems are only for development and tests: the installer itself is for Windows.

func hideWindow(cmd *exec.Cmd) {}

func systemLocale() string {
	for _, k := range []string{"LC_ALL", "LC_MESSAGES", "LANG"} {
		if v := os.Getenv(k); v != "" {
			return v
		}
	}
	return ""
}

func openPath(p string) { exec.Command("xdg-open", p).Start() }

func pickFolder(title, start string) string { return "" }
