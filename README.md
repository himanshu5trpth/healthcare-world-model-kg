# Healthcare World Model Knowledge Graph Explorer

An interactive research companion for an architecture-centered review of healthcare world models. The explorer lets readers trace graph assertions to paper records and inspect the evidence and assumptions behind components of a proposed architecture for advising world models.

[Open the interactive explorer](https://himanshu5trpth.github.io/healthcare-world-model-kg/)

## Corpus and evidence

The 22 November 2026 snapshot contains **211 paper records**, **40,055 research nodes**, **269 ontology nodes**, and **100,905 relationships**. The paper records include linked references with limited source access. Where available, dossiers provide annotations, evidence locations, and DOI or source links. The explorer links records 006 and 077 to their published articles. The frozen source files retain the original search URLs. The repository does not redistribute source PDFs.

| View | Research task |
| --- | --- |
| Graph | Search by paper ID, title, model, feature, or evidence. Use filters, paper dossiers, and the table view to inspect records. Copy a permalink to share a selection. |
| Architecture | Select a component to inspect its equations, variable definitions, assumptions, and curated paths to supporting evidence or documented gaps. |
| Coverage Tour | Run **Verify 100% Sweep** to check viewer coverage across all 40,324 nodes and 100,905 relationships. Export the check as JSON or CSV. |

## Interpreting the graph

The explorer distinguishes model capability from clinical readiness. An action-conditioned transition can describe how a model responds to a specified action. A causal interpretation requires an identification argument. Relationships encode annotated links, and distances in the 3D layout have no similarity scale. Missing and inapplicable evidence are recorded separately.

The architecture paths are curated, and the coverage sweep checks the published snapshot for graph coverage. Neither serves as independent scientific verification. Consult the original studies for study-specific claims. The explorer is intended for research and provides no clinical recommendations.

To reference a result, cite the original study and record the explorer snapshot date, paper ID, and selection permalink. To reference the explorer itself, include the Git commit used. Snapshot metadata is available in the [publication manifest](site/data/snapshot-manifest.json).

## Run locally

From the repository root, run the following command with Python 3.

```sh
python -m http.server 8765 --directory site
```

Open [the local viewer](http://localhost:8765/). The viewer runs in the browser with bundled runtime libraries. The first visit downloads about 6 MB of compressed graph data plus the viewer. Paper annotations and evidence load on demand. On small screens, use the top corner buttons to open filters and the inspector.

## Rebuild and deploy

The published files live in [site/](site/). In the original research workspace, [tools/prepare_web.py](tools/prepare_web.py) rebuilds the public snapshot from the local research viewer and checks that architecture evidence references match the graph. The public snapshot can be inspected from this checkout. A rebuild requires the separate research workspace.

Run publication checks from the repository root.

```sh
python -m unittest discover -s tools -p "test_*.py"
```

The [GitHub Pages workflow](.github/workflows/pages.yml) publishes the site from `main`. Third-party papers remain subject to their respective rights and access conditions.
