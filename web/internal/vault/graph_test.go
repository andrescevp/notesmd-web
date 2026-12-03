package vault

import (
	"context"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestGraphFixtureVault(t *testing.T) {
	graph, err := newFixtureService(t).Graph(context.Background(), "fixture")
	if err != nil {
		t.Fatalf("Graph: %v", err)
	}
	if graph.Truncated {
		t.Fatal("Truncated = true")
	}
	var ids []string
	for _, node := range graph.Nodes {
		ids = append(ids, node.ID)
		if node.Path != node.ID || node.Name == "" || node.Title == "" || node.Size <= 0 || node.Modified.IsZero() {
			t.Errorf("incomplete node: %+v", node)
		}
	}
	want := []string{"Inbox.md", "Projects/Alpha.md", "Projects/Beta.md", "Templates/Daily.md"}
	if strings.Join(ids, ",") != strings.Join(want, ",") {
		t.Fatalf("nodes = %v, want %v", ids, want)
	}
	if graph.Nodes[0].Title != "Inbox" || strings.Join(graph.Nodes[0].Tags, ",") != "inbox,demo" {
		t.Fatalf("unexpected Inbox metadata: %+v", graph.Nodes[0])
	}
	if graph.Nodes[1].Title != "Alpha" || graph.Nodes[1].Folder != "Projects" || len(graph.Nodes[1].Tags) != 0 {
		t.Fatalf("unexpected Alpha metadata: %+v", graph.Nodes[1])
	}

	var edges []string
	for _, link := range graph.Links {
		edges = append(edges, link.Type+"="+link.Source+"->"+link.Target)
	}
	wantEdges := []string{
		"wiki=Inbox.md->Projects/Alpha.md",
		"wiki=Inbox.md->Projects/Beta.md",
		"wiki=Projects/Beta.md->Inbox.md",
	}
	if strings.Join(edges, ",") != strings.Join(wantEdges, ",") {
		t.Fatalf("links = %v, want %v", edges, wantEdges)
	}
}

func TestGraphLinksAndFrontmatter(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "A.md", `---
title: "Alpha Note"
tags:
  - project
  - "#demo"
tag: extra
---
# Alpha

[[B]]
[[sub/C|see C]]
[[Missing]]
[[A]]
[B](B.md)
[deep](deep/D.md)
[space](<My Note.md>)
[enc](My%20Note.md)
[web](https://example.com/page.md)
[anchor](#section)
[img](pic.png)
`)
	mustWriteFile(t, root, "B.md", "# B\n")
	mustWriteFile(t, root, "My Note.md", "# spaced\n")
	mustWriteFile(t, root, "sub/C.md", "# C\n")
	mustWriteFile(t, root, "deep/D.md", "# D\n")
	mustWriteFile(t, root, "skip.txt", "[[B]]")
	mustWriteFile(t, root, ".hidden/Secret.md", "# secret")

	graph, err := newRootService(root).Graph(context.Background(), "v")
	if err != nil {
		t.Fatalf("Graph: %v", err)
	}
	var ids []string
	for _, node := range graph.Nodes {
		ids = append(ids, node.ID)
	}
	wantNodes := []string{"A.md", "B.md", "My Note.md", "deep/D.md", "sub/C.md"}
	if strings.Join(ids, ",") != strings.Join(wantNodes, ",") {
		t.Fatalf("nodes = %v, want %v", ids, wantNodes)
	}
	if graph.Nodes[0].Title != "Alpha Note" || strings.Join(graph.Nodes[0].Tags, ",") != "project,demo,extra" {
		t.Fatalf("unexpected frontmatter: %+v", graph.Nodes[0])
	}
	if graph.Nodes[1].Title != "B" || graph.Nodes[1].Folder != "" {
		t.Fatalf("unexpected B node: %+v", graph.Nodes[1])
	}

	var edges []string
	for _, link := range graph.Links {
		edges = append(edges, link.Type+"="+link.Source+"->"+link.Target)
	}
	wantEdges := []string{
		"wiki=A.md->B.md",
		"wiki=A.md->sub/C.md",
		"markdown=A.md->deep/D.md",
		"markdown=A.md->My Note.md",
	}
	if strings.Join(edges, ",") != strings.Join(wantEdges, ",") {
		t.Fatalf("links = %v, want %v", edges, wantEdges)
	}
}

