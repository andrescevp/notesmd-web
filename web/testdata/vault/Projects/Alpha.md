# Alpha

Alpha is the fixture note used to verify tree navigation and search hits.

## Acceptance

1. The API returns `Projects/Alpha.md`.
2. The preview renders this list.
3. Search for `needle` finds the paragraph below.

This paragraph contains the unique needle token for the search test.

```go
fmt.Println("markdown code blocks render")
```
