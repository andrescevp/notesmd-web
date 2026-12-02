package config

import (
	"strings"
	"testing"
)

func env(values map[string]string) func(string) string {
	return func(key string) string { return values[key] }
}

func TestParseDefaults(t *testing.T) {
	cfg, err := Parse(nil, env(nil))
	if err != nil {
		t.Fatalf("Parse: %v", err)
	}
	if cfg.Addr != "127.0.0.1:8787" {
		t.Errorf("Addr = %q, want %q", cfg.Addr, "127.0.0.1:8787")
	}
	if cfg.CLIPath != "notesmd-cli" {
		t.Errorf("CLIPath = %q, want %q", cfg.CLIPath, "notesmd-cli")
	}
	if cfg.AllowWrite {
		t.Error("AllowWrite = true, want false")
	}
}

func TestParseEnv(t *testing.T) {
	cfg, err := Parse(nil, env(map[string]string{
		"NOTESMD_WEB_ADDR":        "localhost:9999",
		"NOTESMD_CLI_BIN":         "/opt/notesmd-cli",
		"NOTESMD_WEB_ALLOW_WRITE": "1",
	}))
	if err != nil {
		t.Fatalf("Parse: %v", err)
	}
	if cfg.Addr != "localhost:9999" || cfg.CLIPath != "/opt/notesmd-cli" || !cfg.AllowWrite {
		t.Fatalf("unexpected config: %+v", cfg)
	}
}

func TestParseFlagsWinOverEnv(t *testing.T) {
	cfg, err := Parse([]string{"--addr", "127.0.0.1:1234", "--cli", "other-cli", "--allow-write=false"}, env(map[string]string{
		"NOTESMD_WEB_ADDR":        "localhost:9999",
		"NOTESMD_CLI_BIN":         "/opt/notesmd-cli",
		"NOTESMD_WEB_ALLOW_WRITE": "1",
	}))
	if err != nil {
		t.Fatalf("Parse: %v", err)
	}
	if cfg.Addr != "127.0.0.1:1234" || cfg.CLIPath != "other-cli" || cfg.AllowWrite {
		t.Fatalf("unexpected config: %+v", cfg)
	}
}

func TestParseAllowWriteFlag(t *testing.T) {
	cfg, err := Parse([]string{"--allow-write"}, env(nil))
	if err != nil {
		t.Fatalf("Parse: %v", err)
	}
	if !cfg.AllowWrite {
		t.Fatal("AllowWrite = false, want true")
	}
}

func TestParseAllowWriteEnvValues(t *testing.T) {
	for name, want := range map[string]bool{
		"1": true, "true": true, "TRUE": true, "yes": true, "on": true,
		"0": false, "false": false, "no": false, "off": false, "": false,
	} {
		cfg, err := Parse(nil, env(map[string]string{"NOTESMD_WEB_ALLOW_WRITE": name}))
		if err != nil {
			t.Fatalf("Parse(%q): %v", name, err)
		}
		if cfg.AllowWrite != want {
			t.Errorf("AllowWrite(%q) = %v, want %v", name, cfg.AllowWrite, want)
		}
	}
}

func TestParseTrustedOrigins(t *testing.T) {
	cfg, err := Parse([]string{
		"--trusted-origin", "https://notes.example:8092",
		"--trusted-origin", "https://work.example:8092",
	}, env(nil))
	if err != nil {
		t.Fatalf("Parse flags: %v", err)
	}
	if len(cfg.TrustedOrigins) != 2 {
		t.Fatalf("TrustedOrigins = %v, want 2 entries", cfg.TrustedOrigins)
	}

	cfg, err = Parse(nil, env(map[string]string{
		"NOTESMD_WEB_TRUSTED_ORIGINS": "https://a.example:8092, https://b.example:8092",
	}))
	if err != nil {
		t.Fatalf("Parse env: %v", err)
	}
	if len(cfg.TrustedOrigins) != 2 || cfg.TrustedOrigins[0] != "https://a.example:8092" {
		t.Fatalf("TrustedOrigins = %v", cfg.TrustedOrigins)
	}
}

func TestParseRejectsInvalidInput(t *testing.T) {
	cases := map[string]struct {
		args []string
		env  map[string]string
		want string
	}{
		"addr without port": {args: []string{"--addr", "127.0.0.1"}, want: "addr"},
		"empty addr":        {args: []string{"--addr", ""}, want: "addr"},
		"empty cli":         {args: []string{"--cli", ""}, want: "cli"},
		"bad env bool":      {env: map[string]string{"NOTESMD_WEB_ALLOW_WRITE": "maybe"}, want: "NOTESMD_WEB_ALLOW_WRITE"},
		"unexpected arg":    {args: []string{"extra"}, want: "argument"},
		"missing value":     {args: []string{"--addr"}, want: "addr"},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			_, err := Parse(tc.args, env(tc.env))
			if err == nil {
				t.Fatalf("Parse(%v) = nil error, want error", tc.args)
			}
			if !strings.Contains(err.Error(), tc.want) {
				t.Fatalf("error = %q, want it to contain %q", err, tc.want)
			}
		})
	}
}

func TestHost(t *testing.T) {
	cases := map[string]string{
		"127.0.0.1:8787": "127.0.0.1",
		"localhost:8787": "localhost",
		"[::1]:8787":     "::1",
		":8787":          "",
	}
	for addr, want := range cases {
		if got := (Config{Addr: addr}).Host(); got != want {
			t.Errorf("Host(%q) = %q, want %q", addr, got, want)
		}
	}
}