func TestGraphTruncatesNodes(t *testing.T) {
	root := t.TempDir()
	total := MaxGraphNodes + 1
	for i := 0; i < total; i++ {
		name := fmt.Sprintf("note-%04d.md", i)
		if err := os.WriteFile(filepath.Join(root, name), []byte("# note\n"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	graph, err := newRootService(root).Graph(context.Background(), "v")
	if err != nil {
		t.Fatalf("Graph: %v", err)
	}
	if !graph.Truncated {
		t.Fatal("Truncated = false, want true")
	}
	if len(graph.Nodes) != MaxGraphNodes {
		t.Fatalf("len(nodes) = %d, want %d", len(graph.Nodes), MaxGraphNodes)
	}
}

func TestGraphCapsPerFileRead(t *testing.T) {
	root := t.TempDir()
	mustWriteFile(t, root, "B.md", "# B\n")
	filler := strings.Repeat("x", MaxGraphFileBytes)
	mustWriteFile(t, root, "A.md", filler+"\n[[B]]\n")

	graph, err := newRootService(root).Graph(context.Background(), "v")
	if err != nil {
		t.Fatalf("Graph: %v", err)
	}
	if len(graph.Nodes) != 2 {
		t.Fatalf("len(nodes) = %d, want 2", len(graph.Nodes))
	}
	if len(graph.Links) != 0 {
		t.Fatalf("links = %+v, want none beyond the 2 MiB read cap", graph.Links)
	}
}

func TestGraphHonoursContext(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if _, err := newFixtureService(t).Graph(ctx, "fixture"); !errors.Is(err, context.Canceled) {
		t.Fatalf("error = %v, want context.Canceled", err)
	}
}

// TestGraphTruncatesLinks builds a vault with exactly 5001 resolved links (71
// fully connected notes + one note linking 31 more) so the 5000-edge cap is
// exercised by a real scan: exactly MaxGraphLinks unique edges are kept and the
// graph is marked truncated.
func TestGraphTruncatesLinks(t *testing.T) {
	root := t.TempDir()
	const complete = 71 // 71*70 = 4970 edges
	names := make([]string, complete+1)
	for i := range names {
		names[i] = fmt.Sprintf("note-%02d", i)
	}
	var body strings.Builder
	for i := 0; i < complete; i++ {
		body.Reset()
		for j := 0; j < complete; j++ {
			if i == j {
				continue
			}
			body.WriteString("[[" + names[j] + "]]\n")
		}
		mustWriteFile(t, root, names[i]+".md", body.String())
	}
	body.Reset()
	for j := 0; j < 31; j++ { // 4970 + 31 = 5001 edges
		body.WriteString("[[" + names[j] + "]]\n")
	}
	mustWriteFile(t, root, names[complete]+".md", body.String())

	graph, err := newRootService(root).Graph(context.Background(), "v")
	if err != nil {
		t.Fatalf("Graph: %v", err)
	}
	if !graph.Truncated {
		t.Fatal("Truncated = false, want true")
	}
	if len(graph.Links) != MaxGraphLinks {
		t.Fatalf("len(links) = %d, want %d", len(graph.Links), MaxGraphLinks)
	}
	seen := make(map[[2]string]struct{}, len(graph.Links))
	for _, link := range graph.Links {
		key := [2]string{link.Source, link.Target}
		if _, ok := seen[key]; ok {
			t.Fatalf("duplicate edge %v", key)
		}
		seen[key] = struct{}{}
		if link.Source == link.Target {
			t.Fatalf("self edge %v", key)
		}
	}
}

func TestGraphSkipsUnreadableDirectory(t *testing.T) {
	if os.Geteuid() == 0 {
		t.Skip("root ignores directory permissions")
	}
	root := t.TempDir()
	mustWriteFile(t, root, "Visible.md", "# visible\n")
	mustWriteFile(t, root, "locked/Secret.md", "# secret\n")
	locked := filepath.Join(root, "locked")
	if err := os.Chmod(locked, 0o000); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = os.Chmod(locked, 0o700) })

	graph, err := newRootService(root).Graph(context.Background(), "v")
	if err != nil {
		t.Fatalf("Graph: %v", err)
	}
	var ids []string
	for _, node := range graph.Nodes {
		ids = append(ids, node.ID)
	}
	if strings.Join(ids, ",") != "Visible.md" {
		t.Fatalf("nodes = %v, want only Visible.md", ids)
	}
}

func TestGraphModifiedMatchesFile(t *testing.T) {
	root := t.TempDir()
	file := mustWriteFile(t, root, "Note.md", "# note\n")
	stamp := time.Date(2026, 12, 2, 18, 0, 0, 0, time.UTC)
	if err := os.Chtimes(file, stamp, stamp); err != nil {
		t.Fatal(err)
	}
	graph, err := newRootService(root).Graph(context.Background(), "v")
	if err != nil {
		t.Fatalf("Graph: %v", err)
	}
	if len(graph.Nodes) != 1 || !graph.Nodes[0].Modified.Equal(stamp) {
		t.Fatalf("modified = %v, want %v", graph.Nodes, stamp)
	}
}
