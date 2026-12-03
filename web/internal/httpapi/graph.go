package httpapi

import (
	"net/http"
	"strings"
)

type graphNode struct {
	ID       string   `json:"id"`
	Path     string   `json:"path"`
	Name     string   `json:"name"`
	Title    string   `json:"title"`
	Folder   string   `json:"folder"`
	Tags     []string `json:"tags"`
	Size     int64    `json:"size"`
	Modified string   `json:"modified"`
}

type graphLink struct {
	Source string `json:"source"`
	Target string `json:"target"`
	Type   string `json:"type"`
}

type graphResponse struct {
	Vault     string      `json:"vault"`
	Nodes     []graphNode `json:"nodes"`
	Links     []graphLink `json:"links"`
	Truncated bool        `json:"truncated"`
}

type resolveResponse struct {
	Path string `json:"path"`
	Name string `json:"name"`
}

func (s *Server) handleGraph(w http.ResponseWriter, r *http.Request) {
	name := r.PathValue("vault")
	graph, err := s.opts.Vaults.Graph(r.Context(), name)
	if err != nil {
		if r.Context().Err() != nil {
			return // the client is gone; nothing useful to report
		}
		writeVaultError(w, err)
		return
	}
	nodes := make([]graphNode, 0, len(graph.Nodes))
	for _, node := range graph.Nodes {
		tags := node.Tags
		if tags == nil {
			tags = []string{}
		}
		nodes = append(nodes, graphNode{
			ID:       node.ID,
			Path:     node.Path,
			Name:     node.Name,
			Title:    node.Title,
			Folder:   node.Folder,
			Tags:     tags,
			Size:     node.Size,
			Modified: formatTimestamp(node.Modified),
		})
	}
	links := make([]graphLink, 0, len(graph.Links))
	for _, link := range graph.Links {
		links = append(links, graphLink{Source: link.Source, Target: link.Target, Type: link.Type})
	}
	writeJSON(w, http.StatusOK, graphResponse{
		Vault:     name,
		Nodes:     nodes,
		Links:     links,
		Truncated: graph.Truncated,
	})
}

// handleResolve maps a wiki target to its note path for the SPA link renderer.
func (s *Server) handleResolve(w http.ResponseWriter, r *http.Request) {
	name := strings.TrimSpace(r.URL.Query().Get("name"))
	if name == "" {
		writeError(w, http.StatusBadRequest, "invalid_query", "name must not be empty")
		return
	}
	target, err := s.opts.Vaults.ResolveTarget(r.Context(), r.PathValue("vault"), name)
	if err != nil {
		writeVaultError(w, err)
		return
	}
	writeJSON(w, http.StatusOK, resolveResponse{Path: target.Path, Name: target.Name})
}
