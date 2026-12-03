package vault

import (
	"context"
	"errors"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path"
	"path/filepath"
	"strings"
	"time"
)

// Graph caps keep one scan bounded on a unified-memory board.
const (
	// MaxGraphNodes bounds the notes returned by one graph scan.
	MaxGraphNodes = 2000
	// MaxGraphLinks bounds the resolved edges returned by one graph scan.
	MaxGraphLinks = 5000
	// MaxGraphFileBytes bounds how much of one note is parsed for links.
	MaxGraphFileBytes = 2 << 20
)

// Link kinds reported by the graph.
const (
	// LinkWiki is a [[Target]] wiki link.
	LinkWiki = "wiki"
	// LinkMarkdown is a [text](Target.md) Markdown link.
	LinkMarkdown = "markdown"
)

// GraphNode is one Markdown note in the graph.
type GraphNode struct {
	ID       string
	Path     string
	Name     string
	Title    string
	Folder   string
	Tags     []string
	Size     int64
	Modified time.Time
}

// GraphLink is a resolved directed edge between two note paths.
type GraphLink struct {
	Source string
	Target string
	Type   string
}

// Graph is a bounded vault link graph.
type Graph struct {
	Nodes     []GraphNode
	Links     []GraphLink
	Truncated bool
}

type noteFile struct {
	Path     string
	Name     string
	Size     int64
	Modified time.Time
}

// Graph scans the vault's Markdown notes and resolves their wiki and Markdown
// links. Dot entries, symlinks and non-regular files are skipped; nodes and
// links are capped and Truncated reports when a cap was hit.
func (s *Service) Graph(ctx context.Context, vaultName string) (Graph, error) {
	v, err := s.Resolve(ctx, vaultName)
	if err != nil {
		return Graph{}, err
	}
	files, truncated, err := listNoteFiles(ctx, v.Root, MaxGraphNodes)
	if err != nil {
		return Graph{}, err
	}
	notePaths := make([]string, 0, len(files))
	for _, file := range files {
		notePaths = append(notePaths, file.Path)
	}
	index := newNoteIndex(notePaths)

	graph := Graph{
		Nodes:     make([]GraphNode, 0, len(files)),
		Links:     make([]GraphLink, 0, 64),
		Truncated: truncated,
	}
	edges := make(map[[2]string]struct{})
	linksFull := false
	for _, file := range files {
		if err := ctx.Err(); err != nil {
			return Graph{}, err
		}
		content, err := readGraphFile(v.Root, file.Path)
		if err != nil {
			return Graph{}, err
		}
		title, tags := parseFrontmatter(content)
		if title == "" {
			title = strings.TrimSuffix(file.Name, ".md")
		}
		graph.Nodes = append(graph.Nodes, GraphNode{
			ID:       file.Path,
			Path:     file.Path,
			Name:     file.Name,
			Title:    title,
			Folder:   folderOf(file.Path),
			Tags:     tags,
			Size:     file.Size,
			Modified: file.Modified,
		})
		if linksFull {
			continue
		}
		for _, link := range extractLinks(content) {
			target, ok := index.resolve(link.Target)
			if !ok || target == file.Path {
				continue
			}
			key := [2]string{file.Path, target}
			if _, seen := edges[key]; seen {
				continue
			}
			if len(graph.Links) >= MaxGraphLinks {
				graph.Truncated = true
				linksFull = true
				break
			}
			edges[key] = struct{}{}
			graph.Links = append(graph.Links, GraphLink{Source: file.Path, Target: target, Type: link.Kind})
		}
	}
	return graph, nil
}

// listNoteFiles returns at most limit notes in lexical order. truncated reports
// whether another note exists beyond the limit.
func listNoteFiles(ctx context.Context, root string, limit int) ([]noteFile, bool, error) {
	files := make([]noteFile, 0, limit)
	truncated := false
	err := walkNotes(ctx, root, func(rel, name string, entry fs.DirEntry) error {
		if len(files) >= limit {
			truncated = true
			return filepath.SkipAll
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		files = append(files, noteFile{Path: rel, Name: name, Size: info.Size(), Modified: info.ModTime()})
		return nil
	})
	if err != nil {
		return nil, false, fmt.Errorf("scan vault notes: %w", err)
	}
	return files, truncated, nil
}

// walkNotes calls visit for every visible Markdown note under root, in lexical
// order. Dot files, dot directories, symlinks and special files are skipped, as
// are unreadable subtrees: one bad directory must not fail the whole graph.
func walkNotes(ctx context.Context, root string, visit func(rel, name string, entry fs.DirEntry) error) error {
	return filepath.WalkDir(root, func(p string, entry fs.DirEntry, walkErr error) error {
		if walkErr != nil {
			if errors.Is(walkErr, fs.ErrPermission) {
				return nil
			}
			return walkErr
		}
		if err := ctx.Err(); err != nil {
			return err
		}
		if p == root {
			return nil
		}
		name := entry.Name()
		if strings.HasPrefix(name, ".") {
			if entry.IsDir() {
				return fs.SkipDir
			}
			return nil
		}
		if entry.Type()&os.ModeSymlink != 0 {
			if entry.IsDir() {
				return fs.SkipDir
			}
			return nil
		}
		if entry.IsDir() || !entry.Type().IsRegular() || path.Ext(name) != ".md" {
			return nil
		}
		rel, err := filepath.Rel(root, p)
		if err != nil {
			return err
		}
		return visit(filepath.ToSlash(rel), name, entry)
	})
}

// readGraphFile reads a note bounded by MaxGraphFileBytes; a larger note is
// parsed from its first bytes instead of being rejected.
func readGraphFile(root, rel string) (string, error) {
	file, err := os.Open(filepath.Join(root, filepath.FromSlash(rel)))
	if err != nil {
		return "", fmt.Errorf("read note %q: %w", rel, err)
	}
	defer file.Close() //nolint:errcheck // read-only close
	data, err := io.ReadAll(io.LimitReader(file, MaxGraphFileBytes))
	if err != nil {
		return "", fmt.Errorf("read note %q: %w", rel, err)
	}
	return string(data), nil
}

// folderOf returns the vault-relative folder of a note path.
func folderOf(rel string) string {
	dir := path.Dir(rel)
	if dir == "." {
		return ""
	}
	return dir
}
